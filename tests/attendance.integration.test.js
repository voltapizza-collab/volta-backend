import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import { attendanceAdmin, attendancePos } from '../routes/attendance.js';
import { verifyPin } from '../services/posIdentity.js';
import { punch, flagOverdue } from '../services/attendance.js';
import { deliverAttendanceReviews } from '../services/attendanceNotifications.js';
import { posUiScope } from '../routes/posUi.js';

const url = process.env.ATTENDANCE_TEST_DATABASE_URL;
test(
  'isolated MySQL: authorisation, shifts, concurrent punch, overdue, late exit and audited correction',
  { skip: !url },
  async (t) => {
    const target = new URL(url);
    assert.ok(['localhost', '127.0.0.1'].includes(target.hostname) && target.pathname === '/attendance_test');
    const db = new PrismaClient({ datasources: { db: { url } } });
    const testPartners = [];
    t.after(async () => { try { await db.attendanceReview.deleteMany({ where: { shift: { partnerId: { in: testPartners } } } }); } finally { await db.$disconnect(); } });
    const partner = await db.partner.create({
      data: { name: 'Test', slug: crypto.randomUUID(), country: 'ES', currency: 'EUR' },
    });
    const otherPartner = await db.partner.create({
      data: { name: 'Segundo negocio', slug: crypto.randomUUID(), country: 'ES', currency: 'EUR' },
    });
    const makeStore = (partnerId = partner.id) =>
      db.store.create({
        data: {
          partnerId,
          slug: crypto.randomUUID(),
          storeName: 'Test',
          address: 'Test',
          hours: {
            create: Array.from({ length: 7 }, (_, dayOfWeek) => ({
              dayOfWeek,
              openTime: 0,
              closeTime: 1440,
            })),
          },
        },
      });
    const store = await makeStore(),
      other = await makeStore();
    const foreignStore = await makeStore(otherPartner.id);
    process.env.ATTENDANCE_SECRET = crypto.randomBytes(32).toString('hex');
    process.env.ATTENDANCE_ENABLED = 'true';
    const sentEmails = [];
    let emailResult = { ok: true };
    const app = express();
    app.use(express.json());
    app.use(
      '/staff',
      (req, _res, next) => {
        const owner = req.get('x-test-company') === String(otherPartner.id) ? otherPartner : partner;
        const role = req.get('x-test-role') || 'backoffice';
        req.webSession = role === 'guest' ? null : { role: role === 'demo' ? 'backoffice' : role, isDemo: role === 'demo', partnerId: owner.id, partnerSlug: owner.slug };
        next();
      },
      attendanceAdmin(db, { sendEmail: async (mail) => {
        sentEmails.push(mail);
        if (emailResult instanceof Error) throw emailResult;
        return emailResult;
      } }),
    );
    app.use(
      '/api/pos/ui',
      (req, _res, next) => {
        req.posSession = { storeId: store.id, partnerId: partner.id };
        next();
      },
      posUiScope(db),
    );
    let posTime = '2026-11-06T17:00:00Z';
    app.use('/api/pos/ui/api/attendance', attendancePos(db, { clock: () => posTime ? new Date(posTime) : new Date() }));
    const server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    t.after(() => new Promise((resolve) => server.close(resolve)));
    async function request(path, method = 'GET', body, company = partner, role = 'backoffice') {
      const r = await fetch('http://127.0.0.1:' + server.address().port + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'x-test-role': role,
          authorization: 'Bearer test-' + company.id,
          'x-test-company': String(company.id),
        },
        body: JSON.stringify(body),
      });
      return {
        status: r.status,
        data: r.headers.get('content-type')?.includes('text/csv') ? await r.text() : await r.json(),
      };
    }
    testPartners.push(partner.id, otherPartner.id);
    const base = '/staff/' + store.id,
      pos = '/api/pos/ui/api/attendance';
    for (const role of ['guest', 'pos', 'global_admin', 'demo']) {
      assert.equal((await request(base + '/workers', 'GET', undefined, partner, role)).status, 403);
    }
    assert.equal((await request(base + '/workers')).status, 200);
    assert.equal((await request('/staff/' + other.id + '/workers')).status, 200);
    assert.equal((await request('/staff/' + foreignStore.id + '/workers')).status, 404);
    const secondBase = '/staff/' + foreignStore.id;
    assert.equal((await request(secondBase + '/workers', 'GET', undefined, otherPartner)).status, 200);
    assert.equal((await request(base + '/workers', 'GET', undefined, otherPartner)).status, 404);
    assert.equal((await request(secondBase + '/workers', 'POST', { name: 'Otra empresa' }, otherPartner)).status, 201);
    assert.equal((await request(base + '/workers')).data.workers.length, 0);
    assert.equal((await request(base + '/zone', 'PUT', { zone: 'Europe/Madrid' })).status, 200);
    assert.equal((await request(base + '/workers', 'POST', { name: 'Invalid', email: 'bad email' })).status, 400);
    const add = await request(base + '/workers', 'POST', { name: 'Persona', email: ' person@example.com ' });
    assert.equal(add.status, 201);
    let pin = add.data.pin;
    assert.ok(Number.isInteger(add.data.workerId));
    assert.equal(add.data.pinHash, undefined);
    const w = (await request(base + '/workers')).data.workers[0];
    assert.equal(add.data.workerId, w.id);
    assert.equal(w.pin, pin);
    assert.equal(w.email, 'person@example.com');
    assert.equal(sentEmails.length, 0);
    for (const field of ['pinHash', 'pinLookup', 'encryptedPin']) assert.equal(w[field], undefined);
    const stored = await db.attendanceWorker.findUnique({ where: { id: w.id } });
    assert.ok(stored.encryptedPin && !stored.encryptedPin.includes(pin));
    assert.equal(await verifyPin(pin, stored.pinHash), true);
    assert.equal((await request(base + '/workers/' + w.id + '/pin', 'POST', {}, otherPartner)).status, 404);
    const segments = [{ dayOfWeek: 5, openTime: 1080, closeTime: 0 }];
    assert.equal(
      (await request(base + '/workers/' + w.id, 'PUT', { active: true, revision: 1, segments, email: 'updated@example.com' })).status,
      200,
    );
    const emailPath = base + '/workers/' + w.id + '/pin/email';
    assert.equal((await request(emailPath, 'POST', {}, otherPartner)).status, 404);
    assert.equal((await request(emailPath, 'POST', {}, partner, 'pos')).status, 403);
    assert.equal(sentEmails.length, 0);
    assert.equal((await request(emailPath, 'POST', { to: 'ignored@example.com' })).status, 200);
    assert.equal(sentEmails[0].to, 'updated@example.com');
    assert.ok(sentEmails[0].text.includes(pin));
    emailResult = { ok: false, skipped: true, reason: 'smtp_not_configured' };
    assert.equal((await request(emailPath, 'POST', {})).status, 503);
    emailResult = new Error('private SMTP details');
    const failedMail = await request(emailPath, 'POST', {});
    assert.equal(failedMail.status, 502);
    assert.ok(!failedMail.data.error.includes('private SMTP details'));
    emailResult = { ok: true };
    await db.attendanceWorker.update({ where: { id: w.id }, data: { email: null } });
    assert.equal((await request(emailPath, 'POST', {})).status, 422);
    assert.equal(sentEmails.length, 3);
    await db.attendanceWorker.update({ where: { id: w.id }, data: { email: 'updated@example.com' } });
    const entry = { pin, action: 'in', operationId: crypto.randomUUID() };
    const send = (data) => request(pos + '/punches', 'POST', data);
    assert.equal((await send({ ...entry, pin: 'abcd' })).status, 400);
    posTime = '2026-11-05T17:00:00Z';
    const blocked = await send(entry);
    assert.equal(blocked.status, 422);
    assert.match(blocked.data.error, /No tienes un turno asignado/);
    assert.equal(await db.attendanceShift.count({ where: { workerId: w.id } }), 0);
    posTime = '2026-11-06T17:00:00Z';
    const first = await Promise.all([send(entry), send(entry)]);
    assert.deepEqual(
      first.map((a) => a.status),
      [200, 200],
    );
    assert.equal(first[0].data.at, first[1].data.at);
    assert.equal((await send({ ...entry, operationId: crypto.randomUUID() })).status, 409);
    const row = await db.attendanceShift.findFirst({ where: { workerId: w.id } });
    assert.ok(row.plannedStart && row.plannedEnd && row.dueAt);
    posTime = null;
    const now = Date.now();
    await db.attendanceShift.update({
      where: { id: row.id },
      data: {
        enteredAt: new Date(now - 9 * 3600000),
        plannedStart: new Date(now - 9 * 3600000),
        plannedEnd: new Date(now - 3 * 3600000),
        dueAt: new Date(now - 3600000),
      },
    });
    await flagOverdue(db);
    const overdue = (await request(base + '/shifts')).data.items[0];
    assert.equal(overdue.state, 'Cierre provisional · salida sin marcar');
    assert.equal(overdue.exitedAt, null);
    assert.equal(overdue.extraMinutes, null);
    const exit = { pin, action: 'out', operationId: crypto.randomUUID() };
    assert.equal((await send(exit)).status, 200);
    const status = await request(pos + '/operations/check', 'POST', { operationId: exit.operationId });
    const closed = (await request(base + '/shifts')).data.items[0];
    assert.equal(status.data.at, closed.exitedAt);
    assert.equal(closed.extraMinutes, null);
    assert.equal(closed.exitReview.status, 'PENDING');
    assert.ok(closed.recordedMinutes >= 540);
    const payload = {
      at: new Date(now - 3600000).toISOString(),
      reason: 'Declaración revisada',
      revision: 0,
      originalExit: closed.exitedAt,
    };
    assert.equal((await request(base + '/shifts/' + row.id + '/adjustments', 'POST', payload)).status, 201);
    assert.equal((await request(base + '/shifts/' + row.id + '/adjustments', 'POST', payload)).status, 409);
    const corrected = (await request(base + '/shifts')).data.items[0];
    assert.equal(corrected.adjustments[0].actor, 'backoffice:' + partner.slug);
    assert.equal(corrected.exitedAt, closed.exitedAt);
    assert.equal(corrected.effectiveEnd, payload.at);
    const month = new Date(now - 9 * 3600000)
      .toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' })
      .slice(0, 7);
    const csv = await request(base + '/export?month=' + month);
    assert.equal(csv.status, 200);
    assert.match(csv.data, /Declaración revisada/);
    assert.match(csv.data, /Salida original UTC/);
    assert.equal((await request('/staff/' + other.id + '/workers')).data.workers.length, 0);
    const directory = await request('/staff/' + other.id + '/workers/search', 'POST', {
      company: true,
      prefix: 'Pers',
    });
    assert.equal(directory.data.workers[0].id, w.id);
    assert.equal(directory.data.workers[0].pin, pin);
    assert.equal(
      (
        await request('/staff/' + other.id + '/workers/' + w.id, 'PUT', {
          active: true,
          revision: 0,
          segments: [],
        })
      ).status,
      200,
    );
    // Legacy records stay valid and are never silently rotated by a directory read.
    await db.attendanceWorker.update({ where: { id: w.id }, data: { encryptedPin: null } });
    assert.equal((await request(base + '/workers')).data.workers[0].pin, null);
    assert.equal((await request(emailPath, 'POST', {})).status, 422);
    assert.equal(sentEmails.length, 3);
    assert.equal(await verifyPin(pin, (await db.attendanceWorker.findUnique({ where: { id: w.id } })).pinHash), true);
    const reset = await request(base + '/workers/' + w.id + '/pin', 'POST', {});
    assert.equal(reset.status, 200);
    pin = reset.data.pin;
    entry.pin = pin;
    assert.equal((await request(base + '/workers')).data.workers[0].pin, pin);
    assert.equal((await request('/staff/' + other.id + '/workers')).data.workers[0].pin, pin);
    assert.equal(await verifyPin(pin, (await db.attendanceWorker.findUnique({ where: { id: w.id } })).pinHash), true);
    await t.test('fifteen-minute boundary, overnight provisional closure and concurrent late-exit approval', async () => {
      const person = (await request(base + '/workers', 'POST', { name: 'Frontera' })).data;
      const id = person.workerId;
      await request(base + '/workers/' + id, 'PUT', { active: true, revision: 1, segments });
      const session = { partnerId: partner.id, storeId: store.id };
      const at = (action, time, operationId = crypto.randomUUID()) => punch(db, session, { pin: person.pin, action, operationId }, 'test-clock', () => new Date(time));
      await at('in', '2026-11-06T16:45:00Z');
      let shift = await db.attendanceShift.findFirst({ where: { workerId: id }, include: { reviews: true } });
      assert.equal(shift.reviews.length, 0);
      assert.equal(shift.plannedEnd.toISOString(), '2026-11-06T23:00:00.000Z');
      await flagOverdue(db, new Date('2026-11-07T00:59:59Z'));
      assert.equal((await db.attendanceShift.findUnique({ where: { id: shift.id } })).flaggedAt, null);
      await flagOverdue(db, new Date('2026-11-07T01:00:00Z'));
      shift = await db.attendanceShift.findUnique({ where: { id: shift.id } });
      assert.equal(shift.flaggedAt.toISOString(), '2026-11-07T01:00:00.000Z');
      assert.equal(shift.exitedAt, null);
      const pendingClosure = await request(base + '/incidents?workerId=' + id);
      assert.equal(pendingClosure.data.items.length, 1);
      const directory = await request(base + '/workers/search', 'POST', { incidents: true });
      assert.equal(directory.data.workers.find((r) => r.id === id).incidentCount, 1);
      assert.equal((await request(base + '/incidents?workerId=' + id, 'GET', undefined, otherPartner)).status, 404);
      assert.equal((await request('/staff/' + other.id + '/incidents?workerId=' + id)).data.items.length, 0);
      const operation = crypto.randomUUID();
      await Promise.all([at('out', '2026-11-07T02:00:00Z', operation), at('out', '2026-11-07T02:00:00Z', operation)]);
      assert.equal(await db.attendanceReview.count({ where: { shiftId: shift.id, kind: 'EXIT' } }), 1);
      const reviewPath = base + '/shifts/' + shift.id + '/reviews';
      const decision = { kind: 'EXIT', decision: 'ACCEPTED', originalExit: '2026-11-07T02:00:00.000Z', revision: 0 };
      assert.equal((await request(reviewPath, 'POST', decision, otherPartner)).status, 404);
      const responses = await Promise.all([request(reviewPath, 'POST', decision), request(reviewPath, 'POST', decision)]);
      assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
      const accepted = (await request(base + '/shifts')).data.items.find((r) => r.id === shift.id);
      assert.equal(accepted.extraMinutes, 195); // Includes the fifteen observed minutes before the planned start.
      assert.equal(accepted.effectiveEnd, decision.originalExit);
      assert.equal(accepted.exitReview.actor, 'backoffice:' + partner.slug);
      assert.equal((await request(base + '/incidents?workerId=' + id)).data.items.length, 0);

      await at('in', '2026-11-13T16:44:59Z');
      shift = await db.attendanceShift.findFirst({ where: { workerId: id }, orderBy: { id: 'desc' }, include: { reviews: true } });
      assert.equal(shift.reviews[0].kind, 'ENTRY');
      assert.equal((await request(base + '/shifts/' + shift.id + '/reviews', 'POST', { kind: 'ENTRY', decision: 'ACCEPTED', originalExit: null, revision: 0 })).status, 200);
      // Out detects the threshold even if the sweep has not run yet.
      await at('out', '2026-11-14T02:00:00Z');
      const rejectPath = base + '/shifts/' + shift.id + '/reviews';
      const reject = { ...decision, decision: 'REJECTED', originalExit: '2026-11-14T02:00:00.000Z' };
      assert.equal((await request(rejectPath, 'POST', reject)).status, 400);
      assert.equal((await request(rejectPath, 'POST', { ...reject, reason: 'Horario contrastado con el responsable' })).status, 200);
      const rejected = (await request(base + '/shifts')).data.items.find((r) => r.id === shift.id);
      assert.equal(rejected.exitedAt, reject.originalExit);
      assert.equal(rejected.effectiveEnd, null);
      assert.equal(rejected.provisionalEnd, '2026-11-13T23:00:00.000Z');
      assert.equal(rejected.exitReview.status, 'REJECTED');
      assert.equal((await request(base + '/incidents?workerId=' + id)).data.items.length, 0);
      const exportResult = await request(base + '/export?month=2026-11');
      assert.match(exportResult.data, /ACCEPTED/);
      assert.match(exportResult.data, /REJECTED/);
      assert.match(exportResult.data, /Horario contrastado/);
      assert.match(exportResult.data, /2026-11-14T02:00:00.000Z/);
      assert.ok(exportResult.data.trim().split('\r\n').every((line) => line.split(';').length === 24));
      const query = '?workerId=' + id + '&from=2026-11-07&to=2026-11-07&movement=exit';
      const filtered = await request(base + '/shifts' + query);
      assert.equal(filtered.data.items.length, 1);
      assert.equal(filtered.data.items[0].exitedAt, decision.originalExit);
      assert.equal((await request(base + '/shifts' + query.replace('movement=exit', 'movement=entry'))).data.items.length, 0);
      assert.equal((await request(base + '/shifts' + query + '&timeFrom=22:00&timeTo=03:00')).data.items.length, 1);
      assert.equal((await request(base + '/shifts' + query + '&timeFrom=03:01')).data.items.length, 0);
      assert.equal((await request(base + '/shifts' + query.replace('workerId=' + id, 'workerId=' + w.id))).data.items.length, 0);
      await request('/staff/' + other.id + '/zone', 'PUT', { zone: 'Europe/Madrid' });
      assert.equal((await request('/staff/' + other.id + '/shifts' + query)).data.items.length, 0);
      assert.equal((await request(base + '/shifts' + query, 'GET', undefined, otherPartner)).status, 404);
      assert.equal((await request(base + '/shifts' + query.replace('2026-11-07&to', '2026-02-30&to'))).status, 400);
      const filteredCsv = await request(base + '/export' + query + '&timeFrom=02:59&timeTo=03:00');
      assert.match(filteredCsv.data, /2026-11-07T02:00:00.000Z/);
      assert.ok(!filteredCsv.data.includes('2026-11-14T02:00:00.000Z'));

    });
    await t.test('admin mail uses the store contact email, retries without blocking punches and claims once across replicas', async () => {
      const mails = [];
      const sendEmail = async (mail) => { mails.push(mail); return { ok: true }; };
      const future = new Date(Date.now() + 60_000);
      await db.attendanceSettings.upsert({ where: { storeId: store.id }, create: { storeId: store.id, managerEmail: 'obsolete@example.com' }, update: { managerEmail: 'obsolete@example.com' } });
      await deliverAttendanceReviews(db, { sendEmail, now: future });
      assert.equal(mails.length, 0);
      await db.store.update({ where: { id: store.id }, data: { email: 'admin@example.com' } });
      await request(secondBase + '/zone', 'PUT', { zone: 'Europe/Madrid' }, otherPartner);
      await db.store.update({ where: { id: foreignStore.id }, data: { email: 'second-admin@example.com' } });
      const foreignWorker = (await request(secondBase + '/workers', 'GET', undefined, otherPartner)).data.workers[0];
      assert.equal((await request(secondBase + '/workers/' + foreignWorker.id, 'PUT',
        { active: true, revision: 1, segments }, otherPartner)).status, 200);
      await punch(db, { partnerId: otherPartner.id, storeId: foreignStore.id },
        { pin: foreignWorker.pin, action: 'in', operationId: crypto.randomUUID() }, 'foreign-clock',
        () => new Date('2026-11-06T16:30:00Z'));
      await deliverAttendanceReviews(db, { sendEmail: async () => ({ ok: false, reason: 'smtp_not_configured' }), now: new Date(+future + 6 * 60_000) });
      const pending = await db.attendanceReview.findMany({ where: { status: 'PENDING', shift: { storeId: store.id } } });
      assert.ok(pending.length);
      assert.ok(pending.every((r) => !r.notificationSentAt && r.notificationError === 'SMTP_NOT_CONFIGURED'));
      await Promise.all([deliverAttendanceReviews(db, { sendEmail, now: new Date(+future + 12 * 60_000) }), deliverAttendanceReviews(db, { sendEmail, now: new Date(+future + 12 * 60_000) })]);
      assert.equal(mails.length, pending.length + 1);
      const ownMails = mails.filter((mail) => mail.to === 'admin@example.com');
      assert.equal(ownMails.length, pending.length);
      assert.ok(ownMails.every((mail) => !mail.text.includes(pin) && mail.text.includes(partner.slug) && !mail.text.includes(otherPartner.slug)));
      const foreignMail = mails.find((mail) => mail.to === 'second-admin@example.com');
      assert.ok(foreignMail.text.includes(otherPartner.slug) && !foreignMail.text.includes(partner.slug));
      await deliverAttendanceReviews(db, { sendEmail, now: new Date(+future + 18 * 60_000) });
      assert.equal(mails.length, pending.length + 1);
      assert.equal(sentEmails.length, 3); // Worker PIN emails only, no employee review notifications.
    });
    await t.test('a store with deleted hours rejects new entries but permits retry and exit', async () => {
      const shop = await makeStore();
      const path = '/staff/' + shop.id;
      await request(path + '/zone', 'PUT', { zone: 'Europe/Madrid' });
      const person = (await request(path + '/workers', 'POST', { name: 'Horario modificado' })).data;
      const workerId = person.workerId;
      const session = { partnerId: partner.id, storeId: shop.id };
      const at = (action, time, operationId = crypto.randomUUID()) => punch(db, session,
        { pin: person.pin, action, operationId }, 'clock', () => new Date(time));
      const time = '2026-11-06T17:00:00Z';
      await assert.rejects(at('in', time), { attendanceStatus: 422 });
      assert.equal((await request(path + '/workers/' + workerId, 'PUT', {
        active: true, revision: 1, segments,
      })).status, 200);
      const operation = crypto.randomUUID();
      const entry = await at('in', time, operation);
      await db.storeHours.deleteMany({ where: { storeId: shop.id } });
      assert.deepEqual((await at('in', time, operation)).at, entry.at);
      await at('out', '2026-11-06T21:00:00Z');
      await assert.rejects(at('in', '2026-11-13T17:00:00Z'), /tienda no tiene horario/);
      assert.equal(await db.attendanceShift.count({ where: { workerId } }), 1);
      assert.equal(await db.attendanceReview.count({ where: { shift: {workerId} } }), 0);
    });
    await t.test('unplanned entry survives approval, recovers a legacy deadline and releases the next punch', async () => {
      const person = (await request(base + '/workers', 'POST', { name: 'Sin tramo' })).data;
      const workerId = person.workerId;
      await db.storeHours.updateMany({ where: { storeId: store.id, dayOfWeek: 2 }, data: { openTime: 840, closeTime: 1410 } });
      assert.equal((await request(base + '/workers/' + workerId, 'PUT', {
        active: true, revision: 1, segments: [{ dayOfWeek: 2, openTime: 840, closeTime: 1020 }],
      })).status, 200);
      const at = (action, time) => punch(db, { partnerId: partner.id, storeId: store.id },
        { pin: person.pin, action, operationId: crypto.randomUUID() }, 'clock', () => new Date(time));
      await assert.rejects(at('in', '2026-12-08T10:26:59Z'), { attendanceStatus: 422 });
      assert.equal(await db.attendanceShift.count({ where: { workerId } }), 0);
      // Reproduce a record from before the entry gate without bypassing it in production.
      const legacy = enteredAt => db.attendanceShift.create({ data: {
        workerId, openWorkerId: workerId, partnerId: partner.id, storeId: store.id, zone: 'Europe/Madrid',
        enteredAt: new Date(enteredAt), entryKey: crypto.randomUUID(),
        reviews: { create: { kind: 'ENTRY' } },
      } });
      const first = await legacy('2026-12-08T10:26:59Z');
      const due = '2026-12-09T00:30:00.000Z';
      assert.equal(first.plannedEnd, null);
      assert.equal(first.dueAt, null);
      const where = { id: first.id };
      const path = base + '/shifts/' + first.id;
      const incidents = () => request(base + '/incidents?workerId=' + workerId);
      assert.equal((await request(path + '/reviews', 'POST', {
        kind: 'ENTRY', decision: 'ACCEPTED', originalExit: null, revision: 0,
      })).status, 200);
      await flagOverdue(db, new Date('2026-12-09T00:29:59.999Z'));
      const before = await db.attendanceShift.findUnique({ where });
      assert.equal(before.dueAt.toISOString(), due);
      assert.equal(before.openWorkerId, workerId);
      assert.equal(before.flaggedAt, null);
      await flagOverdue(db, new Date(due));
      await flagOverdue(db, new Date(due));
      const closed = await db.attendanceShift.findUnique({ where });
      assert.equal(closed.openWorkerId, null);
      assert.equal(closed.flaggedAt.toISOString(), due);
      assert.equal(closed.exitedAt, null);
      assert.deepEqual(closed.enteredAt, first.enteredAt);
      const rows = (await incidents()).data.items;
      assert.equal(rows.length, 1);
      assert.equal(rows[0].entryReview.status, 'ACCEPTED');
      assert.equal(rows[0].effectiveEnd, null);
      assert.equal(rows[0].workedMinutes, null);
      assert.equal((await request(base + '/incidents?workerId=' + workerId, 'GET', undefined, otherPartner)).status, 404);
      const open = await legacy('2026-12-09T10:00:00Z');
      assert.equal((await request(path + '/adjustments', 'POST', {
        at: '2026-12-08T16:30:00Z', reason: 'Prueba', revision: 0, originalExit: null,
      })).status, 201);
      assert.ok(!(await incidents()).data.items.some(r => r.id === first.id));
      const assigned = [{ dayOfWeek: 4, openTime: 660, closeTime: 840 }];
      assert.equal((await request(base + '/workers/' + workerId, 'PUT', {
        active: true, revision: 2, segments: assigned,
      })).status, 200);
      await at('in', '2026-12-10T10:00:00Z');
      assert.equal((await db.attendanceShift.findUnique({where:{id:open.id}})).flaggedAt.toISOString(), '2026-12-10T01:00:00.000Z');
      assert.equal((await request(base + '/workers/' + workerId, 'PUT', {
        active: true, revision: 3, segments: [],
      })).status, 200);
      await at('out', '2026-12-11T01:01:00Z');
      const late = await db.attendanceShift.findFirst({ where: { workerId }, orderBy: { id: 'desc' }, include: { reviews:true } });
      assert.ok(late.reviews.some(r => r.kind === 'EXIT' && r.status === 'PENDING'));
    });
    const deactivated = await request(base + '/workers/' + w.id + '/deactivate', 'POST', {});
    assert.equal(deactivated.status, 200);
    assert.equal((await request(emailPath, 'POST', {})).status, 404);
    assert.equal(await db.attendanceAssignment.count({ where: { workerId: w.id, active: true } }), 0);
    assert.equal((await send({ ...entry, operationId: crypto.randomUUID() })).status, 422);
    assert.equal((await request(base + '/shifts')).data.items.filter((r) => r.workerId === w.id).length, 1);
    for (let i = 0; i < 15; i++) {
      const bad = await send({ ...entry, pin: pin === '000000' ? '000001' : '000000' });
      assert.equal(bad.status, 422);
    }
    assert.equal((await send(entry)).status, 429);
  },
);
