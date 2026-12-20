import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { acceptsRecoveryMeasurement, summarizeRecoveries, registerAttempt, paymentSignal } from "../services/checkoutRecoveryMetrics.js";
import { checkoutKeyHash } from "../services/checkoutRecovery.js";
import { day } from "../services/storefrontFunnel.js";
import { summary } from "../services/storefrontStudies.js";
import { createHash } from "node:crypto";

const base = Date.parse("2026-12-10T00:00:00Z");
const h = hours => new Date(base + hours * 3600000);
const row = (id, fields = {}) => ({ id, partnerId:1, storeId:2, delivery:"PICKUP", stripe:true,
  createdAt:h(0), interruptedAt:h(1), ...fields });
const calc = (rows, extra = {}) => summarizeRecoveries(rows, {
  start:h(0), cutoff:h(48), observedUntil:h(48), ...extra,
});

test("only measured requests are eligible, respecting browser exclusions", () => {
  const request = (measureRecovery, header) => ({ body:{measureRecovery}, get:name=>name === header ? "1" : undefined });
  assert.equal(acceptsRecoveryMeasurement(request(true)), true);
  for (const header of ["Sec-GPC","DNT"]) assert.equal(acceptsRecoveryMeasurement(request(true,header)), false);
  for (const flag of [false,null,1,"true"]) assert.equal(acceptsRecoveryMeasurement(request(flag)), false);
});

test("retries are counted once, pending and first-time successes are excluded and cash is separate", () => {
  const counts = calc([
    row(1,{resumedAt:h(1), paid:true, confirmedAt:h(2)}),
    row(2,{nextId:3}), row(3,{createdAt:h(2), interruptedAt:h(3), nextId:4}),
    row(4,{createdAt:h(4), interruptedAt:null, paid:true, confirmedAt:h(5)}),
    row(5,{nextId:6}), row(6,{createdAt:h(2), interruptedAt:null, stripe:false,cash:true,paid:true}),
    row(7,{interruptedAt:null, paid:true, confirmedAt:h(2)}), row(8,{interruptedAt:null}),
    row(9), row(10,{createdAt:h(35),interruptedAt:h(36),paid:true,confirmedAt:h(37),resumedAt:h(36)}),
  ]);
  const { retries, ...totals } = counts;
  assert.equal(retries.retried,4);
  assert.equal(retries.newSessions,2);
  assert.equal(retries.unknown,4);
  assert.equal(retries.unknownCause,5);
  assert.deepEqual(totals, {windowHours:24, observedUntil:h(48), interrupted:5, resumed:2, sameSession:2,
    newSession:1,cash:1,mature:4,matureStripe:2,unresolved:1,incomplete:1,stripe:3,rate:50});
});

test("a later confirmation belongs to the original day and delivery mode, with no second count", () => {
  const rows = [row(1,{interruptedAt:h(23),nextId:2}), row(2,{createdAt:h(25),delivery:"COURIER",
    interruptedAt:h(26),resumedAt:h(26),paid:true,confirmedAt:h(27)})];
  assert.equal(calc(rows,{cutoff:h(24),mode:"pickup"}).stripe,1);
  assert.equal(calc(rows,{start:h(24)}).interrupted,0);
  assert.equal(calc(rows,{mode:"delivery"}).interrupted,0);
  assert.equal(calc(rows,{observedUntil:h(26)}).stripe,0);
  assert.equal(calc(rows,{observedUntil:h(26)}).rate,null);
  assert.equal(calc(rows,{observedUntil:h(47)}).rate,100);
});

test("exact deadline, incorrect scope and stale successors cannot inflate recoveries", () => {
  for (const change of [{storeId:3},{partnerId:9},{confirmedAt:h(25)},{confirmedAt:null},{paid:false}]) {
    const stats=calc([row(1,{nextId:2}),row(2,{createdAt:h(2),interruptedAt:null,paid:true,confirmedAt:h(3),...change})]);
    assert.equal(stats.stripe,0);
    assert.equal(stats.rate,0);
  }
  assert.equal(calc([]).rate,null);
  assert.equal(calc([row(1,{nextId:2}),row(2,{createdAt:h(26),interruptedAt:h(27)})]).interrupted,2);
});

