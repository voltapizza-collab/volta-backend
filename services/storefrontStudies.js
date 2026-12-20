import { recoveryReport } from './checkoutRecoveryMetrics.js';
import { DEMO_PARTNER_SLUG } from './backofficeDemoSession.js';
import { day, empty, id, modes, reasons, steps, report } from './storefrontFunnel.js';

export const zone = process.env.TIMEZONE || 'Europe/Madrid';
export const durations = [1, 7, 14, 30];
const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, dateStyle: 'short' });
export const localDay = date => calendar.format(date);
export function validDay(value) {
  return typeof value === 'string' && /^20\d\d-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

// Find the first instant of a local date, including days with a UTC offset change.
export function midnight(date) {
  let lo = Date.parse(date) - day, hi = lo + 2 * day;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (localDay(mid) < date) lo = mid;
    else hi = mid;
  }
  return new Date(hi);
}

const actions = [...steps, 'return_product', 'return_cart', 'return_contact'];
// Only anonymous counters encode pickup provenance in the existing mode key.
// Legacy 'pickup' has no known origin. Orders, Stripe and MET-01 keep their two modes.
const pickupOrigins = new Map([['pickup_auto','automatic'], ['pickup_user','chosen']]);
const switches = new Map([
  ['from_auto_pickup','delivery'], ['from_chosen_pickup','delivery'],
  ['from_pickup','delivery'], ['from_delivery','pickup'],
]);
// Only counters without a blocking reason use this part of the existing
// aggregate key. A single menu opening or switch increments just one row.
const options = new Set(['both', 'single', 'catalog', 'unknown']);
const selectorActions = new Set(['selector_open', 'selector_same', 'selector_cancel']);
const selectorContexts = new Set([...options].flatMap(option => ['menu_' + option, 'cart_' + option]));

// Context belongs to the existing daily counter. No new event for opening
// a product, adding it or confirming a time, and no product or slot identifiers.
const cartContexts = new Map([
  ['cart', ['minimum_notice']],
  ['product', ['suggestion']], ['added', ['suggestion']],
  ['schedule', ['cart_first','cart_edit']], ['schedule_done', ['cart_first','cart_edit']],
  ['minimum_offer', [null]], ['minimum_met', [null, 'suggestion']],
  ['schedule_cancel', ['cart_first','cart_edit']], ['schedule_invalid', ['cart_first','cart_edit']],
  ['schedule_remove', ['cart_edit']],
]);
const cartCounter = (step, reason) => cartContexts.get(step)?.includes(reason);

function publicCounter({ _sum, ...row }) {
  const result = { ...row, total:_sum.total };
  if (pickupOrigins.has(row.mode)) {
    result.mode = 'pickup';
    result.pickupOrigin = pickupOrigins.get(row.mode);
  }
  if (cartCounter(row.step, row.reason || null)) {
    result.cartContext = row.reason || 'minimum';
    result.reason = row.step === 'cart' ? 'minimum' : '';
  } else if (row.step === 'menu' && row.mode === 'pickup_auto' && options.has(row.reason)) {
    result.serviceOptions = row.reason;
    result.reason = '';
  } else if ((selectorActions.has(row.step) || switches.has(row.step)) && selectorContexts.has(row.reason)) {
    [result.selectorSource, result.serviceOptions] = row.reason.split('_');
    result.reason = '';
  }
  return result;
}

const fields = ['studyId','partnerId','storeId','mode','step','reason'];
export function validCount(e) {
  if (!e || Object.keys(e).length !== fields.length || !fields.every(k => Object.hasOwn(e,k)) ||
      !id(e.studyId) || !id(e.partnerId)) return false;
  if (cartCounter(e.step, e.reason)) {
    return id(e.storeId) && (modes.includes(e.mode) || pickupOrigins.has(e.mode));
  }
  if (selectorActions.has(e.step)) {
    return id(e.storeId) && (modes.includes(e.mode) || pickupOrigins.has(e.mode)) && selectorContexts.has(e.reason);
  }
  if (e.step === 'menu' && options.has(e.reason)) return id(e.storeId) && e.mode === 'pickup_auto';
  if (switches.has(e.step)) {
    return id(e.storeId) && (e.reason === null || selectorContexts.has(e.reason)) &&
      (switches.get(e.step) === 'delivery' ? e.mode === 'delivery' : pickupOrigins.has(e.mode));
  }
  return actions.includes(e.step) &&
    (id(e.storeId) || (e.storeId === null && ['entry','destination','address'].includes(e.step))) &&
    (e.mode === null || modes.includes(e.mode) || pickupOrigins.has(e.mode)) && (e.reason === null || reasons.includes(e.reason));
}

export function running(now) {
  return { activeSlot:1, stoppedAt:null, startsAt:{lte:now}, endsAt:{gt:now} };
}

