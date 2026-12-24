import { test } from "node:test";
import assert from "node:assert/strict";
import { checkoutKeyHash, checkoutQuoteHash, resolveCheckout, resumeCheckout } from "../services/checkoutRecovery.js";
import { lockCheckoutCoupon } from "../services/couponReservations.js";

test("guest checkout exposes only the intended recovery actions through web access", async () => {
  const { isPublicWebRoute } = await import("../services/webAccess.js");
  for (const action of ["status", "resume", "close"]) {
    const path = "/checkout/session/" + action;
    assert.equal(isPublicWebRoute("POST", path), true);
    assert.equal(isPublicWebRoute("GET", path), false);
    assert.equal(isPublicWebRoute("POST", path + "/extra"), false);
  }
  assert.equal(isPublicWebRoute("POST", "/checkout/session/other"), false);
});

const ctx = { attemptKey: "a".repeat(64), partnerId: 7, storeId: 12 };
const quote = { lines: [{ pizzaId: 2, price: 10, extras: [] }], delivery: { method: "PICKUP" },
  currency: "GBP", amountCents: 1000, phone: "test", paymentMethod: "card" };

function fixture(t) {
  const sale = { id: 8, storeId: 12, partnerId: 7, type: "WEB_ORDER", channel: "WEB", total: 10, currency: "GBP",
    customerData: { source: "storefront", paymentMethod: "card", paymentMode: "card" },
    stripeCheckoutSessionId: "cs_test_unit", status: "AWAITING_PAYMENT" };
  const attempt = { sale, saleId: sale.id, quoteHash: checkoutQuoteHash(quote) };
  const session = { id: sale.stripeCheckoutSessionId, status: "open", payment_status: "unpaid",
    url: "https://checkout.stripe.test/session", currency: "gbp", amount_total: 1000,
    metadata: { partnerId: "7", storeId: "12", purpose: "order_checkout", saleId: "8" } };
  const calls = [];
  const db = {
    checkoutAttempt: { findUnique: async ({ where }) => where.keyHash === checkoutKeyHash(ctx) ? attempt : null, updateMany: async () => ({ count: 0 }) },
    $transaction: fn => fn({ $queryRawUnsafe: async () => [sale],
      couponReservation: { updateMany: async ({ where }) => calls.push(["release", where.saleId]) } }),
  };
  const original = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = "sk_test_offline";
  t.after(() => {
    if (original == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = original;
  });
  const control = { expire: () => { session.status = "expired"; } };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const post = options.method === "POST";
    calls.push(options.method);
    assert.equal(url, "https://api.stripe.com/v1/checkout/sessions/cs_test_unit" + (post ? "/expire" : "?expand[]=payment_intent"));
    if (post) control.expire();
    return { ok: true, text: async () => JSON.stringify(session) };
  });
  return { db, session, sale, calls, attempt, control };
}

test("status is read-only and hides the URL until an unchanged quote is revalidated", async t => {
  const { db, attempt, session, calls } = fixture(t);
  assert.deepEqual(await resolveCheckout(db, ctx), { status: "OPEN", paymentMethod: "card" });
  for (const change of [{ currency: "USD" }, { amountCents: 900 }, { paymentMethod: "klarna" },
    { phone: "different" }, { scheduledFor: new Date() }, { lines: [{ pizzaId: 9, price: 10 }] },
    { delivery: { method: "COURIER", address: "new" } }]) {
    await assert.rejects(resumeCheckout(attempt, checkoutQuoteHash({ ...quote, ...change })), /checkout_quote_changed/);
  }
  assert.equal((await resumeCheckout(attempt, checkoutQuoteHash(quote))).url, session.url);
  assert.deepEqual(calls, ["GET", "GET"]);
});

