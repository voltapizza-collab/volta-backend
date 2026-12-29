import { savedRewardTitle } from './incentiveVariants.js';
import { createHash } from "node:crypto";
import { retrieveCheckoutSession, expireOrderSession } from "./stripe.js";
import { releaseCouponReservation } from "./couponReservations.js";

const digest = value => createHash("sha256").update(value).digest("hex");
function fail(message, status = 409) {
  throw Object.assign(new Error(message), { status });
}

const successor = key => digest("next:" + key);
export const successorHash = context => checkoutKeyHash({ ...context, attemptKey: successor(context.attemptKey) });

export function checkoutKeyHash({ partnerId, storeId, attemptKey }) {
  if (typeof attemptKey !== "string" || !/^[a-f0-9]{64}$/.test(attemptKey)) fail("invalid_checkout_key", 400);
  return digest(JSON.stringify(["checkout", partnerId, storeId, attemptKey]));
}

// Compare the revalidated quote, ignoring presentation and counters on the coupon.
export function checkoutQuoteHash({ lines, delivery, scheduledFor, currency, amountCents, paymentMethod, phone }) {
  const quote = {
    // Prices and discount eligibility have already been recalculated. Ranking
    // and remaining usage counters can change while the customer is at Stripe.
    lines: lines.map(({ coupon, trendingPricing, directDiscount, sizeDescription, ...line }) => ({
      ...line,
      ...(Array.isArray(line.promoItems) && {
        promoItems: line.promoItems.map(({ sizeDescription: detail, ...item }) => item),
      }),
      discountId: directDiscount?.id ?? null, clearance: Boolean(directDiscount?.isClearance),
    })),
    method: delivery.method, address: delivery.address, complement: delivery.addressLine2,
    fee: delivery.deliveryFee, manualReview: delivery.manualReviewRequired,
    scheduledFor, currency, amountCents, paymentMethod, phone,
  };
  return digest(JSON.stringify(quote, (_, v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v));
}

export async function findCheckoutAttempt(db, context) {
  const keyHash = checkoutKeyHash(context);
  const attempt = await db.checkoutAttempt.findUnique({ where: { keyHash }, select: { sale: true, saleId: true, quoteHash: true, failed: true } });
  if (attempt) {
    const { sale } = attempt;
    if (sale.partnerId !== context.partnerId || sale.storeId !== context.storeId ||
        sale.type !== "WEB_ORDER" || sale.channel !== "WEB" || sale.customerData?.source !== "storefront") {
      fail("payment_context_mismatch");
    }
  }
  return attempt;
}

function checkStripeSession(s, sale) {
  const m = s?.metadata;
  if (!s?.id || s.id !== sale.stripeCheckoutSessionId || m?.purpose !== "order_checkout" ||
      String(m.saleId) !== String(sale.id) || String(m.partnerId) !== String(sale.partnerId) ||
      String(m.storeId) !== String(sale.storeId) || s.amount_total !== Math.round(Number(sale.total) * 100) ||
      String(s.currency).toUpperCase() !== sale.currency) fail("payment_session_mismatch");
  return s;
}

// The browser shortcut expires independently of the SMS link. Replaying a
// confirmation must not extend it, including for advance orders.
export function confirmedTracking(sale) {
  const rewardTitle = savedRewardTitle(sale);
  const confirmed = new Date(sale.stripeConfirmedAt || sale.createdAt).getTime();
  const scheduled = Date.parse(sale.customerData?.scheduledFor) || 0;
  return {
    orderCode: sale.code,
    ...(rewardTitle && { rewardTitle }),
    saleId: sale.id,
    trackingUntil: Math.max(confirmed, scheduled) + 86400000,
  };
}

// Reading never confirms an order. Only an explicit change may invalidate an open URL.
async function inspect(attempt, close = false) {
  const { sale } = attempt;
  if (sale.status === "CANCELED") return { status: "CANCELED", orderCode: sale.code };
  if (sale.status === "PAID" && sale.customerData.paymentMode === "cash") {
    return { status: "CASH", ...confirmedTracking(sale) };
  }
  if (!sale.stripeCheckoutSessionId) return { status: attempt.failed ? "EXPIRED" : "PENDING" };
  const lookup = async () => checkStripeSession(
    await retrieveCheckoutSession(sale.stripeCheckoutSessionId, { expandPayment: true }), sale
  );
  let session = await lookup();
  // Expiration can clear last_payment_error. Keep only the verified yes/no signal.
  const failedBeforeClose = session.payment_status === "unpaid" && session.status === "open" &&
    session.payment_intent?.status === "requires_payment_method" && !!session.payment_intent.last_payment_error;
  // A stale failure must never allow replacing a payment that is now in progress.
  const settling = s => ["processing", "requires_capture", "succeeded"].includes(s.payment_intent?.status);
  if (session.payment_status !== "paid" && settling(session)) return { status: "PENDING" };
  if (close && sale.status === "AWAITING_PAYMENT" && session.status === "open" && session.payment_status === "unpaid") {
    // Stripe atomically refuses expiration when confirmation wins the race.
    try { await expireOrderSession(session.id); } catch { /* Re-read even on timeout or conflict. */ }
    session = await lookup();
  }
  if (session.payment_status === "paid") return { status: "PAID", sessionId: session.id };
  if (sale.status !== "AWAITING_PAYMENT" || session.payment_status !== "unpaid" || settling(session)) return { status: "PENDING" };
  // Only surface a generic signal. Neither the intent nor the bank/risk details leave this service.
  const intent = session.payment_intent;
  const failed = intent?.last_payment_error &&
    (intent.status === "requires_payment_method" || (intent.status === "canceled" && session.status === "expired"));
  const failure = failed || (failedBeforeClose && session.status === "expired") ? { paymentFailed: true } : {};
  if (session.status === "expired") return { status: "EXPIRED", session, ...failure };
  if (session.status === "open" && session.url) {
    return { status: "OPEN", session, paymentMethod: sale.customerData.paymentMethod, ...failure };
  }
  return { status: "PENDING" };
}

export async function resumeCheckout(attempt, quoteHash) {
  if (attempt.quoteHash !== quoteHash) fail("checkout_quote_changed");
  const { status, session } = await inspect(attempt);
  if (status !== "OPEN") fail("checkout_recheck");
  return { ok: true, sessionId: session.id, url: session.url, resumed: true };
}

export async function resolveCheckout(db, context, close = false, onSignal) {
  const attempt = await findCheckoutAttempt(db, context);
  // A concurrent first POST can still commit. Retry only with the same unique key.
  if (!attempt) return { status: "UNSTARTED" };
  const { session, ...result } = await inspect(attempt, close);
  if (result.status === "EXPIRED") {
    if (session && close) {
      await releaseCouponReservation(db, session);
    }
    // All tabs derive the same successor even if both observed expiry at once.
    result.nextKey = successor(context.attemptKey);
  }
  if (session && (result.paymentFailed || result.status === "EXPIRED")) {
    const signal = result.status === "EXPIRED" ? (result.paymentFailed ? "failedExpired" : "expired") : "failed";
    onSignal?.(attempt.saleId, session.id, signal);
  }
  return result;
}
