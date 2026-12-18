import { deliverAttendanceReviews } from './attendanceNotifications.js';
import { verifyPin } from './posIdentity.js';
import { attendanceEnabled, digest, limitAttempts, checkAttempts } from './attendanceAccess.js';
import { deadline, unplannedDeadline, matchShift, problem, entryNeedsReview } from './attendanceRules.js';

async function missingDeadline(db, shift) {
  if (shift.plannedEnd) return deadline(shift.plannedEnd);
  const store = await db.store.findFirst({
    where: { id: shift.storeId, partnerId: shift.partnerId },
    select: { hours: { select: { dayOfWeek: true, openTime: true, closeTime: true } } },
  });
  return unplannedDeadline(store?.hours || [], shift.enteredAt, shift.zone);
}

export function workerLock(tx, id) {
  return tx.$queryRaw`SELECT id FROM AttendanceWorker WHERE id=${id} FOR UPDATE`;
}

// A shift change can briefly bring many independent terminals to the same API process.
// Wait before opening a transaction. Reserve the crypto pool only while deriving a hash.
const hashSlots = 4;
const maxWaiting = 96;
const waiters = [];
let activeHashes = 0;
const hashBusy = () => problem(429, 'Hay otros fichajes en curso. Reintenta en unos segundos.');

async function verifyWorkerPin(pin, hash) {
  if (activeHashes < hashSlots) {
    activeHashes++;
  } else {
    if (waiters.length >= maxWaiting) throw hashBusy();
    await new Promise((resolve, reject) => {
      const ready = () => {
        clearTimeout(timer);
        resolve();
      };
      const timer = setTimeout(() => {
        waiters.splice(waiters.indexOf(ready), 1);
        reject(hashBusy());
      }, 2500);
      waiters.push(ready);
    });
  }
  try {
    return await verifyPin(pin, hash);
  } finally {
    const next = waiters.shift();
    if (next) next();
    else activeHashes--;
  }
}
export async function punch(db, session, body, terminal, clock = () => new Date()) {
  const { partnerId, storeId } = session;
  const { action, pin, operationId } = body || {};
  if (
    !['in', 'out'].includes(action) ||
    !/^\d{6}$/.test(pin) ||
    typeof pin !== 'string' ||
    typeof operationId !== 'string' ||
    !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(operationId)
  )
    throw problem(400, 'Fichaje no válido.');
  const scope = ['punch', partnerId, storeId, terminal || 'web'];
  const storeScope = ['store-errors', partnerId, storeId];
  await Promise.all([checkAttempts(db, ...scope), checkAttempts(db, ...storeScope)]);
  const pinLookup = digest('pin', partnerId, pin);
  const worker = await db.attendanceWorker.findUnique({
    where: { partnerId_pinLookup: { partnerId, pinLookup } },
  });
  const dummy = 'scrypt:' + '00'.repeat(16) + ':' + '00'.repeat(64);
  const valid = await verifyWorkerPin(pin, worker?.pinHash || dummy);
  if (!worker || !valid) {
    await Promise.all([limitAttempts(db, ...scope), limitAttempts(db, ...storeScope)]);
    throw problem(422, 'PIN o asignación no válidos.');
  }
  return db.$transaction(
    async (tx) => {
      await workerLock(tx, worker.id);
      const assignment = await tx.attendanceAssignment.findUnique({
        where: { workerId_storeId: { workerId: worker.id, storeId } },
        include: {
          worker: { select: { pinLookup: true, name: true } },
          store: { select: { attendanceZone: true } },
        },
      });
      if (!assignment || assignment.worker.pinLookup !== pinLookup)
        throw problem(422, 'PIN o asignación no válidos.');
      const existing = await tx.attendanceShift.findFirst({
        where: { OR: [{ entryKey: operationId }, { exitKey: operationId }] },
      });
      if (existing) {
        const same =
          existing.workerId === worker.id &&
          existing.storeId === storeId &&
          (action === 'in' ? existing.entryKey : existing.exitKey) === operationId;
        if (!same) throw problem(409, 'Operación ya utilizada.');
        return {
          name: assignment.worker.name,
          zone: existing.zone,
          at: action === 'in' ? existing.enteredAt : existing.exitedAt,
        };
      }
      const now = clock();
      const last = await tx.attendanceShift.findFirst({
        where: { workerId: worker.id },
        orderBy: { id: 'desc' },
        include: { adjustments: { take: 1, orderBy: { id: 'desc' } } },
      });
      // A punch may arrive before the first sweep after an upgrade.
      if (last?.openWorkerId && !last.dueAt) {
        last.dueAt = await missingDeadline(tx, last);
      }
      if (action === 'in') {
        if (!assignment.active) throw problem(422, 'PIN o asignación no válidos.');
        if (last?.openWorkerId && (!last.dueAt || last.dueAt > now))
          throw problem(409, 'Ya hay una entrada abierta.');
        if (last?.openWorkerId)
          await tx.attendanceShift.update({
            where: { id: last.id },
            data: { openWorkerId: null, dueAt: last.dueAt, flaggedAt: last.dueAt },
          });
        const zone = assignment.store.attendanceZone;
        if (!zone) throw problem(422, 'Configura primero la zona horaria de la tienda.');
        const planned = matchShift(assignment.segments, now, zone, assignment.exceptions || []);
        const created = await tx.attendanceShift.create({
          data: {
            workerId: worker.id,
            openWorkerId: worker.id,
            partnerId,
            storeId,
            zone,
            enteredAt: now,
            entryOrigin: terminal,
            entryKey: operationId,
            plannedStart: planned?.start,
            plannedEnd: planned?.end,
            dueAt: planned ? deadline(planned.end) : await missingDeadline(tx, { partnerId, storeId, enteredAt: now, zone }),
          },
        });
        if (entryNeedsReview(planned?.start, now)) await tx.attendanceReview.create({ data: { shiftId: created.id, kind: 'ENTRY' } });
      } else {
        if (
          !last ||
          last.storeId !== storeId ||
          last.exitedAt ||
          (last.adjustments.length && !last.flaggedAt)
        )
          throw problem(409, 'No hay una entrada pendiente de salida en esta tienda.');
        await tx.attendanceShift.update({
          where: { id: last.id },
          data: {
            exitedAt: now,
            dueAt: last.dueAt,
            exitKey: operationId,
            exitOrigin: terminal,
            openWorkerId: null,
            flaggedAt: last.flaggedAt || (last.dueAt && last.dueAt <= now ? last.dueAt : null),
          },
        });
        if (last.flaggedAt || (last.dueAt && last.dueAt <= now)) await tx.attendanceReview.create({ data: { shiftId: last.id, kind: 'EXIT' } });
      }
      return {
        name: assignment.worker.name,
        zone: action === 'in' ? assignment.store.attendanceZone : last.zone,
        at: now,
      };
    },
    { isolationLevel: 'ReadCommitted' },
  );
}