test("wrong capability, partner or store cannot access or close another session", async t => {
  const { db, calls } = fixture(t);
  for (const change of [{ partnerId: 9 }, { storeId: 4 }, { attemptKey: "c".repeat(64) }]) {
    assert.equal((await resolveCheckout(db, { ...ctx, ...change }, true)).status, "UNSTARTED");
  }
  await assert.rejects(resolveCheckout(db, { ...ctx, attemptKey: "bad" }), /invalid_checkout_key/);
  assert.deepEqual(calls, []);
});

test("Stripe metadata, amount, purpose and currency must match before expiration", async t => {
  const { db, session, calls } = fixture(t);
  const original = { ...session };
  for (const change of [{ amount_total: 500 }, { currency: "usd" }, { id: "another" },
    ...[{ storeId: "3" }, { purpose: "boost_checkout" }, { saleId: "14" }, { partnerId: "8" }]
      .map(fields => ({ metadata: { ...session.metadata, ...fields } }))]) {
    Object.assign(session, original, change);
    await assert.rejects(resolveCheckout(db, ctx, true), /payment_session_mismatch/);
  }
  assert.ok(calls.every(call => call === "GET"));
});

test("explicit change closes first, rechecks Stripe, releases only that coupon and gives tabs the same successor", async t => {
  const { db, calls } = fixture(t);
  const next = await resolveCheckout(db, ctx, true);
  assert.equal(next.status, "EXPIRED");
  assert.notEqual(next.nextKey, ctx.attemptKey);
  assert.deepEqual(calls, ["GET", "POST", "GET", ["release", 8]]);
  assert.deepEqual(await resolveCheckout(db, ctx), next);
});

test("a successful payment racing a close wins and never releases the coupon", async t => {
  const { db, control, session, calls, attempt } = fixture(t);
  control.expire = () => {
    Object.assign(session, { status: "complete", payment_status: "paid" });
    throw new Error("already completed");
  };
  assert.deepEqual(await resolveCheckout(db, ctx, true), { status: "PAID", sessionId: session.id });
  await assert.rejects(resumeCheckout(attempt, attempt.quoteHash), /checkout_recheck/);
  assert.deepEqual(calls, ["GET", "POST", "GET", "GET"]);
});

test("an ambiguous close, delayed payment or missing Stripe reference never enables a new payment", async t => {
  const { db, sale, session, control, calls } = fixture(t);
  control.expire = () => { throw new Error("timeout"); };
  assert.equal((await resolveCheckout(db, ctx, true)).status, "OPEN");
  session.status = "complete";
  assert.deepEqual(await resolveCheckout(db, ctx, true), { status: "PENDING" });
  sale.stripeCheckoutSessionId = null;
  assert.deepEqual(await resolveCheckout(db, ctx), { status: "PENDING" });
  assert.deepEqual(calls, ["GET", "POST", "GET", "GET"]);
});

test("cash response can be recovered without a second order", async t => {
  const { db, sale, calls } = fixture(t);
  Object.assign(sale, { status: "PAID", code: "OK", stripeCheckoutSessionId: null, createdAt: new Date("2026-12-24T11:00:00Z") });
  sale.customerData.paymentMode = "cash";
  const receipt = { status: "CASH", orderCode: "OK", saleId: sale.id, trackingUntil: Date.parse("2026-12-25T11:00:00Z") };
  assert.deepEqual(await resolveCheckout(db, ctx), receipt);
  sale.customerData.scheduledFor = "2026-12-27T18:00:00Z";
  assert.deepEqual(await resolveCheckout(db, ctx), { ...receipt, trackingUntil: Date.parse("2026-12-28T18:00:00Z") });
  assert.deepEqual(calls, []);
});

test("only the owner's reservation is excluded when checking a limited coupon", async () => {
  const tx = { $queryRawUnsafe: async sql => sql.includes("CouponReservation") ? [{ saleId: 8 }] :
    [{ id: 1, status: "ACTIVE", usageLimit: 1, usedCount: 0, kind: "AMOUNT", amount: 3 }] };
  const check = resumingSaleId => lockCheckoutCoupon(tx, { partnerId: 7, code: "TEST", eligibleSubtotal: 15, resumingSaleId });
  await assert.rejects(check(null), /coupon_reserved/);
  await assert.rejects(check(7), /coupon_reserved/);
  assert.equal((await check(8)).evaluation.discount, 3);
});

