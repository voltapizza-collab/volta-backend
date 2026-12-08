import test from 'node:test';
import assert from 'node:assert/strict';
import { encryptWorkerPin, decryptWorkerPin } from '../services/attendancePin.js';

test('PIN display is encrypted, randomised and bound to the company and credential', () => {
  process.env.ATTENDANCE_SECRET = 'test-secret-with-more-than-thirty-two-bytes';
  const pin = '001234', lookup = 'a'.repeat(64);
  const encrypted = encryptWorkerPin(pin, 7, lookup);
  assert.notEqual(encrypted, encryptWorkerPin(pin, 7, lookup));
  assert.ok(!encrypted.includes(pin));
  assert.equal(decryptWorkerPin(encrypted, 7, lookup), pin);
  assert.equal(decryptWorkerPin(encrypted, 8, lookup), null);
  assert.equal(decryptWorkerPin(encrypted, 7, 'b'.repeat(64)), null);
  const bytes = Buffer.from(encrypted.slice(3), 'base64');
  bytes[30] ^= 1;
  assert.equal(decryptWorkerPin('v1:' + bytes.toString('base64'), 7, lookup), null);
  process.env.ATTENDANCE_SECRET = 'different-secret-with-more-than-thirty-two-bytes';
  assert.equal(decryptWorkerPin(encrypted, 7, lookup), null);
});

test('legacy and malformed PIN storage never breaks the staff directory', () => {
  for (const value of [null, undefined, '', 'v2:invalid', 'v1:bad']) {
    assert.equal(decryptWorkerPin(value, 7, 'lookup'), null);
  }
});
