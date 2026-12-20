import { Prisma } from "@prisma/client";
import { DEMO_PARTNER_SLUG } from "./backofficeDemoSession.js";
import { day } from "./storefrontFunnel.js";
import { successorHash } from "./checkoutRecovery.js";

// These writes never participate in a sale or a Stripe transaction. They only
// describe payment states. Never join these records to visits or study counters.
async function optional(write) {
  try { await write(); }
  catch { console.warn("[checkout] recovery measurement unavailable"); }
}

export function acceptsRecoveryMeasurement(req) {
  return req.body?.measureRecovery === true && req.get("Sec-GPC") !== "1" && req.get("DNT") !== "1";
}

export function registerAttempt(db, sale, context) {
  const next = successorHash(context);
  // A standalone cash order cannot be a Stripe recovery.
  const prior = sale.customerData?.paymentMode === "cash"
    ? Prisma.sql`JOIN CheckoutAttempt prev ON prev.nextKeyHash = a.keyHash`
    : Prisma.empty;
  return optional(() => db.$executeRaw`
    UPDATE CheckoutAttempt a
    ${prior}
    JOIN StorefrontStudy study ON study.activeSlot = 1 AND study.stoppedAt IS NULL
    JOIN Partner p ON p.id = ${sale.partnerId} AND p.active = 1 AND p.slug <> ${DEMO_PARTNER_SLUG}
    JOIN Store b ON b.id = ${sale.storeId} AND b.partnerId = p.id AND b.active = 1
    SET a.nextKeyHash = ${next}
    WHERE a.saleId = ${sale.id} AND a.nextKeyHash IS NULL
      AND study.startsAt <= ${sale.createdAt} AND study.endsAt > UTC_TIMESTAMP(3)`);
}

export function paymentSignal(db, saleId, sessionId, signal) {
  if (!Number.isSafeInteger(saleId) || !sessionId) return;
  if (signal === "exclude") {
    return optional(() => db.checkoutAttempt.updateMany({
      where: { saleId }, data: { nextKeyHash: null, interruptedAt: null, resumedAt: null, confirmedAt: null, paymentFailedAt: null, expiredAt: null },
    }));
  }
  const time = new Date();
  const interruption = Prisma.sql`a.interruptedAt = COALESCE(a.interruptedAt, ${time})`;
  const failure = Prisma.sql`a.paymentFailedAt = COALESCE(a.paymentFailedAt, ${time})`;
  const expiry = Prisma.sql`a.expiredAt = COALESCE(a.expiredAt, ${time})`;
  const updates = {
    resume: Prisma.sql`${interruption}, a.resumedAt = COALESCE(a.resumedAt, ${time})`,
    interrupted: interruption,
    expired: Prisma.sql`${interruption}, ${expiry}`,
    failed: Prisma.sql`${interruption}, ${failure}`,
    failedExpired: Prisma.sql`${interruption}, ${failure}, ${expiry}`,
    paid: Prisma.sql`a.confirmedAt = COALESCE(a.confirmedAt, ${time})`,
  };
  if (!Object.hasOwn(updates, signal)) return;
  return optional(() => db.$executeRaw`
    UPDATE CheckoutAttempt a JOIN Sale s ON s.id = a.saleId
    JOIN StorefrontStudy study ON study.activeSlot = 1 AND study.stoppedAt IS NULL
    SET ${updates[signal]}
    WHERE a.saleId = ${saleId} AND s.stripeCheckoutSessionId = ${sessionId} AND a.nextKeyHash IS NOT NULL
      AND s.createdAt >= study.startsAt AND study.endsAt > ${time}
      AND s.status = ${signal === "paid" ? "PAID" : "AWAITING_PAYMENT"}`);
}

// Only the method requested at checkout is known. Never infer it from today's
// availability, a paymentMode fallback, a bank error or a customer's identity.
function requestedMethod(row) {
  if (!row.stripe && row.cash && row.paid) return "cash";
  return ["card", "klarna"].includes(row.requestedMethod) ? row.requestedMethod : "unknown";
}

