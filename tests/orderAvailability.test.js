import assert from "node:assert/strict";
import { test } from "node:test";
import express from "express";
import checkoutRoutes from "../routes/checkout.js";
import { buildOrderAvailability, validateOrderSchedule } from "../services/orderAvailability.js";
import { selectDeliveryCoverageStores } from "../routes/partners.js";

const monday = new Date("2026-09-07T10:00:00Z"); // noon in Madrid
const store = { id: 1, active: true, acceptingOrders: true, hours: [
  { dayOfWeek: 1, openTime: 14 * 60, closeTime: 23 * 60 + 30 },
  { dayOfWeek: 2, openTime: 14 * 60, closeTime: 23 * 60 + 30 },
] };

test("the immediate cutoff is store-specific and independent of the last bookable slot", () => {
  const now = new Date("2026-09-07T12:06:44.717Z");
  const hours = [
    { dayOfWeek: 1, openTime: "19:00", closeTime: "23:00" },
    { dayOfWeek: 1, openTime: "13:45", closeTime: "15:17" },
  ];
  const lunch = buildOrderAvailability({ ...store, hours }, now, "Europe/Madrid");
  assert.equal(lunch.serviceClosesAt, "2026-09-07T13:17:00.000Z");
  assert.equal(lunch.days[0].slots.at(-1).time, "23:00");
  assert.equal(buildOrderAvailability(store, now, "Europe/Madrid").serviceClosesAt, "2026-09-07T21:30:00.000Z");
  assert.equal(buildOrderAvailability({ ...store, hours }, now, "UTC").serviceClosesAt, null);
  for (const override of [{ hours: [] }, { acceptingOrders: false }, { operationsPaused: true }, { active: false }]) {
    assert.equal(buildOrderAvailability({ ...store, ...override }, now, "Europe/Madrid").serviceClosesAt, null);
  }
  assert.equal(buildOrderAvailability({ ...store, hours }, new Date(lunch.serviceClosesAt), "Europe/Madrid").serviceClosesAt, null);
});

test("continuous shifts cross midnight, join overlaps and stop at the first one-minute break", () => {
  const hours = [
    { dayOfWeek: 2, openTime: "01:00", closeTime: "02:00" },
    { dayOfWeek: 1, openTime: "20:00", closeTime: "01:00" },
    { dayOfWeek: 2, openTime: "01:45", closeTime: "02:10" },
    { dayOfWeek: 2, openTime: "02:11", closeTime: "04:00" },
  ];
  for (const at of ["2026-09-07T19:00Z", "2026-09-07T22:30Z"]) {
    const result = buildOrderAvailability({ ...store, hours }, new Date(at), "Europe/Madrid");
    assert.equal(result.serviceClosesAt, "2026-09-08T00:10:00.000Z");
  }
  const always = Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, openTime: 0, closeTime: 1440 }));
  assert.equal(buildOrderAvailability({ ...store, hours: always }, monday, "Europe/Madrid").serviceClosesAt, null);
});

test("the immediate cutoff follows real instants across both Madrid clock changes", () => {
  const close = (at, closeTime) => buildOrderAvailability({
    ...store, hours: [{ dayOfWeek: 0, openTime: "01:00", closeTime }],
  }, new Date(at), "Europe/Madrid").serviceClosesAt;
  assert.equal(close("2026-03-29T00:15Z", "02:30"), "2026-03-29T01:00:00.000Z");
  assert.equal(close("2026-03-29T00:15Z", "04:00"), "2026-03-29T02:00:00.000Z");
  assert.equal(close("2026-10-25T00:15Z", "02:30"), "2026-10-25T00:30:00.000Z");
  assert.equal(close("2026-10-25T01:15Z", "02:30"), "2026-10-25T01:30:00.000Z");
  assert.equal(close("2026-10-25T00:15Z", "04:00"), "2026-10-25T03:00:00.000Z");
});