// Only open legacy punches lack a deadline. Match their original store and
// recheck the open state on write so an exit or correction always wins.
async function restoreDeadlines(db) {
  const missing = { dueAt: null, flaggedAt: null, exitedAt: null, openWorkerId: { not: null } };
  const rows = await db.attendanceShift.findMany({
    where: missing, orderBy: { id: 'asc' }, take: 100,
    select: { id: true, partnerId: true, storeId: true, enteredAt: true, plannedEnd: true, zone: true },
  });
  for (const row of rows) {
    const dueAt = await missingDeadline(db, row);
    await db.attendanceShift.updateMany({
      where: { ...missing, id: row.id, partnerId: row.partnerId, storeId: row.storeId },
      data: { dueAt },
    });
  }
  return rows.length;
}

export async function flagOverdue(db, now = new Date(), restore = true) {
  if (restore) await restoreDeadlines(db);
  return db.$executeRaw`UPDATE AttendanceShift SET flaggedAt=dueAt,openWorkerId=NULL
    WHERE flaggedAt IS NULL AND exitedAt IS NULL AND openWorkerId IS NOT NULL AND dueAt<=${now}
    ORDER BY dueAt LIMIT 500`;
}

export function startAttendanceSweep(db) {
  if (!attendanceEnabled()) return;
  let mailRunning = false;
  let nextRestore = 0;
  let stopped = false,
    timer;
  const tick = async () => {
    let delay = 15_000;
    try {
      const now = new Date();
      if ((await flagOverdue(db, now, false)) === 500) delay = 1000;
      // Recover old rows at startup and after a rolling upgrade. A recovery
      // failure must not stop scheduled closures or notifications.
      if (+now >= nextRestore) {
        try {
          const restored = await restoreDeadlines(db);
          if (restored) await flagOverdue(db, now, false);
          nextRestore = +now + (restored === 100 ? 1000 : 600_000);
        } catch {
          console.error('[attendance] No se pudieron completar los plazos de cierre.');
        }
      }
      if (!mailRunning) {
        mailRunning = true;
        void deliverAttendanceReviews(db).catch(() => console.error('[attendance] Avisos pendientes de reintento.')).finally(() => { mailRunning = false; });
      }
    } catch {
      console.error('[attendance] No se pudieron comprobar salidas pendientes.');
    } finally {
      if (!stopped) {
        timer = setTimeout(tick, delay);
        timer.unref();
      }
    }
  };
  void tick();
  return {
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
  };
}