test("one purchase per chain, including repeated changes, same type, failed creation and cash", () => {
  const first = (id,extra={}) => row(id,{requestedMethod:"card",nextId:id+1,...extra});
  const retry = (id,method,extra={}) => row(id,{createdAt:h(2),interruptedAt:null,requestedMethod:method,...extra});
  const paid = {paid:true,confirmedAt:h(6)};
  const stats = calc([
    first(1,{resumedAt:h(1),paymentFailedAt:h(1),expiredAt:h(2)}),
    retry(2,"klarna",{nextId:3,interruptedAt:h(3),resumedAt:h(3),paymentFailedAt:h(3)}),
    retry(3,"card",{createdAt:h(4),...paid}),
    first(4),retry(5,"card",paid),
    first(6),retry(7,"cash",{stripe:false,cash:true,paid:true}),
    first(8),retry(9,"private-value",{resumedAt:h(3)}),
    first(10),retry(11,"klarna",{stripe:false,failed:true}),
    first(12,{interruptedAt:h(42),paymentFailedAt:h(48),resumedAt:h(42)}),
    first(14,{nextId:null,expiredAt:h(25)}),
  ]);
  assert.equal(stats.interrupted,7);
  assert.equal(stats.stripe,2);
  assert.equal(stats.resumed,3);
  assert.equal(stats.cash,1);
  const r=stats.retries;
  assert.equal(r.retried,5);
  assert.equal(r.newSessions,4);
  assert.equal(r.stripeRetries,8);
  assert.equal(r.changed,2);
  assert.equal(r.same,2);
  assert.equal(r.unknown,1);
  assert.equal(r.resumedUnconfirmed,1);
  assert.equal(r.recoveredAfterChange,1);
  assert.equal(r.failureObserved,1);
  assert.equal(r.expired,1);
  assert.equal(r.unknownCause,6);
  assert.equal(r.recoveredAfterFailure,1);
  assert.doesNotMatch(JSON.stringify(r),/private-value/);
  assert.deepEqual(r.paths.find(p=>p.kind==="changed" && p.to==="card"),
    {from:"card",to:"card",kind:"changed",purchases:1,stripe:1,cash:0,unresolved:0,pending:0});
  assert.equal(r.paths.reduce((n,p)=>n+p.purchases,0),r.retried);
  for(const p of r.paths) assert.equal(p.purchases,p.stripe+p.cash+p.unresolved+p.pending);
  assert.equal(r.paths.find(p=>p.kind==="same").pending,1);
});

test("ignore invalid links and late callbacks, preserve the original modality and count confirmed Stripe only",()=>{
  const root = row(1,{nextId:2,requestedMethod:"card"});
  const next = row(2,{delivery:"COURIER",requestedMethod:"klarna",createdAt:h(2),interruptedAt:null,
    paid:true,confirmedAt:h(3)});
  for(const change of [{storeId:3},{partnerId:9},{createdAt:h(0)},{createdAt:h(25)}]){
    assert.equal(calc([root,{...next,...change}]).retries.retried,0);
  }
  assert.equal(calc([root,next],{mode:"delivery"}).retries.retried,0);
  assert.equal(calc([root,next],{mode:"pickup"}).retries.recoveredAfterChange,1);
  assert.equal(calc([root,next],{observedUntil:h(3)}).retries.paths[0].pending,1);
  assert.equal(calc([root,{...next,confirmedAt:h(25)}]).retries.paths[0].unresolved,1);
});