test("off-hours requires scheduling; today/tomorrow use service hours and closed days have no fallback", () => {
  const result = buildOrderAvailability(store, monday, "Europe/Madrid");
  assert.equal(result.requiresSchedule, true);
  assert.equal(result.acceptingOrders, true);
  assert.equal(result.days.length, 5);
  assert.equal(result.days[0].slots[0].time, "14:30");
  assert.equal(result.days[0].slots[0].scheduledFor, "2026-09-07T12:30:00.000Z");
  assert.equal(result.days[1].slots[0].time, "14:30");
  assert.deepEqual(result.days[2].slots, []);
});

test("manual closures disable every slot and cannot be bypassed with a schedule", () => {
  for (const closed of [{ ...store, active: false }, { ...store, acceptingOrders: false }]) {
    assert.equal(buildOrderAvailability(closed, monday).acceptingOrders, false);
    assert.throws(() => validateOrderSchedule(closed, "2026-09-07T12:30:00Z", monday), /store_closed/);
  }
});

test("pause blocks immediate and previously selected future slots until resumed", () => {
  const now = new Date("2026-09-07T15:00:00Z");
  const paused = { ...store, operationsPaused: true };
  const availability = buildOrderAvailability(paused, now);
  const slot = buildOrderAvailability(store, now).days[0].slots[0].scheduledFor;
  assert.equal(availability.acceptingOrders, false);
  assert.equal(availability.serviceOpen, false);
  assert.equal(availability.operationsPaused, true);
  assert.equal(availability.requiresSchedule, false);
  assert.ok(availability.days.every(day => !day.slots.length));
  for (const at of [now, monday]) {
    for (const when of [null, slot]) assert.throws(() => validateOrderSchedule(paused, when, at), /store_paused/);
  }
  assert.doesNotThrow(() => validateOrderSchedule(store, slot, now));
  assert.doesNotThrow(() => validateOrderSchedule({ ...paused, operationsPaused: false }, null, now));
  assert.throws(() => validateOrderSchedule({ ...paused, active: false }, slot, now), /store_closed/);
});

