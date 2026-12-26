import { automaticAllowed } from './receptionCompatibility.js';
import { receptionStart } from './orderAvailability.js';
import { enqueuePosEffect } from './posOutbox.js';
import { queueRefund } from './orderRefunds.js';

export const receptionEnabled = () => process.env.POS_ORDER_RECEPTION_ENABLED === 'true';
export const receptionInstalled = () => receptionEnabled() || process.env.POS_ORDER_RECEPTION_DRAIN === 'true';
const fail = (message, status = 409) => { throw Object.assign(new Error(message), { status }); };
const timeoutMs = 300000;
async function clock(tx) {
  const [row] = await tx.$queryRaw`SELECT UTC_TIMESTAMP(3) AS utcNow`;
  return row.utcNow;
}

// Enrol only newly confirmed checkouts. Never infer a timeout from an old sale.
export async function beginReception(tx, sale) {
  if (!receptionEnabled()) return;
  const scheduledFor = sale.customerData?.scheduledFor || sale.customerData?.delivery?.scheduledFor;
  const store = scheduledFor && await tx.store.findUnique({ where: { id: sale.storeId }, select: { hours: true } });
  const now = await clock(tx);
  const startsAt = receptionStart(store?.hours, scheduledFor, now);
  const automatic = await automaticAllowed(tx, sale, now);
  const deadline = automatic ? new Date(+startsAt + timeoutMs) : null;
  await tx.orderReception.create({ data: { saleId: sale.id, startsAt, deadline } });
  return automatic;
}

export const receptionSelection = {
  state: true, startsAt: true, deadline: true, acceptedAt: true,
};
export function receptionView(row) {
  if (!row) return null;
  return { state: row.state, startsAt: row.startsAt, deadline: row.deadline };
}

export async function requireAcceptance(tx, saleId) {
  if (!receptionInstalled() || !tx.orderReception) return;
  const row = await tx.orderReception.findUnique({ where: { saleId }, select: { state: true, deadline: true } });
  if (row?.deadline && row.state !== 'ACCEPTED') fail('order_not_accepted');
}

async function releaseCoupons(tx, sale) {
  const usages = await tx.couponRedemption.findMany({ where: { saleId: sale.id, partnerId: sale.partnerId } });
  for (const usage of usages) {
    if (!usage.couponId) continue;
    const [coupon] = await tx.$queryRaw`SELECT id, status, usedCount, usageLimit, usageUnlimited FROM Coupon
      WHERE id = ${usage.couponId} AND partnerId = ${sale.partnerId} FOR UPDATE`;
    if (!coupon) continue;
    await tx.couponRedemption.delete({ where: { id: usage.id } });
    const usedCount = Math.max(0, Number(coupon.usedCount) - 1);
    const latest = await tx.couponRedemption.findFirst({ where: { couponId: coupon.id }, orderBy: { redeemedAt: 'desc' } });
    await tx.coupon.update({ where: { id: coupon.id }, data: {
      usedCount, usedAt: latest?.redeemedAt ?? null,
      ...(coupon.status === 'USED' && (coupon.usageUnlimited || usedCount < Number(coupon.usageLimit ?? 1))
        ? { status: 'ACTIVE' } : {}),
    } });
  }
  await tx.couponReservation.updateMany({ where: { saleId: sale.id }, data: { status: 'RELEASED' } });
}

async function cancel(tx, sale, reason, note, actor, now) {
  await tx.sale.update({ where: { id: sale.id }, data: { status: 'CANCELED' } });
  await tx.orderReception.update({ where: { saleId: sale.id }, data: {
    state: 'CANCELED', canceledAt: now, reason, note, canceledBy: actor,
  } });
  await releaseCoupons(tx, sale);
  // A Boost on the original receipt is covered by its full refund.
  if (sale.customerData?.paymentMode !== 'cash' || sale.stripeCheckoutSessionId) {
    await queueRefund(tx, sale.id, 'ORDER', sale.stripeCheckoutSessionId);
  }
  if (sale.boostMeta?.paymentMode === 'stripe_boost_checkout') {
    await queueRefund(tx, sale.id, 'BOOST', sale.boostMeta.stripeCheckoutSessionId);
  }
  await enqueuePosEffect(tx, 'ORDER_CANCELED', { saleId: sale.id }, 'order-canceled:' + sale.id);
  return { state: 'CANCELED', reason };
}

