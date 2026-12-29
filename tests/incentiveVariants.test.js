import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import incentivesRoutes from '../routes/incentives.js';
import { catalogVariantIds, resolveReward, selectedRewardId } from '../services/incentiveVariants.js';
import { priceCheckoutLines } from '../services/checkoutPricing.js';
import { confirmedTracking } from '../services/checkoutRecovery.js';
import { trackingReceipt } from '../services/orderTracking.js';

const product = {
  id: 72, partnerId: 1, name: 'Mix', status: 'ACTIVE', type: 'SELLABLE', selectSize: ['S','M'],
  variantIdsBySize: catalogVariantIds(['S','M']), priceBySize: { S: 3.5, M: 7.5 },
  descriptionBySize: { S:'4 unidades', M:'9 unidades' },
};
const { S, M } = product.variantIdsBySize;
const offer = { id: 8, partnerId: 1, name:'Mix', active:true, triggerMode:'FIXED',
  rewardPizzaId:72, rewardVariantId:S, fixedAmount:10 };
const paid = { pizzaId:72, size:'M', qty:2, price:7.5, subtotal:15 };
const gift = { source:'incentive_reward', incentiveId:8, pizzaId:72, rewardPizzaId:72,
  rewardVariantId:S, size:'S', name:'Mix XL', sizeDescription:'99 unidades', qty:1, price:-100, subtotal:-100 };
const quote = (item = gift, pizza = product, incentive = offer) =>
  priceCheckoutLines([paid, item], {menu:[pizza], incentives:[incentive]});

test('selection follows identity across price, order, name, size code and description edits', () => {
  const change = { ...product, name:'Mix 2', selectSize:['M','XS'], priceBySize:{XS:12,M:5},
    descriptionBySize:{XS:'Caja de 4'}, variantIdsBySize:catalogVariantIds(['M','XS'], product, {XS:S}) };
  assert.deepEqual(resolveReward(offer,change), {id:S,size:'XS',description:'Caja de 4'});
  assert.equal(catalogVariantIds(['M','S'], product).S, S);
  assert.throws(()=>catalogVariantIds(['M','S'], product, {S:M}));
  assert.throws(()=>catalogVariantIds(['S','M','L'],product,{L:S}));
  assert.throws(()=>catalogVariantIds(['M','L'],product,{L:'foreign'}));
  const removed = {...product,selectSize:['M'],variantIdsBySize:catalogVariantIds(['M'],product)};
  assert.notEqual(catalogVariantIds(['S','M'],removed).S,S);
  assert.equal(resolveReward(offer,removed),null);
  assert.equal(selectedRewardId(removed),M);
  assert.equal(selectedRewardId({...product,priceBySize:{M:5}}),null);
});

test('paid and free units stay separate through sale, confirmation and tracking', () => {
  const products = quote();
  assert.equal(products[0].subtotal,15);
  assert.equal(products[0].sizeDescription,'9 unidades');
  assert.equal(products[1].name,'Mix');
  assert.equal(products[1].price,-3.5);
  assert.equal(products[1].subtotal,0);
  assert.equal(products[1].sizeDescription,'4 unidades');
  assert.equal(products[1].rewardVariantId,S);
  const sale = {channel:'WEB',code:'WEB-'+'A'.repeat(32),status:'PAID',products};
  assert.equal(confirmedTracking(sale).rewardTitle, 'Mix — 4 unidades');
  const receipt = trackingReceipt(sale,{},products).items;
  assert.equal(receipt[1].reward,true);
  assert.equal(receipt[1].size,'S');
  assert.equal(receipt[1].sizeDescription,'4 unidades');
  assert.equal(receipt[0].reward,undefined);
  assert.equal(quote(gift,{...product,priceBySize:{M:7.5,S:4.5}})[1].price,-4.5);
});

test('no fallback for legacy, disabled, unavailable, foreign or tampered rewards', () => {
  for (const change of [{size:'M'}, {rewardVariantId:M}, {size:'M',rewardVariantId:M},
    {qty:2}, {rewardVariantId:null}, {pizzaId:71}, {rewardPizzaId:71}, {extras:[{}]}]) {
    assert.throws(()=>quote({...gift,...change}),/cart_offer_unavailable/);
  }
  for (const change of [{status:'INACTIVE'}, {selectSize:['M']}, {priceBySize:{M:7.5}},
    {variantIdsBySize:{S:'new', M}}, {variantIdsBySize:{S, M:S}}, {directDiscount:{isClearance:true}}]) {
    assert.throws(()=>quote(gift,{...product,...change}),/cart_offer_unavailable/);
  }
  for (const change of [{rewardVariantId:null},{partnerId:2},{active:false}]) {
    assert.throws(()=>quote(gift,product,{...offer,...change}),/cart_offer_unavailable/);
  }
  assert.throws(()=>priceCheckoutLines([paid,gift,gift],{menu:[product],incentives:[offer]}),/cart_offer_unavailable/);
});

