import { Prisma } from '@prisma/client';
import { historyInclude } from './attendanceHistory.js';

// One definition for the roster badges and the modal. Include legacy entries
// without a review row and provisional closures still lacking a real exit.
const pending = Prisma.sql`(
  ((s.plannedStart IS NULL OR s.enteredAt < DATE_SUB(s.plannedStart, INTERVAL 15 MINUTE))
    AND NOT EXISTS (SELECT 1 FROM AttendanceReview r WHERE r.shiftId=s.id AND r.kind='ENTRY' AND r.status<>'PENDING'))
  OR (s.flaggedAt IS NOT NULL AND s.exitedAt IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM AttendanceReview r WHERE r.shiftId=s.id AND r.kind='EXIT' AND r.status<>'PENDING'))
  OR (s.flaggedAt IS NOT NULL AND s.exitedAt IS NULL
    AND NOT EXISTS (SELECT 1 FROM AttendanceAdjustment a WHERE a.shiftId=s.id))
)`;

export async function incidentCounts(db, store, workerIds) {
  if (!workerIds.length) return new Map();
  const rows = await db.$queryRaw`SELECT s.workerId, COUNT(*) AS count FROM AttendanceShift s
    WHERE s.storeId=${store.id} AND s.partnerId=${store.partnerId}
    AND s.workerId IN (${Prisma.join(workerIds)}) AND ${pending} GROUP BY s.workerId`;
  return new Map(rows.map((row) => [row.workerId, Number(row.count)]));
}

export async function incidentRows(db, store, workerId, before = 0) {
  const ids = await db.$queryRaw`SELECT s.id FROM AttendanceShift s
    WHERE s.storeId=${store.id} AND s.partnerId=${store.partnerId} AND s.workerId=${workerId}
    AND (${before}=0 OR s.id<${before}) AND ${pending} ORDER BY s.id DESC LIMIT 51`;
  if (!ids.length) return [];
  return db.attendanceShift.findMany({ where: { storeId: store.id, partnerId: store.partnerId, id: { in: ids.map((row) => row.id) } }, orderBy: { id: 'desc' }, include: historyInclude });
}