function transition(db, saleId, action, actor, session, reason, note) {
  return db.$transaction(async tx => {
    // All writers (Ready, checkout, Boost, accept, decline, sweep) lock Sale first.
    await tx.$queryRaw`SELECT id FROM Sale WHERE id = ${saleId} FOR UPDATE`;
    const sale = await tx.sale.findUnique({ where: { id: saleId }, include: { reception: true } });
    if (!sale?.reception || sale.channel !== 'WEB' ||
        (session && (sale.partnerId !== session.partnerId || sale.storeId !== session.storeId))) fail('order_not_found', 404);
    const r = sale.reception;
    const auto = action === 'timeout';
    if (sale.processed || sale.status !== 'PAID') {
      if (auto) return null;
      fail('order_unavailable');
    }
    const now = await clock(tx);
    if (r.state === 'WAITING' && r.deadline && +r.deadline <= +now) {
      // A stale client can return between checkout and expiration. Never turn
      // an unverified local acceptance into a refund, even after a restart.
      if (receptionEnabled() && await automaticAllowed(tx, sale, now)) {
        return cancel(tx, sale, 'timeout', null, 'SYSTEM', now);
      }
      await tx.orderReception.update({ where: { saleId }, data: { deadline: null } });
      if (auto) return { state: 'WAITING', deadline: null };
    }
    if (auto) return null;
    if (action === 'accept') {
      if (r.state === 'ACCEPTED') return receptionView(r);
      return receptionView(await tx.orderReception.update({ where: { saleId }, data: {
        state: 'ACCEPTED', acceptedAt: now, acceptedBy: actor,
      } }));
    }
    // A stale alert cannot reject an order already accepted on another terminal.
    if (r.state !== action) fail('order_changed');
    return cancel(tx, sale, reason, note, actor, now);
  }, { isolationLevel: 'ReadCommitted', timeout: 10000 });
}

export function decideReception(db, req) {
  const session = req.posSession;
  if (!session?.storeId || !session.partnerId) fail('pos_required', 403);
  const saleId = Number(req.params.id);
  const { action, reason, expectedState } = req.body || {};
  const note = typeof req.body?.note === 'string' ? req.body.note.trim() : '';
  if (!Number.isSafeInteger(saleId) || saleId < 1 || !['accept', 'reject'].includes(action)) fail('invalid_decision', 400);
  if (action === 'reject' && (!['kitchen', 'delivery', 'other'].includes(reason) ||
      !['WAITING', 'ACCEPTED'].includes(expectedState) || (reason === 'other' && !note) || note.length > 400)) {
    fail('reason_required', 400);
  }
  const actor = req.posDevice?.name || session.deviceId || 'POS web';
  return transition(db, saleId, action === 'accept' ? 'accept' : expectedState, actor, session, reason, note || null);
}

export async function expireReceptions(db, invalidate) {
  const rows = await db.orderReception.findMany({
    where: { state: 'WAITING', deadline: { lte: await clock(db) } }, orderBy: { deadline: 'asc' }, take: 100,
  });
  for (const { saleId } of rows) {
    try {
      if (await transition(db, saleId, 'timeout')) invalidate?.();
    } catch (e) { console.error('[reception.timeout]', saleId, e.code || e.name); }
  }
}

export function refundStatus(refunds) {
  if (!refunds?.length) return 'NONE';
  if (refunds.some(r => r.state === 'REVIEW')) return 'REVIEW';
  return refunds.every(r => r.state === 'SUCCEEDED') ? 'SUCCEEDED' : 'PENDING';
}