test('incentive API requires explicit repairs and serves only the configured variant', async t => {
  let pizza = product;
  let row = {...offer,rewardVariantId:null};
  const include = () => ({...row,rewardPizza:pizza});
  const db = {
    menuPizza:{findFirst:async ({where})=>where.partnerId===pizza.partnerId && where.id===pizza.id ? pizza : null},
    incentive:{
      findFirst:async()=>include(), findMany:async ({include:relations})=>relations?[include()]:[],
      create:async ({data})=>{row={id:8,...data};return include();},
      update:async ({data})=>{row={...row,...data};return include();},
    },
  };
  const app = express(); app.use(express.json(), incentivesRoutes(db));
  const server = app.listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  async function request(path='', method='GET', payload={}) {
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/'+path+'?partnerId=1',
      {method,headers:{'content-type':'application/json'},body:method==='GET'?undefined:JSON.stringify({partnerId:1,...payload})});
    return res.json();
  }
  assert.equal((await request()).incentives[0].rewardVariant,null);
  assert.equal((await request('active/one')).active,null);
  assert.equal((await request('8/activate','PATCH')).ok,false);
  assert.equal((await request('8','PATCH',{name:'stale'})).ok,false);
  assert.equal((await request('','POST',{...offer,rewardVariantId:null})).ok,false);
  assert.equal((await request('','POST',{...offer,rewardVariantId:'foreign'})).ok,false);
  assert.equal((await request('','POST',offer)).incentive.rewardVariant.id,S);
  assert.equal((await request('8','PATCH',{rewardVariantId:M})).incentive.rewardVariant.size,'M');
  assert.equal((await request('8','PATCH',{rewardVariantId:S})).incentive.fixedAmount,10);
  assert.equal((await request('active/one')).active.rewardVariant.description,'4 unidades');
  pizza={...product,selectSize:['M'],variantIdsBySize:{M}};
  assert.equal((await request('active/one')).active,null);
  assert.equal((await request('8','PATCH',{active:true})).ok,false);
  assert.equal((await request('8','PATCH',{rewardVariantId:M})).incentive.rewardVariant.id,M);
  assert.equal((await request('','POST',{...offer,rewardVariantId:null})).incentive.rewardVariant.id,M);
});

test('renewal is scoped, validates the next slot, prevents stale edits and only changes dates and activation', async t => {
  const updatedAt=new Date('2020-05-29T12:56:26.620Z');
  const current={...offer, endsAt:new Date('2020-05-30T12:00Z'), rewardPizza:product, updatedAt,
    windowStart:975,windowEnd:1259};
  const next={partnerId:1, startsAt:'2099-01-03T00:00:00.000Z',endsAt:'2099-02-01T22:22:00.000Z',updatedAt:updatedAt.toISOString()};
  let other=[],writes=[],count=1;
  const db={ incentive:{
    findFirst:async({where})=>where.id===8&&where.partnerId===1?current:null,
    findMany:async()=>other,
    updateMany:async args=>{writes.push(args);return {count};},
  }, $transaction:async fn=>fn(db) };
  const app=express(); app.use(express.json(), incentivesRoutes(db));
  const server=await new Promise(resolve=>{const srv=app.listen(0,'127.0.0.1',()=>resolve(srv));});
  t.after(()=>server.close());
  const call=async changes=>{
    const response=await fetch('http://127.0.0.1:'+server.address().port+'/8/renew',{
      method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({...next,...changes})});
    return response.json();
  };
  assert.equal((await call({partnerId:2})).error,'incentive_not_found');
  for(const endsAt of [null,'','2026-04-04','2020-01-01T12:34:00.000Z',next.startsAt,'2099-02-30T10:00:00.000Z']){
    assert.equal((await call({endsAt})).error,'invalid_dates');
  }
  assert.equal((await call({updatedAt:next.startsAt})).error,'incentive_changed');
  assert.equal((await call({endsAt:'2099-01-03T00:05:00.000Z'})).error,'no_valid_window');
  other=[{...current,id:10,endsAt:null,name:'Otro'}];
  assert.equal((await call({})).error,'schedule_conflict');
  assert.equal(writes.length,0);
  other=[{...current,id:10},{...current,id:11,startsAt:new Date(next.endsAt),endsAt:null}];
  assert.equal((await call({fixedAmount:1,name:'altered',rewardPizzaId:3})).ok,true);
  assert.deepEqual(writes[0],{where:{id:8,partnerId:1,updatedAt,endsAt:current.endsAt},data:{
    active:true,startsAt:new Date(next.startsAt),endsAt:new Date(next.endsAt)}});
  count=0;
  assert.equal((await call({})).error,'incentive_changed');
  current.endsAt=new Date(next.endsAt);
  assert.equal((await call({})).error,'incentive_changed');
});
