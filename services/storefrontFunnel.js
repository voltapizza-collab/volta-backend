import { createHash } from 'node:crypto';
import { buildOrderAvailability } from './orderAvailability.js';

const minute = 60000;
export const day = minute * 1440;
export const modes = ['pickup', 'delivery'];
export const services = ['open', 'scheduled', 'closed', 'hours_missing'];
export const steps = ['entry', 'destination', 'address', 'terms', 'menu', 'product', 'added', 'cart',
  'methods', 'method_selected', 'checkout', 'schedule', 'schedule_done', 'contact', 'contact_done', 'review', 'submit'];
export const reasons = ['coverage', 'address', 'minimum', 'coupon', 'service', 'schedule', 'phone', 'name', 'payment', 'price_changed', 'technical'];
const keys = new Set(['partnerId','storeId','token','sequence','step','mode','reason','consent']);
export const id = n => Number.isInteger(n) && n > 0 && n <= 2147483647;
const validToken = token => typeof token === 'string' && /^[a-f0-9]{32}$/.test(token);
const digest = (partnerId, token) => createHash('sha256').update(partnerId + ':' + token).digest('hex');

export function validEvent(e) {
  if (e?.consent !== true || !Object.keys(e).every(k => keys.has(k)) ||
      !validToken(e.token) || !id(e.partnerId) || !id(e.sequence) || e.sequence > 500) return false;
  if (e.step === 'gallery') return e.storeId === null && e.mode === null && e.reason === null;
  return steps.includes(e.step) && (id(e.storeId) || (e.storeId === null && ['entry','destination','address'].includes(e.step))) &&
    (e.mode === null || modes.includes(e.mode)) && (e.reason === null || reasons.includes(e.reason));
}

function serviceFor(store) {
  const a = buildOrderAvailability(store);
  if (!a.acceptingOrders) return a.status === 'hours_missing' ? 'hours_missing' : 'closed';
  return a.serviceOpen ? 'open' : a.days.some(d => d.slots.length) ? 'scheduled' : 'closed';
}

export async function collectEvent(db, e) {
  const { partnerId, storeId, sequence, step, mode, reason } = e;
  const store = storeId && await db.store.findFirst({
    where: { id: storeId, partnerId, active: true, partner: { active: true } },
    select: { active: true, acceptingOrders: true, operationsPaused: true, hours: true },
  });
  if (storeId ? !store : !await db.partner.findFirst({ where: { id: partnerId, active: true }, select: { id: true } })) return false;
  try {
    await db.storefrontEvent.create({ data: {
      partnerId, storeId, sequence, step, mode, reason,
      service: store ? serviceFor(store) : null, journey: digest(partnerId, e.token),
    } });
  } catch (error) {
    if (error.code !== 'P2002') throw error; // Retried event
  }
  return true;
}

// Analytics runs outside the order transaction. Never delay or reject an order for these writes.
export async function linkAttempt(db, input, sale, paymentMode) {
  if (input?.consent !== true || !validToken(input.token)) return;
  try {
    await db.storefrontEvent.create({ data: {
      partnerId: sale.partnerId, storeId: sale.storeId, saleId: sale.id,
      journey: digest(sale.partnerId, input.token), sequence: -sale.id,
      step: paymentMode === 'cash' ? 'cash' : 'online',
      mode: sale.delivery === 'COURIER' ? 'delivery' : 'pickup',
    } });
  } catch (error) {
    if (error.code !== 'P2002') console.warn('[funnel] attempt unavailable');
  }
}

// Called only after verification of the signed webhook. PAID always takes precedence at read time.
export async function noteOutcome(db, saleId, outcome, scope = {}) {
  if (!id(saleId)) return;
  try {
    await db.storefrontEvent.updateMany({ where: { saleId, step: 'online', ...scope }, data: { outcome } });
  } catch { console.warn('[funnel] outcome unavailable'); }
}

export function startFunnelCleanup(db) {
  const clean = () => {
    const lt = new Date(Date.now() - 62 * day);
    return Promise.all([
      db.storefrontEvent.deleteMany({ where: { createdAt: { lt } } }),
      db.storefrontStudy.deleteMany({ where: { startsAt: { lt } } }),
      // Clear only the temporary metrics. Never delete the payment's idempotency key.
      db.$executeRaw`
        UPDATE CheckoutAttempt a JOIN Sale s ON s.id = a.saleId
        SET a.nextKeyHash = NULL, a.interruptedAt = NULL, a.resumedAt = NULL, a.confirmedAt = NULL,
            a.paymentFailedAt = NULL, a.expiredAt = NULL
        WHERE a.nextKeyHash IS NOT NULL AND s.createdAt < ${lt}`,
    ]).catch(() => console.warn('[funnel] cleanup unavailable'));
  };
  void clean();
  return setInterval(clean, day).unref();
}