async function post(router, path, body) {
  const route = router.stack.find(item => item.route?.path === path && item.route.methods.post);
  assert.ok(route);
  const response = { statusCode: 200, set() {}, status(code) { this.statusCode = code; return this; },
    json(data) { return { code: this.statusCode, data }; } };
  return route.route.stack[0].handle({ body }, response);
}

test("coupon preview reuses only the reservation matching the scoped browser key", async t => {
  const { default: couponsRoutes } = await import("../routes/coupons.js");
  const { db } = fixture(t);
  const coupon = { id: 1, code: "TEST", partnerId: 7, status: "ACTIVE", usageLimit: 1, usedCount: 0, kind: "AMOUNT", amount: 3 };
  db.coupon = { findMany: async () => [coupon] };
  db.store = { findFirst: async () => ({ id: 12 }) };
  db.couponReservation = { findMany: async () => [], count: async ({ where }) => where.saleId?.not === 8 ? 0 : 1 };
  const router = couponsRoutes(db);
  const check = changes => post(router, "/validate", { ...ctx, code: "TEST", subtotal: 10, ...changes });
  assert.equal((await check({})).data.valid, true);
  assert.equal((await check({ attemptKey: undefined })).data.status, "reserved");
  assert.equal((await check({ storeId: 13 })).data.status, "reserved");
});

test("session routes reject duplicate cash/card and unbound resume without reaching order creation", async t => {
  const { default: checkoutRoutes } = await import("../routes/checkout.js");
  const { db, calls } = fixture(t);
  const router = checkoutRoutes(db);
  const body = { ...ctx, cart: [{ pizzaId: 1, qty: 1 }] };
  t.mock.method(console, "error", () => {});
  for (const change of [{ paymentMode: "card" }, { paymentMode: "cash" },
    { resume: true, attemptKey: undefined }, { resume: true, storeId: 13 }]) {
    const result = await post(router, change.resume ? "/session/resume" : "/session", { ...body, ...change });
    assert.equal(result.code, 409);
    assert.equal(result.data.error, "checkout_recheck");
  }
  assert.deepEqual(calls, []);
  const state = await post(router, "/session/status", ctx);
  assert.deepEqual(state.data, { ok: true, partnerId: 7, storeId: 12, status: "OPEN", paymentMethod: "card" });
  assert.deepEqual(calls, ["GET"]);
  const closed = await post(router, "/session/close", ctx);
  assert.equal(closed.data.status, "EXPIRED");
});

