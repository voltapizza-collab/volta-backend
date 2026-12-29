import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import couponsRoutes from '../routes/coupons.js';
import { authorizeBackoffice, isPublicWebRoute } from '../services/webAccess.js';
import { validEvent } from '../services/storefrontFunnel.js';

test('gallery events require consent and carry no store, reason or identifying fields',()=>{
  const event={step:'gallery',consent:true,storeId:null,partnerId:2,mode:null,reason:null,sequence:1,token:'a'.repeat(32)};
  assert.equal(validEvent(event),true);
  for(const extra of [{consent:false},{storeId:5},{reason:'coupon'},{name:'visitor'}]) {
    assert.equal(validEvent({...event,...extra}),false);
  }
});

test('both directory operations enforce the signed-in business',async()=>{
  for(const method of ['GET','PATCH']){
    const path='/coupons/manage';
    assert.equal(isPublicWebRoute(method,path),false);
    const req={method,query:{},body:{},webSession:{role:'backoffice',partnerId:2},is:()=>false};
    await authorizeBackoffice({},req,path);
    assert.equal(req.query.partnerId,'2');
    if(method==='PATCH') assert.equal(req.body.partnerId,2);
    await assert.rejects(authorizeBackoffice({},{...req,query:{partnerId:1}},path));
  }
});

test('listing, editing and withdrawing leave issued, reserved, used and game coupons intact',async t=>{
  const base={ id:1,kind:'PERCENT',variant:'FIXED',percent:15,code:'DEMO-15',visibility:'PUBLIC',status:'ACTIVE',
    partnerId:2,usedCount:0,redemptions:[],reservations:[],assignedToId:null,gameId:null,meta:{},amount:null,
    activeFrom:null,expiresAt:null,windowStart:null,windowEnd:null };
  const rows=[base,{...base,id:2,assignedToId:18,visibility:'RESERVED',code:'PRIVATE-CODE'},
    {...base,id:3,reservations:[{id:2}]},{...base,id:4,usedCount:1},{...base,id:5,gameId:11}];
  const writes=[];
  const coupon={
    findMany:async q=>{assert.equal(q.where.partnerId,2);return rows;},
    count:async()=>rows.length,
    findFirst:async ({where})=>where.id===1?base:null,
    updateMany:async q=>{writes.push(q);return {count:1};},
  };
  const app=express();app.use(express.json(),couponsRoutes({coupon}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port;
  const list=await (await fetch(url+'/manage?partnerId=2')).json();
  assert.deepEqual(list.items.map(row=>row.editable),[true,false,false,false,true]);
  assert.ok(!JSON.stringify(list).includes('PRIVATE-CODE'));
  const patch=changes=>fetch(url+'/manage',{method:'PATCH',headers:{'content-type':'application/json'},
    body:JSON.stringify({id:1,partnerId:2,revision:list.items[0].revision,...changes})});
  for (const changes of [{value:99},{value:0},{windowStart:120,windowEnd:120},{value:1.5}]) {
    assert.equal((await patch(changes)).status,400);
  }
  assert.equal((await patch({id:2,value:25})).status,409);
  assert.equal((await patch({revision:'changed',value:25})).status,409);
  assert.equal(writes.length,0);
  assert.equal((await patch({value:20,assignedToId:19,visibility:'RESERVED'})).status,200);
  assert.deepEqual(writes[0].data,{percent:20});
  assert.equal((await fetch(url+'/gallery-pools?partnerId=2&type=FIXED_PERCENT&key=15',{method:'DELETE'})).status,200);
  assert.ok(!writes[1].where.id.in.includes(5));
  for (const {where} of writes) {
    assert.equal(where.partnerId,2);
    assert.equal(where.assignedToId,null);
    assert.equal(where.visibility,'PUBLIC');
    assert.equal(where.usedCount,0);
    assert.deepEqual(where.reservations,{none:{status:'RESERVED'}});
    assert.deepEqual(where.redemptions,{none:{}});
  }
});
