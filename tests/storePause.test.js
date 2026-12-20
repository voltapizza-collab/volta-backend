import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import storesRoutes from '../routes/stores.js';

test('pause endpoint persists only the pause flag and rejects invalid input', async t => {
  const writes = [];
  const store = { id: 1, storeName: 'Central', partnerId: 7, active: true, acceptingOrders: true, operationsPaused: false };
  const rows = [];
  const prisma = {
    $transaction: fn => fn(prisma),
    $queryRawUnsafe: async () => [{ now: new Date() }],
    $queryRaw: async () => [],
    store: { findUnique: async () => store, update: async args => {
      writes.push(args);
      return Object.assign(store, args.data);
    } },
    storePause: {
      findFirst: async () => rows.find(row => !row.resumedAt),
      create: async ({ data }) => rows.push({ id: 1, startedAt: new Date(), startKnown: true, endKnown: true, ...data }),
      update: async ({ data }) => Object.assign(rows[0], data),
      findMany: async () => rows,
    },
  };
  const app = express(); app.use(express.json()); app.use(storesRoutes(prisma));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const patch = body => fetch(`http://127.0.0.1:${server.address().port}/1/operations-pause`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  for (const paused of [true, false]) {
    const response = await patch({ paused, active: false });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.operationsPaused, paused);
    assert.equal(data.active, true);
    assert.equal(data.acceptingOrders, true);
    assert.deepEqual(writes.at(-1).data, { operationsPaused: paused });
    assert.equal((await patch({ paused })).status, 200);
    assert.equal(rows.length, 1);
    assert.equal(Boolean(rows[0].resumedAt), !paused);
    const url = `http://127.0.0.1:${server.address().port}/1/operations-pause/history`;
    const history = await fetch(url);
    assert.match(history.headers.get('cache-control'), /no-store/);
    const body = await history.json();
    assert.equal(body.storeName, 'Central');
    assert.equal(body.pauses[0].newOrders, 0);
    assert.equal((await fetch(url + '?before=-1')).status, 400);
  }
  assert.equal((await patch({ paused: 'false' })).status, 400);
  assert.equal(writes.length, 2);
});
