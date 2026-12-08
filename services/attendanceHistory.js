import { instantFor, wallTime, monthRange, problem, reviewSelection } from './attendanceRules.js';

const day = 86400000;
const date = (value) => {
  if (typeof value !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(value)) throw problem(400, 'Indica fechas válidas.');
  const parsed = Date.parse(value + 'T00:00:00Z');
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString().slice(0, 10) !== value) throw problem(400, 'Indica fechas válidas.');
  return parsed;
};
const time = (value) => {
  if (value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw problem(400, 'Indica horas válidas.');
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
};

export function historyFilter(store, query = {}) {
  const where = { storeId: store.id, partnerId: store.partnerId };
  if (query.workerId !== undefined) {
    if (!/^\d+$/.test(query.workerId) || !Number.isSafeInteger(Number(query.workerId)) || Number(query.workerId) < 1) throw problem(400, 'Persona no válida.');
    where.workerId = Number(query.workerId);
  }
  const movement = query.movement || 'entry';
  if (!['entry', 'exit'].includes(movement)) throw problem(400, 'Movimiento no válido.');
  const field = movement === 'entry' ? 'enteredAt' : 'exitedAt';
  if (query.from || query.to) {
    const from = date(query.from), to = date(query.to);
    if (to < from || to - from > 366 * day) throw problem(400, 'Selecciona un rango de hasta un año.');
    if (!store.attendanceZone) throw problem(400, 'Configura la zona horaria de la tienda.');
    where[field] = { gte: instantFor(from, store.attendanceZone, false), lt: instantFor(to + day, store.attendanceZone, false) };
  } else if (query.month) where[field] = monthRange(query.month, store.attendanceZone);
  else if (field === 'exitedAt') where.exitedAt = { not: null };
  const start = time(query.timeFrom), end = time(query.timeTo);
  if ((start !== null || end !== null) && (!store.attendanceZone || !(query.from || query.month))) throw problem(400, 'Selecciona fechas para filtrar por hora.');
  return { where, matches: (row) => {
    if (start === null && end === null) return true;
    if (!row[field]) return false;
    const wall = new Date(wallTime(row[field], store.attendanceZone));
    const minutes = wall.getUTCHours() * 60 + wall.getUTCMinutes();
    return start !== null && end !== null && start > end
      ? minutes >= start || minutes <= end
      : (start === null || minutes >= start) && (end === null || minutes <= end);
  } };
}

export const historyInclude = { reviews: { select: reviewSelection }, adjustments: { orderBy: { id: 'desc' } }, worker: { select: { name: true } } };

// Scan bounded batches so hour filtering and CSV use the same local-time semantics,
// without relying on MySQL's optional timezone tables or loading the whole history.
export async function* historyRows(db, filter, { before = 0 } = {}) {
  let cursor = before;
  while (true) {
    const rows = await db.attendanceShift.findMany({ where: { ...filter.where, ...(cursor ? { id: { lt: cursor } } : {}) }, orderBy: { id: 'desc' }, take: 200, include: historyInclude });
    for (const row of rows) if (filter.matches(row)) yield row;
    if (rows.length < 200) break;
    cursor = rows.at(-1).id;
  }
}
