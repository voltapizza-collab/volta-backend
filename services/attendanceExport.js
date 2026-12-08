import { historyFilter, historyRows } from './attendanceHistory.js';
import { summarize } from './attendanceRules.js';
const csv = (values) =>
  values
    .map((value) => {
      let text = value instanceof Date ? value.toISOString() : String(value ?? '');
      if (/^[\s]*[=+@-]|^[\t\n\r]/.test(text)) text = "'" + text;
      return '"' + text.replaceAll('"', '""') + '"';
    })
    .join(';') + '\r\n';

export async function* attendanceExport(db, store, month) {
  const filter = historyFilter(store, typeof month === 'string' ? { month } : month);
  yield '\ufeff' +
    csv([
      'Registro',
      'Trabajador',
      'Nombre',
      'Zona',
      'Entrada UTC',
      'Salida original UTC',
      'Salida efectiva UTC',
      'Inicio previsto UTC',
      'Fin previsto UTC',
      'Incidencia desde UTC',
      'Minutos registrados',
      'Minutos sobre lo previsto',
      'Estado',
      'Corrección',
      'Autor',
      'Fecha corrección UTC',
      'Hora declarada UTC',
      'Motivo',
      'Origen entrada',
      'Origen salida',
      'Fin provisional UTC', 'Revisión entrada', 'Revisión salida', 'Minutos observados',
    ]);
  for await (const row of historyRows(db, filter)) {
      const s = summarize(row);
      const fields = [
        s.id,
        s.workerId,
        s.name,
        s.zone,
        s.enteredAt,
        s.exitedAt,
        s.effectiveEnd,
        s.plannedStart,
        s.plannedEnd,
        s.flaggedAt,
        s.workedMinutes,
        s.extraMinutes,
        s.state,
      ];
      yield csv([...fields, '', '', '', '', '', s.entryOrigin, s.exitOrigin, s.provisionalEnd, s.entryReview?.status, s.exitReview?.status, s.recordedMinutes]);
      for (const r of row.reviews || []) yield csv([...fields.slice(0, 10), '', '', 'Revisión ' + r.kind, r.id, r.actor, r.decidedAt, '', r.reason, s.entryOrigin, s.exitOrigin, s.provisionalEnd, r.kind === 'ENTRY' ? r.status : '', r.kind === 'EXIT' ? r.status : '', s.recordedMinutes]);
      for (const a of s.adjustments)
        yield csv([
          ...fields.slice(0, 10),
          '',
          '',
          'Corrección',
          a.id,
          a.actor,
          a.createdAt,
          a.correctedEnd,
          a.reason,
          s.entryOrigin,
          s.exitOrigin, s.provisionalEnd, s.entryReview?.status, s.exitReview?.status, s.recordedMinutes,
        ]);
  }
}
