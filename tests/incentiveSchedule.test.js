import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import incentivesRoutes from '../routes/incentives.js';
import { incentiveCalendar } from '../services/incentiveSchedule.js';
import { catalogVariantIds } from '../services/incentiveVariants.js';

const at = value => Date.parse(value + 'Z');
const gift = { windowStart: 1260, windowEnd: 1439 };
const calendar = date => incentiveCalendar(at(date), 'Europe/Madrid');

test('continues past the last daily gift and stops at exclusive expiry', () => {
  const schedule = calendar('2026-12-29T22:59');
  const tomorrow = at('2026-12-30T20:00');
  assert.deepEqual(schedule(gift), { nextAt: tomorrow });
  assert.deepEqual(schedule({ ...gift, endsAt: new Date(tomorrow) }), {});
  assert.deepEqual(schedule({ ...gift, rewardPizza: { availableUntil: new Date(tomorrow) } }), {});
  assert.deepEqual(schedule({ ...gift, daysActive: [2] }), { nextAt: at('2027-01-05T20:00') });
  assert.deepEqual(schedule({ windowStart: 15, windowEnd: 15 }), {});
});

test('applies product launch, campaign dates and weekdays together, including distant starts', () => {
  const schedule = calendar('2026-12-29T22:59');
  const startsAt = new Date('2027-07-01T10:00Z');
  const launchAt = new Date('2027-07-02T19:35Z');
  const offer = { ...gift, startsAt, rewardPizza: { launchAt } };
  assert.deepEqual(schedule(offer), { nextAt: +launchAt });
  assert.deepEqual(schedule({ ...offer, daysActive: [0] }), { nextAt: at('2027-07-04T19:00') });
  assert.deepEqual(schedule({ startsAt }), { nextAt: +startsAt });
});

test('overnight ranges merge only across permitted local days', () => {
  const schedule = calendar('2026-12-29T22:30');
  const night = { windowStart: 1260, windowEnd: 60 };
  assert.deepEqual(schedule(night), { activeUntil: at('2026-12-30T00:00'), nextAt: at('2026-12-30T20:00') });
  assert.equal(schedule({ ...night, daysActive: [2] }).activeUntil, at('2026-12-29T23:00'));
  assert.equal(schedule({ ...night, daysActive: [3] }).nextAt, at('2026-12-29T23:00'));
  assert.equal(schedule({ ...night, endsAt: new Date('2026-12-29T22:35Z') }).activeUntil, at('2026-12-29T22:35'));
});

test('missing and repeated Sunday hours follow the local clock', () => {
  const sunday = { windowStart: 135, windowEnd: 165, daysActive: [0] };
  const spring = calendar('2027-03-27T23:30');
  assert.equal(spring(sunday).nextAt, at('2027-04-04T00:15'));
  assert.equal(spring({ ...sunday, windowEnd: 210 }).nextAt, at('2027-03-28T01:00'));
  assert.deepEqual(calendar('2027-10-31T00:30')(sunday), {
    activeUntil: at('2027-10-31T00:45'), nextAt: at('2027-10-31T01:15'),
  });
});

test('public endpoint chooses the nearest real slot across offers and returns the successor while active', async t => {
  const zone = process.env.TIMEZONE;
  process.env.TIMEZONE = 'Europe/Madrid';
  t.after(() => { if (zone) process.env.TIMEZONE = zone; else delete process.env.TIMEZONE; });
  t.mock.timers.enable({ apis: ['Date'], now: at('2026-12-29T10:59:51') });
  const ids = catalogVariantIds(['S']);
  const rewardPizza = { id: 72, partnerId: 1, selectSize: ['S'], priceBySize: { S: 3 }, variantIdsBySize: ids };
  const base = { partnerId: 1, active: true, rewardPizzaId: 72, rewardPizza, rewardVariantId: ids.S };
  const offers = [
    { ...base, id: 1, windowStart: 540, windowEnd: 600, daysActive: [5] },
    { ...base, id: 2, windowStart: 720, windowEnd: 780, daysActive: [2] },
    { ...base, id: 3, windowStart: 840, windowEnd: 900, daysActive: [2] },
    { ...base, id: 4, rewardVariantId: 'deleted' },
  ];
  let query;
  const app = express();
  app.use(incentivesRoutes({ incentive: { findMany: async ({ where }) => { query = where; return offers; } } }));
  const server = app.listen(0, '127.0.0.1');
  t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const read = async () => (await fetch('http://127.0.0.1:' + server.address().port + '/active/one?partnerId=1&storeId=9')).json();
  const first = await read();
  assert.equal(first.next.startsInMs, 9000);
  assert.equal(first.next.scheduledAt, '2026-12-29T11:00:00.000Z');
  assert.equal(query.partnerId, 1);
  assert.deepEqual(query.rewardPizza.stocks.some, { storeId: 9, active: true });
  t.mock.timers.setTime(at('2026-12-29T11:00'));
  const current = await read();
  assert.equal(current.active.id, 2);
  assert.equal(current.active.endsInMs, 3600000);
  assert.equal(current.next.id, 3);
  t.mock.timers.setTime(at('2026-12-29T12:00'));
  assert.equal((await read()).next.id, 3);
  t.mock.timers.setTime(at('2026-12-29T14:00'));
  assert.equal((await read()).next.scheduledAt, '2027-01-01T08:00:00.000Z');
  offers.length = 0;
  assert.deepEqual(await read(), { ok: true, active: null, next: null });
});
