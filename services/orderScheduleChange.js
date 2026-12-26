import { requireAcceptance } from './orderReception.js';
import { randomUUID } from 'node:crypto';
import { validateOrderSchedule, orderTimeZone } from './orderAvailability.js';

const fail = (message, status = 409) => { throw Object.assign(new Error(message), { status }); };
const validCode = code => /^WEB-[A-F0-9]{32}$/i.test(code);
const confirmed = sale => sale?.channel === 'WEB' && sale.status === 'PAID' && validCode(sale.code);

export function scheduleChangeView(sale, data, now = Date.now()) {
  const request = data.scheduleChange;
  if (!confirmed(sale) || !request?.id) return null;
  let state = request.state;
  if (state === 'pending') {
    if (sale.processed) state = 'closed';
    else if (!(Date.parse(request.requestedFor) > now)) state = 'expired';
  }
  return { id: request.id, requestedFor: request.requestedFor, state, timeZone: orderTimeZone() };
}

// Read the latest JSON after acquiring the lock. Chat, kitchen decisions and
// Ready must never undo each other when two screens act on the same sale.
export async function lockedSale(tx, id) {
  await tx.$queryRaw`SELECT id FROM Sale WHERE id = ${id} FOR UPDATE`;
  return tx.sale.findUnique({ where: { id }, select: {
    id: true, code: true, channel: true, storeId: true, partnerId: true,
    status: true, processed: true, customerData: true,
  } });
}

function details(sale) {
  const value = typeof sale.customerData === 'string' ? JSON.parse(sale.customerData) : sale.customerData;
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export const writeChat = (prisma, id, modify) => prisma.$transaction(async tx => {
  const sale = await lockedSale(tx, id);
  if (!sale || sale.status === 'CANCELED') fail('order_not_found', 404);
  const customerData = modify(details(sale));
  await tx.sale.update({ where: { id }, data: { customerData } });
  return customerData;
});

async function validateSlot(tx, sale, requestedFor) {
  await tx.$queryRaw`SELECT id FROM Store WHERE id = ${sale.storeId} FOR UPDATE`;
  const store = await tx.store.findUnique({ where: { id: sale.storeId }, include: { hours: true } });
  if (!store || store.partnerId !== sale.partnerId) fail('store_closed');
  validateOrderSchedule(store, requestedFor);
}

function currentTime(data) {
  const time = Date.parse(data.scheduledFor || data.delivery?.scheduledFor);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

async function save(tx, sale, data) {
  // All payment, product and Boost fields remain untouched.
  await tx.sale.update({ where: { id: sale.id }, data: { customerData: data } });
  return scheduleChangeView(sale, data);
}

export async function requestSchedule(prisma, code, body) {
  if (!validCode(code)) fail('order_not_found', 404);
  const { requestedFor, previous } = body || {};
  if (typeof requestedFor !== 'string' || !Number.isFinite(Date.parse(requestedFor))) fail('schedule_invalid', 400);
  const target = new Date(requestedFor).toISOString();
  const match = await prisma.sale.findUnique({ where: { code }, select: { id: true } });
  if (!match) fail('order_not_found', 404);
  return prisma.$transaction(async tx => {
    const sale = await lockedSale(tx, match.id);
    if (!confirmed(sale) || sale.code !== code) fail('order_not_found', 404);
    if (sale.processed) fail('order_ready');
    const data = details(sale);
    const pending = scheduleChangeView(sale, data);
    if (pending?.state === 'pending') {
      if (pending.requestedFor === target) return pending;
      fail('already_requested');
    }
    if (previous !== currentTime(data) || target === previous) fail('schedule_changed');
    await validateSlot(tx, sale, target);
    data.scheduleChange = { id: randomUUID(), state: 'pending', requestedFor: target, createdAt: new Date().toISOString() };
    return save(tx, sale, data);
  }, { isolationLevel: "ReadCommitted" });
}

export async function decideSchedule(prisma, session, id, body) {
  if (!session?.storeId || !session.partnerId) fail('pos_required', 403);
  const { requestId, decision } = body || {};
  if (!Number.isSafeInteger(id) || id < 1 || !requestId || !['accept', 'reject'].includes(decision)) fail('invalid_decision', 400);
  return prisma.$transaction(async tx => {
    const sale = await lockedSale(tx, id);
    if (!confirmed(sale) || sale.partnerId !== session.partnerId || sale.storeId !== session.storeId) fail('order_not_found', 404);
    if (sale.processed) fail('order_ready');
    const data = details(sale);
    await requireAcceptance(tx, id);
    const change = scheduleChangeView(sale, data);
    if (change?.id !== requestId || change.state !== 'pending') fail('request_unavailable');
    const accept = decision === 'accept';
    if (accept) {
      await validateSlot(tx, sale, change.requestedFor);
      data.scheduledFor = change.requestedFor;
      if (data.delivery?.scheduledFor) data.delivery.scheduledFor = change.requestedFor;
    }
    data.scheduleChange.state = accept ? 'accepted' : 'rejected';
    data.scheduleChange.decidedAt = new Date().toISOString();
    return save(tx, sale, data);
  }, { isolationLevel: "ReadCommitted" });
}

export function changeError(res, error) {
  if ([400, 403, 404, 409].includes(error.status)) return res.status(error.status).json({ error: error.message });
  console.error('[order.schedule]', error.code || error.name);
  return res.status(500).json({ error: 'schedule_unavailable' });
}