test("pause rejects immediate and scheduled cash and card checkout before payment or sale creation", async (t) => {
  const paused = { ...store, operationsPaused: true };
  const prisma = {
    $executeRawUnsafe: async () => {}, $queryRawUnsafe: async () => [{ id: 1 }],
    store: { findFirst: async () => paused, findUnique: async () => paused },
    $transaction: async () => assert.fail("No immediate sale during pause"),
  };
  const app = express(); app.use(express.json()); app.use(checkoutRoutes(prisma));
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const availability = await fetch(`http://127.0.0.1:${server.address().port}/availability/1`).then(r => r.json());
  assert.equal(availability.status, "paused");
  assert.equal(availability.requiresSchedule, false);
  assert.ok(availability.days.every(day => day.slots.length === 0));
  for (const paymentMode of ["cash", "card"]) for (const scheduledFor of [null, new Date(Date.now()+3600000).toISOString()]) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/session`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: 1, partnerId: 1, paymentMode, scheduledFor, cart: [{ qty: 1 }] }),
    });
    assert.equal(response.status, 409);
    const result = await response.json();
    assert.equal(result.error, "store_paused");
    assert.equal(result.availability.status, "paused");
    assert.equal(result.availability.acceptingOrders, false);
  }
});

test("server rejects missing, past, malformed, off-grid, closed-day and beyond-horizon schedules", () => {
  assert.throws(() => validateOrderSchedule(store, null, monday), /schedule_required/);
  for (const date of ["garbage", true, "2026-09-06T12:30:00Z", "2026-09-07T12:31:00Z", "2026-09-09T12:30:00Z", "2026-09-14T12:30:00Z"]) {
    assert.throws(() => validateOrderSchedule(store, date, monday), /schedule_invalid/);
  }
  assert.doesNotThrow(() => validateOrderSchedule(store, "2026-09-07T12:30:00Z", monday));
});

test("missing or unusable StoreHours never means open or invents bookable slots", () => {
  for (const hours of [undefined, [], [null], [{ dayOfWeek: 9, openTime: 840, closeTime: 1410 }],
    [{ dayOfWeek: 1, openTime: -1, closeTime: 1410 }], [{ dayOfWeek: 1, openTime: '12:99', closeTime: '24:01' }]]) {
    const empty = { ...store, hours };
    const snapshot = JSON.stringify(empty);
    const availability = buildOrderAvailability(empty, monday);
    assert.equal(availability.status, 'hours_missing');
    assert.equal(availability.hoursConfigured, false);
    assert.equal(availability.acceptingOrders, false);
    assert.equal(availability.serviceOpen, false);
    assert.equal(availability.requiresSchedule, false);
    assert.ok(availability.days.every(day => day.slots.length === 0));
    for (const scheduledFor of [null, '2026-09-07T12:30:00Z'])
      assert.throws(() => validateOrderSchedule(empty, scheduledFor, monday), /store_hours_not_configured/);
    assert.equal(JSON.stringify(empty), snapshot, 'Availability does not change store settings');
  }
});

test("saving existing hours restores availability without overriding manual closures or pauses", () => {
  const empty = { ...store, hours: [] };
  const restored = { ...empty, hours: store.hours };
  const duringService = new Date('2026-09-07T15:00:00Z');
  assert.equal(buildOrderAvailability(restored, duringService).status, 'open');
  assert.doesNotThrow(() => validateOrderSchedule(restored, null, duringService));
  assert.equal(buildOrderAvailability(restored, monday).status, 'outside_hours');
  assert.equal(buildOrderAvailability({ ...restored, acceptingOrders: false }, duringService).status, 'reception_closed');
  assert.equal(buildOrderAvailability({ ...restored, operationsPaused: true }, duringService).status, 'paused');
  assert.equal(buildOrderAvailability({ ...empty, active: false }, duringService).status, 'store_disabled');
  assert.equal(buildOrderAvailability({ ...empty, acceptingOrders: false }, duringService).status, 'reception_closed');
  assert.equal(buildOrderAvailability({ ...empty, operationsPaused: true }, duringService).status, 'hours_missing');
});

test("HTTP missing hours blocks cash, card and stale schedules before any sale or Stripe call", async t => {
  const empty = { ...store, hours: [] };
  const db = { $executeRawUnsafe: async () => {}, $queryRawUnsafe: async () => [{ id: 1 }],
    store: { findFirst: async () => empty, findUnique: async () => empty },
    $transaction: async () => assert.fail('No sale or payment without hours') };
  const app = express(); app.use(express.json()); app.use(checkoutRoutes(db));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const availability = await fetch(origin + '/availability/1').then(r => r.json());
  assert.equal(availability.status, 'hours_missing');
  assert.equal(availability.acceptingOrders, false);
  for (const paymentMode of ['cash', 'card']) for (const scheduledFor of [null, '2030-01-02T18:00:00Z']) {
    const response = await fetch(origin + '/session', { method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({storeId:1,partnerId:1,paymentMode,scheduledFor,cart:[{qty:1}]}) });
    assert.equal(response.status, 409);
    const body = await response.json();
    assert.equal(body.error, 'store_hours_not_configured');
    assert.equal(body.availability.status, 'hours_missing');
  }
});

test("immediate orders work in service, but a closing boundary or schedule edit requires a new choice", () => {
  assert.doesNotThrow(() => validateOrderSchedule(store, null, new Date("2026-09-07T21:29:59Z")));
  assert.throws(() => validateOrderSchedule(store, null, new Date("2026-09-07T21:30:00Z")), /schedule_required/);
  const edited = { ...store, hours: [{ dayOfWeek: 1, openTime: 18 * 60, closeTime: 22 * 60 }] };
  assert.throws(() => validateOrderSchedule(edited, "2026-09-07T12:30:00Z", monday), /schedule_invalid/);
});

test("overnight service carries into the next day and keeps its opening offset", () => {
  const overnight = { ...store, hours: [{ dayOfWeek: 1, openTime: 22 * 60, closeTime: 2 * 60 }] };
  const result = buildOrderAvailability(overnight, new Date("2026-09-07T23:00:00Z"));
  assert.equal(result.serviceOpen, true);
  assert.equal(result.days[0].date, "2026-09-08");
  assert.equal(result.days[0].slots[0].time, "01:15");
  assert.equal(result.days[0].slots.at(-1).time, "02:00");
});

test("DST slots are actual instants and no nonexistent local time is offered", () => {
  const sunday = { ...store, hours: [{ dayOfWeek: 0, openTime: 60, closeTime: 4 * 60 }] };
  const spring = buildOrderAvailability(sunday, new Date("2026-03-29T00:00:00Z"));
  assert.ok(!spring.days[0].slots.some((slot) => slot.time.startsWith("02:")));
  const autumn = buildOrderAvailability(sunday, new Date("2026-10-25T00:00:00Z"));
  const repeated = autumn.days[0].slots.filter((slot) => slot.time === "02:30");
  assert.equal(repeated.length, 2);
  assert.notEqual(repeated[0].scheduledFor, repeated[1].scheduledFor);
});

test("empty availability never accepts an immediate off-hours order", () => {
  const noSlots = { ...store, hours: [{ dayOfWeek: 0, openTime: 60, closeTime: 65 }] };
  assert.ok(buildOrderAvailability(noSlots, monday).days.every((day) => !day.slots.length));
  assert.throws(() => validateOrderSchedule(noSlots, null, monday), /schedule_required/);
});

test("delivery coverage retains off-hours stores alongside open stores and respects manual closures", () => {
  const stores = [store, { ...store, id: 2, hours: [] }, { ...store, id: 3, acceptingOrders: false }, { ...store, id: 4, operationsPaused: true }];
  assert.deepEqual(selectDeliveryCoverageStores(stores, monday).map((item) => item.id), [1, 2]);
});

test("HTTP checkout rejects missing or invalid schedules before creating a sale or charging", async (t) => {
  const allDays = Array.from({ length: 7 }, (_, dayOfWeek) => ({ dayOfWeek, openTime: 0, closeTime: 1 }));
  const closedByHours = { ...store, hours: allDays };
  const prisma = {
    $executeRawUnsafe: async () => {},
    $queryRawUnsafe: async () => [{ id: 1 }],
    store: { findFirst: async () => closedByHours, findUnique: async () => closedByHours },
    $transaction: async () => assert.fail("No sale may be created"),
  };
  const app = express();
  app.use(express.json());
  app.use(checkoutRoutes(prisma));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const availability = await fetch(`${origin}/availability/1`).then((response) => response.json());
  assert.equal(availability.acceptingOrders, true);
  assert.ok(Number.isFinite(Date.parse(availability.serverTime)));
  if (availability.serviceOpen) assert.ok(Date.parse(availability.serviceClosesAt) > Date.parse(availability.serverTime));
  else assert.equal(availability.serviceClosesAt, null);
  if (availability.requiresSchedule) {
    const response = await fetch(`${origin}/session`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: 1, partnerId: 1, paymentMode: "cash", cart: [{ qty: 1 }] }) });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error, "schedule_required");
  }
  // The test remains deterministic even if run during the one minute service window.
  for (const scheduledFor of ["invalid", "2000-01-01T00:00:00Z"]) {
    const response = await fetch(`${origin}/session`, { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storeId: 1, partnerId: 1, paymentMode: "cash", cart: [{ qty: 1 }], scheduledFor }) });
    assert.equal(response.status, 409);
    assert.equal((await response.json()).error, "schedule_invalid");
  }
});
