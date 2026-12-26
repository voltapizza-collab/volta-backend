import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSizeDescriptions } from '../services/sizeDescription.js';
import { priceCheckoutLines } from '../services/checkoutPricing.js';
import { checkoutQuoteHash } from '../services/checkoutRecovery.js';
import { trackingReceipt } from '../services/orderTracking.js';
import { loadStoreMenuProducts } from '../services/storeMenuProducts.js';

const product = (id, descriptionBySize) => ({ id, name:'Mix', selectSize:['S','M'], priceBySize:{S:3.5,M:7.5}, descriptionBySize, categoryRef:{halfAndHalf:true} });
const line = { name:'Mix', pizzaId:1, size:'M', qty:2, price:7.5, subtotal:15 };
const quote = lines => checkoutQuoteHash({lines, delivery:{method:'PICKUP'}, currency:'EUR', amountCents:1500});
const receipt = lines => trackingReceipt({channel:'WEB',code:'WEB-'+'B'.repeat(32),status:'PAID'}, {}, lines).items;

test('active sizes only, single line, optional, bounded', () => {
  assert.deepEqual(parseSizeDescriptions(JSON.stringify({S:' 4\n unidades ',M:'   ',L:'12'}),['S','M']),{S:'4 unidades'});
  assert.deepEqual(parseSizeDescriptions(null,['M']),{});
  for (const value of ['invalid', [], {M:'x'.repeat(41)}, {M:9}]) {
    assert.throws(()=>parseSizeDescriptions(value,['M']), {status:400});
  }
});

test('each store gets the partner catalog and snapshots only the chosen detail', async () => {
  const prisma = { $queryRawUnsafe:async (sql,store,stockStore,partner) => {
    assert.match(sql,/p\.descriptionBySize/);
    assert.equal(store,stockStore);
    return [{...product(1,JSON.stringify({S:'4 unidades',M:partner===1?'9 unidades':'30 cm'})),productActive:1}];
  }};
  const get = async partner => priceCheckoutLines([{...line,sizeDescription:'fake'}],{menu:await loadStoreMenuProducts(prisma,partner,10)});
  const first = await get(1), other = await get(2);
  assert.equal(first[0].sizeDescription,'9 unidades');
  assert.equal(other[0].sizeDescription,'30 cm');
  assert.equal(first[0].subtotal,15);
  assert.equal(quote(first),quote(other));
  assert.equal(receipt(first)[0].sizeDescription,'9 unidades');
  assert.ok(!('descriptionBySize' in first[0]));
  const [legacy] = priceCheckoutLines([{...line,sizeDescription:'fake'}],{menu:[product(1)]});
  assert.ok(!('sizeDescription' in legacy));
  assert.equal(quote(first),quote([legacy]));
});

test('fixed promos, two halves and reprints keep descriptions and existing prices', () => {
  const menu = [product(1,{M:'30 cm',S:'4 unidades'}),product(2,{M:'30 cm'})];
  const items = [{pizzaId:1,name:'Mix',quantity:1,size:'S',sizeDescription:'fake'},{pizzaId:2,name:'Pizza',quantity:1,size:'M'}];
  const promos = [{id:8,status:'ACTIVE',title:'Combo',totalPrice:12,items}];
  const combo = {type:'PROMO',promoId:8,qty:1,price:12,subtotal:12,promoItems:items};
  const halves = {...line,type:'HALF_HALF',leftPizzaId:1,rightPizzaId:2};
  const before = priceCheckoutLines([combo,halves],{menu,promos});
  menu[0].descriptionBySize.S='6 unidades';
  menu[1].descriptionBySize.M='32 cm';
  const after = priceCheckoutLines([combo,halves],{menu,promos});
  assert.equal(quote(before),quote(after));
  assert.equal(before[0].subtotal,12);
  assert.equal(receipt(before)[0].contents[0].sizeDescription,'4 unidades');
  assert.equal(after[0].promoItems[0].sizeDescription,'6 unidades');
  assert.equal(before[1].sizeDescription,'30 cm');
  assert.equal(after[1].sizeDescription,'A · 30 cm / B · 32 cm');
});
