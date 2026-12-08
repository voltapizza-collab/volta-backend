import test from 'node:test';
import assert from 'node:assert/strict';
import { historyFilter, historyRows } from '../services/attendanceHistory.js';
const store = { id: 1, partnerId: 2, attendanceZone: 'Europe/Madrid' };

test('local dates include the full day through DST and select actual entry or exit', () => {
  const spring = historyFilter(store, { workerId: '4', from: '2026-03-29', to: '2026-03-29' });
  assert.equal(spring.where.workerId, 4);
  assert.equal(spring.where.enteredAt.lt - spring.where.enteredAt.gte, 23 * 3600000);
  const fall = historyFilter(store, { from: '2026-10-25', to: '2026-10-25', movement: 'exit' });
  assert.equal(fall.where.exitedAt.lt - fall.where.exitedAt.gte, 25 * 3600000);
  for (const bad of [{ from: '2026-02-30', to: '2026-03-01' }, { from: '2026-12-01', to: '2026-11-01' }, { timeFrom: '24:00' }, { workerId: '-1' }, { movement: 'other' }]) assert.throws(() => historyFilter(store, bad), { attendanceStatus: 400 });
});

test('nighttime filters include both sides of midnight and scanning continues past nonmatching batches', async () => {
  const filter = historyFilter(store, { from: '2026-11-01', to: '2026-11-30', movement: 'exit', timeFrom: '22:00', timeTo: '03:00' });
  assert.equal(filter.matches({ exitedAt: new Date('2026-11-07T02:00:59Z') }), true);
  assert.equal(filter.matches({ exitedAt: new Date('2026-11-07T02:01:00Z') }), false);
  assert.equal(filter.matches({ exitedAt: new Date('2026-11-06T21:00:00Z') }), true);
  assert.equal(filter.matches({ exitedAt: null }), false);
  const calls = [];
  const db = { attendanceShift: { findMany: async (args) => {
    calls.push(args);
    return calls.length === 1 ? Array.from({ length: 200 }, (_, i) => ({ id: 300 - i, exitedAt: new Date('2026-11-07T11:00Z') })) : [{ id: 100, exitedAt: new Date('2026-11-07T02:00Z') }];
  } } };
  const results = [];
  for await (const row of historyRows(db, filter)) results.push(row.id);
  assert.deepEqual(results, [100]);
  assert.equal(calls[1].where.id.lt, 101);
  assert.equal(calls[1].where.storeId, 1);
  assert.equal(calls[1].where.partnerId, 2);
});
