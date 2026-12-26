import * as stripe from './stripe.js';

// Persist the obligation in the same transaction as the cancellation, even
// when Stripe is unavailable. Each checkout can be refunded only once.
export async function queueRefund(tx, saleId, source, checkoutId) {
  const id = checkoutId || 'missing-' + source + '-' + saleId;
  const row = await tx.orderRefund.upsert({ where: { checkoutId: id }, update: {},
    create: { saleId, source, checkoutId: id, nextAttemptAt: checkoutId ? new Date() : null,
      ...(checkoutId ? {} : { state: 'REVIEW', error: 'missing_checkout' }) } });
  if (row.saleId !== saleId) throw new Error('refund_scope_mismatch');
}

const review = error => ({ state: 'REVIEW', error, nextAttemptAt: null });
async function settle(job, gateway) {
  const sale = job.reception.sale;
  if (sale.status !== 'CANCELED') return review('order_not_canceled');
  const checkout = await gateway.retrieveCheckoutSession(job.checkoutId);
  const meta = checkout.metadata || {};
  const purpose = job.source === 'ORDER' ? 'order_checkout' : 'boost_checkout';
  const intent = checkout.payment_intent;
  if (checkout.id !== job.checkoutId || checkout.payment_status !== 'paid' ||
      typeof intent !== 'string' || !intent || meta.purpose !== purpose || Number(meta.saleId) !== sale.id ||
      (job.source === 'ORDER' && (Number(meta.partnerId) !== sale.partnerId || Number(meta.storeId) !== sale.storeId ||
       (sale.stripePaymentIntentId && sale.stripePaymentIntentId !== intent))) ||
      checkout.currency?.toUpperCase() !== sale.currency.toUpperCase()) return review('checkout_mismatch');

  let refund;
  if (job.refundId) {
    refund = await gateway.readOrderRefund(job.refundId);
  } else {
    // Includes an external refund or the result of a previous lost response.
    const previous = await gateway.listOrderRefunds(intent);
    const live = previous.data.filter(r => !['failed','canceled'].includes(r.status));
    if (previous.has_more || live.length > 1 || (live.length && live[0].amount !== checkout.amount_total))
      return review('partial_refund');
    if (!live.length && previous.data.length) return review('previous_refund_failed');
    refund = live[0] || await gateway.refundOrderCharge(intent, job.id);
  }
  if (!refund?.id || refund.payment_intent !== intent || refund.amount !== checkout.amount_total ||
      refund.currency !== checkout.currency) return review('refund_mismatch');
  const details = { refundId: refund.id, amountMinor: refund.amount, currency: refund.currency };
  if (refund.status === 'succeeded') return { ...details, state: 'SUCCEEDED', nextAttemptAt: null, error: null };
  if (refund.status !== 'pending') return { ...details, ...review('refund_requires_review') };
  return { ...details, state: 'PENDING', nextAttemptAt: new Date(Date.now() + 300000), error: null };
}

export async function processOrderRefunds(db, gateway = stripe) {
  const jobs = await db.orderRefund.findMany({
    where: { state: { in: ['QUEUED', 'PENDING'] }, nextAttemptAt: { lte: new Date() } },
    orderBy: { nextAttemptAt: 'asc' }, take: 20,
    include: { reception: { select: { sale: { select: { id: true, storeId: true, partnerId: true,
      status: true, currency: true, stripePaymentIntentId: true } } } } },
  });
  for (const job of jobs) {
    const where = { id: job.id, state: job.state, attempts: job.attempts };
    const claim = await db.orderRefund.updateMany({ where, data: {
      attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 120000),
    } });
    if (!claim.count) continue;
    let data;
    try { data = await settle(job, gateway); }
    catch (e) {
      const permanent = e.statusCode >= 400 && e.statusCode < 500 && ![409,429].includes(e.statusCode);
      data = permanent || (job.attempts >= 10 && !job.refundId) ? review('provider_error') :
        { error: 'retrying', nextAttemptAt: new Date(Date.now() + Math.min(900000, 5000 * 2 ** job.attempts)) };
    }
    await db.orderRefund.updateMany({ where: { ...where, attempts: job.attempts + 1 }, data });
  }
}

// Re-read even a previously successful refund if Stripe reports a reversal.
// Never use webhook amounts or untrusted metadata to issue a charge or refund.
export async function reconcileRefundEvent(db, refund) {
  if (!refund?.id) return;
  await db.orderRefund.updateMany({ where: { refundId: refund.id }, data: {
    state: 'PENDING', nextAttemptAt: new Date(), attempts: { increment: 1 },
  } });
}
