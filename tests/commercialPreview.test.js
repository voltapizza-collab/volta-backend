import test from 'node:test';
import assert from 'node:assert/strict';
import { resolvePreview, commercialPreview } from '../services/commercialPreview.js';
import { isPublicWebRoute } from '../services/webAccess.js';
import { signPublicAction } from '../services/publicCapabilities.js';

const partner = { slug: 'alba', name: 'Alba', currency: 'EUR', stores: [
  { id: 2, slug: 'centro', zipCode: '99999', deliveryEnabled: true },
  { id: 3, slug: 'sur', zipCode: '88888', deliveryEnabled: false },
] };
const row = { partner, code: 'VOL-ABC', kind: 'AMOUNT', variant: 'FIXED', amount: '5.00',
  status: 'ACTIVE', minAmount: '12', meta: { targeting: { storeIds: [2] }, private: 'secret' } };
const coupon = (changes = {}, extra = {}) => resolvePreview({ coupon: { findMany: async ({ where, select }) => {
  assert.deepEqual(where.code.in, ['ABC', 'VOL-ABC']);
  assert.ok(select.code && select.partner && !select.claimPhone && !select.assignedToId);
  return [{ ...row, ...changes }];
} } }, { kind: 'coupon', key: ' a b c ', ...extra });

test('public projection needs POST and keeps coupon codes, targeting and private fields out', async () => {
  assert.equal(isPublicWebRoute('POST', '/commercial-preview'), true);
  assert.equal(isPublicWebRoute('GET', '/commercial-preview'), false);
  const preview = await coupon();
  assert.deepEqual(preview.benefit, { type: 'amount', value: 5, minimum: 12 });
  assert.doesNotMatch(JSON.stringify(preview), /secret|99999|ABC|stores|claimPhone/);
  assert.equal(await coupon({}, { partnerSlug: 'other' }), null);
  assert.equal(await coupon({}, { storeSlug: 'missing' }), null);
  assert.equal((await coupon({}, { storeSlug: 'sur' })).benefit, null);
});

test('same code lookup as redemption, including exact match preference', async () => {
  const other = { ...row, code: 'ABC', partner: { ...partner, slug: 'bravo' } };
  const db = { coupon: { findMany: async () => [row, other] } };
  const input = { kind: 'coupon', key: 'ABC' };
  assert.equal((await resolvePreview(db, input)).partner.slug, 'bravo');
  assert.equal(await resolvePreview(db, { ...input, partnerSlug: 'alba' }), null);
});

test('unavailable coupons never advertise their amount', async () => {
  for (const change of [{ status: 'DISABLED' }, { usedCount: 1 }, { expiresAt: new Date(0) },
    { activeFrom: new Date('2100-01-01') }, { windowStart: 10, windowEnd: 10 }])
    assert.equal((await coupon(change)).benefit, null);
});

test('distinguishes QR claim, shipping, surprise, percentages and limits without writes', async () => {
  const qr = { campaign: 'CHANNEL_SHIFT', meta: { qrBenefit: 'DELIVERY_FREE' } };
  assert.deepEqual((await coupon(qr)).benefit, { type: 'claim' });
  assert.equal((await coupon({ ...qr, status: 'EXPIRED' })).benefit, null);
  assert.equal((await coupon({ amount: 0 })).benefit.type, 'delivery');
  assert.equal((await coupon({ campaign: 'SURPRISE_AMOUNT' })).benefit.type, 'surprise');
  assert.deepEqual((await coupon({ kind: 'PERCENT', percent: 15, maxAmount: 4 })).benefit,
    { type: 'percent', value: 15, cap: 4, minimum: 12 });
  assert.equal((await coupon({ kind: 'PERCENT', variant: 'RANGE', percentMin: 5, percentMax: 20 })).benefit.type, 'range');
});

test('private resources select only branding and require valid capability formats', async () => {
  let reads = 0;
  const model = { findUnique: async ({ select }) => {
    reads++;
    assert.deepEqual(select, { partner: { select: { name: true, slug: true, brandLogoUrl: true, brandPrimary: true } } });
    return { partner: { name: 'Alba' } };
  } };
  const db = { sale: model, productReviewRequest: model, reservation: model };
  process.env.WEB_ACTION_SIGNING_KEY = 'test-fixture';
  const token = signPublicAction('cancel', 7, Date.now() + 60000);
  for (const input of [{ kind: 'tracking', key: 'WEB-12345' }, { kind: 'review', key: 'bad' },
    { kind: 'reservation', key: '8', token }, { kind: 'reservation', key: '7' }])
    assert.equal(await resolvePreview(db, input), null);
  assert.equal(reads, 0);
  for (const input of [{ kind: 'tracking', key: 'WEB-' + 'A'.repeat(32) }, { kind: 'review', key: 'B'.repeat(24) },
    { kind: 'reservation', key: '7', token }])
    assert.deepEqual(await resolvePreview(db, input), { partner: { name: 'Alba' } });
  assert.equal(reads, 3);
});

test('built-in games do not upsert on preview', async () => {
  const db = { partner: { findUnique: async () => ({ id: 1, name: 'Alba' }) }, game: { findUnique: async () => null } };
  assert.equal((await resolvePreview(db, { kind: 'game', partnerSlug: 'alba', key: 'perfect-timing' })).name, 'Perfect Timing');
});

test('endpoint disables caching and does not return database errors', async () => {
  const res = { set(key, val) { this[key] = val; }, status(status) { this.code = status; return this; }, json(value) { this.body = value; } };
  await commercialPreview({})({ body: { kind: 'coupon', key: 'abc' } }, res);
  assert.equal(res['Cache-Control'], 'private, no-store');
  assert.equal(res.code, 503);
  assert.equal(res.body, null);
});
