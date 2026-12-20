import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { PrismaClient } from '@prisma/client';
import studies from '../routes/storefrontStudies.js';
import { isPublicWebRoute } from '../services/webAccess.js';
import { validCount, validDay, localDay, midnight, summary, zone } from '../services/storefrontStudies.js';

const hit = { partnerId:1, storeId:2, studyId:3, step:'cart', mode:'pickup', reason:'minimum' };
const cartSignals = [
  ['cart','minimum_notice'], ['minimum_offer',null], ['product','suggestion'], ['added','suggestion'],
  ['minimum_met','suggestion'], ['minimum_met',null], ['schedule_remove','cart_edit'],
  ...['schedule','schedule_done','schedule_cancel','schedule_invalid'].flatMap(step =>
    ['cart_first','cart_edit'].map(context => [step,context])),
];
test('cart counters only accept known actions with a store and service mode',()=>{
  for (const [step,reason] of cartSignals) {
    for(const mode of ['pickup','pickup_user','pickup_auto','delivery']) {
      const row={...hit,step,reason,mode};
      assert.ok(validCount(row));
      for(const invalid of [{mode:null},{storeId:null},{scheduledFor:'20:00'},{price:10},{pizzaId:1},{reason:'20:00'}])
        assert.ok(!validCount({...row,...invalid}));
    }
  }
  for(const [step,reason] of [['minimum_offer',''],['schedule_remove','cart_first'],['schedule_cancel',null],
    ['schedule_invalid','technical'],['added','cart_edit'],['menu','suggestion'],['minimum_met','cart_first']])
    assert.ok(!validCount({...hit,step,reason}));
});
test('aggregate payload is closed and cannot carry journey, order or contact data', () => {
  assert.ok(validCount(hit));
  assert.ok(validCount({ ...hit, step: 'submit', reason: 'price_changed' }));
  assert.ok(!validCount({ ...hit, step: 'submit', reason: 'price_changed', price: 7 }));
  for (const extra of [{journey:'abc'}, {token:'abc'}, {sequence:2}, {saleId:4}, {phone:'x'},
    {reason:'free'}, {step:'paid'}, {storeId:null}, {mode:'pos'}, {studyId:-1}, {partnerId:'1'}]) {
    assert.ok(!validCount({...hit,...extra}));
  }
  assert.ok(validCount({...hit, step:'entry', storeId:null, mode:null, reason:null}));
});
test('pickup origins and confirmed switches are restricted to anonymous counters and valid destinations', () => {
  for (const mode of ['pickup_auto','pickup_user']) {
    assert.ok(validCount({...hit, mode}));
    assert.ok(validCount({...hit, mode, step:'from_delivery', reason:null}));
    assert.ok(!validCount({...hit, mode, step:'from_delivery'}));
    assert.ok(!validCount({...hit, mode, step:'from_auto_pickup', reason:null}));
  }
  for (const step of ['from_auto_pickup','from_chosen_pickup','from_pickup']) {
    const change = {...hit, step, mode:'delivery', reason:null};
    assert.ok(validCount(change));
    for (const invalid of [{mode:'pickup'}, {mode:null}, {storeId:null}, {reason:'coupon'}, {source:'abc'}])
      assert.ok(!validCount({...change, ...invalid}));
  }
  assert.ok(!validCount({...hit, mode:'pickup_old'}));
});

test('MET-05 accepts only bounded contexts on the right actions', () => {
  const opening = {...hit, step:'menu', mode:'pickup_auto'};
  for (const reason of ['both','single','catalog','unknown']) {
    assert.ok(validCount({...opening, reason}));
    assert.ok(!validCount({...opening, reason, mode:'pickup_user'}));
    assert.ok(!validCount({...opening, reason, step:'cart'}));
    for (const step of ['selector_open','selector_same','selector_cancel']) {
      const row = {...opening, step, reason:'cart_'+reason};
      assert.ok(validCount(row));
      assert.ok(validCount({...row, mode:'delivery', reason:'menu_'+reason}));
      for (const invalid of [{mode:null},{storeId:null},{reason:null},{reason:'address'},{reason:'other_both'},
        {reason:'menu_both_extra'},{address:'private'},{orderId:1},{selectorSource:'menu'}]) {
        assert.ok(!validCount({...row,...invalid}));
      }
    }
  }
});