test("resume rechecks store hours, stock and pricing before returning the existing URL without creating anything", async t => {
  const { default: checkoutRoutes } = await import("../routes/checkout.js");
  const { db, calls, attempt, session } = fixture(t);
  const partner = { id: 7, currency: "GBP", country: "ES", minimumPaymentAmount: 0 };
  const hours = Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, openTime: "00:00", closeTime: "24:00" }));
  const store = { id: 12, partnerId: 7, acceptingOrders: true, active: true, pickupEnabled: true, hours };
  const product = { id: 2, name: "Test", status: "ACTIVE", type: "SELLABLE", categoryId: 4, category: "Pizza",
    stocks: [{ active: true }], productActive: true, selectSize: ["M"], priceBySize: { M: 10 }, ingredients: [] };
  Object.assign(db, {
    $transaction: fn => fn(db),
    $executeRawUnsafe: async () => {},
    $queryRawUnsafe: async sql => sql.includes("SELECT p.id, p.name") ? [product] : sql.includes("FROM Partner") ? [partner] : [],
    store: { findFirst: async () => store, findUnique: async () => store },
    menuPizza: { findMany: async () => [product] },
    directDiscount: { findMany: async () => [] },
    sale: { findMany: async () => [] },
  });
  const router = checkoutRoutes(db);
  const line = { cartLineId: "line-0", pizzaId: 2, name: "Test", size: "M", qty: 1, price: 10, subtotal: 10 };
  const request = () => post(router, "/session/resume", { ...ctx, paymentMode: "card", paymentMethod: "card",
    customer: { phone: "+34612345678" }, delivery: { method: "PICKUP", deliveryFee: 0 }, cart: [line] });
  const clean = { ...line, leftPizzaId: null, rightPizzaId: null, leftName: null, rightName: null, categoryId: 4,
    category: "Pizza", type: null, source: null, extras: [], removedIngredients: [], ingredients: [], allergens: [],
    customDetails: null, customMeta: null, halfMeta: null, promoId: null, promoItems: [], couponId: null, couponCode: null,
    directDiscount: null, trendingPricing: null, incentiveId: null, rewardPizzaId: null, boost: null, deliveryUnits: 1 };
  attempt.quoteHash = checkoutQuoteHash({ ...quote, lines: [clean], scheduledFor: null, phone: "+34612345678",
    delivery: { method: "PICKUP", address: "", addressLine2: "", deliveryFee: 0, manualReviewRequired: false } });
  const result = await request();
  assert.equal(result.data.url, session.url, JSON.stringify(result));
  assert.equal(result.data.resumed, true);
  t.mock.method(console, "error", () => {});
  store.hours = [];
  assert.equal((await request()).data.error, "store_hours_not_configured");
  store.hours = hours;
  product.stocks[0].active = false;
  assert.equal((await request()).data.error, "cart_item_unavailable");
  product.stocks[0].active = true;
  product.priceBySize.M = 11;
  assert.equal((await request()).data.error, "cart_price_changed");
  assert.deepEqual(calls, ["GET"]);
});

test("recovery reports a failed attempt without disclosing Stripe or issuer details", async t => {
  const { db, session, calls } = fixture(t);
  const intent = { status:"requires_payment_method", last_payment_error:{
    code:"card_declined", decline_code:"fraudulent", message:"internal reason", payment_method:{id:"private"}
  }};
  session.payment_intent=intent;
  assert.deepEqual(await resolveCheckout(db,ctx),{ status:"OPEN",paymentMethod:"card",paymentFailed:true });
  intent.status="requires_action";
  assert.deepEqual(await resolveCheckout(db,ctx),{ status:"OPEN",paymentMethod:"card" });
  intent.status="requires_payment_method";
  intent.last_payment_error=null;
  assert.deepEqual(await resolveCheckout(db,ctx),{ status:"OPEN",paymentMethod:"card" });
  assert.deepEqual(calls,["GET","GET","GET"]);
});

test("a stale error never authorizes closing or resuming an in-flight payment", async t => {
  const { db, session, calls, attempt } = fixture(t);
  for(const status of ["processing","requires_capture","succeeded"]){
    session.payment_intent={ status,last_payment_error:{code:"card_declined"} };
    assert.deepEqual(await resolveCheckout(db,ctx,true),{status:"PENDING"});
    await assert.rejects(resumeCheckout(attempt,attempt.quoteHash),/checkout_recheck/);
  }
  session.payment_status="paid";
  assert.deepEqual(await resolveCheckout(db,ctx,true),{status:"PAID",sessionId:session.id});
  assert.ok(calls.every(call=>call==="GET"));
});

test("only verified failure and expiration signal an interruption, without exposing error details",async t=>{
  const {db,session,control}=fixture(t);
  const signals=[];
  const read=close=>resolveCheckout(db,ctx,close,(...args)=>signals.push(args));
  await read(false);
  assert.deepEqual(signals,[]);
  session.payment_intent={status:"requires_payment_method",last_payment_error:{message:"private"}};
  await read(false);
  control.expire=()=>{session.status="expired";delete session.payment_intent;};
  await read(true);
  await read(false);
  assert.deepEqual(signals,[[8,session.id,"failed"],[8,session.id,"failedExpired"],[8,session.id,"expired"]]);
});
