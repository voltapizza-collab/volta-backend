import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import couponsRoutes from '../routes/coupons.js';
import { authorizeBackoffice, isPublicWebRoute } from '../services/webAccess.js';
import { offerPerformance } from '../services/offerPerformance.js';

const now = new Date('2026-12-29T11:00:00Z');
const monday = new Date('2026-12-27T23:00:00Z');
const sunday = new Date('2026-12-27T22:59:59Z');
const db = {
  partner: { findUnique: async ({ where }) => where.id === 1 ? { currency: 'EUR' } : null },
  coupon: { findMany: async ({ where }) => {
    assert.equal(where.partnerId, 1);
    if (where.campaign === 'CHANNEL_SHIFT') return [{ id: 8, meta: {campaignName:'Bolsas'}, qrViewCount: 48 }];
    return [{ id: 1, createdAt: monday, sourceQrId:8 }, { id: 2, createdAt: now, sourceQrId:8 }];
  } },
  couponRedemption: { findMany: async ({ where, select }) => {
    assert.equal(where.partnerId, 1);
    assert.deepEqual(where.sale, { partnerId:1, status:{in:['PENDING','PAID']} });
    assert.equal(select.couponCode, undefined);
    assert.equal(select.customer, undefined);
    assert.equal(where.redeemedAt.gte.toISOString(),'2026-11-29T23:00:00.000Z');
    return [
      {id:1, saleId:1, kind:'PERCENT', redeemedAt:now, discountValue:'0.29'},
      {id:2, saleId:1, kind:'AMOUNT', redeemedAt:now, discountValue:'1.01'},
      {id:3, saleId:2, kind:'AMOUNT', redeemedAt:monday, discountValue:3},
      {id:4, saleId:3, kind:'AMOUNT', redeemedAt:sunday, discountValue:1},
      {id:5, saleId:4, couponId:8, campaign:'CHANNEL_SHIFT', redeemedAt:monday, discountValue:4},
      {id:6, saleId:5, couponId:12, coupon:{sourceQrId:8}, redeemedAt:now, discountValue:2},
    ];
  } },
  sale: { findMany: async ({where, select}) => {
    assert.deepEqual(where.status.in,['PENDING','PAID']);
    assert.equal(where.partnerId,1);
    assert.equal(select.customerData,undefined);
    return [
      {id:1,date:now,incentiveId:11,incentiveAmount:5,products:[
        {type:'PROMO',promoId:1,name:'Combo',qty:2,subtotal:19},
        {directDiscount:{id:5,title:'Tardes'},price:3,qty:3},
        {type:'INCENTIVE_REWARD',incentiveId:11,price:-5,subtotal:0,name:'Mix'},
        {type:'COUPON',subtotal:-1},
      ]},
      {id:2,date:monday,incentiveId:11,incentiveAmount:5,products:[]},
    ];
  } },
};

test('Madrid local day and Monday week count actual coupon uses across all sources separately from orders',async()=>{
  const {periods,daily} = await offerPerformance(db,1,'coupons',now);
  assert.equal(daily.length,30);
  assert.equal(periods.today.units,3);
  assert.equal(periods.today.orders,2);
  assert.equal(periods.today.amount,3.30);
  assert.equal(periods.week.units,5);
  assert.equal(periods.week.start,'2026-12-28');
  assert.equal(periods.month.units,6);
  assert.equal(periods.today.issued,1);
});
test('direct QR and issued QR coupon uses are attributed to the same token',async()=>{
  const qr = await offerPerformance(db,1,'qr',now);
  assert.equal(qr.views,48);
  assert.equal(qr.periods.week.issued,2);
  assert.deepEqual(qr.periods.week.rows,[{name:'Bolsas',units:2,amount:6,issued:2,views:48}]);
});
test('offer quantities and line totals avoid counting a gift twice',async()=>{
  for (const [section,units,amount] of [['promos',2,19],['deals',3,9],['incentives',2,10]]) {
    const report = await offerPerformance(db,1,section,now);
    assert.equal(report.periods.week.units,units);
    assert.equal(report.periods.week.amount,amount);
    assert.equal(report.periods.today.orders,1);
  }
});
test('empty periods, date change and paginated sales',async()=>{
  let pages=0;
  const sales = { findMany: async ({where}) => {
    assert.equal(where.id.gt,pages * 250);
    assert.equal(where.date.gte.toISOString(),'2027-03-27T23:00:00.000Z');
    return Array.from({length:pages++===0 ? 250 : 1},(_,i)=>({id:where.id.gt+i+1,date: new Date('2027-03-28T15:00Z'),
      products:JSON.stringify([{type:'PROMO',qty:1,name:'Menu',price:4}])}));
  }};
  const result = await offerPerformance({...db,sale:sales},1,'promos',new Date('2027-04-26T14:00Z'));
  assert.equal(result.periods.month.units,251);
  assert.equal(result.periods.today.units,0);
  assert.equal(result.periods.week.units,0);
  assert.deepEqual(result.periods.week.rows,[]);
});
test('performance endpoint is scoped to the signed-in business and rejects invalid sections',async t=>{
  const path='/coupons/performance';
  assert.equal(isPublicWebRoute('GET',path),false);
  const req = { webSession:{role:'backoffice',partnerId:1},method:'GET',query:{section:'qr'} };
  await authorizeBackoffice(db,req,path);
  assert.equal(req.query.partnerId,'1');
  await assert.rejects(authorizeBackoffice(db,{...req,query:{partnerId:'2'}},path));
  const app = express();app.use('/coupons',couponsRoutes(db));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+path;
  assert.equal((await fetch(url+'?partnerId=1&section=other')).status,400);
  const response=await fetch(url+'?partnerId=1&section=promos');
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'private, no-store');
  assert.equal((await response.json()).report.section,'promos');
});

test('gallery counts consented sessions once per period and separates claims from redemptions',async()=>{
  const gallery = await offerPerformance({
    ...db,
    storefrontEvent:{ findMany:async ({where})=>{
      assert.equal(where.step,'gallery');
      assert.equal(where.partnerId,1);
      return [{journey:'abc',createdAt:now},{journey:'abc',createdAt:now},{journey:'def',createdAt:monday}];
    } },
    coupon:{ findMany:async ({where})=>{
      assert.equal(where.sourceQrId,null);
      return [{meta:{claimedAt:now.toISOString()}},{meta:{claimedFromGame:{claimedAt:sunday.toISOString()}}},{meta:{}}];
    } },
  },1,'gallery',now);
  assert.deepEqual(gallery.periods.today,{visitors:1,claims:1});
  assert.deepEqual(gallery.periods.week,{visitors:2,claims:1});
  assert.deepEqual(gallery.periods.month,{visitors:2,claims:2});
  assert.ok(!JSON.stringify(gallery).includes('abc'));
});
