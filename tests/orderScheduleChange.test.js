import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import salesRoutes from '../routes/sales.js';
import myordersRoutes, { formatSale } from '../routes/myorders.js';
import { buildOrderAvailability } from '../services/orderAvailability.js';
import { isPublicWebRoute } from '../services/webAccess.js';

async function fixture(t) {
  const store = { id: 8, partnerId: 3, active: true, acceptingOrders: true,
    hours: Array.from({length:7}, (_,dayOfWeek)=>({dayOfWeek,openTime:720,closeTime:1380})) };
  const [a,b] = buildOrderAvailability(store).days[1].slots.map(s=>s.scheduledFor);
  const sale = { id:10, storeId:8, partnerId:3, code:'WEB-'+'B'.repeat(32), channel:'WEB',
    customerData:{scheduledFor:null,paymentMode:'cash',delivery:{address:'Sample'}},status:'PAID',
    processed:false, delivery:'COURIER', createdAt:new Date(), total:12, boostActive:true, boostAmount:2, boostQueueCredit:4 };
  const session={storeId:8,partnerId:3};
  let writes=0, queue=Promise.resolve();
  const db = {
    $queryRaw:async()=>[],
    $transaction(fn) {
      const job=queue.then(()=>fn(this));
      queue=job.catch(()=>{});
      return job;
    },
    store:{findUnique:async()=>store},
    sale:{
      findUnique:async({where})=>where.code===sale.code||where.id===sale.id ? structuredClone(sale) : null,
      findFirst:async()=>structuredClone(sale),
      findMany:async()=>[sale],
      update:async({data})=>{
        assert.deepEqual(Object.keys(data),['customerData']);
        writes++;
        Object.assign(sale,structuredClone(data));
      },
    },
  };
  const app=express();
  app.use(express.json());
  app.use('/tracking',salesRoutes(db));
  app.use('/pos',(req,res,next)=>{ req.posSession=session; next(); },myordersRoutes(db));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const call=async(path,method='GET',body)=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+path,{
      method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
    });
    return { status:r.status, ...await r.json() };
  };
  const track='/tracking/seguimiento/'+sale.code;
  const ask=(requestedFor=a,previous=null)=>call(track+'/schedule-request','POST',{requestedFor,previous});
  const decide=(requestId,decision='accept')=>call('/pos/10/schedule-request','PATCH',{requestId,decision});
  return {a,b,store,sale,ask,decide,session,call,track,writes:()=>writes};
}

test('request in kitchen, chat, approval and scheduled Ready lock preserve cash, Boost and order', async t=>{
  const {a,sale,ask,decide,call,track}=await fixture(t);
  const {scheduleChange}=await ask();
  assert.equal(scheduleChange.state,'pending');
  assert.equal(formatSale(sale).scheduleChange.id,scheduleChange.id);
  assert.equal(formatSale(sale).scheduledFor,null);
  assert.equal((await call(track)).stage,'PREPARING');
  await call(track+'/messages','POST',{text:'Gracias'});
  assert.equal((await decide(scheduleChange.id)).scheduleChange.state,'accepted');
  await call('/pos/10/messages/read','PATCH',{});
  const result=await call(track);
  assert.equal(result.receipt.scheduledFor,a);
  assert.equal(result.stage,'SCHEDULED');
  assert.equal(result.receipt.paymentStatus,'cash_pending');
  assert.equal(result.chatMessages.length,1);
  assert.equal(formatSale(sale).scheduledFor,a);
  assert.equal(result.boost.active,true);
  assert.equal(result.boost.queueCredit,4);
  assert.equal(result.total,12);
  assert.equal((await call('/pos/10/ready','PATCH',{})).status,409);
});

test('second terminal, duplicate click and stale hour cannot overwrite another decision',async t=>{
  const {a,b,ask,decide,sale,writes}=await fixture(t);
  const {scheduleChange}=await ask();
  assert.equal((await ask()).scheduleChange.id,scheduleChange.id);
  assert.equal((await ask(b)).status,409);
  assert.equal(writes(),1);
  const decisions=await Promise.all([decide(scheduleChange.id),decide(scheduleChange.id,'reject')]);
  assert.deepEqual(decisions.map(x=>x.status).sort(),[200,409]);
  assert.equal((await ask(b,null)).status,409);
  assert.equal(sale.customerData.scheduledFor,a);
});

test('card pickup rescheduling keeps the old time on rejection and rechecks pauses and hours',async t=>{
  const {a,b,sale,store,ask,decide,call,track}=await fixture(t);
  sale.delivery='PICKUP';
  sale.customerData={paymentMode:'card',scheduledFor:a};
  const first=(await ask(b,a)).scheduleChange;
  store.operationsPaused=true;
  assert.equal((await decide(first.id)).error,'store_paused');
  store.operationsPaused=false;
  const hours=store.hours;
  store.hours=[];
  assert.equal((await decide(first.id)).error,'store_hours_not_configured');
  assert.equal((await decide(first.id,'reject')).scheduleChange.state,'rejected');
  assert.equal(sale.customerData.scheduledFor,a);
  assert.equal((await ask(b,a)).status,409);
  store.hours=hours;
  const next=(await ask(b,a)).scheduleChange;
  assert.equal((await decide(first.id)).status,409);
  assert.equal((await decide(next.id)).scheduleChange.state,'accepted');
  assert.equal((await call(track)).receipt.scheduledFor,b);
});

test('only the store POS may decide. No requests after Ready, expiry or before confirmation',async t=>{
  const {sale,session,ask,decide,call,track}=await fixture(t);
  assert.equal(isPublicWebRoute('POST','/sales/seguimiento/'+sale.code+'/schedule-request'),true);
  assert.equal(isPublicWebRoute('PATCH','/myorders/10/schedule-request'),false);
  assert.equal(isPublicWebRoute('POST','/sales/seguimiento/WEB-10/schedule-request'),false);
  sale.status='AWAITING_PAYMENT';
  assert.equal((await ask()).status,404);
  sale.status='PAID';
  assert.equal((await ask('2001-01-01T10:00:00Z')).status,409);
  const req=(await ask()).scheduleChange;
  session.storeId=7;
  assert.equal((await decide(req.id)).status,404);
  session.storeId=8;
  session.partnerId=5;
  assert.equal((await decide(req.id)).status,404);
  session.partnerId=3;
  sale.customerData.scheduleChange.requestedFor='2001-01-01T10:00:00Z';
  assert.equal((await decide(req.id)).status,409);
  assert.equal((await call(track)).scheduleChange.state,'expired');
  const second=(await ask()).scheduleChange;
  sale.processed=true;
  assert.equal((await call(track)).scheduleChange.state,'closed');
  assert.equal((await decide(second.id)).status,409);
  assert.equal((await ask()).status,409);
});
