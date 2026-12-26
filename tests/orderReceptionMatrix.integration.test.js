import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import express from 'express';
import { beginReception } from '../services/orderReception.js';
import { processOrderRefunds } from '../services/orderRefunds.js';
import { posUiScope } from '../routes/posUi.js';
import { authorizeBackoffice } from '../services/webAccess.js';
import billing from '../routes/billing.js';
import myorders from '../routes/myorders.js';
import checkout from '../routes/checkout.js';

const url = process.env.RECEPTION_TEST_DATABASE_URL;
test('POS de dos negocios, ticket, pago independiente de Boost, Stripe simulado y Movimientos', {
  skip: !url?.endsWith('/can01_test_matrix'),
}, async t => {
  assert.match(url, /^mysql:\/\/[^/]*@127\.0\.0\.1:\d+\/can01_test_matrix$/);
  process.env.POS_ORDER_RECEPTION_ENABLED = 'true';
  process.env.POS_OUTBOX_ENABLED = 'true';
  process.env.STRIPE_SECRET_KEY = 'sk_test_no_external_access';
  const db = new PrismaClient({datasources: {db:{url}}});
  t.after(() => db.$disconnect());
  const token = randomUUID();
  const accounts = [];
  for (const currency of ['EUR','USD']) {
    const partner = await db.partner.create({data:{name:'Pruebas '+currency,slug:currency+token,country:currency==='EUR'?'ES':'US',currency}});
    for (const city of ['Centro','Norte']) {
      const store = await db.store.create({data:{partnerId:partner.id,slug:city+token,storeName:city,address:'Dirección de prueba'}});
      accounts.push({partnerId:partner.id,storeId:store.id,currency});
    }
  }

  const sessions = new Map(), charges = new Map(), posts = [];
  const testApp = express();
  testApp.use(express.json());
  testApp.use('/pos/:index',(req,res,next)=>{
    const {partnerId,storeId} = accounts[Number(req.params.index)];
    req.posSession = {partnerId,storeId};
    req.posDevice = {name:'TEST '+storeId};
    next();
  },posUiScope(db));
  testApp.use('/pos/:index/api/myorders',myorders(db));
  testApp.use('/billing',billing(db));
  testApp.use('/checkout',checkout(db));
  const server=testApp.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const localFetch = globalThis.fetch;
  t.after(()=>{globalThis.fetch=localFetch;});
  // Real Stripe adapter, fake transport. Nothing called by this adapter can leave the process.
  globalThis.fetch=async (path,options)=>{
    const dest=new URL(path);
    assert.equal(dest.origin,'https://api.stripe.com');
    assert.equal(options.headers.Authorization,'Bearer sk_test_no_external_access');
    const reply=obj=>({ok:true,text:async()=>JSON.stringify(obj)});
    if(dest.pathname.startsWith('/v1/checkout/sessions/'))return reply(sessions.get(dest.pathname.split('/').at(-1)));
    assert.equal(dest.pathname,'/v1/refunds');
    if(options.method==='GET'){
      const id=dest.searchParams.get('payment_intent');
      return reply({data:charges.has(id)?[charges.get(id)]:[]});
    }
    const form=new URLSearchParams(options.body), intent=form.get('payment_intent');
    assert.equal(options.method,'POST');
    assert.equal(options.headers['Idempotency-Key'],'volta-order-refund-'+intent);
    assert.equal(form.has('amount'),false);
    assert.ok(form.get('metadata[volta_order_refund]'));
    assert.equal(charges.has(intent),false);
    const session=[...sessions.values()].find(s=>s.payment_intent===intent);
    const refund={id:'re_'+intent,status:'succeeded',payment_intent:intent,amount:session.amount_total,currency:session.currency};
    charges.set(intent,refund);
    posts.push(intent);
    return reply(refund);
  };
  async function send(path,method='GET',body,status=200){
    const res=await localFetch(origin+path,{method,headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const result=await res.json();
    assert.equal(res.status,status,path+' '+JSON.stringify(result.error));
    return result;
  }

  function payment(sale,boost=false){
    const id=boost?'cs_boost_'+sale.id:sale.stripeCheckoutSessionId;
    sessions.set(id,{id,payment_intent:'pi_'+id,payment_status:'paid',currency:sale.currency.toLowerCase(),
      amount_total:boost?150:1280,metadata:{saleId:String(sale.id),orderCode:sale.code,storeId:String(sale.storeId),
        partnerId:String(sale.partnerId),purpose:boost?'boost_checkout':'order_checkout'}});
    return id;
  }
  async function make(i,cash) {
    return db.$transaction(async tx=>{
      const code='WEB-'+randomUUID().replaceAll('-','').toUpperCase();
      const sale=await tx.sale.create({data:{...accounts[i],code,channel:'WEB',type:'WEB_ORDER',status:'PAID',
        total:12.80,totalProducts:12.80,delivery:i===0?'COURIER':'PICKUP',products:[],
        customerData:{paymentMode:cash?'cash':'card',name:'Test'},
        ...(!cash && {stripeCheckoutSessionId:'cs_'+code,boostActive:true,boostAmount:1.5,boostPaidAt:new Date()})}});
      if(!cash)payment(sale);
      await beginReception(tx,sale);
      return sale;
    });
  }
  const first=await make(0,false), second=await make(1,true), third=await make(2,true);
  const scope={webSession:{role:'backoffice',partnerId:first.partnerId},method:'GET',params:{},query:{}};
  await assert.rejects(authorizeBackoffice(db,scope,'/billing/'+third.partnerId+'/summary'));
  const patch=(i,s,body,status=200)=>send('/pos/'+i+'/api/myorders/'+s.id+'/reception','PATCH',body,status);
  const reject={action:'reject',reason:'kitchen',expectedState:'WAITING'};
  // During rollout the manual menu must work even before the fleet is compatible.
  assert.equal((await db.orderReception.findUnique({where:{saleId:first.id}})).deadline,null);
  await patch(1,first,reject,403);
  await patch(2,first,reject,403);
  const visible=await send('/pos/0/api/myorders/pending');
  assert.deepEqual(visible.items.map(row=>row.id),[first.id]);
  await patch(0,first,{action:'accept'});
  await patch(0,first,reject,409);
  await patch(0,first,{...reject,expectedState:'ACCEPTED',reason:'other',note:'Incidencia interna'});
  await patch(1,second,{...reject,reason:'delivery'});
  await patch(2,third,reject);
  const boostId=payment(third,true);
  for(let i=0;i<2;++i){
    const confirmation=await send('/checkout/session/confirm','POST',{sessionId:boostId});
    assert.equal(confirmation.status,'CANCELED');
  }
  assert.equal((await db.sale.findUnique({where:{id:third.id}})).boostActive,false);
  await processOrderRefunds(db);
  await processOrderRefunds(db);
  assert.equal(posts.length,2);
  assert.equal(charges.get('pi_'+first.stripeCheckoutSessionId).amount,1280);
  assert.equal(charges.get('pi_'+boostId).amount,150);
  const summary=await send('/billing/'+first.partnerId+'/summary');
  const other=await send('/billing/'+third.partnerId+'/summary');
  for(const [data,ids] of [[summary,[first.id,second.id]],[other,[third.id]]]){
    assert.deepEqual(data.incidents.map(s=>s.id).sort(),ids.sort());
    assert.equal(data.recentSales.length,0);
    assert.equal(data.balances.paidBalance,0);
    assert.equal(data.balances.operationalGross,0);
    assert.equal(data.invoiceDraft.platformFeeAmount,0);
    assert.equal(data.invoiceDraft.boostGross,0);
  }
  const initial=summary.incidents.find(s=>s.id===second.id).incident;
  assert.equal(initial.refundStatus,'NONE');
  assert.equal(initial.reason,'delivery');
  const post=summary.incidents.find(s=>s.id===first.id).incident;
  assert.ok(post.acceptedAt && post.canceledAt);
  assert.equal(post.canceledBy,'TEST '+first.storeId);
  assert.equal(post.note,'Incidencia interna');
  assert.equal(post.refunds.length,1);
  assert.equal(post.refundStatus,'SUCCEEDED');
  assert.equal(post.refunds[0].currency,'eur');
  assert.equal(other.incidents[0].incident.refunds[0].currency,'usd');
  assert.equal(other.incidents[0].incident.refunds[0].source,'BOOST');
  assert.equal(other.incidents[0].incident.refundStatus,'SUCCEEDED');
});