export function empty() {
  return {
    journeys: 0, converted: 0, active: 0, pending: 0, unavailable: 0, switched: 0, exits: 0,
    attempts: 0, cash: 0, online: 0, expired: 0, failed: 0, unknown: 0,
    steps: Object.fromEntries(steps.map(step => [step, { seen: 0, eligible: 0, exits: 0 }])),
    blocks: {},
  };
}

// Returning to the menu after a contact error is not proof of a correction.
const progressAfter = {
  contact: ['contact_done', 'review', 'submit'],
  schedule: ['schedule_done', 'review', 'submit'],
  address: ['menu', 'checkout', 'submit'],
  methods: ['method_selected', 'checkout', 'submit'],
  submit: ['submit'],
};

function addJourney(totals, events, filter, now) {
  // Attribute the business once. A change of store is not an exit at the previous store.
  const scoped = filter.storeId ? events.filter(e => e.storeId === filter.storeId) : events;
  const last = scoped.at(-1);
  if (!last) return;
  const ui = scoped.filter(e => !e.saleId).sort((a,b) => a.sequence - b.sequence);
  const service = ui.findLast(e => e.service)?.service;
  const mode = ui.findLast(e => e.mode)?.mode || last.mode;
  if ((filter.mode && mode !== filter.mode) || (filter.service && service !== filter.service)) return;
  totals.journeys++;
  let converted = false, pending = false;
  const seen = new Set(), blocks = new Map();
  for (const e of ui) {
    seen.add(e.step);
    if (e.reason) blocks.set(e.reason, e);
  }
  for (const e of scoped) {
    if (!e.saleId) continue;
    seen.add('submit');
    totals.attempts++;
    if (e.sale?.status === 'PAID') {
      converted = true;
      totals[e.step === 'cash' ? 'cash' : 'online']++;
    } else if (e.outcome === 'expired') totals.expired++;
    else if (e.outcome === 'failed' || e.sale?.status === 'CANCELED') totals.failed++;
    else {
      pending = true;
      if (!e.sale?.stripeCheckoutSessionId || now - e.createdAt > day) totals.unknown++;
    }
  }
  for (const [reason, blocked] of blocks) {
    const row = totals.blocks[reason] ??= { seen: 0, advanced: 0 };
    row.seen++;
    const next = progressAfter[blocked.step] || ['checkout','contact_done','schedule_done','review','submit'];
    if (converted || ui.some(e => e.sequence > blocked.sequence && !e.reason && next.includes(e.step))) row.advanced++;
  }
  for (const step of seen) totals.steps[step].seen++;
  if (converted) totals.converted++;
  else if (filter.storeId && events.at(-1).storeId !== filter.storeId) { totals.switched++; return; }
  else if (pending) { totals.pending++; return; }
  else if (service === 'closed' || service === 'hours_missing' || (!service && ui.at(-1)?.reason === 'service')) { totals.unavailable++; return; }
  else if (now - last.createdAt < 30 * minute) { totals.active++; return; }
  else {
    totals.exits++;
    totals.steps[ui.at(-1)?.step || 'submit'].exits++;
  }
  for (const step of seen) totals.steps[step].eligible++;
}

// Page by complete journeys so a retry never lands in a second cohort.
export async function report(db, filter, now = new Date()) {
  const { partnerId, days, storeId } = filter;
  const start = filter.studyStart || new Date(+now - day * days);
  const previous = filter.studyStart || new Date(+start - day * days);
  const current = empty(), before = empty();
  let cursor;
  for (;;) {
    const groups = await db.storefrontEvent.groupBy({
      by: ['journey'], where: { partnerId, step: { not: 'gallery' }, ...(cursor && { journey: { gt: cursor } }) },
      _min: { createdAt: true }, having: { createdAt: { _min: { gte: previous, lt: now } } },
      orderBy: { journey: 'asc' }, take: 250,
    });
    if (!groups.length) break;
    const rows = await db.storefrontEvent.findMany({
      where: { partnerId, step: { not: 'gallery' }, journey: { in: groups.map(g => g.journey) }, createdAt: { lt: now } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { journey: true, storeId: true, createdAt: true, sequence: true, step: true, mode: true,
        service: true, reason: true, outcome: true, saleId: true,
        sale: { select: { status: true, stripeCheckoutSessionId: true } } },
    });
    const byJourney = new Map();
    for (const row of rows) {
      if (!byJourney.has(row.journey)) byJourney.set(row.journey, []);
      byJourney.get(row.journey).push(row);
    }
    for (const group of groups) addJourney(group._min.createdAt >= start ? current : before, byJourney.get(group.journey) || [], filter, now);
    if (groups.length < 250) break;
    cursor = groups.at(-1).journey;
  }
  if (filter.studyStart) return current;
  const unlinked = await db.sale.count({ where: {
    partnerId, ...(storeId && { storeId }), type: 'WEB_ORDER', channel: 'WEB', status: 'PAID',
    customerData: { path: '$.source', equals: 'storefront' }, createdAt: { gte: start, lt: now },
    funnelEvents: { none: {} },
  } });
  return { start, now, current, before, unlinked };
}
