import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import checkoutRoutes from "../routes/checkout.js";
import {
  canStoreFulfillDeliveryMethod,
  computeCheckoutDeliveryFee,
} from "../routes/checkout.js";
import { createOrderCheckoutSession, createSmsCreditsCheckoutSession } from "../services/stripe.js";

test("checkout delivery fee uses fixed courier pricing", () => {
  assert.equal(
    computeCheckoutDeliveryFee(
      { deliveryPricingMode: "FIXED", deliveryFeeFixed: 2.5 },
      { method: "COURIER", deliveryFee: 99 }
    ),
    2.5
  );
});

test("checkout delivery fee uses variable pricing when distance is available", () => {
  assert.equal(
    computeCheckoutDeliveryFee(
      {
        deliveryPricingMode: "VARIABLE",
        deliveryFeeBase: 3,
        deliveryBaseKm: 2,
        deliveryExtraPerKm: 1.25,
      },
      { method: "COURIER", distanceKm: 4.1 }
    ),
    6.75
  );
});

test("internal delivery fee calculation uses server base, never the client fee as fallback", () => {
  assert.equal(
    computeCheckoutDeliveryFee(
      { deliveryPricingMode: "VARIABLE", deliveryFeeBase: 3 },
      { method: "COURIER", deliveryFee: 4.5 }
    ),
    3
  );

  assert.equal(
    computeCheckoutDeliveryFee(
      { deliveryPricingMode: "FIXED", deliveryFeeFixed: 2.5 },
      { method: "PICKUP", deliveryFee: 2.5 }
    ),
    0
  );
});

test("checkout validates store delivery method availability", () => {
  assert.equal(
    canStoreFulfillDeliveryMethod({ pickupEnabled: true, deliveryEnabled: false }, "PICKUP"),
    true
  );
  assert.equal(
    canStoreFulfillDeliveryMethod({ pickupEnabled: true, deliveryEnabled: false }, "COURIER"),
    false
  );
  assert.equal(
    canStoreFulfillDeliveryMethod({ pickupEnabled: false, deliveryEnabled: true }, "PICKUP"),
    false
  );
  assert.equal(
    canStoreFulfillDeliveryMethod({ pickupEnabled: false, deliveryEnabled: true }, "COURIER"),
    true
  );
});

for (const [paymentMethod, currency] of [["card", "EUR"], ["card", "USD"], ["card", "GBP"], ["klarna", "EUR"]]) {
test(`order checkout sends only ${paymentMethod} in ${currency}, hides Link and preserves order metadata`, async () => {
  const previousSecret = process.env.STRIPE_SECRET_KEY;
  const previousKlarna = process.env.STRIPE_ENABLE_KLARNA;
  const previousFetch = globalThis.fetch;
  const requests = [];

  try {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.STRIPE_ENABLE_KLARNA = "1";
    globalThis.fetch = async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        text: async () => JSON.stringify({ id: "cs_test_unit", url: "https://checkout.stripe.test/session" }),
      };
    };

    await createOrderCheckoutSession({
      sale: {
        id: 77,
        code: "VLT-77",
        createdAt: new Date("2026-09-09T12:00:00Z"),
        customerData: {
          name: "Luigi",
          phone: "+34600111222",
          email: "cliente@example.com",
          address_1: "Calle Mayor 12, 28013 Madrid",
          zipCode: "28013",
          delivery: { method: "COURIER" },
        },
      },
      partner: { id: 3, name: "Pizzería del Centro" },
      store: { id: 4, storeName: "Volta Centro" },
      amountCents: 1490,
      currency,
      ...(paymentMethod === "klarna" ? { paymentMethod } : {}),
      successUrl: "https://example.test/success",
      cancelUrl: "https://example.test/cancel",
    });

    assert.equal(requests.length, 1);
    const body = new URLSearchParams(String(requests[0].options.body));
    assert.equal(requests[0].options.headers["Idempotency-Key"], `order-77-1490-${paymentMethod}`);
    assert.equal(Number(body.get("expires_at")), Date.parse("2026-09-09T12:35:00Z") / 1000);

    assert.equal(body.get("payment_method_types[0]"), paymentMethod);
    assert.equal(body.get("branding_settings[display_name]"), "Pizzería del Centro");
    assert.equal(body.get("line_items[0][price_data][product_data][name]"), "Pedido Pizzería del Centro - VLT-77");
    assert.equal(body.get("line_items[0][price_data][currency]"), currency.toLowerCase());
    assert.equal(body.get("line_items[0][price_data][unit_amount]"), "1490");
    assert.equal(body.has("payment_method_types[1]"), false);
    assert.equal(body.get("wallet_options[link][display]"), "never");
    assert.equal(body.get("customer_email"), "cliente@example.com");
    assert.equal(body.get("phone_number_collection[enabled]"), "false");
    assert.equal(body.get("billing_address_collection"), paymentMethod === "klarna" ? "required" : null);
    assert.equal(body.has("shipping_details[name]"), false);
    assert.equal(body.has("shipping_details[address][line1]"), false);
    assert.equal(body.has("shipping_details[address][country]"), false);
    assert.equal(body.has("shipping_details[address][postal_code]"), false);
    assert.equal(body.get("metadata[customerName]"), "Luigi");
    assert.equal(body.get("metadata[customerPhone]"), "+34600111222");
    assert.equal(body.get("metadata[customerEmail]"), "cliente@example.com");
    assert.equal(body.get("payment_intent_data[metadata][customerPhone]"), "+34600111222");
  } finally {
    if (previousSecret == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousSecret;
    if (previousKlarna == null) delete process.env.STRIPE_ENABLE_KLARNA;
    else process.env.STRIPE_ENABLE_KLARNA = previousKlarna;
    globalThis.fetch = previousFetch;
  }
});
}

