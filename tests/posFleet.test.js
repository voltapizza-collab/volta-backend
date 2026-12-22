import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import posFleetRoutes from '../routes/posFleet.js';
import { posFleetOverview } from '../services/posFleetHealth.js';
import { isPublicWebRoute } from '../services/webAccess.js';

const now = Date.parse('2026-12-22T12:00:00Z');
const assignment = { release: { enabled: true, versionCode: 33, versionName: '0.3.30' } };
const device = {
  status: 'AUTHORIZED', updateAssignment: assignment, lastSeenAt: new Date(now - 600000),
  softwareStatus: { versionCode: 26, targetVersionCode: 27, state: 'installed', lastReportAt: new Date(now - 86400000) },
  session: { partner: { name: 'Test' }, store: { storeName: 'Central' }, tokenHash: 'secret' },
  publicKey: 'secret',
};

test('fleet uses the assigned release, maps version codes in one query and separates contact from reports', async () => {
  let queries = 0;
  const rows = [
    device,
    { ...device, softwareStatus: { versionCode: 33 }, lastSeenAt: new Date(now - 900001) },
    { ...device, softwareStatus: null, session: null, lastSeenAt: null },
    { ...device, status: 'SUSPENDED' },
    { ...device, status: 'REVOKED' },
    { ...device, updateAssignment: { release: { ...assignment.release, enabled: false } } },
    { ...device, updateAssignment: null, softwareStatus: { versionCode: 42 } },
    { ...device, softwareStatus: { versionCode: 42 } },
  ];
  const result = await posFleetOverview({
    posDevice: { findMany: async ({ select }) => {
      assert.equal(select.publicKey, undefined);
      assert.equal(select.softwareStatus.select.details, undefined);
      return rows;
    } },
    posSoftwareRelease: { findMany: async ({ where }) => {
      queries++;
      assert.deepEqual(where.versionCode.in, [26, 33, 42]);
      return [{ versionCode: 26, versionName: '0.3.23' }, { versionCode: 33, versionName: '0.3.30' }];
    } },
  }, now);
  const [first, second, third] = result.devices;
  assert.equal(queries, 1);
  assert.equal(first.installedVersion, '0.3.23');
  assert.equal(first.assignedVersion, '0.3.30');
  assert.equal(first.store, 'Central');
  assert.equal(first.recent, true);
  assert.equal(second.recent, false);
  assert.equal(third.recent, false);
  assert.equal(third.store, null);
  assert.equal(result.devices[6].installedCode, 42);
  assert.equal(result.devices[6].installedVersion, null);
  assert.deepEqual(result.devices.map(d => d.update), [
    'pending', 'current', 'unknown', 'unassigned', 'unassigned', 'unassigned', 'unassigned', 'current',
  ]);
  assert.doesNotMatch(JSON.stringify(result), /secret/);
});

test('fleet is read-only and restricted to global administrators', async t => {
  assert.equal(isPublicWebRoute('GET', '/pos-fleet'), false);
  let reads = 0;
  const app = express();
  app.use((req, res, next) => { if (req.get('role')) req.webSession = { role: req.get('role') }; next(); });
  app.use('/api/pos-fleet', posFleetRoutes({ posDevice: { findMany: async () => { reads++; return []; } } }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const url = 'http://127.0.0.1:' + server.address().port + '/api/pos-fleet';
  for (const role of ['', 'pos', 'backoffice']) assert.equal((await fetch(url, { headers: { role } })).status, 403);
  const headers = { role: 'global_admin' };
  assert.equal((await fetch(url, { method: 'POST', headers })).status, 404);
  assert.equal(reads, 0);
  const result = await fetch(url, { headers });
  assert.equal(result.status, 200);
  assert.match(result.headers.get('cache-control'), /no-store/);
  assert.deepEqual((await result.json()).devices, []);
  assert.equal(reads, 1);
});
