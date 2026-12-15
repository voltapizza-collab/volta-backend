import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import router from '../routes/storefrontFunnel.js';
import { authorizeBackoffice, isPublicWebRoute } from '../services/webAccess.js';
import { collectEvent, day, linkAttempt, report, validEvent } from '../services/storefrontFunnel.js';

const input = { partnerId: 7, storeId: 8, token: 'a'.repeat(32), sequence: 1, mode: 'pickup', step: 'product', consent: true, reason: null };
test('public events never accept CRM fields, payment results, arbitrary reasons or mismatched stores', async () => {
  assert.ok(validEvent(input));
  assert.ok(validEvent({ ...input, step: 'submit', reason: 'price_changed' }));
  for (const extra of [{ consent: false }, { name: 'test' }, { saleId: 2 }, { reason: 'text' }, { step: 'cash' }, { sequence: -4 }, { token: 'phone' }]) {
    assert.equal(validEvent({ ...input, ...extra }), false);
  }
  const created = [];
  const db = {
    store: { findFirst: async ({ where }) => where.partnerId === 7 && where.id === 8 ? { hours: [] } : null },
    partner: { findFirst: async () => ({ id: 8 }) },
    storefrontEvent: { create: async ({ data }) => created.push(data) },
  };
  assert.equal(await collectEvent(db, { ...input, partnerId: 8 }), false);
  await collectEvent(db, input);
  await collectEvent(db, { ...input, step: 'entry', partnerId: 8, storeId: null });
  assert.equal(created[0].service, 'hours_missing');
  assert.equal(created[0].token, undefined);
  assert.notEqual(created[0].journey,created[1].journey);
  const sale = { partnerId: 7, storeId: 8, id: 33, delivery: 'COURIER' };
  await linkAttempt(db, null, sale, 'cash');
  await linkAttempt(db, input, sale, 'card');
  assert.equal(created.length, 3);
  assert.equal(created[2].journey, created[0].journey);
  assert.equal(created[2].mode, 'delivery');
});

test('server scope is mandatory on aggregate reads', async t => {
  assert.equal(isPublicWebRoute('GET','/storefront-funnel/summary'), false);
  assert.equal(isPublicWebRoute('POST','/storefront-funnel/events'), true);
  const session = { role: 'backoffice', partnerId: 7 };
  const req = { webSession: session, query: {}, method: 'GET' };
  await authorizeBackoffice({}, req, '/storefront-funnel/summary');
  assert.equal(req.query.partnerId,'7');
  await assert.rejects(authorizeBackoffice({}, { ...req, query: { partnerId: '9' } }, '/storefront-funnel/summary'));
  const app = express();
  app.use((req,res,next) => { req.webSession = session; next(); });
  app.use(router({ store: { findFirst: async () => null }, storefrontEvent: { groupBy: async () => [] }, sale: { count: async () => 0 } }));
  const server = await new Promise(resolve => { const s = app.listen(0,'127.0.0.1',() => resolve(s)); });
  t.after(() => server.close());
  const get = query => fetch('http://127.0.0.1:' + server.address().port + '/summary?' + query);
  assert.equal((await get('partnerId=9')).status,403);
  assert.equal((await get('partnerId=7&storeId=9')).status,403);
  assert.equal((await get('partnerId=7&days=999')).status,400);
  assert.equal((await get('partnerId=7')).status,200);
});

const now = new Date();
function summary(rows, filter = {}) {
  const events = rows.map(([journey,step,extra],i) => ({ journey,step,sequence:i+1,createdAt:new Date(now-day),storeId:8,mode:'pickup',service:'open',...extra }));
  const groups = [...new Set(events.map(e => e.journey))].map(journey => ({ journey, _min: { createdAt:events.find(e => e.journey === journey).createdAt } }));
  return report({ storefrontEvent: { groupBy: async () => groups, findMany: async () => events }, sale: { count: async () => 3 } }, { days:7,partnerId:7,...filter }, now);
}

test('retries, expired sessions, late payments and cash have one conversion per journey', async () => {
  const { current: r } = await summary([
    ['a','cart'],['a','contact',{reason:'phone'}],['a','contact_done'],
    ['a','online',{saleId:1,outcome:'expired',sale:{status:'AWAITING_PAYMENT'}}],
    ['a','cash',{saleId:2,sale:{status:'PAID'}}],
    ['b','online',{saleId:3,outcome:'expired',sale:{status:'PAID'}}],
    ['c','online',{saleId:4,sale:{status:'AWAITING_PAYMENT'}}],
    ['d','submit'],['d','online',{saleId:5,outcome:'failed',sale:{status:'AWAITING_PAYMENT'}}],
  ]);
  assert.equal(r.converted,2);
  assert.equal(r.attempts,5);
  assert.equal(r.expired,1);
  assert.equal(r.online,1);
  assert.equal(r.cash,1);
  assert.equal(r.failed,1);
  assert.equal(r.pending,1);
  assert.equal(r.steps.submit.exits,1);
  assert.equal(r.blocks.phone.advanced,1);
});

test('a contact error followed by a reload is distinct from a corrected phone', async () => {
  const { current } = await summary([
    ['a','contact',{reason:'phone'}],['a','menu'],
    ['b','contact',{reason:'phone'}],['b','contact',{reason:'phone'}],['b','contact_done'],
  ]);
  assert.deepEqual(current.blocks.phone,{seen:2,advanced:1});
});

test('optional steps, active, unavailable, switched and previous cohorts are kept separate', async () => {
  const rows = [
    ['a','entry',{storeId:null,service:null}],['a','cart'],['a','cart'],['a','contact',{reason:'phone'}],
    ['b','menu',{service:'hours_missing'}],['c','menu',{createdAt:new Date(now-60000)}],
    ['d','entry',{createdAt:new Date(now-9*day)}],['e','menu'],['e','cart',{storeId:9,mode:'delivery',service:'scheduled'}],
  ];
  const {current:r,before} = await summary(rows);
  assert.equal(r.journeys,4);
  assert.equal(r.exits,2);
  assert.equal(r.unavailable,1);
  assert.equal(r.active,1);
  assert.equal(r.steps.cart.seen,2);
  assert.deepEqual(r.steps.contact,{seen:1,eligible:1,exits:1});
  assert.equal(before.journeys,1);
  assert.equal((await summary(rows,{storeId:8})).current.switched,1);
  assert.equal((await summary(rows,{mode:'delivery',service:'scheduled'})).current.journeys,1);
});

test('returning to the menu moves the last exit without multiplying visits or clearing a phone error', async () => {
  const { current } = await summary([
    ['a','menu'], ['a','product'], ['a','menu'],
    ['b','menu'], ['b','product'], ['b','added'], ['b','cart'], ['b','menu'],
    ['c','contact',{reason:'phone'}], ['c','menu'],
    ['d','menu'], ['d','product'], ['d','added'],
  ]);
  assert.equal(current.journeys, 4);
  assert.deepEqual(current.steps.menu, {seen:4, eligible:4, exits:3});
  assert.equal(current.steps.product.exits, 0);
  assert.equal(current.steps.cart.exits, 0);
  assert.equal(current.steps.contact.exits, 0);
  assert.equal(current.steps.added.exits, 1);
  assert.deepEqual(current.blocks.phone, {seen:1, advanced:0});
});
