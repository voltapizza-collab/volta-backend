import { test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { registerOfferRenewals, renewalFilter, renewalModels } from '../services/offerRenewals.js';

const previousExpiry='2026-01-03T22:00:00.000Z', updatedAt='2026-01-01T22:01:00.000Z';
const activeFrom='2099-01-03T00:00:00.000Z', expiresAt='2099-01-11T12:15:00.000Z';
const now = new Date();
test('notifications and renewals exclude issued, reserved, manually withdrawn and used coupons',()=>{
  const where=renewalFilter(7,'coupons',now);
  assert.deepEqual(where,{partnerId:7,status:'ACTIVE',expiresAt:{lte:now},visibility:'PUBLIC',assignedToId:null,
    usedCount:0,usedAt:null,sourceQrId:null,reservations:{none:{status:'RESERVED'}},redemptions:{none:{}},
    AND:[{OR:[{usageUnlimited:true},{usageLimit:{gt:0}}]}],OR:[{campaign:null},{campaign:{not:'CHANNEL_SHIFT'}}]});
  assert.deepEqual(renewalFilter(7,'qr',now),{partnerId:7,status:'ACTIVE',expiresAt:{lte:now},
    campaign:'CHANNEL_SHIFT',sourceQrId:null,assignedToId:null,usageUnlimited:true});
});

for (const [section,model] of Object.entries(renewalModels)) test(section+' lists only expired offers and renews dates without changing terms',async t=>{
  let writes=[],listed, available=true, count=1;
  const row={id:9,code:'QR9',title:'Title',usageUnlimited:true,usedCount:4,windowStart:750,windowEnd:810,
    updatedAt:new Date(updatedAt),expiresAt:new Date(previousExpiry),daysActive:[0,1,2,3,4,5,6]};
  const db={ [model]:{
    findMany:async args=>{listed=args;return Array(21).fill(row);},
    findFirst:async({where})=>available && where.partnerId===7 && where.id===9 ? row:null,
    updateMany:async args=>{writes.push(args);return {count};},
  }, $transaction:fn=>fn(db) };
  const app=express();app.use(express.json());registerOfferRenewals(app,db);
  const server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  t.after(()=>server.close());
  const url='http://127.0.0.1:'+server.address().port+'/renewals';
  const page=await fetch(url+'?partnerId=7&section='+section).then(r=>r.json());
  assert.equal(page.items.length,20);
  assert.ok(page.more);
  assert.deepEqual(listed.where,renewalFilter(7,section,listed.where.expiresAt.lte));
  assert.equal((await fetch(url+'?partnerId=7&section=other')).status,400);
  const patch=changes=>fetch(url,{method:'PATCH',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({section,partnerId:7,id:9,activeFrom,expiresAt,previousExpiry,updatedAt,...changes})}).then(r=>r.json());
  for(const changes of [{section:'other'},{id:0},{previousExpiry:expiresAt},{expiresAt:activeFrom},{expiresAt:previousExpiry},{expiresAt:null}])
    assert.equal((await patch(changes)).error,'invalid_dates');
  assert.equal((await patch({partnerId:2})).error,'offer_changed');
  assert.equal((await patch({expiresAt:'2099-01-03T00:10:00.000Z'})).error,'no_valid_window');
  available=false;
  assert.equal((await patch({})).error,'offer_changed');
  available=true;
  assert.equal(writes.length,0);
  assert.equal((await patch({status:'USED',title:'foo',code:'new',usedCount:0,usageLimit:999})).ok,true);
  assert.deepEqual(writes[0].where,{...renewalFilter(7,section,now),id:9,expiresAt:new Date(previousExpiry),
    ...(model !== 'coupon' && {updatedAt:new Date(updatedAt)})});
  assert.deepEqual(writes[0].data,{activeFrom:new Date(activeFrom),expiresAt:new Date(expiresAt)});
  count=0;
  assert.equal((await patch({})).error,'offer_changed');
});
