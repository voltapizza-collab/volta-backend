import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import salesRoutes from '../routes/sales.js';
import {trackingStage} from '../services/orderTracking.js';
import {buildOrderAvailability} from '../services/orderAvailability.js';

const code = 'WEB-' + 'C'.repeat(32);
async function fixture(t, readBoost) {
  const sale = {
    id: 8, channel:'WEB', code, partnerId: 1, storeId: 2, status:'PAID', processed:false,
    partner:{name:'Example', brandPrimary:'#324411'}, store:{storeName:'Centro',address:'Via Roma 1',zipCode:'12345',city:'Roma'},
    createdAt:'2026-03-20T08:00:00Z', stripeConfirmedAt:'2026-03-20T08:05:00Z',
    delivery:'COURIER', currency:'GBP', total:20, discounts:2,
    customerData:{scheduledFor:'2099-12-24T18:00:00Z', phone:'private', name:'private',paymentMode:'card',
      delivery:{address:'Via Pera 4',addressLine2:'2B',deliveryFee:2,lat:123,destinationProof:'private'}},
    products:[{name:'Pizza',qty:2,size:'M',subtotal:20,removedIngredients:[{name:'Onion'}], extras:[{name:'Basil',internal:'private'}]},
      {type:'COUPON',couponCode:'private',subtotal:-2, name:'private'}],
  };
  let reads=0;
  const app = express();
  const boost = { active:true, maxOptions:2 };
  app.use(salesRoutes({boostSetting:{findUnique:readBoost || (async()=>boost)},sale:{
    findUnique:async ({where}) => where.code === sale.code ? sale : null,
    findMany:async ({where}) => {
      reads++;
      assert.equal(where.storeId,2);
      assert.equal(where.partnerId,1);
      return [sale, {id: 20,boostActive:true,boostTargetPosition:1}];
    },
  }}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>new Promise(resolve=>server.close(resolve)));
  const get=async()=>{
    const r=await fetch('http://127.0.0.1:'+server.address().port+'/seguimiento/'+sale.code);
    assert.equal(r.status,200);
    assert.match(r.headers.get('cache-control'), /no-store/);
    return r.json();
  };
  return {sale,get,boost,reads:()=>reads};
}

test('future delivery uses the checkout schedule and a limited snapshot without querying the queue',async t=>{
  const {get,reads}=await fixture(t);
  const x=await get();
  assert.equal(x.stage,'SCHEDULED');
  assert.equal(x.queuePosition,null);
  assert.equal(x.boost.available,false);
  assert.equal(reads(),0);
  assert.equal(x.receipt.scheduledFor,'2099-12-24T18:00:00.000Z');
  assert.equal(x.receipt.timeZone,buildOrderAvailability({hours:[]}).timeZone);
  assert.equal(x.receipt.placedAt,'2026-03-20T08:05:00Z');
  assert.equal(x.receipt.address,'Via Pera 4, 2B');
  assert.equal(x.receipt.paymentStatus,'card_paid');
  assert.equal(x.receipt.deliveryFee,2);
  assert.equal(x.receipt.discounts,2);
  assert.equal(x.receipt.items.length,1);
  assert.deepEqual(x.receipt.items[0],{name:'Pizza',quantity:2,size:'M',subtotal:20,without:['Onion'],extras:['Basil'],ingredients:[],halves:[],contents:[]});
  assert.equal(x.branding.brandPrimary,'#324411');
  assert.equal(x.currency,'GBP');
  assert.doesNotMatch(JSON.stringify(x),/private|destinationProof|customerData/);
});

test('cash pickup uses the store address, POS priority and saved product options', async t=>{
  const {sale,get,boost,reads}=await fixture(t);
  sale.delivery='PICKUP';
  sale.customerData.paymentMode='cash';
  sale.customerData.scheduledFor=null;
  sale.address_1='private';
  sale.stripeConfirmedAt=null;
  sale.products=JSON.stringify([{name:'Duo',leftName:'A',rightName:'B'}, {name:'Promo',promoItems:[{name:'C',size:'S',quantity:2,other:'private'}]},
    {name:'Custom',customDetails:{ingredients:[{label:'Mozzarella'}]}}]);
  const x=await get();
  assert.equal(x.stage,'PREPARING');
  assert.equal(x.queuePosition,2);
  assert.equal(reads(),1);
  assert.equal(x.receipt.address,'Via Roma 1, 12345, Roma');
  assert.equal(x.receipt.paymentStatus,'cash_pending');
  assert.equal(x.receipt.deliveryFee,null);
  assert.deepEqual(x.receipt.items[0].halves,['A','B']);
  assert.deepEqual(x.receipt.items[1].contents,[{name:'C',size:'S',quantity:2}]);
  assert.deepEqual(x.receipt.items[2].ingredients,['Mozzarella']);
  assert.doesNotMatch(JSON.stringify(x),/private|Via Pera/);
  assert.equal(x.boost.available,true);
  assert.equal(x.boost.maxOptions,2);
  boost.active=false;
  assert.equal((await get()).boost.available,false);
  sale.processed=true;
  const y=await get();
  assert.equal(y.stage,'READY');
  assert.equal(y.queuePosition,null);
  assert.equal(y.boost.available,false);
  assert.equal(reads(),2);
});

test('no private receipt before confirmation, on cancellation or for legacy public numbers',async t=>{
  const {sale,get}=await fixture(t);
  for (const status of ['PENDING','AWAITING_PAYMENT','CANCELED']){
    sale.status=status;
    const x=await get();
    assert.equal(x.stage,status);
    assert.equal(x.receipt,null);
    assert.doesNotMatch(JSON.stringify(x),/Via Pera/);
  }
  Object.assign(sale,{status:'PAID',code:'WEB-8'});
  assert.equal((await get()).receipt,null);
  Object.assign(sale,{channel:'PHONE',code});
  assert.equal((await get()).receipt,null);
});

test('tracking is still available when optional Boost settings fail', async t=>{
  const {sale,get}=await fixture(t,async()=>{throw new Error('unavailable')});
  sale.customerData.scheduledFor=null;
  const x=await get();
  assert.equal(x.queuePosition,2);
  assert.equal(x.boost.available,false);
  assert.equal(x.receipt.items[0].name,'Pizza');
});

test('scheduled stage turns into the active queue exactly at the POS unlock time',()=>{
  const time='2027-01-01T21:15:00Z';
  assert.equal(trackingStage({status:'PAID'},time,Date.parse(time)-1),'SCHEDULED');
  assert.equal(trackingStage({status:'PAID'},time,Date.parse(time)),'PREPARING');
});
