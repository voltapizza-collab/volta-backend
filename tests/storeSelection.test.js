import test from 'node:test';
import assert from 'node:assert/strict';
import { selectStoreFields, storeSelection } from '../services/storeSelection.js';

test('ordinary store queries retain existing fields and filters without requiring attendance', () => {
  const args = { where: { partnerId: 1 }, include: { hours: { orderBy: { dayOfWeek: 'asc' } } } };
  const selected = selectStoreFields('Store', args);
  assert.equal(selected.select.attendanceZone, undefined);
  for (const name of ['id', 'storeName', 'active', 'posPinHash', 'posCredentialsEnabled']) {
    assert.equal(selected.select[name], true);
  }
  assert.deepEqual(selected.select.hours, args.include.hours);
  assert.equal(selected.include, undefined);
  assert.deepEqual(selected.where, args.where);
  assert.equal(args.select, undefined);
});

test('partner store lists and nested session-related reads also work before the attendance migration', () => {
  const selected = selectStoreFields('Partner', { include: { stores: true, _count: { select: { stores: true } } } });
  assert.equal(selected.include.stores.select.id, true);
  assert.equal(selected.include.stores.select.attendanceZone, undefined);
  assert.deepEqual(selected.include._count, { select: { stores: true } });
  const nested = selectStoreFields('Store', { include: { partner: { include: { stores: true } } } });
  assert.equal(nested.select.partner.include.stores.select.attendanceZone, undefined);
});

test('attendance explicitly requesting its zone remains supported', () => {
  const args = { select: { id: true, attendanceZone: true, hours: true } };
  assert.deepEqual(selectStoreFields('Store', args), args);
  const assignment = selectStoreFields('AttendanceAssignment', { include: { store: args } });
  assert.equal(assignment.include.store.select.attendanceZone, true);
});

test('record mutations retain data; aggregates and raw SQL are unchanged', async () => {
  const data = { storeName: 'Renamed' };
  const update = await storeSelection({ model: 'Store', action: 'update', args: { where: { id: 1 }, data } }, async (p) => p);
  assert.equal(update.args.data, data);
  assert.equal(update.args.select.attendanceZone, undefined);
  for (const action of ['count', 'aggregate', 'groupBy', 'updateMany', 'queryRaw']) {
    const params = { model: 'Store', action, args: { select: { _count: true } } };
    assert.equal(await storeSelection(params, async (p) => p), params);
  }
});
