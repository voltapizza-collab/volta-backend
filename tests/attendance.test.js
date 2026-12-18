import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateSegments,
  validateExceptions,
  matchShift,
  requireEntryShift,
  deadline,
  unplannedDeadline,
  summarize,
  monthRange,
  entryNeedsReview,
} from '../services/attendanceRules.js';

const slot = (dayOfWeek, openTime, closeTime) => ({ dayOfWeek, openTime, closeTime });
const zone = 'Europe/Madrid';
test('split shifts fit actual opening windows, including Sunday to Monday', () => {
  const hours = [slot(0, 1200, 120), slot(1, 600, 840), slot(1, 1020, 1320)];
  const good = [slot(1, 0, 120), slot(1, 660, 840), slot(1, 1080, 1260)];
  assert.deepEqual(validateSegments(good, hours), good);
  assert.throws(() => validateSegments([slot(1, 780, 1080)], hours));
  assert.throws(() => validateSegments([slot(0, 1320, 60), slot(1, 0, 90)], hours));
});

test('entry grace includes exactly fifteen minutes; earlier or unplanned entries require review', () => {
  const start = new Date('2026-11-06T17:00Z');
  assert.equal(entryNeedsReview(start, new Date(+start - 15 * 60_000)), false);
  assert.equal(entryNeedsReview(start, new Date(+start - 15 * 60_000 - 1)), true);
  assert.equal(entryNeedsReview(start, new Date(+start + 60_000)), false);
  assert.equal(entryNeedsReview(null, start), true);
});

test('late exit remains observed until accepted; rejection and corrections preserve original facts', () => {
  const base = { enteredAt: new Date('2026-11-06T17:00Z'), plannedStart: new Date('2026-11-06T17:00Z'), plannedEnd: new Date('2026-11-06T23:00Z'), flaggedAt: new Date('2026-11-07T01:00Z'), exitedAt: new Date('2026-11-07T02:00Z') };
  const pending = summarize(base);
  assert.equal(pending.recordedMinutes, 540);
  assert.equal(pending.workedMinutes, null);
  assert.equal(pending.provisionalEnd, base.plannedEnd);
  const review = { kind: 'EXIT', status: 'ACCEPTED', decidedAt: new Date('2026-11-08T12:00Z') };
  const accepted = summarize({ ...base, reviews: [review] });
  assert.equal(accepted.extraMinutes, 180);
  assert.equal(accepted.effectiveEnd, base.exitedAt);
  const rejected = summarize({ ...base, reviews: [{ ...review, status: 'REJECTED' }] });
  assert.equal(rejected.exitedAt, base.exitedAt);
  assert.equal(rejected.workedMinutes, null);
  const adjustment = { correctedEnd: base.plannedEnd, createdAt: new Date('2026-11-09T12:00Z') };
  assert.equal(summarize({ ...base, reviews: [review], adjustments: [adjustment] }).effectiveEnd, base.plannedEnd);
  adjustment.createdAt = new Date('2026-11-07T12:00Z');
  assert.equal(summarize({ ...base, reviews: [review], adjustments: [adjustment] }).effectiveEnd, base.exitedAt);
});
test('midnight belongs to the shift started on the previous day', () => {
  const plan = matchShift([slot(5, 1080, 0)], new Date('2026-11-06T16:57:00Z'), zone);
  assert.equal(plan.end.toISOString(), '2026-11-06T23:00:00.000Z');
  assert.equal(deadline(plan.end).toISOString(), '2026-11-07T01:00:00.000Z');
  assert.equal(
    matchShift([slot(5, 1320, 120)], new Date('2026-11-06T23:30:00Z'), zone).start.toISOString(),
    '2026-11-06T21:00:00.000Z',
  );
});
test('dated changes replace only that local start date and respect adjacent overnight shifts', () => {
  const all = Array.from({ length: 7 }, (_, i) => slot(i, 0, 1440));
  const weekly = [slot(5, 1320, 120), slot(6, 720, 840)];
  assert.throws(() =>
    validateExceptions([{ date: '2026-11-07', segments: [slot(6, 60, 180)] }], all, weekly),
  );
  const dayOff = validateExceptions([{ date: '2026-11-07', segments: [] }], all, weekly);
  assert.equal(matchShift(weekly, new Date('2026-11-07T11:30Z'), zone, dayOff), null);
  assert.ok(matchShift(weekly, new Date('2026-11-07T00:30Z'), zone, dayOff));
  assert.equal(monthRange('2026-03', zone).lt.toISOString(), '2026-03-31T22:00:00.000Z');
});
test('night shifts span real elapsed time across both DST changes', () => {
  for (const [start, hours] of [
    ['2026-03-28T21:00Z', 7],
    ['2026-10-24T20:00Z', 9],
  ]) {
    const plan = matchShift([slot(6, 1320, 360)], new Date(start), zone);
    assert.equal((plan.end - plan.start) / 3_600_000, hours);
  }
});
test('five-minute margin never rounds recorded time or awards time to an unclosed shift', () => {
  const start = new Date('2026-11-06T17:00Z'),
    end = new Date('2026-11-06T23:00Z');
  const base = { enteredAt: start, plannedStart: start, plannedEnd: end };
  for (const [delta, state] of [
    [-301, 'Salida anticipada'],
    [-300, 'Dentro del margen'],
    [300, 'Dentro del margen'],
    [301, 'Salida posterior'],
  ]) {
    const exitedAt = new Date(+end + delta * 1000);
    const result = summarize({ ...base, exitedAt });
    assert.equal(result.state, state);
    assert.equal(result.exitedAt, exitedAt);
  }
  const open = summarize({ ...base, flaggedAt: deadline(end) });
  assert.equal(open.workedMinutes, null);
  assert.equal(open.extraMinutes, null);
  assert.equal(summarize({ ...base, exitedAt: new Date(+end + 40 * 60_000) }).extraMinutes, 40);
});

