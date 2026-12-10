import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import couponsRoutes from '../routes/coupons.js';
import { getOrderMinimum } from '../services/fulfillmentPolicy.js';
import { individualQrCouponData } from '../services/couponQrClaims.js';
import { evaluateCoupon } from '../services/couponEvaluation.js';

async function fixture(t) {
  const rows = [];
  const store = { id: 1, partnerId: 1, slug: 'centro', storeName: 'Centro', zipCode: '32004', active: true, acceptingOrders: true };
  const prisma = {
    coupon: {
      findUnique: async ({ where }) => rows.find(row => row.code === where.code) || null,
      findMany: async ({ where }) => where.code ? rows.filter(row => where.code.in.includes(row.code)) : rows,
      create: async ({ data }) => { const row = { id: rows.length + 100, ...data }; rows.push(row); return row; },
      count: async () => 0,
    },
    couponRedemption: { aggregate: async () => ({ _count: { _all: 0 }, _sum: { discountValue: 0 } }) },
    store: { findMany: async () => [store], findFirst: async () => store },
    partner: { findUnique: async () => ({ id: 1, slug: 'pizza' }) },
    $transaction: fn => fn(prisma),
  };
  const app = express(); app.use(express.json()); app.use(couponsRoutes(prisma));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const request = async (path, body) => {
    const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, body ? {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    } : {});
    return { status: response.status, body: await response.json() };
  };
  return { rows, request };
}
const payload = { partnerId: 1, storeIds: [1], campaignName: 'Delivery Free', code: 'DELIVERY_FREE_NEW', amount: 2.5 };

test('new direct shipping QR persists a shipping benefit and validates only shipping, preserving the minimum', async t => {
  const { rows, request } = await fixture(t);
  const created = await request('/channel-shift-qr', { ...payload, benefitType: 'DELIVERY_FREE_DIRECT' });
  assert.equal(created.status, 200);
  assert.equal(created.body.coupon.benefitType, 'DELIVERY_FREE_DIRECT');
  assert.equal(rows[0].amount, '0.00');
  assert.equal(rows[0].meta.deliveryFree, true);
  assert.deepEqual(rows[0].meta.targeting, { storeIds: [1], zipCodes: [] });
  assert.ok(!created.body.coupon.claimStats);
  assert.match(created.body.coupon.redeemUrl, /\/c\/DELIVERY_FREE_NEW$/);
  const resolved = await request('/resolve-link/DELIVERY_FREE_NEW');
  assert.ok(!resolved.body.mode);
  assert.match(resolved.body.redeemUrl, /coupon=DELIVERY_FREE_NEW/);
  for (const fee of [0, 2.5, 4]) {
    const result = await request('/validate', { partnerId: 1, storeId: 1, code: 'DELIVERY_FREE_NEW', subtotal: 10.99, deliveryFee: fee });
    assert.equal(result.body.coupon.type, 'DELIVERY_FREE');
    assert.equal(result.body.discount, fee);
    assert.equal(result.body.status, fee ? 'valid' : 'no_delivery_fee');
    const lines = [{ subtotal: 10.99 }, ...(fee ? [{ type: 'COUPON', subtotal: -fee }] : [])];
    const minimum = getOrderMinimum(lines, fee ? 'COURIER' : 'PICKUP', 9.99, fee);
    assert.equal(minimum.productSubtotal, 10.99);
    assert.equal(minimum.met, true);
  }
  assert.equal((await request('/channel-shift-qr?partnerId=1')).body.items[0].benefitType, 'DELIVERY_FREE_DIRECT');
});

test('a missing or contradictory benefit never creates a fixed product discount', async t => {
  const { rows, request } = await fixture(t);
  for (const benefitType of [undefined, '', 'UNKNOWN']) {
    assert.equal((await request('/channel-shift-qr', { ...payload, benefitType })).body.error, 'bad_benefit_type');
  }
  for (const campaignName of ['Delivery:free', 'ENVÍO GRATIS', 'Free delivery', 'Free shipping']) {
    const result = await request('/channel-shift-qr', { ...payload, code: 'TEST', campaignName, benefitType: 'FIXED_AMOUNT' });
    assert.equal(result.status, 400);
    assert.equal(result.body.error, 'shipping_benefit_type_required');
  }
  for (const code of ['ENVIO_GRATIS', 'VOL-DFTEST']) {
    assert.equal((await request('/channel-shift-qr', { ...payload, campaignName: 'Promo', code, benefitType: 'FIXED_AMOUNT' })).body.error, 'shipping_benefit_type_required');
  }
  assert.equal(rows.length, 0);
});

test('fixed product discounts and individual SMS claims retain their distinct flows', async t => {
  const { rows, request } = await fixture(t);
  const fixed = await request('/channel-shift-qr', { ...payload, campaignName: 'Descuento', code: 'SAVE', benefitType: 'FIXED_AMOUNT' });
  assert.equal(fixed.body.coupon.benefitType, 'FIXED_AMOUNT');
  assert.equal(rows[0].amount, '2.50');
  assert.equal(evaluateCoupon(rows[0], { eligibleSubtotal: 10.99, store: { id: 1 } }).discount, 2.5);
  const sms = await request('/channel-shift-qr', { ...payload, benefitType: 'DELIVERY_FREE', claimValidityDays: 20 });
  assert.equal(sms.body.coupon.benefitType, 'DELIVERY_FREE');
  assert.equal(rows[1].amount, '0.00');
  assert.equal(evaluateCoupon(rows[1], { deliveryFee: 2.5 }).status, 'claim_required');
  const issued = individualQrCouponData(rows[1], { id: 7 }, '+34600123456', new Date());
  assert.equal(evaluateCoupon(issued, { deliveryFee: 2.5, store: { id: 1 } }).discount, 2.5);
  assert.equal(evaluateCoupon(issued, { deliveryFee: 0, store: { id: 1 } }).discount, 0);
});

test('the repaired legacy direct token is correctly labeled in history', async t => {
  const { rows, request } = await fixture(t);
  rows.push({ id: 490, ...payload, campaign: 'CHANNEL_SHIFT', kind: 'AMOUNT', variant: 'FIXED', amount: '0.00',
    meta: { channelShiftQr: true, deliveryFree: true, targeting: { storeIds: [1] } } });
  assert.equal((await request('/channel-shift-qr?partnerId=1')).body.items[0].benefitType, 'DELIVERY_FREE_DIRECT');
});
