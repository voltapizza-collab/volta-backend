const minute = 60_000;
const day = 1440 * minute;
const week = 7 * 1440;
const clocks = new Map();

export function problem(status, message) {
  return Object.assign(new Error(message), { attendanceStatus: status });
}

export function wallTime(instant, zone) {
  if (!clocks.has(zone))
    clocks.set(
      zone,
      new Intl.DateTimeFormat('en-GB', {
        timeZone: zone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }),
    );
  const parts = Object.fromEntries(
    clocks
      .get(zone)
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  return Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
}

// Resolve local boundaries across DST: use the first repeated start and last repeated end.
// A nonexistent spring boundary advances by the clock gap.
export function instantFor(wall, zone, end) {
  const offsets = [-day, 0, day].map((delta) => wallTime(wall + delta, zone) - (wall + delta));
  const candidates = [...new Set(offsets)].map((offset) => wall - offset).sort((a, b) => a - b);
  const matches = candidates.filter((value) => wallTime(value, zone) === wall);
  return new Date(matches.length ? matches[end ? matches.length - 1 : 0] : candidates[candidates.length - 1]);
}

function spans(s) {
  const start = s.dayOfWeek * 1440 + s.openTime;
  const end = s.dayOfWeek * 1440 + s.closeTime + (s.closeTime <= s.openTime ? 1440 : 0);
  return [start, end];
}

function validSegment(row) {
  return row && [row.dayOfWeek, row.openTime, row.closeTime].every(Number.isInteger) &&
    row.dayOfWeek >= 0 && row.dayOfWeek <= 6 &&
    row.openTime >= 0 && row.openTime < 1440 &&
    row.closeTime >= 0 && row.closeTime <= 1440 &&
    row.openTime !== row.closeTime;
}

export function validateSegments(segments, hours) {
  if (!Array.isArray(segments) || segments.length > 56) throw problem(400, 'Turnos no válidos.');
  const openings = hours
    .flatMap((h) => [-week, 0, week].map((delta) => spans(h).map((v) => v + delta)))
    .sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const [start, end] of openings) {
    const last = merged.at(-1);
    if (last && last[1] >= start) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  const used = [];
  return segments.map((row) => {
    if (!validSegment(row))
      throw problem(400, 'Tramo no válido.');
    const { dayOfWeek, openTime, closeTime } = row;
    const [start, end] = spans(row);
    if (!merged.some(([a, b]) => a <= start && b >= end))
      throw problem(422, 'El tramo queda fuera del horario de tienda. Revisa las aperturas.');
    if (used.some(([a, b]) => [-week, 0, week].some((offset) => start < b + offset && end > a + offset)))
      throw problem(422, 'Hay turnos solapados.');
    used.push([start, end]);
    return { dayOfWeek, openTime, closeTime };
  });
}

export function validateExceptions(input, hours, weekly = []) {
  if (!Array.isArray(input) || input.length > 366) throw problem(400, 'Excepciones no válidas.');
  const seen = new Set();
  const exceptions = input.map((row) => {
    const { date, segments } = row || {};
    if (typeof date !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || seen.has(date))
      throw problem(400, 'Fecha de excepción no válida o repetida.');
    const midnight = new Date(date + 'T00:00:00Z');
    if (
      !Number.isFinite(+midnight) ||
      midnight.toISOString().slice(0, 10) !== date ||
      !Array.isArray(segments)
    )
      throw problem(400, 'Fecha o tramos no válidos.');
    seen.add(date);
    const dayOfWeek = midnight.getUTCDay();
    return {
      date,
      segments: validateSegments(
        segments.map((s) => ({ ...s, dayOfWeek })),
        hours,
      ),
    };
  });
  const byDate = new Map(exceptions.map((e) => [e.date, e.segments]));
  for (const exception of exceptions) {
    const base = Date.parse(exception.date + 'T00:00:00Z');
    const intervals = [];
    for (const offset of [-1, 0, 1]) {
      const date = new Date(base + offset * day);
      const rows =
        byDate.get(date.toISOString().slice(0, 10)) ?? weekly.filter((s) => s.dayOfWeek === date.getUTCDay());
      for (const s of rows) {
        const start = offset * 1440 + s.openTime;
        const end = offset * 1440 + s.closeTime + (s.closeTime <= s.openTime ? 1440 : 0);
        if (intervals.some(([a, b]) => start < b && end > a))
          throw problem(422, 'La excepción se solapa con otro turno.');
        intervals.push([start, end]);
      }
    }
  }
  return exceptions;
}

export function matchShift(segments, now, zone, exceptions = []) {
  const wall = wallTime(now, zone);
  const today = Math.floor(wall / day) * day;
  const choices = [];
  for (const delta of [-day, 0, day]) {
    const date = today + delta;
    const localDate = new Date(date);
    const exception = exceptions.find((e) => e.date === localDate.toISOString().slice(0, 10));
    const planned = exception
      ? exception.segments
      : segments.filter((s) => s.dayOfWeek === localDate.getUTCDay());
    for (const row of planned) {
      const start = instantFor(date + row.openTime * minute, zone, false);
      const end = instantFor(
        date + (row.closeTime + (row.closeTime <= row.openTime ? 1440 : 0)) * minute,
        zone,
        true,
      );
      if (+now >= +start - 120 * minute && +now < +end && +end > +start) choices.push({ start, end, segment: row });
    }
  }
  // Prefer a segment already underway over the next segment's early entry window.
  return (
    choices.sort(
      (a, b) =>
        Number(+b.start <= +now) - Number(+a.start <= +now) ||
        Math.abs(a.start - now) - Math.abs(b.start - now),
    )[0] || null
  );
}

// Only new clock-ins use the current schedule. Never revalidate an exit,
// a retried operation or a historical record against today's opening hours.
export function requireEntryShift(assignment, now) {
  const { attendanceZone: zone, hours } = assignment.store;
  if (!zone) throw problem(422, 'Configura primero la zona horaria de la tienda.');
  const openings = hours.filter(validSegment);
  if (!openings.length)
    throw problem(422, 'La tienda no tiene horario configurado. Consulta al responsable.');
  const planned = matchShift(assignment.segments, now, zone, assignment.exceptions || []);
  if (!planned)
    throw problem(422, 'No tienes un turno asignado para esta hora en esta tienda. Consulta al responsable.');
  // A store may have changed its hours since the assignment was saved.
  validateSegments([planned.segment], openings);
  return planned;
}

export function monthRange(month, zone) {
  if (typeof month !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !zone)
    throw problem(400, 'Selecciona un mes y configura la zona de la tienda.');
  const [year, number] = month.split('-').map(Number);
  if (year < 2000 || year > 2200) throw problem(400, 'Mes no válido.');
  return {
    gte: instantFor(Date.UTC(year, number - 1, 1), zone, false),
    lt: instantFor(Date.UTC(year, number, 1), zone, false),
  };
}
export const deadline = (end) => new Date(+end + 120 * minute);

// The store's closing time is only a deadline anchor. It must not be used as
// an assigned shift, a clock-out or a duration worked.
export function unplannedDeadline(hours, enteredAt, zone) {
  const localDate = Math.floor(wallTime(enteredAt, zone) / day) * day;
  const weekday = new Date(localDate).getUTCDay();
  let overnight = null, lastClose = null;
  for (const { dayOfWeek, openTime, closeTime } of hours) {
    if (!Number.isInteger(openTime) || !Number.isInteger(closeTime) ||
        openTime < 0 || openTime >= 1440 || closeTime < 0 || closeTime > 1440 || openTime === closeTime) continue;
    if (dayOfWeek === (weekday + 6) % 7 && closeTime < openTime) {
      const end = instantFor(localDate + closeTime * minute, zone, true);
      if (end > enteredAt && (!overnight || end > overnight)) overnight = end;
    }
    if (dayOfWeek === weekday) {
      const end = instantFor(localDate + closeTime * minute + (closeTime < openTime ? day : 0), zone, true);
      if (!lastClose || end > lastClose) lastClose = end;
    }
  }
  // Prefer a previous day's service still in progress at the punch.
  const close = overnight || lastClose;
  if (close && deadline(close) > enteredAt) return deadline(close);
  // No usable opening on this date, or the grace period had already elapsed.
  return deadline(instantFor(localDate + day, zone, true));
}

export const entryNeedsReview = (start, enteredAt) => !start || +enteredAt < +start - 15 * minute;
export const reviewSelection = { id: true, kind: true, status: true, actor: true, reason: true, decidedAt: true, createdAt: true, notificationSentAt: true, notificationError: true };
export function summarize(row) {
  const entryReview = row.reviews?.find((r) => r.kind === 'ENTRY') || null;
  const exitReview = row.reviews?.find((r) => r.kind === 'EXIT') || null;
  const adjustment = row.adjustments?.[0];
  const lateExit = Boolean(row.exitedAt && row.flaggedAt);
  const acceptedLater = exitReview?.status === 'ACCEPTED' && (!adjustment || +new Date(exitReview.decidedAt) > +new Date(adjustment.createdAt));
  const effectiveEnd = acceptedLater ? row.exitedAt : adjustment?.correctedEnd ?? (lateExit ? null : row.exitedAt);
  const flaggedAt =
    row.flaggedAt || (!effectiveEnd && row.dueAt && row.dueAt <= new Date() ? row.dueAt : null);
  const deviation = effectiveEnd && row.plannedEnd ? +effectiveEnd - +row.plannedEnd : null;
  const worked = effectiveEnd ? +effectiveEnd - +row.enteredAt : null;
  const planned = row.plannedStart && row.plannedEnd ? +row.plannedEnd - +row.plannedStart : null;
  return {
    id: row.id,
    workerId: row.workerId,
    name: row.worker?.name,
    zone: row.zone,
    entryReview, exitReview,
    entryReviewPending: entryNeedsReview(row.plannedStart, row.enteredAt) && !entryReview,
    exitReviewPending: lateExit && !exitReview,
    provisionalEnd: row.flaggedAt ? row.plannedEnd : null,
    recordedMinutes: row.exitedAt ? Math.floor((row.exitedAt - row.enteredAt) / minute) : null,
    dueAt: row.dueAt,
    entryOrigin: row.entryOrigin,
    exitOrigin: row.exitOrigin,
    enteredAt: row.enteredAt,
    exitedAt: row.exitedAt,
    effectiveEnd,
    flaggedAt,
    plannedStart: row.plannedStart,
    plannedEnd: row.plannedEnd,
    workedMinutes: worked === null ? null : Math.floor(worked / minute),
    extraMinutes:
      worked === null || planned === null ? null : Math.max(0, Math.floor((worked - planned) / minute)),
    entryDeviationMinutes: row.plannedStart ? Math.trunc((row.enteredAt - row.plannedStart) / minute) : null,
    exitDeviationMinutes: deviation === null ? null : Math.trunc(deviation / minute),
    state: lateExit && exitReview?.status === 'REJECTED' && !effectiveEnd
      ? 'Salida rechazada · pendiente de regularizar'
      : lateExit && !effectiveEnd
      ? 'Salida posterior · pendiente de revisión'
      : acceptedLater ? 'Salida posterior aceptada'
      : effectiveEnd
      ? row.adjustments?.length
        ? 'Corregido'
        : row.flaggedAt
          ? 'Salida tardía por revisar'
          : deviation === null
            ? 'Sin turno previsto'
            : deviation > 5 * minute
              ? 'Salida posterior'
              : deviation < -5 * minute
                ? 'Salida anticipada'
                : 'Dentro del margen'
      : flaggedAt
        ? 'Cierre provisional · salida sin marcar'
        : row.plannedEnd
          ? 'Abierto'
          : 'Abierto sin turno previsto',
    adjustments: row.adjustments || [],
  };
}
