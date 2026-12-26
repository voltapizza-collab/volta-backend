import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import checkoutRoutes from '../routes/checkout.js';
import { formatSale } from '../routes/myorders.js';
import { verifyPublicAction } from '../services/publicCapabilities.js';

test('Stripe confirmation saves the paid method and state and remains idempotent', async (t) => {
  const originalOutbox = process.env.POS_OUTBOX_ENABLED;
  process.env.POS_OUTBOX_ENABLED = 'true';
  t.after(() => {
    if (originalOutbox === undefined) delete process.env.POS_OUTBOX_ENABLED;
    else process.env.POS_OUTBOX_ENABLED = originalOutbox;
  });
  const previousAuto = process.env.POS_ORDER_AUTO_IF_COMPATIBLE;
  process.env.POS_ORDER_AUTO_IF_COMPATIBLE = 'true';
  t.after(() => {
    if (previousAuto === undefined) delete process.env.POS_ORDER_AUTO_IF_COMPATIBLE;
    else process.env.POS_ORDER_AUTO_IF_COMPATIBLE = previousAuto;
  });
  const originalReception = process.env.POS_ORDER_RECEPTION_ENABLED;
  process.env.POS_ORDER_RECEPTION_ENABLED = 'true';
  t.after(() => {
    if (originalReception === undefined) delete process.env.POS_ORDER_RECEPTION_ENABLED;
    else process.env.POS_ORDER_RECEPTION_ENABLED = originalReception;
  });
  const queued = [];
  const receptions = [];
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.STRIPE_SECRET_KEY;
  const originalActionKey = process.env.WEB_ACTION_SIGNING_KEY;
  process.env.WEB_ACTION_SIGNING_KEY = 'test-public-action-signing-key';
  process.env.STRIPE_SECRET_KEY = 'sk_test_unit';
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalKey == null) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = originalKey;
    if (originalActionKey == null) delete process.env.WEB_ACTION_SIGNING_KEY;
    else process.env.WEB_ACTION_SIGNING_KEY = originalActionKey;
  });
  let sale = { id: 1, customerId: 42, partnerId: 7, storeId: 12, code: 'PAYMENT-TEST', createdAt: new Date(), status: 'AWAITING_PAYMENT', products: [],
    stripeCheckoutSessionId: 'cs_payment_test',
    customerData: { paymentMode: 'card', paymentMethod: 'card', paymentStatus: 'awaiting_card_payment',
      email: 'saved@example.com', delivery: { method: 'PICKUP' } } };
  let writes = 0;
  const tx = {
    $executeRawUnsafe: async (_sql, ...args) => queued.push(args),
    $queryRawUnsafe: async sql => sql.includes("AS confirmedAt") ? [{ confirmedAt: new Date("2026-12-20T14:00:00Z") }] : [],
    $queryRaw: async () => [{ id: 42, utcNow: new Date("2026-12-20T14:00:00Z") }],
    posDevice: { findMany: async () => [] },
    webSession: { findMany: async () => [{storeId:12,partnerId:7,posReceptionCapable:true}] },
    orderReception: { create: async ({data}) => receptions.push(data) },
    customer: { updateMany: async () => ({count:0}) },
    sale: { findMany: async () => [{id: 9}], findUnique: async () => sale, update: async ({ data }) => {
      writes++; sale = { ...sale, ...data }; return sale;
    } },
  };
  const prisma = { orderReception: { findUnique: async () => ({ state: sale.status === "PAID" ? "WAITING" : "CANCELED", deadline: receptions[0]?.deadline }) }, partner: { findUnique: async () => null }, $transaction: async fn => fn(tx), $queryRawUnsafe: async () => [] };
  let paid = false;
  let purpose = 'order_checkout';
  globalThis.fetch = async (url, options) => {
    assert.equal(String(url), 'https://api.stripe.com/v1/checkout/sessions/cs_payment_test');
    assert.equal(options.method, 'GET');
    return { ok: true, text: async () => JSON.stringify({ id: 'cs_payment_test',
      payment_status: paid ? 'paid' : 'unpaid', payment_intent: 'pi_payment_test',
      customer_details: { email: 'stripe@example.com' }, metadata: { purpose, saleId: '1' } }) };
  };
  const app = express(); app.use(express.json()); app.use(checkoutRoutes(prisma));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const confirm = (context = {}) => originalFetch(`http://127.0.0.1:${server.address().port}/session/confirm`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: 'cs_payment_test', ...context }),
  });
  const unpaid = await confirm();
  assert.equal(unpaid.status, 409);
  assert.equal(writes, 0);
  assert.equal(sale.customerData.paymentStatus, 'awaiting_card_payment');

  paid = true;
  for (const context of [{ partnerId: 8, storeId: 12 }, { partnerId: 7, storeId: 13 }]) {
    const mismatch = await confirm(context);
    assert.equal(mismatch.status, 409);
    assert.equal((await mismatch.json()).error, 'payment_context_mismatch');
    assert.equal(writes, 0);
    assert.equal(sale.status, 'AWAITING_PAYMENT');
  }
  for (const context of [{ partnerId: 7 }, { partnerId: 0, storeId: 12 }, { partnerId: 7, storeId: 'bad' }]) {
    const invalid = await confirm(context);
    assert.equal(invalid.status, 400);
    assert.equal((await invalid.json()).error, 'invalid_checkout_context');
    assert.equal(writes, 0);
  }
  const confirmed = await confirm({ partnerId: 7, storeId: 12 });
  assert.equal(confirmed.status, 200);
  const confirmation = await confirmed.json();
  assert.equal(confirmation.awaitingAcceptance, true);
  assert.equal(confirmation.partnerId, 7);
  assert.equal(confirmation.storeId, 12);
  assert.equal(confirmation.notified, true);
  assert.equal(verifyPublicAction(confirmation.repeatReceipt, 'repeat'), 1);
  assert.equal(writes, 1);
  assert.equal(sale.status, 'PAID');
  assert.equal(sale.stripeConfirmedAt.toISOString(), '2026-12-20T14:00:00.000Z');
  assert.equal(sale.customerData.paymentMode, 'card');
  assert.equal(sale.customerData.paymentMethod, 'card');
  assert.equal(sale.customerData.paymentStatus, 'card_paid');
  assert.equal(sale.customerData.email, 'saved@example.com');
  assert.deepEqual(sale.customerData.delivery, { method: 'PICKUP' });
  assert.equal(formatSale(sale).paymentStatus, 'card_paid');
  assert.equal(formatSale(sale).ticketPurchase, 2);

  const repeated = await confirm();
  assert.equal(repeated.status, 200);
  const repeatedResult = await repeated.json();
  assert.equal(repeatedResult.notified, false);
  assert.equal(confirmation.trackingUntil, Date.parse('2026-12-21T14:00:00Z'));
  assert.equal(repeatedResult.trackingUntil, confirmation.trackingUntil);
  assert.deepEqual(queued, [['order-tracking:1', 'ORDER_TRACKING', '{"saleId":1}', 'PENDING']]);
  assert.equal(formatSale(sale).ticketPurchase, 2);
  assert.equal(repeatedResult.repeatReceipt, confirmation.repeatReceipt);
  assert.equal(writes, 1);
  const foreignPaid = await confirm({ partnerId: 8, storeId: 12 });
  assert.equal(foreignPaid.status, 409);
  assert.equal((await foreignPaid.json()).error, 'payment_context_mismatch');
  assert.equal(writes, 1);
  assert.equal(receptions.length, 1);
  assert.equal(receptions[0].deadline.toISOString(), '2026-12-20T14:05:00.000Z');
  sale.status = 'CANCELED';
  const canceled = await confirm();
  assert.equal((await canceled.json()).status, 'CANCELED');
  assert.equal(writes, 1);
  assert.equal(receptions.length, 1);
  purpose = 'boost_checkout';
  const boost = await confirm({ partnerId: 7, storeId: 12 });
  assert.equal(boost.status, 400);
  assert.equal((await boost.json()).error, 'not_order_checkout');
  assert.equal(writes, 1);
});
