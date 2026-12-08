import { problem } from './attendanceRules.js';

export function workerEmail(value) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || /[\x00-\x1f\x7f]/.test(value)) throw problem(400, 'Introduce un correo electrónico válido.');
  const email = value.trim();
  if (!email) return null;
  if (email.length > 254 || email.split('@')[0].length > 64 ||
    !/^[^\s<>@,;:"\\]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(email)) {
    throw problem(400, 'Introduce un correo electrónico válido.');
  }
  return email;
}

const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function attendancePinEmail({ name, email, pin, business, store }) {
  return {
    to: email,
    subject: 'Tu PIN de fichaje · ' + business,
    text: `Hola, ${name}.\n\nTu PIN personal de fichaje en ${business} es: ${pin}\n\nTienda: ${store}.\nEn el POS de cocina, pulsa el reloj (Marcar jornada), introduce este PIN y elige Entrada o Salida.\n\nEste PIN es personal. Si necesitas ayuda, contacta con la persona responsable de tu tienda.`,
    html: `<p>Hola, ${escape(name)}.</p><p>Tu PIN personal de fichaje en <strong>${escape(business)}</strong> es:</p><p style="font-size:28px;letter-spacing:5px;font-weight:bold">${escape(pin)}</p><p>Tienda: ${escape(store)}.</p><p>En el POS de cocina, pulsa el reloj (<strong>Marcar jornada</strong>), introduce este PIN y elige <strong>Entrada</strong> o <strong>Salida</strong>.</p><p>Este PIN es personal. Si necesitas ayuda, contacta con la persona responsable de tu tienda.</p>`,
  };
}