test("availability advertises configured methods and checkout rejects unavailable methods before database writes", async (t) => {
  const previousSecret = process.env.STRIPE_SECRET_KEY;
  const previousKlarna = process.env.STRIPE_ENABLE_KLARNA;
  process.env.STRIPE_SECRET_KEY = "sk_test_unit";
  t.after(() => {
    if (previousSecret == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousSecret;
    if (previousKlarna == null) delete process.env.STRIPE_ENABLE_KLARNA;
    else process.env.STRIPE_ENABLE_KLARNA = previousKlarna;
  });
  const prisma = {
    store: { findUnique: async () => ({ id: 1, active: true, hours: [] }) },
    $executeRawUnsafe: async () => assert.fail("Unavailable method must not reach the database"),
    $transaction: async () => assert.fail("Unavailable method must not create an order"),
  };
  const app = express(); app.use(express.json()); app.use(checkoutRoutes(prisma));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const enabled of ["1", "0"]) {
    process.env.STRIPE_ENABLE_KLARNA = enabled;
    const availability = await fetch(`${origin}/availability/1`).then(response => response.json());
    assert.deepEqual(availability.paymentMethods, enabled === "1" ? ["card", "klarna"] : ["card"]);
    for (const paymentMethod of enabled === "1" ? ["link", "paypal"] : ["link", "klarna"]) {
      const response = await fetch(`${origin}/session`, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storeId: 1, partnerId: 1, paymentMode: "card", paymentMethod, cart: [{ qty: 1 }] }) });
      assert.equal(response.status, 400);
      assert.equal((await response.json()).error, "payment_method_not_available");
      await assert.rejects(createOrderCheckoutSession({ paymentMethod }), /payment_method_not_available/);
    }
  }
});

