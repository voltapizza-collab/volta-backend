import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { completePrices, pricedProducts, validPrice } from '../services/catalogPrices.js';
import { priceCheckoutLines } from '../services/checkoutPricing.js';
import { isPromoAvailable } from '../services/promoAvailability.js';
import stockRoutes from '../routes/stock.js';

const mixed = { id: 1, pizzaId: 1, name: 'Test', category:'Pizza',
  selectSize: ['S','M','L'], priceBySize: { S: '', M: '9.25', L: 0, XL: 12 } };
test('uses only selected sizes with positive monetary value and leaves stored data intact', () => {
  for (const bad of [null,undefined,'','  ',0,'0',-1,NaN,Infinity,'no',false,true,[],[5],{},'0x80',0.001]) {
    assert.equal(validPrice(bad),false);
  }
  assert.ok(validPrice(0.01));
  assert.equal(completePrices(mixed.selectSize,mixed.priceBySize),false);
  assert.ok(completePrices(['M'],mixed.priceBySize));
  const [clean] = pricedProducts([mixed, {...mixed,selectSize:[]}, {...mixed,priceBySize:{}}]);
  assert.deepEqual(clean.selectSize,['M']);
  assert.deepEqual(clean.priceBySize,{M:'9.25'});
  assert.equal(mixed.priceBySize.XL,12);
  assert.deepEqual(pricedProducts([{...mixed,selectSize:['S','L']}]),[]);
});

test('fixed and choice promos keep valid products, a genuine full discount still works', () => {
  const menu = pricedProducts([mixed]);
  for(const item of [{pizzaId:1},{type:'CHOICE',optionProductIds:[1]}]){
    assert.equal(isPromoAvailable({items:[{...item,size:'S'}]},menu),false);
    assert.equal(isPromoAvailable({items:[{...item,size:'M'}]},menu),true);
  }
  const line={pizzaId:1,size:'M',qty:1,price:0,subtotal:0};
  assert.throws(()=>priceCheckoutLines([line],{menu}), /cart_price_changed/);
  const free = pricedProducts([{...menu[0], priceBySize:{M:0}, originalPriceBySize:{M:9.25},directDiscount:{id:5}}]);
  assert.equal(priceCheckoutLines([{...line,directDiscount:{id:5}}],{menu:free})[0].subtotal,0);
  assert.deepEqual(pricedProducts([{...free[0],originalPriceBySize:{M:''}}]),[]);
  assert.throws(()=>priceCheckoutLines([{...line,size:'S',price:9.25,subtotal:9.25}],{menu}), /cart_item_unavailable/);
});

test('cannot activate a product without prices but can hide it without touching recipe stocks',async t=>{
  const writes=[];
  const db={ store:{findUnique:async()=>({partnerId:8})},
    menuPizza:{findFirst:async()=>({...mixed,priceBySize:{},ingredients:[{ingredientId:9}]})},
    storePizzaStock:{upsert:async args=>{writes.push(args.update);return args.update;} } };
  const app=express();app.use(express.json(),stockRoutes(db));
  const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const toggle=active=>fetch('http://127.0.0.1:'+server.address().port+'/1/1/active',{method:'PATCH',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({active})});
  const result=await toggle(true);
  assert.equal(result.status,409);
  assert.equal((await result.json()).error,'product_prices_required');
  assert.equal((await toggle(false)).status,200);
  assert.deepEqual(writes,[{active:false}]);
});
