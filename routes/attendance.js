import express from 'express';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { incidentCounts, incidentRows } from '../services/attendanceIncidents.js';
import { historyFilter, historyRows } from '../services/attendanceHistory.js';
import { attendanceExport } from '../services/attendanceExport.js';
import { generateSixDigitPin } from '../services/posCredentials.js';
import { attendanceEnabled, digest, makeHash, requireStaffSession, checkAttempts, limitAttempts } from '../services/attendanceAccess.js';
import { sendSmtpEmail } from '../services/email.js';
import { workerEmail, attendancePinEmail } from '../services/attendanceEmail.js';
import { punch, workerLock } from '../services/attendance.js';
import { encryptWorkerPin, decryptWorkerPin } from '../services/attendancePin.js';
import { problem, summarize, validateSegments, validateExceptions, entryNeedsReview, reviewSelection } from '../services/attendanceRules.js';

const history = { reviews: { select: reviewSelection }, adjustments: { orderBy: { id: 'desc' } }, worker: { select: { name: true } } };
const positive = (value) => (Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 0);
const nameOf = (value) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120)
    throw problem(400, 'Introduce un nombre válido.');
  return value.trim();
};
const errors = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  if (!error.attendanceStatus) console.error('[attendance]', error.code || error.name);
  res
    .status(error.attendanceStatus || (error.code === 'P2002' ? 409 : 500))
    .json({ error: error.attendanceStatus ? error.message : 'No se pudo completar la operación.' });
};

export function attendancePos(db, { clock } = {}) {
  const router = express.Router();
  router.post('/punches', async (req, res) => {
    const session = req.posSession;
    if (!session || !attendanceEnabled())
      throw problem(403, 'Control horario deshabilitado.');
    const terminal = req.posDevice?.id
      ? 'sunmi:' + req.posDevice.id
      : 'web:' + digest('web-terminal', req.get('authorization'));
    res.set('Cache-Control', 'no-store').json(await punch(db, session, req.body, terminal, clock));
  });
  router.post('/operations/check', async (req, res) => {
    const { partnerId, storeId } = req.posSession || {};
    if (!storeId || !attendanceEnabled()) throw problem(403, 'Control horario deshabilitado.');
    const key = req.body?.operationId;
    if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key)) throw problem(400, 'Operación no válida.');
    const row = await db.attendanceShift.findFirst({
      where: { partnerId, storeId, OR: [{ entryKey: key }, { exitKey: key }] },
      select: { zone: true, enteredAt: true, exitedAt: true, entryKey: true },
    });
    res
      .set('Cache-Control', 'no-store')
      .json(row ? { at: row.entryKey === key ? row.enteredAt : row.exitedAt, zone: row.zone } : { at: null });
  });
  router.use(errors);
  return router;
}

async function withPin(partnerId, save) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const pin = generateSixDigitPin();
    const pinLookup = digest('pin', partnerId, pin);
    const data = { pinHash: await makeHash(pin), pinLookup, encryptedPin: encryptWorkerPin(pin, partnerId, pinLookup) };
    try {
      await save(data);
      return { pin };
    } catch (error) {
      if (error.code !== 'P2002') throw error;
    }
  }
  throw problem(409, 'Repite la generación del PIN.');
}

