import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import express from "express";
import customers from "../routes/customers.js";
import coupons from "../routes/coupons.js";
import games from "../routes/games.js";
import scheduled from "../routes/scheduledOrders.js";
import { resolveCheckoutCustomer } from "../routes/checkout.js";
import { customerWriteOptions } from "../services/customerPhone.js";
import { allocatePoolCoupon } from "../services/couponPoolClaims.js";

const url = process.env.COUPON_TEST_DATABASE_URL;
test("MySQL: phone isolation, simultaneous claims, legacy records and retries", { skip: !url }, async t => {
  const target = new URL(url);
  assert.ok(["127.0.0.1", "localhost"].includes(target.hostname));
  assert.equal(target.pathname, "/coupon_flow_test");
  const db = new PrismaClient({ datasources: { db: { url } } });
  const slug = "fixture-" + randomUUID();
  const createPartner = slug => db.partner.create({ data: { name: "Test", country: "ES", currency: "EUR", slug } });
  const { id: partnerId } = await createPartner(slug);
  const other = await createPartner(slug + "-two");
  const store = await db.store.create({ data: { partnerId, slug: "test", storeName: "Test", address: "Test" } });
  const game = await db.game.create({ data: { partnerId, slug: "perfect-timing", name: "Test" } });
  const app = express();
  app.use(express.json());
  app.use("/customers", customers(db));
  app.use("/scheduled", scheduled(db));
  app.use("/games", games(db));
  app.use("/coupons", coupons(db));
  const server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  const origin = "http://127.0.0.1:" + server.address().port;
  const request = async (path, data, method = data ? "POST" : "GET") => {
    const res = await fetch(origin + path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(data) });
    return { status: res.status, body: await res.json() };
  };
  t.after(async () => {
    await new Promise(r => server.close(r));
    const where = { partnerId: { in: [partnerId, other.id] } };
    for (const model of ["coupon", "gamePlay", "game", "customer", "store"]) await db[model].deleteMany({ where });
    await db.partner.deleteMany({ where: { id: where.partnerId } });
    await db.$disconnect();
  });
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, "fetch", (url, opts) => {
    assert.ok(String(url).startsWith(origin + "/"));
    return originalFetch(url, opts);
  });
  const phone = "612345678", name = "Test";
  const data = { partnerId, phone, name };
  const submit = fields => request("/customers", { ...data, ...fields });
  const newCoupon = (percent, fields = {}) => db.coupon.create({ data: {
    partnerId, percent, kind: "PERCENT", variant: "FIXED", code: randomUUID(), ...fields,
  } });
  const direct = (p, tel = phone) => request("/coupons/direct-claim", {
    ...data, phone: tel, type: "FIXED_PERCENT", key: String(p), zipCode: "28001",
  });

  await t.test("exact phone and partner; invalid data does not create records", async () => {
    assert.equal((await submit({ phone: "123612345678" })).status, 400);
    assert.equal((await submit({ email: "malformed" })).status, 400);
    assert.equal((await submit({ phone: "+33 6 12 34 56 78" })).status, 200);
    assert.equal((await submit({ partnerId: other.id })).status, 200);
    const lookup = await request("/customers/restriction?partnerId=" + partnerId + "&phone=" + phone);
    assert.equal(lookup.body.exists, false);
    const results = await Promise.all([submit({}), submit({ phone: "0034 612345678" }), submit({ phone: "+34 612 34 56 78" })]);
    assert.deepEqual(results.map(x => x.status).sort(), [200, 409, 409]);
    const id = results.find(x => x.status === 200).body.id;
    assert.equal((await request("/customers/" + id, { phone: "+33612345678" }, "PATCH")).status, 409);
    assert.equal(await db.customer.count({ where: { partnerId } }), 2);
    const formatted = await db.customer.create({ data: {
      partnerId, code: randomUUID(), phone: "+34 (644) 55 66 77", address_1: "",
    } });
    const conflict = await submit({ phone: "644556677" });
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.customer.id, formatted.id);
    const legacy = await db.customer.create({ data: { partnerId, code: randomUUID(), phone: "+34123456789", email: "old", address_1: "" } });
    const edit = await request("/customers/" + legacy.id, { phone: legacy.phone, email: legacy.email, name }, "PATCH");
    assert.equal(edit.status, 200);
    assert.equal(edit.body.phone, legacy.phone);
  });

  await t.test("a checkout and a scheduled confirmation cannot create the same contact twice", async () => {
    const tel = "633333333";
    const [order, scheduled] = await Promise.all([
      db.$transaction(tx => resolveCheckoutCustomer(tx, { partnerId, country: "ES", customer: { name, phone: tel },
        delivery: { method: "PICKUP" }, store }), customerWriteOptions),
      request("/scheduled/confirm", { partnerId, storeId: store.id, customerName: name,
        customerPhone: "+34" + tel, scheduledFor: "2099-12-01T10:00:00Z" }),
    ]);
    assert.equal(scheduled.status, 200);
    assert.equal(scheduled.body.customerId, order.id);
    assert.equal(await db.customer.count({ where: { partnerId, phone: "+34" + tel } }), 1);
  });

  await t.test("unavailable, expired, wrong area and depleted pools leave no trace", async () => {
    const before = await db.customer.count({ where: { partnerId } });
    const old = await newCoupon(21, { expiresAt: new Date("2020-01-01") });
    await newCoupon(22, { usedCount: 1, usageLimit: 1 });
    await newCoupon(23, { meta: { targeting: { zipCodes: ["35001"] } } });
    for (const percent of [20, 21, 22, 23]) assert.equal((await direct(percent, "666111222")).status, 409);
    assert.equal(await db.customer.count({ where: { partnerId } }), before);
    assert.deepEqual(await db.coupon.findUnique({ where: { id: old.id } }), old);
    assert.equal((await direct(21, "123456789")).status, 400);
    assert.equal((await direct(21, "+33612345678")).status, 400);
    const live = await newCoupon(21);
    await newCoupon(21, { expiresAt: new Date("2021-01-01"), createdAt: new Date(Date.now() + 5000) });
    const gallery = await request("/coupons/gallery-pools?partnerId=" + partnerId);
    const card = gallery.body.cards.find(x => x.key === "21");
    assert.equal(card.active, 1);
    assert.equal(card.sampleCode, live.code);
  });

  await t.test("single coupon claimed in parallel only creates one owner", async () => {
    const before = await db.customer.count({ where: { partnerId } });
    const last = await newCoupon(24);
    const result = await Promise.all([direct(24, "655111222"), direct(24, "655111223")]);
    assert.deepEqual(result.map(x => x.status).sort(), [200, 409]);
    const winner = result.find(x => x.status === 200).body;
    assert.equal(winner.coupon.code, last.code);
    assert.equal((await db.coupon.findUnique({ where: { id: last.id } })).assignedToId, winner.customer.id);
    assert.equal(await db.customer.count({ where: { partnerId } }), before + 1);
  });

  await t.test("a play can win once even if two coupons are left; legacy metadata also counts", async () => {
    const play = () => db.gamePlay.create({ data: { partnerId, gameId: game.id, won: true } });
    const claim = playId => request("/games/" + slug + "/perfect-timing/claim", { name, phone, playId });
    const { id } = await play();
    assert.equal((await claim(id)).status, 409);
    await newCoupon(27, { gameId: game.id });
    await newCoupon(27, { gameId: game.id });
    assert.equal((await direct(27)).status, 409);
    const results = await Promise.all([claim(id), claim(id)]);
    assert.deepEqual(results.map(x => x.status).sort(), [200, 409]);
    assert.equal(results.find(x => x.status === 409).body.error, "already_claimed");
    assert.equal(await db.coupon.count({ where: { gameId: game.id, assignedToId: null } }), 1);
    await db.gamePlay.update({ where: { id }, data: { playerId: null } });
    assert.equal((await claim(id)).body.error, "already_claimed");
  });

  await t.test("customer insert rolls back if saving the award fails", async () => {
    const q = await newCoupon(31);
    const failure = db.$extends({ query: { coupon: { update() { throw new Error("forced rollback"); } } } });
    await assert.rejects(allocatePoolCoupon(failure, { partnerId, phone: "655999888", name, where: { id: q.id } }), /forced rollback/);
    assert.equal(await db.customer.count({ where: { partnerId, phone: "+34655999888" } }), 0);
    assert.deepEqual(await db.coupon.findUnique({ where: { id: q.id } }), q);
  });
});