test('date filters follow operational time, even at daylight savings changes', () => {
  assert.ok(!validDay('2026-02-29'));
  assert.ok(!validDay(['2026-02-28']));
  for (const d of ['2026-03-29','2026-10-25']) {
    assert.equal(localDay(midnight(d)),d);
    assert.notEqual(localDay(+midnight(d)-1),d);
  }
  if (zone === 'Europe/Madrid') {
    assert.equal(midnight('2026-03-30')-midnight('2026-03-29'),23*3600000);
    assert.equal(midnight('2026-10-26')-midnight('2026-10-25'),25*3600000);
  }
});
async function server(t, db, role) {
  const app = express();
  app.use(express.json(), (req,res,next)=>{ req.webSession = {role}; next(); },studies(db));
  const listener = await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(()=>listener.close());
  return (path, body, headers={})=>fetch('http://127.0.0.1:'+listener.address().port+path,
    body ? {method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body)} : {});
}
test('only global manager can manage or report, even within own tenant', async t => {
  assert.equal(isPublicWebRoute('GET','/storefront-studies/active'),true);
  assert.equal(isPublicWebRoute('POST','/storefront-studies/count'),true);
  assert.equal(isPublicWebRoute('GET','/storefront-studies/3/report'),false);
  assert.equal(isPublicWebRoute('POST','/storefront-studies/3/stop'),false);
  for (const role of ['backoffice','pos',undefined]) {
    const call=await server(t,{},role);
    for(const [path,body] of [['/'],['/',{}],['/3/stop',{}],['/3/report?partnerId=1']]) {
      assert.equal((await call(path,body)).status,403);
    }
    assert.equal((await call('/count',hit,{'Sec-GPC':'1'})).status,204);
    assert.equal((await call('/count',{...hit,token:'x'})).status,400);
  }
});
test('scope, dates, duration and stale stop are validated before access',async t=>{
  const call=await server(t,{storefrontStudy:{findFirst:async()=>null}},'global_admin');
  assert.equal((await call('/',{partnerId:1,storeId:null,days:2})).status,400);
  assert.equal((await call('/active?partnerId=1&storeId=0')).status,400);
  assert.equal((await call('/1/stop',{partnerId:'1'})).status,400);
  assert.equal((await call('/1/report?partnerId=1&mode=pos')).status,400);
  assert.equal((await call('/1/report?partnerId=2')).status,404);
  const study = {partnerId:1, storeId:2, startsAt:new Date('2026-01-01'), endsAt:new Date('2026-01-05')};
  for (const filter of [{storeId:3},{to:'2030-01-01'},{from:'2026-01-04',to:'2026-01-03'}]) {
    assert.equal(await summary({},study,filter,new Date('2026-01-06')),null);
  }
});

test('inactive lookups share a short negative cache without retaining any visitor data',async t=>{
  let lookups=0;
  const call=await server(t,{storefrontStudy:{findFirst:async()=>{lookups++;return null;}}});
  for (const id of [1,2,3]) assert.deepEqual(await (await call('/active?partnerId='+id)).json(),{});
  assert.equal(lookups,1);
  assert.equal((await call('/active?partnerId=invalid')).status,400);
});

