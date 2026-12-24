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

const checkFleet = (reports, history = []) => posFleetOverview({
  posDevice: { findMany: async () => reports.map(({ row, ...fields }, index) => ({
    ...device, id: String(index),
    softwareStatus: { ...device.softwareStatus, targetVersionCode: 33, ...fields },
    ...row,
  })) },
  posSoftwareRelease: { findMany: async () => [] },
  $queryRaw: async () => history,
}, now);

test('current target keeps its installer failure when consent expires, independently of connection', async () => {
  const timeoutAt = new Date(now - 90000000);
  const failure = { versionCode: 33, timeoutAt, failedAt: new Date(now - 89000000) };
  const pending = { state: 'pending', error: 'authorization_expired' };
  const { devices } = await checkFleet([
    pending,
    { ...pending, row: { lastSeenAt: new Date(now - 900001) } },
    { ...pending, row: { status: 'SUSPENDED' } },
    { state: 'healthy', versionCode: 33 },
    { ...pending, targetVersionCode: 32 },
    { ...pending, row: { updateAssignment: { ...assignment, assignedAt: new Date(now) } } },
    { ...pending, row: { updateAssignment: null } },
    { ...pending, row: { status: 'REVOKED' } },
    { ...pending, row: { updateAssignment: { release: { ...assignment.release, enabled: false } } } },
    { state: 'installed', versionCode: 33 },
  ], Array.from({ length: 10 }, (_, i) => ({ ...failure, deviceId: String(i) })));
  assert.deepEqual(devices[0].incident, {
    kind: 'failure', reason: 'installation_timeout', at: timeoutAt, approvalExpired: true,
  });
  assert.equal(devices[0].recent, true);
  assert.equal(devices[1].recent, false);
  assert.deepEqual(devices[1].incident, devices[0].incident);
  assert.ok(devices.slice(2).every(d => d.incident === null));
});

test('maps failures and required actions, ignoring routine progress and old releases', async () => {
  const { devices } = await checkFleet([
    { state: 'failed', error: 'installer_status_3' },
    { state: 'confirmation_required' },
    { state: 'failed', error: 'private_message' },
    { state: 'failed', error: 'update_connection_or_validation_failed', targetVersionCode: 0 },
    { state: 'waiting_permission', targetVersionCode: 26 },
    { state: 'waiting_safe', error: 'battery_below_30' },
    { state: 'waiting_safe', error: 'insufficient_storage' },
    { state: 'pending', error: 'authorization_expired' },
    { state: 'waiting_safe', error: 'operations_in_progress' },
    { state: 'scheduled' }, { state: 'installing' }, { state: 'pending' },
    { state: 'failed', targetVersionCode: 31, error: 'installation_timeout' },
    { state: 'failed', lastReportAt: null },
  ]);
  assert.deepEqual(devices.slice(0,8).map(d => d.incident.reason), [
    'installer_failed', 'installer_failed', 'update_failed', 'update_connection_or_validation_failed',
    'install_permission_required', 'battery_below_30', 'insufficient_storage', 'authorization_expired',
  ]);
  assert.ok(devices.slice(0,4).every(d => d.incident.kind === 'failure'));
  assert.ok(devices.slice(4,8).every(d => d.incident.kind === 'action'));
  assert.ok(devices.slice(8).every(d => d.incident === null));
  assert.doesNotMatch(JSON.stringify(devices), /private_message/);
});

test('connection uses signed contact at the exact 15 minute boundary, independently of checking for updates', async () => {
  const lastCheckAt = new Date(now);
  const { devices, recentMinutes } = await checkFleet([900000, 900001, null].map(age => ({
    lastCheckAt, row: { lastSeenAt: age === null ? null : new Date(now - age) },
  })));
  assert.equal(recentMinutes, 15);
  assert.deepEqual(devices.map(d => d.recent), [true, false, false]);
  assert.equal(devices[1].lastCheckAt, lastCheckAt);
});

test('offline installer failure survives lost reports and expiry but not success or a new release', async () => {
  const pending = { state: 'pending', error: 'authorization_expired', lastReportAt: new Date(now) };
  const history = ['0', '1', '2', '3'].map(deviceId => ({ deviceId, versionCode: 33, failedAt: null,
    firstError: deviceId === '3' ? 'update_signer_mismatch' : 'installer_status_8', firstErrorAt: String(now - 900000) }));
  const { devices } = await checkFleet([pending, { ...pending, versionCode: 33 },
    { ...pending, targetVersionCode: 31 }, pending], history);
  assert.deepEqual(devices[0].incident, { kind: 'failure', reason: 'installer_failed', at: new Date(now - 900000), approvalExpired: true });
  assert.equal(devices[1].incident, null);
  assert.equal(devices[2].incident, null);
  assert.equal(devices[3].incident.reason, 'update_signer_mismatch');
});