// Temporary MySQL sandbox only. Every synthetic row is rolled back, no checkout routes or Stripe calls.
const url = process.env.RECOVERY_TEST_DATABASE_URL;
test("MySQL: active study, verified session, successor key, filters, duplicate events, exclusions and stop", {skip:!url}, async () => {
  assert.match(url,/^mysql:\/\/[^/]+@127\.0\.0\.1:\d+\/met02_\d+$/);
  const db = new PrismaClient({datasources:{db:{url}}});
  const rollback=new Error("fixture-rollback");
  try {
    await assert.rejects(db.$transaction(async tx => {
      const now = new Date();
      const p=await tx.partner.create({data:{name:"QA",slug:"recovery-test",country:"ES",currency:"EUR"}});
      const s=await tx.store.create({data:{partnerId:p.id,storeName:"Centro",address:"Test",slug:"centro"}});
      const study=await tx.storefrontStudy.create({data:{activeSlot:1,startsAt:new Date(+now-3600000),endsAt:new Date(+now+2*day)}});
      const scope={partnerId:p.id,storeId:s.id};
      const make=async (key,cash=false,paymentMethod="card") => {
        const context={...scope,attemptKey:key};
        const sale=await tx.sale.create({data:{...scope,createdAt:new Date(),channel:"WEB",type:"WEB_ORDER",delivery:"PICKUP",
          code:"fixture-"+key.slice(0,8),status:cash?"PAID":"AWAITING_PAYMENT", totalProducts:1,total:1,products:[],
          customerData:{source:"storefront",paymentMode:cash?"cash":"card",...(cash?{}:{paymentMethod})},
          stripeCheckoutSessionId:cash?null:"cs_mock_"+key.slice(0,8)}});
        await tx.checkoutAttempt.create({data:{saleId:sale.id,keyHash:checkoutKeyHash(context),quoteHash:"0".repeat(64)}});
        await registerAttempt(tx,sale,context);
        return sale;
      };
      const plainCash=await make("f".repeat(64),true);
      assert.equal((await tx.checkoutAttempt.findUnique({where:{saleId:plainCash.id}})).nextKeyHash,null);
      const first=await make("a".repeat(64));
      const mark=(sale,signal)=>paymentSignal(tx,sale.id,sale.stripeCheckoutSessionId,signal);
      const pay=async sale=>{
        await tx.sale.update({where:{id:sale.id},data:{status:"PAID"}});
        await mark(sale,"paid");
      };
      const read=async (filters={})=>(await summary(tx,study,filters,new Date(+now+day+3600000))).recovery;
      await paymentSignal(tx,first.id,"foreign","resume");
      assert.equal((await read()).interrupted,0);
      await mark(first,"failed"); await mark(first,"failed");
      await mark(first,"resume"); await mark(first,"resume"); await pay(first); await mark(first,"paid");
      const second=await make("b".repeat(64));
      await mark(second,"failedExpired");await mark(second,"expired");
      const next = key=>createHash("sha256").update("next:"+key).digest("hex");
      await pay(await make(next("b".repeat(64)),false,"klarna"));
      await mark(await make("c".repeat(64)),"interrupted");
      await make(next("c".repeat(64)),true);
      const hidden=await make("d".repeat(64));
      await mark(hidden,"failedExpired"); await mark(hidden,"resume"); await mark(hidden,"exclude"); await mark(hidden,"interrupted");
      const cleared=await tx.checkoutAttempt.findUnique({where:{saleId:hidden.id}});
      assert.equal(cleared.paymentFailedAt,null);
      assert.equal(cleared.expiredAt,null);
      const stats=await read();
      assert.equal(stats.retries.retried,3);
      assert.equal(stats.retries.stripeRetries,2);
      assert.equal(stats.retries.changed,2);
      assert.equal(stats.retries.same,1);
      assert.equal(stats.retries.failureObserved,2);
      assert.equal(stats.retries.expired,1);
      assert.equal(stats.retries.recoveredAfterFailure,2);
      assert.equal(stats.retries.recoveredAfterChange,1);
      assert.equal(stats.retries.paths.find(p=>p.to==="klarna").stripe,1);
      assert.equal(stats.interrupted,3);
      assert.equal(stats.sameSession,1);
      assert.equal(stats.newSession,1);
      assert.equal(stats.cash,1);
      assert.equal(stats.rate,66.7);
      assert.deepEqual(await read({...scope,mode:"pickup"}),stats);
      assert.equal((await read({mode:"delivery"})).interrupted,0);
      assert.equal((await read({partnerId:p.id+1})).interrupted,0);
      assert.equal((await read({partnerId:p.id,storeId:s.id+1})).interrupted,0);
      assert.doesNotMatch(JSON.stringify(stats),/keyHash|saleId|partnerId|customer|cs_mock|phone|sessionId/);
      await tx.storefrontStudy.update({where:{id:study.id},data:{activeSlot:null,stoppedAt:new Date()}});
      await mark(await make("e".repeat(64)),"resume");
      assert.equal((await read()).interrupted,3);
      throw rollback;
    },{timeout:20000}),err=>err===rollback);
  } finally { await db.$disconnect(); }
});
