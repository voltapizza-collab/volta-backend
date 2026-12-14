import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { loadStoreMenuProducts } from '../services/storeMenuProducts.js';
import partnerCategoriesRoutes from '../routes/partnerCategories.js';

test('category positions follow the partner across stores, including zero and missing overrides', async () => {
  const db = {
    async $queryRawUnsafe(sql, storeId, ingredientStoreId, partnerId) {
      assert.equal(storeId, ingredientStoreId);
      assert.match(sql, /pc\.position AS partnerPosition/i);
      assert.match(sql, /pc\.categoryId = p\.categoryId AND pc\.partnerId = p\.partnerId/);
      return [
        { id: 1, categoryId: 11, position: 19, partnerPosition: partnerId === 7 ? 0 : 3, productActive: 1 },
        { id: 2, categoryId: 12, position: 0, partnerPosition: partnerId === 7 ? 3 : 0, productActive: 1 },
        { id: 3, categoryId: 13, position: 5, partnerPosition: null, productActive: storeId === 2 ? 0 : 1 },
        { id: 4, categoryId: 14, position: 1, partnerPosition: 2, categoryEnabled: 0, productActive: 1 },
      ];
    },
  };
  const menu = async (partner, store) => (await loadStoreMenuProducts(db, partner, store))
    .filter(p => p.stocks[0].active)
    .sort((a, b) => a.categoryRef.position - b.categoryRef.position)
    .map(p => [p.categoryId, p.categoryRef.position]);
  assert.deepEqual(await menu(7, 1), [[11, 0], [12, 3], [13, 5]]);
  assert.deepEqual(await menu(7, 2), [[11, 0], [12, 3]]);
  assert.deepEqual(await menu(8, 3), [[12, 0], [11, 3], [13, 5]]);
});

test('saving a feed order can never write the global order, even if partner storage fails', async t => {
  let globalWrites = 0;
  let updates = [];
  const db = {
    partner: { findUnique: async () => ({ id: 7, slug: 'shop' }) },
    category: { findMany: async () => [], update: () => { globalWrites++; } },
    $transaction: async operations => operations,
  };
  const app = express();
  app.use(express.json(), partnerCategoriesRoutes(db));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => server.close());
  const save = () => fetch('http://127.0.0.1:' + server.address().port + '/partners/7/categories/order', {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orderedIds: [11, 12] }),
  });
  assert.equal((await save()).status, 503);
  db.partnerCategory = { findMany: async () => [], update: args => args };
  db.$transaction = async () => { throw new Error('test transaction failed'); };
  assert.equal((await save()).status, 503);
  db.$transaction = async operations => { updates = operations; return operations; };
  assert.equal((await save()).status, 200);
  assert.deepEqual(updates, [11, 12].map((categoryId, position) => ({
    where: { partnerId_categoryId: { partnerId: 7, categoryId } }, data: { position },
  })));
  assert.equal(globalWrites, 0);
});
