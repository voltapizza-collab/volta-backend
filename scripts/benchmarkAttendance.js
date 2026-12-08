import express from 'express';
import crypto from 'node:crypto';
import { setTimeout as pause } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';
import posIdentityRoutes from '../routes/posIdentity.js';
import { digest, canonicalRequest, randomToken } from '../services/posIdentity.js';
import { makeHash, digest as attendanceDigest } from '../services/attendanceAccess.js';
const url = process.env.ATTENDANCE_TEST_DATABASE_URL;
const target = new URL(url);
if (
  !['localhost', '127.0.0.1'].includes(target.hostname) ||
  target.pathname !== '/attendance_test' ||
  process.env.DATABASE_URL !== url
)
  throw Error('Usa una base local attendance_test aislada y la misma DATABASE_URL.');
const db = new PrismaClient({ datasources: { db: { url } } });
const fixture = crypto.randomUUID(),
  devices = [];
let server;
try {
  const partner = await db.partner.create({
    data: { slug: fixture, name: 'Carga local', country: 'ES', currency: 'EUR' },
  });
  process.env.ATTENDANCE_SECRET = crypto.randomBytes(40).toString('hex');
  process.env.ATTENDANCE_ENABLED = 'true';
  const segments = Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, openTime: 0, closeTime: 1440 }));
  for (let i = 0; i < 100; i++) {
    const pin = String(i + 100000),
      hash = await makeHash(pin);
    const st = await db.store.create({
      data: {
        partnerId: partner.id,
        slug: fixture + i,
        storeName: 'Local',
        address: 'Test',
        posPinHash: hash,
        attendanceZone: 'Europe/Madrid',
      },
    });
    const k = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
    const der = k.publicKey.export({ format: 'der', type: 'spki' });
    const dev = await db.posDevice.create({
      data: {
        id: crypto.randomUUID(),
        name: 'Lab',
        model: 'lab',
        publicKey: der.toString('base64'),
        publicKeyHash: digest(der),
      },
    });
    const token = randomToken();
    await db.posSession.create({
      data: {
        id: crypto.randomUUID(),
        deviceId: dev.id,
        storeId: st.id,
        partnerId: partner.id,
        tokenHash: digest(token),
        credentialFingerprint: digest(hash),
        expiresAt: new Date(Date.now() + 3600e3),
      },
    });
    await db.attendanceWorker.create({
      data: {
        partnerId: partner.id,
        name: 'Lab ' + i,
        pinHash: hash,
        pinLookup: attendanceDigest('pin', partner.id, pin),
        assignments: { create: { storeId: st.id, segments } },
      },
    });
    devices.push({ id: dev.id, key: k.privateKey, token, pin, open: false });
  }
  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    }),
  );
  app.use('/api/pos', posIdentityRoutes(db));
  server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  async function request(d, kind) {
    const path = '/api/pos/ui/api/' + (kind === 'poll' ? 'myorders/pending' : 'attendance/punches'),
      method = kind === 'poll' ? 'GET' : 'POST';
    const body =
      method === 'POST'
        ? JSON.stringify({ pin: d.pin, action: d.open ? 'out' : 'in', operationId: crypto.randomUUID() })
        : '';
    const authorization = 'Bearer ' + d.token,
      timestamp = String(Math.floor(Date.now() / 1000)),
      nonce = crypto.randomBytes(24).toString('base64url');
    const signature = crypto
      .sign(
        'sha256',
        Buffer.from(
          canonicalRequest({ deviceId: d.id, timestamp, nonce, method, path, body, authorization }),
        ),
        d.key,
      )
      .toString('base64');
    const started = performance.now();
    const res = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method,
      headers: {
        'content-type': 'application/json',
        authorization,
        'x-volta-device': d.id,
        'x-volta-time': timestamp,
        'x-volta-nonce': nonce,
        'x-volta-signature': signature,
      },
      body: body || undefined,
    });
    const data = await res.json();
    if (res.ok && kind !== 'poll') d.open = !d.open;
    return { kind, ms: performance.now() - started, status: res.status, error: data.error };
  }
  for (const d of devices) {
    const probe = await request(d, 'poll');
    if (probe.status !== 200) throw Error('La consulta POS de calentamiento falló: ' + probe.status);
  }
  function stats(xs) {
    const times = xs
      .filter((x) => x.status === 200)
      .map((x) => x.ms)
      .sort((a, b) => a - b);
    const quantile = (p) => (times.length ? Number(times[Math.ceil(times.length * p) - 1].toFixed(1)) : null);
    return {
      requests: xs.length,
      ok: times.length,
      p50ms: quantile(0.5),
      p95ms: quantile(0.95),
      p99ms: quantile(0.99),
      statuses: xs.reduce((n, x) => ({ ...n, [x.status]: (n[x.status] || 0) + 1 }), {}),
    };
  }
  const measurements = new Map();
  for (const rate of [0, 10, 10, 0, 50, 100, 100, 50]) {
    const tasks = [],
      start = performance.now();
    for (let i = 0; i < 100; i++) {
      await pause(Math.max(0, start + (1000 * i) / (rate || 10) - performance.now()));
      const terminal = devices[i % (rate <= 10 ? 10 : 100)];
      if (!rate || i % (rate / 10) === 0) tasks.push(request(terminal, 'poll'));
      if (rate) tasks.push(request(terminal, 'punch'));
    }
    const samples = measurements.get(rate) || [];
    samples.push(...(await Promise.all(tasks)));
    measurements.set(rate, samples);
    await pause(600);
  }
  for (const [rate, rows] of measurements)
    console.log(
      JSON.stringify({
        punchesPerSecond: rate,
        orders: stats(rows.filter((r) => r.kind === 'poll')),
        punches: stats(rows.filter((r) => r.kind === 'punch')),
      }),
    );
} catch (e) {
  console.log('Lab error', e.code || e.message);
  process.exitCode = 1;
} finally {
  if (server) await new Promise((r) => server.close(r));
  await db.$disconnect();
}
