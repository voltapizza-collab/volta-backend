import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { beginReception, expireReceptions, decideReception, requireAcceptance, refundStatus } from '../services/orderReception.js';
import { completeOrderWithEffects } from '../services/posOutbox.js';
import { processOrderRefunds, queueRefund } from '../services/orderRefunds.js';
import { lockedSale } from '../services/orderScheduleChange.js';
import { receptionStart } from '../services/orderAvailability.js';
import express from 'express';
import billing from '../routes/billing.js';
import sales from '../routes/sales.js';
import myorders from '../routes/myorders.js';

test('La espera empieza en la apertura real, incluidas franjas nocturnas y horario de verano', () => {
  const opening = (hours, instant) => receptionStart(hours, '2026-03-30T12:30Z', new Date(instant), 'Europe/Madrid').toISOString();
  const sunday = [{dayOfWeek: 0, openTime: 720, closeTime: 1320}];
  assert.equal(opening(sunday, '2026-03-28T22:00Z'), '2026-03-29T10:00:00.000Z');
  assert.equal(opening(sunday, '2026-03-29T10:00:02Z'), '2026-03-29T10:00:02.000Z');
  assert.equal(opening([{dayOfWeek:6,openTime:1320,closeTime:120}], '2026-03-28T23:15Z'), '2026-03-28T23:15:00.000Z');
  assert.equal(opening([{dayOfWeek:0,openTime:150,closeTime:240}], '2026-03-29T00:45Z'), '2026-03-29T01:00:00.000Z');
});

