import { sendSmtpEmail } from './email.js';
import { workerEmail } from './attendanceEmail.js';

const html = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function attendanceReviewEmail(review, store) {
  const shift = review.shift;
  const time = (date) => date ? new Date(date).toLocaleString('es-ES', { timeZone: shift.zone }) : 'Sin turno previsto';
  const title = review.kind === 'ENTRY' ? 'Entrada pendiente de revisión' : 'Salida posterior al cierre provisional';
  const url = new URL('/backoffice/' + encodeURIComponent(store.partner.slug), process.env.ATTENDANCE_BACKOFFICE_URL || process.env.PUBLIC_FRONTEND_URL || 'https://voltapizza.com').href;
  const lines = [title, store.partner.name + ' · ' + store.storeName, 'Persona: ' + shift.worker.name,
    'Entrada registrada: ' + time(shift.enteredAt), 'Inicio previsto: ' + time(shift.plannedStart),
    'Fin previsto: ' + time(shift.plannedEnd),
    ...(review.kind === 'EXIT' ? ['Cierre provisional activado: ' + time(shift.flaggedAt), 'Salida registrada: ' + time(shift.exitedAt)] : []),
    'Zona horaria: ' + shift.zone, 'Registro: ' + shift.id,
    'Revisa el registro en Gestionar tienda → Personal → Fichajes e incidencias → Ver incidencias de la persona.',
    review.kind === 'EXIT'
      ? 'Aceptar salida valida la hora registrada y su duración. Rechazar salida conserva el cierre provisional y requiere un motivo; la marca real permanece en el historial.'
      : 'Pulsa Aceptar registro para dejar constancia de que has revisado esta entrada.',
    'La revisión conserva las marcas originales. El cierre automático no es un fichaje de salida.'];
  return { to: workerEmail(store.email), subject: title + ' · ' + store.storeName,
    text: lines.join('\n') + '\n' + url,
    html: lines.map((s) => '<p>' + html(s) + '</p>').join('') + '<p><a href="' + html(url) + '">Abrir backoffice para revisar</a></p>' };
}

// Persisted queue: the punch commits without waiting for SMTP. Lease prevents concurrent replicas
// from sending the same review. SMTP delivery is at-least-once if a process dies after acceptance.
export async function deliverAttendanceReviews(db, { sendEmail = sendSmtpEmail, now = new Date() } = {}) {
  const available = { notificationSentAt: null, status: 'PENDING', nextAttemptAt: { lte: now },
    OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }] };
  const candidates = await db.attendanceReview.findMany({ where: available, orderBy: { id: 'asc' }, take: 5, select: { id: true } });
  for (const candidate of candidates) {
    const lease = new Date(+now + 10 * 60_000);
    const claimed = await db.attendanceReview.updateMany({ where: { id: candidate.id, ...available }, data: { leaseUntil: lease, attempts: { increment: 1 } } });
    if (!claimed.count) continue;
    let error = null;
    try {
      const review = await db.attendanceReview.findUnique({ where: { id: candidate.id }, include: { shift: { include: { worker: { select: { name: true } } } } } });
      if (review.status !== 'PENDING') error = 'REVIEWED';
      else {
        const store = await db.store.findFirst({ where: { id: review.shift.storeId, partnerId: review.shift.partnerId },
          select: { storeName: true, partner: { select: { name: true, slug: true } }, email: true } });
        if (!store?.email || !workerEmail(store.email)) error = 'NO_RECIPIENT';
        else {
          const result = await sendEmail(attendanceReviewEmail(review, store));
          if (!result?.ok) error = result?.reason === 'smtp_not_configured' ? 'SMTP_NOT_CONFIGURED' : 'SEND_FAILED';
        }
      }
    } catch { error = 'SEND_UNCONFIRMED'; }
    await db.attendanceReview.updateMany({ where: { id: candidate.id, leaseUntil: lease }, data: {
      leaseUntil: null, notificationError: error,
      ...(error ? { nextAttemptAt: new Date(+now + 5 * 60_000) } : { notificationSentAt: new Date() }),
    } });
  }
}