export function attendanceAdmin(db, { sendEmail = sendSmtpEmail } = {}) {
  const router = express.Router();
  router.use('/:storeId', async (req, res, next) => {
    const session = req.webSession;
    if (!attendanceEnabled()) throw problem(403, 'Control horario deshabilitado.');
    req.attendanceActor = requireStaffSession(session);
    const store = await db.store.findFirst({
      where: { id: positive(req.params.storeId), partnerId: session.partnerId },
      select: {
        id: true,
        partnerId: true,
        storeName: true,
        partner: { select: { name: true } },
        attendanceZone: true,
        hours: { select: { dayOfWeek: true, openTime: true, closeTime: true } },
      },
    });
    if (!store) throw problem(404, 'Tienda no encontrada.');
    res.set('Cache-Control', 'no-store');
    req.attendanceStore = store;
    next();
  });
  router.put('/:storeId/zone', async (req, res) => {
    const zone = req.body?.zone;
    if (typeof zone !== 'string' || !zone || zone.length > 64) throw problem(400, 'Zona horaria no válida.');
    try {
      new Intl.DateTimeFormat('es', { timeZone: zone });
    } catch {
      throw problem(400, 'Zona horaria no válida.');
    }
    await db.store.update({ where: { id: req.attendanceStore.id }, data: { attendanceZone: zone } });
    res.json({ zone });
  });
  async function listWorkers(req, res) {
    const { id, partnerId, attendanceZone, hours } = req.attendanceStore;
    const filters = req.method === 'POST' ? req.body || {} : {};
    const prefix = typeof filters.prefix === 'string' ? filters.prefix.trim().slice(0, 120) : '';
    const after = positive(filters.after);
    const workers = await db.attendanceWorker.findMany({
      where: {
        partnerId,
        ...(after ? { id: { gt: after } } : {}),
        ...(prefix ? { name: { startsWith: prefix } } : {}),
        ...(filters.company === true ? {} : { assignments: { some: { storeId: id } } }),
      },
      orderBy: { id: 'asc' },
      take: 51,
      select: {
        id: true,
        name: true,
        email: true,
        encryptedPin: true,
        pinLookup: true,
        assignments: {
          where: { storeId: id },
          select: { active: true, revision: true, segments: true, exceptions: true },
        },
      },
    });
    const counts = filters.incidents === true ? await incidentCounts(db, req.attendanceStore, workers.slice(0, 50).map((w) => w.id)) : null;
    res.json({
      zone: attendanceZone,
      hours,
      workers: workers
        .slice(0, 50)
        .map(({ assignments, encryptedPin, pinLookup, ...w }) => ({
          ...w, ...(counts ? { incidentCount: counts.get(w.id) || 0 } : {}), pin: decryptWorkerPin(encryptedPin, partnerId, pinLookup), assignment: assignments[0] || null,
        })),
      next: workers.length > 50 ? workers[49].id : null,
    });
  }
  router.get('/:storeId/workers', listWorkers);
  router.post('/:storeId/workers/search', listWorkers);
  router.post('/:storeId/workers', async (req, res) => {
    const { id, partnerId } = req.attendanceStore;
    const name = nameOf(req.body?.name);
    const email = workerEmail(req.body?.email);
    let workerId;
    const result = await withPin(partnerId, async (data) => {
      const created = await db.attendanceWorker.create({
        data: { ...data, partnerId, name, email, assignments: { create: { storeId: id, segments: [] } } },
        select: { id: true },
      });
      workerId = created.id;
    });
    res.status(201).json({ ...result, workerId });
  });
  router.put('/:storeId/workers/:workerId', async (req, res) => {
    const { id: storeId, partnerId, hours } = req.attendanceStore;
    const workerId = positive(req.params.workerId);
    const { active, segments, revision } = req.body || {};
    if (typeof active !== 'boolean' || !Number.isInteger(revision))
      throw problem(400, 'Asignación no válida.');
    const clean = active ? validateSegments(segments, hours) : [];
    const exceptions = active ? validateExceptions(req.body.exceptions || [], hours, clean) : [];
    await db.$transaction(async (tx) => {
      await workerLock(tx, workerId);
      const worker = await tx.attendanceWorker.findFirst({ where: { id: workerId, partnerId } });
      if (!worker) throw problem(404, 'Persona no encontrada.');
      const where = { workerId_storeId: { workerId, storeId } };
      const previous = await tx.attendanceAssignment.findUnique({ where });
      if ((previous?.revision || 0) !== revision)
        throw problem(409, 'La ficha ha cambiado. Vuelve a abrirla.');
      if (req.body.name !== undefined || req.body.email !== undefined)
        await tx.attendanceWorker.update({ where: { id: workerId }, data: {
          ...(req.body.name !== undefined ? { name: nameOf(req.body.name) } : {}),
          ...(req.body.email !== undefined ? { email: workerEmail(req.body.email) } : {}),
        } });
      await tx.attendanceAssignment.upsert({
        where,
        create: { workerId, storeId, active, segments: clean, exceptions },
        update: { active, ...(active ? { segments: clean, exceptions } : {}), revision: { increment: 1 } },
      });
    });
    res.json({ ok: true });
  });
  router.post('/:storeId/workers/:workerId/deactivate', async (req, res) => {
    const { id: storeId, partnerId } = req.attendanceStore;
    const workerId = positive(req.params.workerId);
    await db.$transaction(async (tx) => {
      await workerLock(tx, workerId);
      const worker = await tx.attendanceWorker.findFirst({
        where: { id: workerId, partnerId, assignments: { some: { storeId } } },
      });
      if (!worker) throw problem(404, 'Persona no encontrada.');
      await tx.attendanceAssignment.updateMany({
        where: { workerId, active: true },
        data: { active: false, revision: { increment: 1 } },
      });
    });
    res.json({ ok: true });
  });
  router.post('/:storeId/workers/:workerId/pin', async (req, res) => {
    const { id: storeId, partnerId } = req.attendanceStore;
    const workerId = positive(req.params.workerId);
    const worker = await db.attendanceWorker.findFirst({
      where: { id: workerId, partnerId, assignments: { some: { storeId, active: true } } },
    });
    if (!worker) throw problem(404, 'Persona no encontrada.');
    res.json(
      await withPin(partnerId, (data) => db.attendanceWorker.update({ where: { id: workerId }, data })),
    );
  });
  router.post('/:storeId/workers/:workerId/pin/email', async (req, res) => {
    const store = req.attendanceStore;
    const workerId = positive(req.params.workerId);
    const worker = await db.attendanceWorker.findFirst({
      where: { id: workerId, partnerId: store.partnerId, assignments: { some: { storeId: store.id, active: true } } },
      select: { name: true, email: true, encryptedPin: true, pinLookup: true },
    });
    if (!worker) throw problem(404, 'Persona no encontrada.');
    const email = workerEmail(worker.email);
    if (!email) throw problem(422, 'Guarda primero el correo electrónico de la persona.');
    const pin = decryptWorkerPin(worker.encryptedPin, store.partnerId, worker.pinLookup);
    if (!pin) throw problem(422, 'Restablece el PIN para poder enviarlo por correo.');
    const scope = ['pin-email', store.partnerId, workerId];
    await checkAttempts(db, ...scope);
    await limitAttempts(db, ...scope);
    let result;
    try {
      result = await sendEmail(attendancePinEmail({ ...worker, email, pin, business: store.partner.name, store: store.storeName }));
    } catch {
      throw problem(502, 'No se pudo confirmar el envío. Revisa el correo antes de volver a intentarlo.');
    }
    if (!result?.ok) throw problem(503, result?.reason === 'smtp_not_configured'
      ? 'El envío de correo no está configurado.' : 'No se pudo enviar el correo. Inténtalo más tarde.');
    res.json({ ok: true, email });
  });
  router.post('/:storeId/shifts/:shiftId/reviews', async (req, res) => {
    const { id: storeId, partnerId } = req.attendanceStore;
    const id = positive(req.params.shiftId);
    const { kind, decision, originalExit, revision } = req.body || {};
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (!['ENTRY', 'EXIT'].includes(kind) || !['ACCEPTED', 'REJECTED'].includes(decision) ||
      (kind === 'ENTRY' && decision !== 'ACCEPTED') || reason.length > 500 || (decision === 'REJECTED' && !reason))
      throw problem(400, 'Indica una decisión válida y un motivo para rechazar.');
    const target = await db.attendanceShift.findFirst({ where: { id, storeId, partnerId }, select: { workerId: true } });
    if (!target) throw problem(404, 'Fichaje no encontrado.');
    await db.$transaction(async (tx) => {
      await workerLock(tx, target.workerId);
      const shift = await tx.attendanceShift.findUnique({ where: { id }, include: history });
      if ((shift.exitedAt?.toISOString() || null) !== originalExit || (shift.adjustments[0]?.id || 0) !== revision)
        throw problem(409, 'El fichaje ha cambiado. Recarga el historial.');
      if (kind === 'ENTRY' ? !entryNeedsReview(shift.plannedStart, shift.enteredAt) : !(shift.flaggedAt && shift.exitedAt))
        throw problem(422, 'Este fichaje no requiere esa revisión.');
      const previous = shift.reviews.find((r) => r.kind === kind);
      if (previous && previous.status !== 'PENDING') throw problem(409, 'Este registro ya fue revisado.');
      if (kind === 'EXIT' && decision === 'ACCEPTED') {
        const next = await tx.attendanceShift.findFirst({ where: { workerId: target.workerId, id: { gt: id } }, orderBy: { id: 'asc' } });
        if (next && shift.exitedAt > next.enteredAt) throw problem(422, 'La salida se solapa con la jornada siguiente.');
      }
      const data = { status: decision, reason: reason || null, actor: req.attendanceActor, decidedAt: new Date() };
      if (previous) await tx.attendanceReview.update({ where: { id: previous.id }, data });
      else await tx.attendanceReview.create({ data: { shiftId: id, kind, ...data } });
    }, { isolationLevel: 'ReadCommitted' });
    res.json({ ok: true });
  });
  router.get('/:storeId/export', async (req, res) => {
    const store = req.attendanceStore;
    const stream = attendanceExport(db, store, req.query);
    const first = await stream.next();
    res.type('text/csv').attachment('fichajes-' + store.id + (req.query.workerId ? '-persona-' + req.query.workerId : '') + '.csv');
    async function* contents() {
      yield first.value;
      yield* stream;
    }
    await pipeline(Readable.from(contents()), res);
  });
  router.get('/:storeId/incidents', async (req, res) => {
    const workerId = positive(req.query.workerId);
    if (!workerId) throw problem(400, 'Selecciona una persona.');
    const rows = await incidentRows(db, req.attendanceStore, workerId, positive(req.query.before));
    res.json({ items: rows.slice(0, 50).map(summarize), next: rows.length > 50 ? rows[49].id : null });
  });
  router.get('/:storeId/shifts', async (req, res) => {
    const filter = historyFilter(req.attendanceStore, req.query);
    const rows = [];
    for await (const row of historyRows(db, filter, { before: positive(req.query.before) })) {
      rows.push(row);
      if (rows.length === 51) break;
    }
    res.json({ items: rows.slice(0, 50).map(summarize), next: rows.length > 50 ? rows[49].id : null });
  });
  router.post('/:storeId/shifts/:shiftId/adjustments', async (req, res) => {
    const { id: storeId, partnerId } = req.attendanceStore;
    const id = positive(req.params.shiftId);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const correctedEnd = new Date(req.body?.at);
    if (
      !reason ||
      reason.length > 500 ||
      typeof req.body.at !== 'string' ||
      !/(Z|[+-]\d{2}:\d{2})$/.test(req.body.at) ||
      !Number.isFinite(+correctedEnd) ||
      +correctedEnd > Date.now()
    )
      throw problem(400, 'Indica una hora pasada con zona horaria y un motivo.');
    const target = await db.attendanceShift.findFirst({
      where: { id, storeId, partnerId },
      select: { workerId: true },
    });
    if (!target) throw problem(404, 'Fichaje no encontrado.');
    await db.$transaction(
      async (tx) => {
        await workerLock(tx, target.workerId);
        const shift = await tx.attendanceShift.findUnique({ where: { id }, include: history });
        if (+correctedEnd < +shift.enteredAt)
          throw problem(422, 'La salida debe ser posterior a la entrada.');
        if (
          (shift.adjustments[0]?.id || 0) !== req.body.revision ||
          (shift.exitedAt?.toISOString() || null) !== req.body.originalExit
        )
          throw problem(409, 'El fichaje ha cambiado. Recarga el historial.');
        const next = await tx.attendanceShift.findFirst({
          where: { workerId: target.workerId, id: { gt: id } },
          orderBy: { id: 'asc' },
        });
        if (next && correctedEnd > next.enteredAt)
          throw problem(422, 'La salida se solapa con la jornada siguiente.');
        await tx.attendanceAdjustment.create({
          data: { shiftId: id, actor: req.attendanceActor, reason, correctedEnd },
        });
        await tx.attendanceShift.update({
          where: { id },
          data: {
            openWorkerId: null,
            flaggedAt:
              shift.flaggedAt ||
              (!shift.exitedAt && shift.dueAt && shift.dueAt <= new Date() ? shift.dueAt : null),
          },
        });
      },
      { isolationLevel: 'ReadCommitted' },
    );
    res.status(201).json({ ok: true });
  });
  router.use(errors);
  return router;
}