const url = process.env.RECEPTION_TEST_DATABASE_URL;
test('MySQL local · aceptación, carrera, caducidad, aislamiento y reembolso', { skip: !url }, async t => {
  assert.match(url, /^mysql:\/\/[^/]*@127\.0\.0\.1:\d+\/can01_test$/);
  process.env.POS_ORDER_RECEPTION_ENABLED = 'true';
  process.env.POS_OUTBOX_ENABLED = 'true';
  const db = new PrismaClient({datasources: {db:{url}}});
  t.after(() => db.$disconnect());
  const unique = randomUUID();
  const partner = await db.partner.create({data:{name:'Pruebas',slug:unique,country:'ES',currency:'EUR'}});
  const store = await db.store.create({data:{partnerId:partner.id,slug:'demo',storeName:'Centro',address:'Prueba'}});
  const scope = { partnerId:partner.id,storeId:store.id };
  process.env.POS_ORDER_AUTO_IF_COMPATIBLE = 'true';
  await db.webSession.create({data:{...scope,tokenHash:unique,credentialHash:'test',role:'pos',
    expiresAt:new Date(Date.now()+3600000),posLastSeenAt:new Date(),posReceptionCapable:true}});
  const make = async (card=false) => db.$transaction(async tx => {
    const code = 'WEB-' + randomUUID().replaceAll('-','').toUpperCase();
    const sale = await tx.sale.create({data:{...scope,code,status:'PAID',channel:'WEB',type:'WEB_ORDER',delivery:'PICKUP',
      customerData:{paymentMode:card?'card':'cash', name:'Ana'},products:[],totalProducts:10,total:10,
      ...(card && {stripeCheckoutSessionId:'cs_'+unique,boostActive:true,boostMeta:{paymentMode:'stripe_boost_checkout',stripeCheckoutSessionId:'cs_b'+unique}})}});
    await beginReception(tx,sale);
    return sale;
  });
  const app = express();
  app.use(express.json());
  app.use('/billing',billing(db));
  app.use('/sales',sales(db));
  app.use('/orders',(req,res,next)=>{ req.posSession=scope; next(); },myorders(db));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const get = async path => {
    const res = await fetch('http://127.0.0.1:'+server.address().port+path);
    assert.equal(res.status,200);
    return res.json();
  };
  const decide = (s,action='accept',expectedState='WAITING',session=scope,reason='kitchen') =>
    decideReception(db,{posSession:session,posDevice:{name:'SUNMI TEST'},params:{id:s.id},body:{action,expectedState,reason}});
  const ready = s => completeOrderWithEffects(db,s.id,async()=>true,{beforeReady:async tx=>{
    await lockedSale(tx,s.id);
    await requireAcceptance(tx,s.id);
  }});
  const a=await make(), b=await make(), c=await make(true);
  const pending = await get('/orders/pending?storeId='+store.id);
  assert.equal(pending.items.filter(s=>s.reception?.state==='WAITING').length,3);
  assert.equal((await get('/sales/seguimiento/'+a.code)).stage,'AWAITING_ACCEPTANCE');
  assert.throws(()=>decide(a,'reject','WAITING',scope,'other'),/reason_required/);
  await assert.rejects(decide(a,'reject','WAITING',{...scope,storeId:store.id+10}),/order_not_found/);
  await assert.rejects(ready(a),/order_not_accepted/);
  await decide(a);
  await assert.rejects(decide(a,'reject'),/order_changed/);
  const race=await Promise.allSettled([ready(a), decide(a,'reject','ACCEPTED')]);
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  const after = await db.sale.findUnique({where:{id:a.id}});
  assert.equal(after.status==='CANCELED',!after.processed);
  const done=await make();
  await decide(done); await ready(done);
  await assert.rejects(decide(done,'reject','ACCEPTED'),/order_unavailable/);
  const coupon = await db.coupon.create({data:{code:unique.slice(0,8),partnerId:scope.partnerId,status:'USED',usedCount:1}});
  await db.couponRedemption.create({data:{...scope,couponId:coupon.id,couponCode:coupon.code,saleId:b.id,kind:coupon.kind,variant:coupon.variant}});
  await db.orderReception.update({where:{saleId:b.id},data:{deadline:new Date(0)}});
  await Promise.all([expireReceptions(db),expireReceptions(db)]);
  assert.equal((await db.coupon.findUnique({where:{id:coupon.id}})).usedCount,0);
  assert.equal((await db.orderReception.findUnique({where:{saleId:b.id}})).reason,'timeout');
  assert.equal((await db.orderRefund.count({where:{saleId:b.id}})),0);
  assert.equal(await db.posEffectOutbox.count({where:{id:'order-canceled:'+b.id}}),1);
  await decide(c); await decide(c,'reject','ACCEPTED');
  await assert.rejects(decide(c,'reject','ACCEPTED'),/order_unavailable/);
  const status = () => get('/sales/seguimiento/'+c.code);
  assert.equal((await status()).refundStatus,'PENDING');
  const summary=await get('/billing/'+partner.id+'/summary');
  assert.equal(summary.recentSales.some(s=>s.id===c.id),false);
  assert.equal(summary.incidents.find(s=>s.id===c.id).incident.canceledBy,'SUNMI TEST');
  const reads=()=>db.orderRefund.findMany({where:{saleId:c.id}});
  const rows=await reads();
  assert.equal(rows.length,2);
  const payments=new Map();
  let calls=0;
  const gateway={
    retrieveCheckoutSession:async id=>({id,currency:'eur',amount_total:1000,payment_status:'paid',payment_intent:'pi_'+id,
      metadata:{...scope,saleId:c.id,purpose:id===c.stripeCheckoutSessionId?'order_checkout':'boost_checkout'}}),
    listOrderRefunds:async id=>({data:payments.has(id)?[payments.get(id)]:[]}),
    refundOrderCharge:async id=>{
      const refund={id:'re_'+id,payment_intent:id,amount:1000,currency:'eur',status:'succeeded'};
      payments.set(id,refund);
      if (++calls===1) throw Error('lost_response');
      return refund;
    },
  };
  await Promise.all([processOrderRefunds(db,gateway),processOrderRefunds(db,gateway)]);
  await db.orderRefund.updateMany({where:{saleId:c.id,state:'QUEUED'},data:{nextAttemptAt:new Date(0)}});
  await processOrderRefunds(db,gateway);
  assert.equal(calls,2);
  assert.equal(refundStatus(await reads()),'SUCCEEDED');
  assert.equal((await status()).refundStatus,'SUCCEEDED');
  await queueRefund(db,c.id,'BOOST','cs_b'+unique);
  assert.equal((await reads()).length,2);
  // A stale device attempting to accept after the deadline cannot beat the sweep.
  const late=await make();
  await db.orderReception.update({where:{saleId:late.id},data:{deadline:new Date(0)}});
  assert.equal((await decide(late)).reason,'timeout');
  const initial=await make();
  await decide(initial,'reject','WAITING',scope,'delivery');
  const incident=await db.orderReception.findUnique({where:{saleId:initial.id}});
  assert.equal(incident.acceptedAt,null);
  assert.equal(incident.reason,'delivery');
  // A separately paid Boost can finish after a cash order has been canceled.
  await queueRefund(db,initial.id,'BOOST','cs_late_'+unique);
  const mismatch={...gateway, retrieveCheckoutSession:async id=>({...await gateway.retrieveCheckoutSession(id),
    metadata:{saleId:c.id,purpose:'boost_checkout'}})};
  await processOrderRefunds(db,mismatch);
  assert.equal((await db.orderRefund.findFirst({where:{saleId:initial.id}})).state,'REVIEW');
  assert.equal(calls,2);
  const edge=await make();
  await decide(edge);
  await db.orderReception.update({where:{saleId:edge.id},data:{deadline:new Date(0)}});
  await expireReceptions(db);
  assert.equal((await db.sale.findUnique({where:{id:edge.id}})).status,'PAID');
  await decide(edge,'reject','ACCEPTED');
  await queueRefund(db,edge.id,'BOOST','cs_pending_'+unique);
  const pendingGateway={...gateway, retrieveCheckoutSession:async id=>({...await gateway.retrieveCheckoutSession(id),
    metadata:{saleId:edge.id,purpose:'boost_checkout'}}),
    refundOrderCharge:async intent=>({...(await gateway.refundOrderCharge(intent)),status:'pending'}),
    readOrderRefund:async id=>[...payments.values()].find(r=>r.id===id)};
  await processOrderRefunds(db,pendingGateway);
  const pendingRefund=await db.orderRefund.findFirst({where:{saleId:edge.id}});
  assert.equal(pendingRefund.state,'PENDING');
  await db.orderRefund.update({where:{id:pendingRefund.id},data:{nextAttemptAt:new Date(0)}});
  await processOrderRefunds(db,pendingGateway);
  assert.equal((await db.orderRefund.findFirst({where:{saleId:edge.id}})).state,'SUCCEEDED');
  assert.equal(calls,3);
});