const testUrl=process.env.STUDIES_TEST_DATABASE_URL;
test('real MySQL: serialize starts, isolate scopes, count, filter, stop, expire and restart', {skip:!testUrl}, async t=>{
  assert.match(testUrl,/^mysql:\/\/[^/]+@127\.0\.0\.1:\d+\/met02_\d+$/);
  const db=new PrismaClient({datasources:{db:{url:testUrl}}});
  const call=await server(t,db,'global_admin');
  const ids=[], studies=[];
  t.after(async()=>{
    await db.storefrontStudy.deleteMany({where:{id:{in:studies}}});
    await db.storefrontEvent.deleteMany({where:{partnerId:{in:ids}}});
    await db.sale.deleteMany({where:{partnerId:{in:ids}}});
    await db.store.deleteMany({where:{partnerId:{in:ids}}});
    await db.partner.deleteMany({where:{id:{in:ids}}});
    await db.$disconnect();
  });
  async function create(n) {
    const p=await db.partner.create({data:{name:'Prueba',slug:'test-'+Date.now()+n,country:'ES',currency:'EUR'}});
    ids.push(p.id);
    return db.store.create({data:{partnerId:p.id,storeName:'Centro',address:'Test',slug:'centro'}});
  }
  const a=await create(1), b=await create(2);
  const scope={partnerId:a.partnerId,storeId:a.id}, body={days:1};
  const getActive=async()=> (await call('/active?partnerId='+a.partnerId+'&storeId='+a.id)).json();
  assert.deepEqual(await getActive(),{});
  assert.equal((await call('/',{...body,storeId:b.id})).status,400);
  const results=await Promise.all([call('/',body),call('/',body)]);
  assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);
  const {studyId}=await getActive();
  assert.ok(studyId);studies.push(studyId);
  const event={...hit,...scope,studyId};
  assert.equal((await call('/count',{...event,storeId:b.id})).status,409);
  assert.equal((await call('/count',{...event,partnerId:b.partnerId})).status,409);
  const writes=await Promise.all(Array.from({length:6},()=>call('/count',event)));
  assert.ok(writes.every(r=>r.status===204));
  assert.equal((await call('/count',{...event,mode:'delivery',reason:null})).status,204);
  const path='/'+studyId+'/report?partnerId='+a.partnerId;
  assert.equal((await call(path+'&storeId='+b.id)).status,404);
  assert.equal((await (await call(path+'&mode=pickup')).json()).daily[0].total,6);
  assert.equal((await call('/'+studyId+'/stop',{partnerId:b.partnerId})).status,400);
  const eventB={...event,partnerId:b.partnerId,storeId:b.id};
  assert.equal((await call('/count',eventB)).status,204);
  for (const shop of [a,b]) {
    await db.storefrontEvent.create({data:{partnerId:shop.partnerId,storeId:shop.id,journey:'a'.repeat(64),sequence:1,step:'cart',reason:'minimum',mode:'pickup',service:'open'}});
  }
  await db.sale.create({data:{...scope,code:'study-'+studyId,channel:'WEB',type:'WEB_ORDER',delivery:'PICKUP',
    status:'PAID',total:10,totalProducts:10,products:[],customerData:{source:'storefront'}}});
  assert.equal((await call('/count',{...eventB,step:'return_contact',reason:null})).status,204);
  const combined = await (await call('/'+studyId+'/report')).json();
  assert.equal(combined.orders,1);
  assert.equal((await (await call(path+'&mode=delivery')).json()).orders,0);
  assert.equal(combined.daily.find(row=>row.mode==='pickup' && row.step==='cart').total,7);
  assert.equal(combined.daily.find(row=>row.step==='return_contact').total,1);
  assert.equal(combined.consented.journeys,2);
  assert.equal(combined.consented.steps.cart.seen,2);
  assert.equal(combined.consented.blocks.minimum.seen,2);
  assert.equal((await call('/'+studyId+'/report?storeId='+b.id)).status,400);
  assert.equal((await (await call(path)).json()).consented.journeys,1);
  for (const [mode,step] of [['pickup_auto','menu'],['pickup_user','menu'],['pickup_user','from_delivery'],['delivery','from_auto_pickup']]) {
    const body = {...event, mode, step, reason:null};
    assert.equal((await call('/count',body)).status,204);
    assert.equal((await call('/count',{...body,storeId:b.id})).status,409);
  }
  const picked = await (await call(path+'&storeId='+a.id+'&mode=pickup')).json();
  assert.equal(picked.orders,1);
  assert.equal(picked.daily.length,4);
  assert.ok(picked.daily.every(row=>row.mode==='pickup'));
  assert.deepEqual(picked.daily.filter(r=>r.step==='menu').map(r=>r.pickupOrigin).sort(),['automatic','chosen']);
  assert.equal(picked.daily.find(r=>r.step==='cart').pickupOrigin,undefined);
  assert.equal(picked.daily.find(r=>r.step==='from_delivery').total,1);
  const shipped = await (await call(path+'&mode=delivery')).json();
  assert.equal(shipped.orders,0);
  assert.equal(shipped.daily.length,2);
  assert.equal(shipped.daily.find(r=>r.step==='from_auto_pickup').total,1);
  assert.equal((await call(path+'&mode=pickup_user')).status,400);
  for (const [mode,step,reason] of [['pickup_auto','menu','both'],['pickup_auto','selector_open','cart_both'],
    ['pickup_auto','selector_cancel','cart_both'],['delivery','from_auto_pickup','menu_both']]) {
    const row={...event,mode,step,reason};
    assert.equal((await call('/count',row)).status,204);
    assert.equal((await call('/count',{...row,storeId:b.id})).status,409);
  }
  const split = await (await call(path+'&storeId='+a.id+'&mode=pickup')).json();
  assert.equal(split.daily.length,7);
  const menus=split.daily.filter(r=>r.step==='menu' && r.pickupOrigin==='automatic');
  assert.equal(menus.length,2);
  assert.equal(menus.filter(r=>!r.serviceOptions).length,1);
  assert.equal(menus.find(r=>r.serviceOptions==='both').reason,'');
  assert.equal(split.daily.filter(r=>r.selectorSource==='cart' && !r.reason).length,2);
  const switched = await (await call(path+'&mode=delivery')).json();
  assert.equal(switched.daily.filter(r=>r.step==='from_auto_pickup').reduce((n,r)=>n+r.total,0),2);
  assert.equal(switched.daily.find(r=>r.selectorSource==='menu').serviceOptions,'both');
  for (const [step,reason] of cartSignals) {
    const row={...event,mode:'pickup_user',step,reason};
    assert.equal((await call('/count',row)).status,204);
    assert.equal((await call('/count',{...row,storeId:b.id})).status,409);
  }
  const cartReport=await (await call(path+'&storeId='+a.id+'&mode=pickup')).json();
  const measured=cartReport.daily.filter(r=>r.cartContext);
  assert.equal(measured.length,cartSignals.length);
  for(const [step,context] of cartSignals){
    const row=measured.find(r=>r.step===step && r.cartContext===(context||'minimum'));
    assert.equal(row.reason,step==='cart'?'minimum':'');
    assert.equal(row.pickupOrigin,'chosen');
    assert.equal(row.total,1);
  }
  assert.equal((await (await call(path+'&mode=delivery')).json()).daily.some(r=>r.cartContext),false);
  assert.equal((await call('/'+studyId+'/stop',{})).status,204);
  assert.equal((await call('/count',event)).status,409);
  const history=await (await call(path)).json();
  assert.equal(history.daily.length,10+cartSignals.length);
  assert.equal(history.consented.journeys,1);
  const next=await (await call('/',body)).json();
  assert.ok(next.id); studies.push(next.id);
  assert.equal((await call('/count',event)).status,409);
  assert.equal((await call('/count',{...event,studyId:next.id,storeId:b.id})).status,409);
  assert.equal((await call('/count',{...event,studyId:next.id,storeId:null,step:'entry',mode:null,reason:null})).status,204);
  await db.storefrontStudy.update({where:{id:next.id},data:{endsAt:new Date(Date.now()-1000)}});
  assert.deepEqual(await getActive(),{});
  assert.equal((await call('/count',{...event,studyId:next.id})).status,409);
  const restart = await (await call('/',{days:14})).json();
  assert.ok(restart.id);studies.push(restart.id);
  assert.equal((await call('/'+next.id+'/stop',{})).status,409);
  assert.equal((await getActive()).studyId,restart.id);
});