test('missing shift uses the last closing on the entry day plus two hours in the store zone', () => {
  const hours = [slot(2, 1140, 1410), slot(2, 840, 1020)];
  const entered = new Date('2026-12-08T10:26:59Z');
  assert.equal(matchShift([hours[1]], entered, zone), null);
  assert.equal(unplannedDeadline(hours, entered, zone).toISOString(), '2026-12-09T00:30:00.000Z');
  assert.equal(unplannedDeadline(hours, entered, 'America/New_York').toISOString(), '2026-12-09T06:30:00.000Z');
  assert.equal(unplannedDeadline([], entered, zone).toISOString(), '2026-12-09T01:00:00.000Z');
  assert.equal(unplannedDeadline([slot(2, 480, 600)], new Date('2026-12-08T18:00Z'), zone).toISOString(), '2026-12-09T01:00:00.000Z');
});

test('overnight opening stays with its original day across midnight and DST', () => {
  const hours = [slot(6, 1080, 150), slot(0, 840, 1410)];
  for (const entered of ['2026-10-24T21:00Z','2026-10-25T00:10Z','2026-10-25T01:10Z'])
    assert.equal(unplannedDeadline(hours,new Date(entered),zone).toISOString(), '2026-10-25T03:30:00.000Z');
  assert.equal(unplannedDeadline(hours,new Date('2026-03-28T20:00Z'),zone).toISOString(), '2026-03-29T03:30:00.000Z');
});

test('clock-in requires both a valid local store opening and an assigned segment', () => {
  const hours = [slot(2, 840, 1410)];
  const scheduled = slot(2, 840, 1020);
  const assignment = {store:{hours,attendanceZone:zone},segments:[scheduled]};
  const entry = (time,patch={}) => requireEntryShift({...assignment,...patch}, new Date(time));
  const inside = '2026-12-08T14:00:00Z';
  for (const invalid of [[],[slot(2,0,0)],[slot(2,600,900)],[slot(3,840,1410)]])
    assert.throws(() => entry(inside,{store:{hours:invalid,attendanceZone:zone}}),{attendanceStatus:422});
  assert.throws(() => entry(inside,{segments:[]}),{attendanceStatus:422});
  assert.throws(() => entry(inside,{exceptions:[{date:'2026-12-08',segments:[]}]}),{attendanceStatus:422});
  assert.equal(entry(inside,{segments:[],exceptions:[{date:'2026-12-08',segments:[scheduled]}]}).end.toISOString(), '2026-12-08T16:00:00.000Z');
  assert.throws(() => entry('2026-12-08T10:59:59.999Z'),{attendanceStatus:422});
  assert.equal(entry('2026-12-08T11:00:00Z').start.toISOString(),'2026-12-08T13:00:00.000Z');
  assert.throws(() => entry('2026-12-08T16:00:00Z'),{attendanceStatus:422});
  const night = {store:{attendanceZone:zone,hours:[slot(2,1080,180)]},segments:[slot(2,1200,120)]};
  assert.equal(entry('2026-12-09T00:30:00Z',night).end.toISOString(),'2026-12-09T01:00:00.000Z');
});
