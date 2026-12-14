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
      where: { saleId }, data: { nextKeyHash: null, interruptedAt: null, resumedAt: null, confirmedAt: null },
    }));
  }
  const time = new Date();
  const updates = {
    resume: Prisma.sql`a.interruptedAt = COALESCE(a.interruptedAt, ${time}), a.resumedAt = COALESCE(a.resumedAt, ${time})`,
    interrupted: Prisma.sql`a.interruptedAt = COALESCE(a.interruptedAt, ${time})`,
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

// Attribute to the first interrupted attempt, even if a later attempt changed
// delivery mode or crossed midnight. Walk the whole study before filtering.
export function summarizeRecoveries(rows, { start, cutoff, observedUntil, mode }) {
  const bySale = new Map(rows.map(row => [row.id, row]));
  const used = new Set();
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
    let current = root, resumed = false, outcome = null;
    while (current && !used.has(current.id) && current.createdAt < limit &&
           current.partnerId === root.partnerId && current.storeId === root.storeId) {
      used.add(current.id);
      if (current.resumedAt && +current.resumedAt >= at && +current.resumedAt < limit) resumed = true;
      if (current.paid) {
        if (current.stripe && current.confirmedAt && +current.confirmedAt >= at && +current.confirmedAt < limit) {
          outcome = current === root ? "sameSession" : "newSession";
        } else if (current.cash && !current.stripe && +current.createdAt >= at) outcome = "cash";
        break;
      }
      current = bySale.get(current.nextId);
    }
    if (at < +start || (mode && root.delivery !== (mode === "pickup" ? "PICKUP" : "COURIER"))) continue;
    result.interrupted++;
    if (resumed) result.resumed++;
    if (outcome) result[outcome]++;
    if (deadline <= +observedUntil) {
      result.mature++;
      if (outcome === "sameSession" || outcome === "newSession") result.matureStripe++;
      if (!outcome) result.unresolved++;
    }
  }
  return { ...result, stripe: result.sameSession + result.newSession,
    incomplete: result.interrupted - result.mature,
    rate: result.mature ? Math.round(1000 * result.matureStripe / result.mature) / 10 : null };
}

export async function recoveryReport(db, { studyStart, start, cutoff, last, partnerId, storeId, mode }) {
  const observedUntil = new Date(Math.min(+last, +cutoff + day));
  // One bounded query. No Stripe requests, contact fields, session IDs or keys
  // are sent to the report. Link only the exact P0 successor in this store.
  const rows = await db.$queryRaw`
    SELECT s.id, s.partnerId, s.storeId, s.delivery, s.createdAt, a.interruptedAt, a.resumedAt,
      a.confirmedAt, n.saleId AS nextId, s.status = 'PAID' AS paid,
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
