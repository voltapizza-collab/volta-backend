import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import promosRoutes from '../routes/promos.js';
import { promoDiagnostics } from '../services/promoDiagnostics.js';
import { authorizeBackoffice, isPublicWebRoute } from '../services/webAccess.js';

const item = {type:'CHOICE',categoryId:16,categoryName:'Complementos',size:'L',quantity:1};
const fixed = {type:'PRODUCT',pizzaId:65,name:'BBQ Nuggets',size:'M'};
const catalog = [
  {id:65,name:'BBQ Nuggets',categoryId:16,selectSize:['M'],priceBySize:{M:'4.90'}},
  {id:74,name:'Party Box',categoryId:16,selectSize:['L'],priceBySize:{L:'19.90'}},
];
function database(products=catalog) {
  const calls = [];
  return {calls,
    store:{findMany:async ({where}) => {
      assert.deepEqual(where,{partnerId:9,active:true});
      return [{id:1,storeName:'Centro'},{id:2,storeName:'Norte'}];
    }},
    promo:{findMany:async({where}) => {
      assert.equal(where.partnerId,9);
      return [{id:8,items:[fixed,item]}];
    }},
    menuPizza:{findMany:async({where}) => {
      assert.deepEqual(where,{partnerId:9,type:'SELLABLE'});
      return products;
    },findUnique:async({where}) => ({partnerId:where.id===65?9:10})},
    $queryRawUnsafe:async (_sql,id,store,partner) => {
      assert.equal(id,store);
      assert.equal(partner,9);
      calls.push(store);
      return products.map(p=>({productActive:p.id!==74 || store===2,...p}));
    },
  };
}

test('one catalog read per store, reports only the blocked size and respects distinct choices', async()=>{
  const db=database();
  const result=await promoDiagnostics(db,9,[{id:8,items:[fixed,item]}, {id:9,items:[fixed]},
    {id:10,items:[{...item,optionProductIds:[65,74],quantity:2}]}]);
  assert.deepEqual(db.calls,[1,2]);
  const [a,b,c]=result.reports;
  assert.equal(a.blocked.length,1);
  assert.equal(a.blocked[0].storeName,'Centro');
  assert.deepEqual(a.blocked[0].issues[0].products,[{name:'Party Box',reason:'disabled'}]);
  assert.deepEqual(b.blocked,[]);
  assert.equal(c.blocked[1].issues[0].count,1);
  assert.deepEqual(c.blocked[1].issues[0].products,[{name:'BBQ Nuggets',reason:'size'}]);
});

test('missing size, price, dates and ingredient stock each explain a hidden fixed item',async()=>{
  for (const [props,reason] of [
    [{selectSize:['S']},'size'], [{priceBySize:{M:'0'}},'size'],
    [{launchAt:new Date('2099-01-01')},'future'], [{availableUntil:new Date('2020-01-01')},'expired'],
    [{recipeId:8,ingredientStatus:'ACTIVE',ingredientActive:false},'ingredients'],
    [{categoryEnabled:false},'catalog'],
  ]) {
    const {reports}=await promoDiagnostics(database([{...catalog[0],...props}]),9,[{items:[fixed]}]);
    assert.equal(reports[0].blocked[0].issues[0].products[0].reason,reason);
  }
});

test('authenticated GET and draft POST are scoped to one business and reject foreign references', async t=>{
  const db=database(),app=express();
  assert.equal(isPublicWebRoute('GET','/promos/availability'),false);
  assert.equal(isPublicWebRoute('POST','/promos/availability'),false);
  app.use(express.json(),async(req,res,next)=>{
    req.webSession={role:'backoffice',partnerId:9};
    try { await authorizeBackoffice(db,req,req.path); next(); }
    catch { res.sendStatus(403); }
  });
  app.use('/promos',promosRoutes(db));
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/promos/availability';
  const post=items=>fetch(url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({items})});
  assert.equal((await fetch(url+'?partnerId=10')).status,403);
  assert.equal((await post([{...fixed,pizzaId:999}])).status,403);
  assert.equal((await post([])).status,400);
  const legacy=await (await post([{name:'2 pizzas L',quantity:1}])).json();
  assert.equal(legacy.reports[0].blocked[0].issues[0].name,'2 pizzas L');
  assert.equal(legacy.reports[0].blocked.length,2);
  const saved=await (await fetch(url)).json();
  assert.equal(saved.reports[0].blocked[0].storeName,'Centro');
  assert.deepEqual((await (await post([fixed])).json()).reports,[{id:null,blocked:[]}]);
  assert.deepEqual((await (await post([fixed,item])).json()).reports[0].blocked,saved.reports[0].blocked);
});