// Attribute to the first interrupted attempt, even if a later attempt changed
// delivery mode or crossed midnight. Walk the whole study before filtering.
export function summarizeRecoveries(rows, { start, cutoff, observedUntil, mode }) {
  const bySale = new Map(rows.map(row => [row.id, row]));
  const used = new Set();
  const paths = new Map();
  const retries = {
    retried: 0, stripeRetries: 0, newSessions: 0, same: 0, changed: 0, unknown: 0,
    recoveredAfterChange: 0, resumedUnconfirmed: 0,
    failureObserved: 0, recoveredAfterFailure: 0, expired: 0, unknownCause: 0,
  };
  const result = {
    windowHours: 24, observedUntil, interrupted: 0, resumed: 0, sameSession: 0,
    newSession: 0, cash: 0, mature: 0, matureStripe: 0, unresolved: 0,
  };
  for (const root of rows) {
    if (used.has(root.id) || !root.stripe || !root.interruptedAt) continue;
    const at = +root.interruptedAt;
    if (at >= +cutoff || at >= +observedUntil) continue;
    const deadline = at + day;
    const limit = Math.min(deadline, +observedUntil);
    const inWindow = time => time != null && +time >= at && +time < limit;
    const from = requestedMethod(root);
    const methods = new Set([from]);
    let to = from, newSessions = 0, failure = false, expired = false;
    let current = root, resumedSessions = 0, outcome = null;
    while (current && !used.has(current.id) && current.createdAt < limit &&
           current.partnerId === root.partnerId && current.storeId === root.storeId) {
      used.add(current.id);
      if (current.stripe) {
        if (inWindow(current.resumedAt)) resumedSessions++;
        if (inWindow(current.paymentFailedAt)) failure = true;
        if (inWindow(current.expiredAt)) expired = true;
        if (current !== root) newSessions++;
      }
      // A failed session creation is a link, never a payment attempt.
      if (current.stripe || (current.cash && current.paid)) {
        to = requestedMethod(current);
        methods.add(to);
      }
      if (current.paid) {
        if (current.stripe && inWindow(current.confirmedAt) && +current.confirmedAt >= +current.createdAt) {
          outcome = current === root ? "sameSession" : "newSession";
        } else if (current.cash && !current.stripe && +current.createdAt >= at) outcome = "cash";
        break;
      }
      const next = bySale.get(current.nextId);
      if (!next || +next.createdAt < at || +next.createdAt < +current.createdAt) break;
      current = next;
    }
    if (at < +start || (mode && root.delivery !== (mode === "pickup" ? "PICKUP" : "COURIER"))) continue;
    result.interrupted++;
    // Each new linked session and its first accepted resume are distinct
    // actions. Repeated resumes on the same session have a single timestamp.
    const resumed = resumedSessions > 0;
    retries.stripeRetries += resumedSessions + newSessions;
    if (resumed) result.resumed++;
    if (outcome) result[outcome]++;
    const mature = deadline <= +observedUntil;
    const stripe = outcome === "sameSession" || outcome === "newSession";
    if (failure) {
      retries.failureObserved++;
      if (stripe) retries.recoveredAfterFailure++;
    } else retries.unknownCause++;
    if (expired) retries.expired++;
    if (resumed && mature && !outcome) retries.resumedUnconfirmed++;
    if (resumed || newSessions || outcome === "cash") {
      retries.retried++;
      retries.newSessions += newSessions;
      // A → B → A is one purchase with a change, even if it ended back at A.
      const incompleteMethods = methods.delete("unknown");
      const kind = methods.size > 1 ? "changed" : incompleteMethods ? "unknown" : "same";
      retries[kind]++;
      if (kind === "changed" && stripe) retries.recoveredAfterChange++;
      const key = [from, to, kind].join(":");
      const path = paths.get(key) || { from, to, kind, purchases: 0, stripe: 0, cash: 0, unresolved: 0, pending: 0 };
      path.purchases++;
      path[stripe ? "stripe" : outcome === "cash" ? "cash" : mature ? "unresolved" : "pending"]++;
      paths.set(key, path);
    }
    if (mature) {
      result.mature++;
      if (stripe) result.matureStripe++;
      if (!outcome) result.unresolved++;
    }
  }
  return { ...result, retries: { ...retries, paths: [...paths.values()] }, stripe: result.sameSession + result.newSession,
    incomplete: result.interrupted - result.mature,
    rate: result.mature ? Math.round(1000 * result.matureStripe / result.mature) / 10 : null };
}

export async function recoveryReport(db, { studyStart, start, cutoff, last, partnerId, storeId, mode }) {
  const observedUntil = new Date(Math.min(+last, +cutoff + day));
  // One bounded query. No Stripe requests, contact fields, session IDs or keys
  // are sent to the report. Link only the exact P0 successor in this store.
  const rows = await db.$queryRaw`
    SELECT s.id, s.partnerId, s.storeId, s.delivery, s.createdAt, a.interruptedAt, a.resumedAt,
      a.confirmedAt, a.paymentFailedAt, a.expiredAt,
      JSON_UNQUOTE(JSON_EXTRACT(s.customerData, '$.paymentMethod')) AS requestedMethod,
      n.saleId AS nextId, s.status = 'PAID' AS paid,
      s.stripeCheckoutSessionId IS NOT NULL AS stripe,
      JSON_UNQUOTE(JSON_EXTRACT(s.customerData, '$.paymentMode')) = 'cash' AS cash
    FROM Sale s JOIN CheckoutAttempt a ON a.saleId = s.id
    JOIN Partner p ON p.id = s.partnerId
    LEFT JOIN CheckoutAttempt n ON n.keyHash = a.nextKeyHash
    WHERE s.createdAt >= ${studyStart} AND s.createdAt < ${observedUntil}
      AND a.nextKeyHash IS NOT NULL AND s.channel = 'WEB' AND s.type = 'WEB_ORDER'
      AND JSON_UNQUOTE(JSON_EXTRACT(s.customerData, '$.source')) = 'storefront'
      AND p.slug <> ${DEMO_PARTNER_SLUG}
      ${partnerId ? Prisma.sql`AND s.partnerId = ${partnerId}` : Prisma.empty}
      ${storeId ? Prisma.sql`AND s.storeId = ${storeId}` : Prisma.empty}
    ORDER BY s.createdAt, s.id`;
  return summarizeRecoveries(rows, { start, cutoff, observedUntil, mode });
}
