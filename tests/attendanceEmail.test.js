import test from 'node:test';
import assert from 'node:assert/strict';
import { workerEmail, attendancePinEmail } from '../services/attendanceEmail.js';
import { attendanceReviewEmail } from '../services/attendanceNotifications.js';

test('worker email is optional and rejects malformed addresses and SMTP header injection', () => {
  for (const value of [undefined, null, '', '  ']) assert.equal(workerEmail(value), null);
  assert.equal(workerEmail(' person+work@example.com '), 'person+work@example.com');
  for (const value of [123, {}, 'person', 'a@b', 'a b@example.com', 'a@example.com,b@example.com', 'a@example.com\r\nBcc: other@example.com', 'a'.repeat(65) + '@example.com']) {
    assert.throws(() => workerEmail(value), { attendanceStatus: 400 });
  }
});

test('review email goes to the manager, keeps overnight dates and escapes names without including the PIN', () => {
  const shift = { id: 8, zone: 'Europe/Madrid', worker: { name: '<img src=x>', pin: '001234', email: 'worker@example.com' }, enteredAt: new Date('2026-11-06T17:00Z'), plannedStart: new Date('2026-11-06T17:00Z'), plannedEnd: new Date('2026-11-06T23:00Z'), flaggedAt: new Date('2026-11-07T01:00Z'), exitedAt: new Date('2026-11-07T02:00Z') };
  const store = { storeName: 'Central & <Sur>', partner: { name: 'Empresa', slug: 'empresa' }, email: 'manager@example.com', attendanceSettings: { managerEmail: 'obsolete@example.com' } };
  const mail = attendanceReviewEmail({ kind: 'EXIT', shift }, store);
  assert.equal(mail.to, 'manager@example.com');
  assert.match(mail.text, /7\/11\/2026, 3:00:00/);
  assert.match(mail.text, /Europe\/Madrid/);
  assert.ok(!mail.text.includes('001234') && !mail.text.includes('worker@example.com'));
  assert.ok(!mail.html.includes('<img'));
  assert.match(mail.html, /Central &amp; &lt;Sur&gt;/);
  assert.match(mail.html, /backoffice\/empresa/);
});

test('PIN email identifies the business and escapes all user content in HTML', () => {
  const mail = attendancePinEmail({ name: '<img src=x>', business: 'Pizza & <Co>', store: '<Central>', email: 'person@example.com', pin: '001234' });
  assert.equal(mail.to, 'person@example.com');
  assert.match(mail.text, /001234/);
  assert.match(mail.text, /Marcar jornada/);
  assert.match(mail.subject, /Pizza & <Co>/);
  assert.ok(!mail.html.includes('<img'));
  assert.match(mail.html, /Pizza &amp; &lt;Co&gt;/);
  assert.match(mail.html, /&lt;Central&gt;/);
});
