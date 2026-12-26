import test from 'node:test';
import assert from 'node:assert/strict';
import { processOrderRefunds, reconcileRefundEvent } from '../services/orderRefunds.js';

function setup() {
  const sale = { id: 8, storeId: 4, partnerId: 3, currency: 'EUR', status: 'CANCELED', stripePaymentIntentId: 'pi_test' };
  const entry = { id: 20, source: 'ORDER', saleId: 8, checkoutId: 'cs_test', state: 'QUEUED', attempts: 0,
    nextAttemptAt: new Date(0), reception: { sale } };
  const checkout = { id:'cs_test', payment_intent:'pi_test', amount_total: 1590, currency:'eur', payment_status:'paid',
    metadata:{ purpose:'order_checkout', saleId:'8', partnerId:'3', storeId:'4' } };
  const refund = { id:'re_test', payment_intent:'pi_test', amount:1590, currency:'eur', status:'succeeded' };
  const rows = [];
  const db = {orderRefund: {
    findMany:async()=>['PENDING','QUEUED'].includes(entry.state) ? [structuredClone(entry)] : [],
    updateMany:async({where,data})=>{
      if(!Object.entries(where).every(([key,v])=>entry[key]===v))return {count:0};
      for(const [key,value] of Object.entries(data)) entry[key]=value?.increment ? entry[key]+value.increment : value;
      return {count:1};
    },
  }};
  let posts=0;
  const gateway = {
    retrieveCheckoutSession:async()=>checkout,
    listOrderRefunds:async()=>({data:rows}),
    readOrderRefund:async()=>refund,
    refundOrderCharge:async()=>{posts++;return refund;},
  };
  return {run:()=>processOrderRefunds(db,gateway),db,entry,checkout,refund,rows,gateway,posts:()=>posts};
}

test('reembolso externo completo se concilia sin solicitar otro',async()=>{
  const x=setup();
  x.rows.push(x.refund);
  await x.run();
  assert.equal(x.entry.state,'SUCCEEDED');
  assert.equal(x.posts(),0);
});
test('reembolso parcial requiere revisión, sin devolver dos veces',async()=>{
  const x=setup();
  x.rows.push({...x.refund,amount:300});
  await x.run();
  assert.equal(x.entry.state,'REVIEW');
  assert.equal(x.entry.error,'partial_refund');
  assert.equal(x.posts(),0);
});
test('un fallo posterior del reembolso se refleja y no genera otra devolución',async()=>{
  const x=setup();
  await x.run();
  assert.equal(x.entry.state,'SUCCEEDED');
  x.refund.status='failed';
  await reconcileRefundEvent(x.db,x.refund);
  await x.run();
  assert.equal(x.entry.state,'REVIEW');
  assert.equal(x.posts(),1);
});
test('nunca se solicita devolver un cobro de otro negocio, tienda, moneda o intención',async()=>{
  for(const mutate of [s=>s.metadata.partnerId='7',s=>s.metadata.storeId='7',s=>s.currency='usd',
    s=>s.payment_intent='pi_other',s=>s.payment_status='unpaid',s=>s.metadata.saleId='9']) {
    const x=setup();
    mutate(x.checkout);
    await x.run();
    assert.equal(x.entry.state,'REVIEW');
    assert.equal(x.posts(),0);
  }
});
test('error temporal queda en cola, error permanente pasa a revisión',async()=>{
  const x=setup();
  const before=Date.now();
  x.gateway.listOrderRefunds=async()=>{throw Object.assign(Error(),{statusCode:503});};
  await x.run();
  assert.equal(x.entry.state,'QUEUED');
  assert.ok(+x.entry.nextAttemptAt>before);
  x.gateway.listOrderRefunds=async()=>{throw Object.assign(Error(),{statusCode:400});};
  await x.run();
  assert.equal(x.entry.state,'REVIEW');
  assert.equal(x.posts(),0);
});
