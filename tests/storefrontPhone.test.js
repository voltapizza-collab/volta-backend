import express from "express";
import reservationsRoutes from "../routes/reservations.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { storefrontPhone, phoneVariants } from "../services/storefrontPhone.js";
import { resolveCheckoutCustomer } from "../routes/checkout.js";
import { createOrderCheckoutSession } from "../services/stripe.js";

test("local and international entry keep the entire number", () => {
  for (const country of ["es", "España", "Espana"]) {
    for (const phone of ["612345678", "+34 612 345 678", "0034612345678", "34612345678"]) {
      assert.equal(storefrontPhone(phone, country), "+34612345678");
    }
  }
  assert.equal(storefrontPhone("06 12 34 56 78", "FR"), "+33612345678");
  assert.equal(storefrontPhone("+39 06 12345678", "ES"), "+390612345678");
  assert.equal(storefrontPhone("00351 912345678", "ES"), "+351912345678");
  assert.equal(storefrontPhone("+1 (202) 555-0101", ""), "+12025550101");
  assert.equal(storefrontPhone("612345678", "unknown"), null);
  for (const wrong of ["6123456789", "123612345678", "612345678 ext 1", "++34612345678", "+33612345678123"]) {
    assert.equal(storefrontPhone(wrong, "ES"), null);
  }
  assert.ok(phoneVariants("+34612345678", "ES").includes("612345678"));
  assert.deepEqual(phoneVariants("+33612345678", "ES"), ["+33612345678", "0033612345678"]);
});

test("customer lookup binds the whole phone and partner before saving", async () => {
  let where;
  const tx = { $queryRawUnsafe: async () => [], customer: { findUnique: async () => null, findFirst: async args => { where = args.where; }, create: async ({ data }) => data } };
  const submit = phone => resolveCheckoutCustomer(tx, { country: "ES", partnerId: 7, customer: { name: "Test", phone }, delivery: { method: "PICKUP" }, store: {} });
  assert.equal(await submit("6123456789"), null);
  assert.equal(where, undefined);
  assert.equal((await submit("+33 6 12 34 56 78")).phone, "+33612345678");
  assert.deepEqual(where, { partnerId: 7, phone: { in: ["+33612345678", "0033612345678"] } });
});

test("Stripe receives supported checkout language, original business, currency and collector", async t => {
  const secret = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
  t.after(() => { if (secret == null) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = secret; });
  let body;
  t.mock.method(globalThis, "fetch", async (_, options) => {
    body = new URLSearchParams(options.body);
    return { ok: true, text: async () => JSON.stringify({ id: "cs_test" }) };
  });
  for (const [locale, expected, order] of [["en","en","Order"],["it","it","Ordine"],["fr","fr","Commande"],["pt","pt","Pedido"],["es","es","Pedido"],["constructor","es","Pedido"]]) {
    await createOrderCheckoutSession({ locale, sale: { id: 8, code: "TEST", customerData: { scheduledFor: "2026-12-12T19:00:00Z" } }, partner: { id: 1, name: "Casa" }, store: { id: 2, storeName: "Centro" }, amountCents: 1500, currency: "GBP" });
    assert.equal(body.get("locale"), expected);
    assert.ok(body.get("line_items[0][price_data][product_data][name]").startsWith(order + " Casa"));
    assert.match(body.get("custom_text[submit][message]"), /Volta/);
    assert.equal(body.get("line_items[0][price_data][currency]"), "gbp");
  }
});

test("a stale customer id cannot override a different international number", async () => {
  const tx = { customer: { findFirst: async () => ({ id: 8, phone: "+34612345678" }) } };
  assert.equal(await resolveCheckoutCustomer(tx, { partnerId: 7, country: "ES",
    customer: { id: 8, name: "Test", phone: "+33612345678" }, delivery: {}, store: {} }), null);
});

test("reservation uses the partner country and refuses extra digits before writing", async t => {
  let saved, where;
  const db = {
    $transaction: fn => fn(db),
    store: { findUnique: async () => ({ partnerId: 4, partner: { country: "FR" }, acceptsReservations: true, reservationCapacity: 8 }) },
    storeHours: { findFirst: async () => ({}) },
    customer: { findFirst: async args => { where = args.where; return { id: 11 }; }, update: async args => args.data },
    reservation: { findMany: async () => [], create: async ({ data }) => { saved = data; return { id: 12, ...data }; } },
    partner: { findUnique: async () => ({ trackingNotificationSettings: { enabled: false } }) },
  };
  const app = express();
  app.use(express.json(), reservationsRoutes(db));
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  t.after(() => new Promise(resolve => server.close(resolve)));
  const submit = customerPhone => fetch("http://127.0.0.1:" + server.address().port, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ storeId: 1, customerName: "Test", customerPhone, partySize: 2, reservationDate: "2099-12-01", reservationTime: "20:00" }),
  });
  assert.equal((await submit("0612345678999")).status, 400);
  assert.equal(saved, undefined);
  const response = await submit("06 12 34 56 78");
  assert.ok(response.ok, await response.text());
  assert.equal(saved.customerPhone, "+33612345678");
  assert.equal(where.partnerId, 4);
  assert.ok(where.phone.in.includes("0612345678"));
});
