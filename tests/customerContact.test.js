import test from "node:test";
import assert from "node:assert/strict";
import { reconcileCouponReservations } from "../services/couponReservations.js";
import { couponAvailabilityError, evaluateCoupon } from "../services/couponEvaluation.js";
import { resolveCheckoutCustomer } from "../routes/checkout.js";

test("gallery, games and checkout use the same instant, Madrid clock and usage limits", () => {
  const reference = new Date("2026-07-04T22:15:00Z");
  const valid = { status: "ACTIVE", kind: "PERCENT", percent: 5, daysActive: [0],
    windowStart: 1410, windowEnd: 30, expiresAt: new Date("2026-07-04T22:16:00Z") };
  for (const [changes, status] of [
    [{}, "valid"], [{ daysActive: [6] }, "outside_window"], [{ windowEnd: 15 }, "outside_window"],
    [{ expiresAt: reference }, "expired"], [{ activeFrom: new Date(+reference + 1) }, "not_started"],
    [{ usedCount: 1 }, "used"], [{ usedCount: 1, usageUnlimited: true }, "valid"],
  ]) {
    const row = { ...valid, ...changes };
    assert.equal(couponAvailabilityError(row, reference, "Europe/Madrid")?.status || "valid", status);
    assert.equal(evaluateCoupon(row, { reference, eligibleSubtotal: 15, timeZone: "Europe/Madrid" }).status, status);
  }
});

test("reconciliation keeps missing or uncertain holds; continues with the next verified expiry", async () => {
  const released = [];
  const reservations = Array.from({ length: 10 }, (_, i) => ({
    saleId: i + 1, stripeSessionId: "cs_" + i,
    sale: { partnerId: 7, storeId: 2, total: 14.5, currency: "EUR", status: "AWAITING_PAYMENT", stripeCheckoutSessionId: "cs_" + i },
  }));
  const db = {
    couponReservation: { findMany: async () => reservations },
    $transaction: fn => fn({
      $queryRawUnsafe: async (_, id) => [reservations[id - 1].sale],
      couponReservation: { updateMany: async ({ where }) => released.push(where) },
    }),
  };
  await reconcileCouponReservations(db, 3, async sid => {
    const i = Number(sid.slice(3));
    if (i === 0) throw Object.assign(new Error(), { statusCode: 404, stripeError: { code: "resource_missing" } });
    const metadata = { purpose: "order_checkout", saleId: String(i + 1), partnerId: "7", storeId: "2" };
    const changes = [null, { status: "open" }, { status: "complete" }, { payment_status: "paid" },
      { id: "another" }, { amount_total: 1 }, { currency: "gbp" }, { metadata: { ...metadata, partnerId: "3" } },
      { metadata: { ...metadata, saleId: "1" } }, {}];
    return { id: sid, metadata, currency: "eur", amount_total: 1450, status: "expired", payment_status: "unpaid", ...changes[i] };
  });
  assert.deepEqual(released, [{ saleId: 10, status: "RESERVED", stripeSessionId: "cs_9" }]);
});

test("an order cannot replace an existing CRM email by matching a phone", async () => {
  const customer = { id: 8, name: "Test", phone: "+34612345678", email: "saved@example.invalid" };
  const tx = { customer: { findFirst: async () => customer, update: async ({ data }) => ({ ...customer, ...data }) } };
  const result = await resolveCheckoutCustomer(tx, { partnerId: 1, country: "ES",
    customer: { name: "Test", phone: "612345678", email: "payer@example.invalid" }, delivery: { method: "PICKUP" }, store: {} });
  assert.equal(result.email, customer.email);
});

test("pickup and one-off deliveries preserve the CRM address, coordinates and name", async () => {
  const prior = { id: 8, name: "Original", phone: "+34612345678", address_1: "Saved", lat: 41, lng: -4 };
  const tx = { customer: { findFirst: async () => prior, update: () => assert.fail("CRM changed") } };
  for (const id of [8, undefined]) {
    for (const method of ["PICKUP", "COURIER"]) {
      const result = await resolveCheckoutCustomer(tx, { partnerId: 1, country: "ES",
        customer: { id, name: "Recipient", phone: "612345678" },
        delivery: { method, address: "Office", lat: 40, lng: -3 }, store: {} });
      assert.equal(result, prior);
    }
  }
});