test("order identity follows each partner and current name without changing settlement or platform purchases", async (t) => {
  const previousSecret = process.env.STRIPE_SECRET_KEY;
  const previousFetch = globalThis.fetch;
  const requests = [];
  process.env.STRIPE_SECRET_KEY = "sk_test_unit";
  t.after(() => {
    globalThis.fetch = previousFetch;
    if (previousSecret == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousSecret;
  });
  globalThis.fetch = async (url, options) => {
    requests.push({ headers: options.headers, body: new URLSearchParams(options.body) });
    return { ok: true, text: async () => JSON.stringify({ id: "cs_test_identity", url: "https://checkout.stripe.test/session" }) };
  };
  const cases = [
    [{ id: 1, name: "  Pizzería A  " }, "EUR", "Pizzería A"],
    [{ id: 2, name: "Pizzería B & Hijos" }, "USD", "Pizzería B & Hijos"],
    [{ id: 1, name: "Nuevo nombre A" }, "GBP", "Nuevo nombre A"],
    [{ id: 3, name: " " }, "EUR", "Centro"],
  ];
  for (const [partner, currency, expected] of cases) {
    await createOrderCheckoutSession({
      partner, store: { id: 10 + partner.id, storeName: "Centro" },
      sale: { id: 80 + requests.length, code: "WEB-" + "A".repeat(32), customerData: { partnerName: "Forged brand" } },
      amountCents: 1590, currency, successUrl: "https://example.test/success", cancelUrl: "https://example.test/cancel",
    });
    const { headers, body } = requests.at(-1);
    assert.equal(body.get("branding_settings[display_name]"), expected);
    const hint = process.env.STRIPE_ENABLE_KLARNA === "0" ? "" : " Para cambiar de método de pago, vuelve al carrito.";
    assert.equal(body.get("custom_text[submit][message]"), `Cobro gestionado por ${process.env.STRIPE_CHECKOUT_DISPLAY_NAME?.trim() || "Volta Pizza"}.${hint}`);
    assert.equal(body.get("line_items[0][price_data][product_data][name]"), `Pedido ${expected} - WEB-${79 + requests.length}`);
    assert.equal(body.get("line_items[0][price_data][currency]"), currency.toLowerCase());
    assert.equal(body.get("line_items[0][price_data][unit_amount]"), "1590");
    assert.equal(body.get("metadata[partnerId]"), String(partner.id));
    assert.equal(body.get("metadata[storeId]"), String(10 + partner.id));
    assert.equal(headers["Stripe-Account"], undefined);
    assert.equal(body.has("payment_intent_data[on_behalf_of]"), false);
    assert.equal(body.has("payment_intent_data[transfer_data][destination]"), false);
    assert.equal(body.has("payment_intent_data[statement_descriptor]"), false);
  }
  await createSmsCreditsCheckoutSession({ partner: { id: 2, name: "Pizzería B & Hijos" }, amountCents: 500, credits: 100,
    successUrl: "https://example.test/success", cancelUrl: "https://example.test/cancel" });
  const sms = requests.at(-1).body;
  const platformName = process.env.STRIPE_CHECKOUT_DISPLAY_NAME?.trim() || "Volta Pizza";
  assert.equal(sms.get("branding_settings[display_name]"), platformName);
  assert.equal(sms.get("line_items[0][price_data][product_data][name]"), `Paquete ${platformName} SMS - 100 SMS cortos`);
});

test("scheduled checkout shows the date in Stripe and lets Stripe collect missing email", async () => {
  const previousSecret = process.env.STRIPE_SECRET_KEY;
  const previousFetch = globalThis.fetch;
  const requests = [];

  try {
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    globalThis.fetch = async (url, options) => {
      requests.push({ url, options });
      return {
        ok: true,
        text: async () => JSON.stringify({ id: "cs_test_unit", url: "https://checkout.stripe.test/session" }),
      };
    };

    await createOrderCheckoutSession({
      sale: {
        id: 78,
        code: "VLT-78",
        customerData: {
          name: "Luigi",
          phone: "+34600111222",
          email: null,
          scheduledFor: "2026-09-07T12:30:00.000Z",
        },
      },
      partner: { id: 3 },
      store: { id: 4, storeName: "Volta Centro" },
      amountCents: 1490,
      successUrl: "https://example.test/success",
      cancelUrl: "https://example.test/cancel",
    });

    assert.equal(requests.length, 1);
    const body = new URLSearchParams(String(requests[0].options.body));

    assert.equal(body.has("customer_email"), false);
    assert.equal(body.get("customer_creation"), "if_required");
    assert.equal(body.get("metadata[customerName]"), "Luigi");
    assert.equal(body.get("metadata[customerPhone]"), "+34600111222");
    assert.equal(body.has("metadata[customerEmail]"), false);
    assert.equal(body.get("metadata[scheduledFor]"), "2026-09-07T12:30:00.000Z");
    assert.match(body.get("line_items[0][price_data][product_data][description]"), /Pedido programado:/);
  } finally {
    if (previousSecret == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = previousSecret;
    globalThis.fetch = previousFetch;
  }
});

test("only orders with another available method include translated instructions to return",async t=>{
  const previous={STRIPE_ENABLE_KLARNA:process.env.STRIPE_ENABLE_KLARNA,STRIPE_SECRET_KEY:process.env.STRIPE_SECRET_KEY};
  process.env.STRIPE_ENABLE_KLARNA="0";
  process.env.STRIPE_SECRET_KEY="sk_test_offline";
  t.after(()=>{for(const [k,v] of Object.entries(previous))if(v===undefined)delete process.env[k];else process.env[k]=v;});
  let body;
  t.mock.method(globalThis,"fetch",async (_,opts)=>{
    body=new URLSearchParams(opts.body);
    return {ok:true,text:async()=>"{}"};
  });
  const options={partner:{id:5,name:"Test"},store:{id:1,storeName:"Centro"},sale:{id:3,code:"123"},amountCents:1900,
    successUrl:"https://example.test/ok",cancelUrl:"https://example.test/cancel"};
  for(const [locale,cart] of Object.entries({es:"carrito",en:"cart",it:"carrello",fr:"panier",pt:"carrinho"})){
    for(const cashAvailable of [false,true]){
      await createOrderCheckoutSession({...options,locale,cashAvailable});
      assert.equal(body.get("custom_text[submit][message]").includes(cart),cashAvailable);
      assert.equal(body.get("payment_method_types[0]"),"card");
      assert.equal(body.get("cancel_url"),options.cancelUrl);
    }
  }
});