export async function begin(db, days) {
  try {
    return await db.$transaction(async tx => {
      const startsAt = new Date();
      await tx.storefrontStudy.updateMany({
        where:{ activeSlot:1, endsAt:{lte:startsAt} }, data:{activeSlot:null},
      });
      const study = await tx.storefrontStudy.create({
        data:{ activeSlot:1, startsAt, endsAt:new Date(+startsAt + days*day) },
      });
      return { status:201, study };
    }, { isolationLevel:'ReadCommitted' });
  } catch (error) {
    if (error.code === 'P2002' || error.code === 'P2034') return { status:409 };
    throw error;
  }
}

// Counters only. No event log, visitor keys, order IDs, timestamps or request bodies.
export async function count(db, { studyId, partnerId, storeId, mode, step, reason }) {
  return db.$transaction(async tx => {
    // Lock through the increment so a manual stop cannot race a late hit.
    const [study] = await tx.$queryRaw`
      SELECT id, startsAt, endsAt FROM StorefrontStudy
      WHERE id = ${studyId} AND activeSlot = 1 AND stoppedAt IS NULL FOR SHARE`;
    const now = new Date();
    if (!study || study.startsAt > now || study.endsAt <= now) return false;
    const owner = await tx.partner.findFirst({
      where: { id:partnerId, active:true, slug:{not:DEMO_PARTNER_SLUG}, ...(storeId && { stores:{ some:{ id:storeId, active:true } } }) },
      select:{ id:true },
    });
    if (!owner) return false;
    await tx.$executeRaw`
      INSERT INTO StorefrontCount (studyId, partnerId, localDay, storeScope, mode, step, reason, total)
      VALUES (${studyId}, ${partnerId}, ${localDay(now)}, ${storeId ?? 0}, ${mode || ''}, ${step}, ${reason || ''}, 1)
      ON DUPLICATE KEY UPDATE total = total + 1`;
    return true;
  });
}

export async function summary(db, study, { from, to, mode, partnerId, storeId }, now = new Date()) {
  const end = study.stoppedAt || study.endsAt;
  const last = new Date(Math.min(+now, +end));
  const firstDay = localDay(study.startsAt), lastDay = localDay(last);
  from ??= firstDay;
  to ??= lastDay;
  if (!validDay(from) || !validDay(to) || from < firstDay || to > lastDay || from > to) return null;
  if (storeId && !partnerId) return null;
  const start = new Date(Math.max(+study.startsAt, +midnight(from)));
  const tomorrow = new Date(Date.parse(to) + day).toISOString().slice(0, 10);
  const cutoff = new Date(Math.min(+last, +midnight(tomorrow)));
  const daily = await db.storefrontCount.groupBy({
    by: ['localDay','mode','step','reason'],
    where: { studyId:study.id, ...(partnerId && {partnerId}), localDay:{ gte:from, lte:to },
      ...(mode && {mode:mode === 'pickup' ? {in:['pickup', ...pickupOrigins.keys()]} : mode}), ...(storeId && {storeScope:storeId}) },
    _sum: { total:true }, orderBy:{ localDay:'asc' },
  });
  // Independent operational total. Never join actions with orders.
  const orders = await db.sale.count({where:{
    channel:'WEB', type:'WEB_ORDER', status:'PAID',
    customerData:{path:'$.source',equals:'storefront'}, createdAt:{gte:start,lt:cutoff},
    partner:{slug:{not:DEMO_PARTNER_SLUG}}, ...(partnerId && {partnerId}), ...(storeId && {storeId}),
    ...(mode && {delivery:mode === 'pickup' ? 'PICKUP' : 'COURIER'}),
  }});
  // MET-01 remains independent. Show only consented journeys started in this window.
  // Select eligible businesses first, then combine only their summaries. Never
  // group by visitor across businesses or fetch identifiable journey data here.
  const scopes = partnerId ? [{partnerId}] : await db.storefrontEvent.groupBy({
    by:['partnerId'],
    where:{createdAt:{gte:start,lt:cutoff},partner:{slug:{not:DEMO_PARTNER_SLUG}}},
  });
  const consented = empty();
  for (const scope of scopes) {
    const row = await report(db, {partnerId:scope.partnerId,studyStart:start,storeId,mode},cutoff);
    for (const key of Object.keys(consented)) {
      if (typeof consented[key] === 'number') consented[key] += row[key];
    }
    for (const key of ['steps','blocks']) {
      for (const [name,metrics] of Object.entries(row[key])) {
        const target = consented[key][name] ??= {};
        for (const [field,n] of Object.entries(metrics)) target[field] = (target[field] || 0) + n;
      }
    }
  }
  let recovery = null;
  try {
    recovery = await recoveryReport(db, { studyStart: study.startsAt, start, cutoff, last, partnerId, storeId, mode });
  } catch {
    // Preserve the rest of the report during a rolling upgrade. Missing isn't zero.
    console.warn("[studies] payment recovery unavailable");
  }
  return { firstDay, lastDay, from, to, start, cutoff, zone, steps, consented, orders, recovery,
    daily:daily.map(publicCounter) };
}
