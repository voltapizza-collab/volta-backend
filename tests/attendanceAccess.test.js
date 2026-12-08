import test from 'node:test';
import assert from 'node:assert/strict';
import { attendanceEnabled, requireStaffSession } from '../services/attendanceAccess.js';

test('one deployment switch enables attendance without a list of businesses', () => {
  process.env.ATTENDANCE_SECRET = 'test-secret-with-more-than-thirty-two-bytes';
  process.env.ATTENDANCE_ENABLED = 'false';
  assert.equal(attendanceEnabled(), false);
  process.env.ATTENDANCE_ENABLED = 'true';
  assert.equal(attendanceEnabled(), true);
  process.env.ATTENDANCE_SECRET = 'short';
  assert.equal(attendanceEnabled(), false);
});
test('existing authenticated business accounts access staff directly and supply the audit actor', () => {
  for (const [partnerId, partnerSlug] of [[1, 'business-a'], [987, 'business-b']]) {
    assert.equal(requireStaffSession({ role: 'backoffice', partnerId, partnerSlug }), 'backoffice:' + partnerSlug);
  }
});
test('staff management rejects missing sessions, other roles, demo and invalid account scope', () => {
  const valid = { role: 'backoffice', partnerId: 7, partnerSlug: 'business' };
  for (const session of [null, {}, { ...valid, role: 'pos' }, { ...valid, role: 'global_admin' }, { ...valid, isDemo: true }, { ...valid, partnerId: 0 }, { ...valid, partnerSlug: '' }]) {
    assert.throws(() => requireStaffSession(session), { attendanceStatus: 403 });
  }
});
