import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import storesRoutes, { loadStorefrontPricing } from '../routes/stores.js';
import { priceCheckoutLines } from '../services/checkoutPricing.js';

const partner = { id: 8 };
const clearance = {
  id: 30, isClearance: true, storeIds: [9], targetType: 'PRODUCT',
  productIds: [1], discountType: 'PERCENT', value: 40,
};

async function compare(t, { storeId = 9, discount = clearance, sales = true, incomplete = false } = {}) {
  const store = { id: storeId, partnerId: partner.id, active: true, latitude: 40, longitude: -3 };
  const rows = [1, 2, 3, 4, 5].map(id => ({
    id, name: 'Dish ' + id, category: 'Pizza', priceBySize: { M: 10 },
    selectSize: ['M'], productActive: true,
  }));
  if (incomplete) {
    rows[0].priceBySize = { M:'', L:12 };
    rows[1].selectSize = ['S','M'];
    rows[1].priceBySize = { S:0, M:10, XL:12 };
    rows.push({ ...rows[0], id: 6, launchAt: new Date('2099-01-01') });
  }
  const db = {
    partner: { findUnique: async () => partner }, store: { findFirst: async () => store },
    $queryRawUnsafe: async (sql, ...ids) => {
      if (sql.startsWith('SHOW COLUMNS')) return [{}];
      assert.deepEqual(ids, [storeId, storeId, partner.id]);
      return rows;
    },
    productReviewVote: { groupBy: async () => [] }, boostSetting: { findUnique: async () => ({}) },
    promo: { findMany: async () => [] }, directDiscount: { findMany: async () => [discount] },
    sale: {
      aggregate: async () => ({ _avg: { total: 10 } }),
      findMany: async () => sales ? [{
        date: new Date(), products: rows.map(({ id }) => ({
          pizzaId: id, qty: 6 - id, directDiscountId: id === 1 ? discount.id : null,
        })),
      }] : [],
    },
  };
  const app = express();
  app.use(storesRoutes(db));
  const server = await new Promise(resolve => {
    const listener = app.listen(0, '127.0.0.1', () => resolve(listener));
  });
  t.after(() => server.close());
  const response = await fetch('http://127.0.0.1:' + server.address().port + '/partner/store/menu');
  assert.equal(response.status, 200);
  const { menu, trending, upcoming } = await response.json();
  if (incomplete) {
    assert.equal(menu.some(p=>p.id===1),false);
    assert.deepEqual(upcoming,[]);
    assert.deepEqual(menu.find(p=>p.id===2).selectSize,['M']);
    assert.deepEqual(trending.find(p=>p.id===2).trendingPricing.basePriceBySize,{M:10});
  }
  const pricing = await loadStorefrontPricing(db, { partner, store, activeTopDeals: [discount] });
  const ids = trending.map(p => p.pizzaId);
  assert.deepEqual(pricing.menu.filter(p => p.trending).map(p => p.id), ids);
  const quote = (pizzaId, price) => priceCheckoutLines([{
    pizzaId, size: 'M', qty: 1, price, subtotal: price, trendingPricing: { band: 0.5 },
  }], pricing);
  for (const id of ids) {
    assert.ok(menu.find(p => p.pizzaId === id).trendingPricing);
    assert.equal(quote(id, 9.5)[0].subtotal, 9.5);
    assert.throws(() => quote(id, 9.49), /cart_price_changed/);
  }
  assert.throws(() => quote(5, 10), /cart_price_changed/);
  return { ids, pricing, quote };
}

test('clearance bestseller leaves all three published Trending slots payable', async t => {
  const { ids, pricing, quote } = await compare(t);
  assert.deepEqual(ids, [2, 3, 4]);
  const first = pricing.menu.find(p => p.id === 1);
  assert.equal(first.directDiscount.isClearance, true);
  assert.equal(first.priceBySize.M, 6);
  assert.throws(() => quote(1, 6), /cart_price_changed/);
});

test('a clearance category is excluded before filling slots without sales', async t => {
  const discount = { ...clearance, targetType: 'CATEGORY', categoryNames: ['Pizza'], productIds: [] };
  assert.deepEqual((await compare(t, { sales: false, discount })).ids, []);
  assert.deepEqual((await compare(t, { sales: false })).ids, [2, 3, 4]);
});

test('another store, exhausted clearance or ordinary deal keeps its normal ranking', async t => {
  for (const options of [{ storeId: 10 }, { discount: { ...clearance, usageLimit: 5, usedCount: 5 } },
    { discount: { ...clearance, isClearance: false } }]) {
    assert.deepEqual((await compare(t, options)).ids, [1, 2, 3]);
  }
});

test('unpriced bestseller and upcoming product are excluded before ranking and checkout', async t => {
  const { ids, pricing } = await compare(t,{incomplete:true,storeId:10});
  assert.deepEqual(ids,[2,3,4]);
  assert.equal(pricing.menu.some(p=>p.id===1),false);
  assert.deepEqual(pricing.menu.find(p=>p.id===2).priceBySize,{M:10});
});
