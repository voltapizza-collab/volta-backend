import { test } from 'node:test';
import assert from 'node:assert/strict';
import { receptionCompatibility, observeWebPos } from '../services/receptionCompatibility.js';
import { expireReceptions } from '../services/orderReception.js';

const now = new Date();
const sale = { storeId:1,partnerId:2 };
const device = versionCode => ({
  session: { ...sale, expiresAt:new Date(+now+100000) },
  softwareStatus: { state:'healthy', versionCode, targetVersionCode:36, lastReportAt:now },
});
function database(native, web=[]) {
  return { posDevice:{findMany:async()=>native},webSession:{findMany:async()=>web} };
}

test('la versión asignada no basta, toda la red operativa debe ser compatible y la tienda debe tener POS',async()=>{
  for(const [db,expected] of [
    [database([]),false], [database([device(35)]),false], [database([device(36)]),true],
    [database([device(36),device(34)]),false],
    [database([{session:null,softwareStatus:null}]),false],
    [database([{ ...device(36),session:null }]),false],
    [database([{...device(36),softwareStatus:{...device(36).softwareStatus,lastReportAt:new Date(0)}}]),false],
    [database([], [{...sale,posReceptionCapable:true}]), true],
    [database([device(36)], [{...sale,posReceptionCapable:false}]),false],
    [database([], [{...sale,partnerId:3,posReceptionCapable:true}]),false],
  ]) assert.equal((await receptionCompatibility(db,sale,now)).automatic,expected);
});

test('si reaparece un terminal antiguo se retira el plazo y se evita el reembolso',async()=>{
  process.env.POS_ORDER_RECEPTION_ENABLED='true';
  process.env.POS_ORDER_AUTO_IF_COMPATIBLE='true';
  const reception={saleId:8,state:'WAITING',deadline:new Date(+now-2000)};
  const tx={...database([device(35)]),$queryRaw:async()=>[{utcNow:now}],
    orderReception:{findMany:async()=>[reception],update:async({data})=>Object.assign(reception,data)},
    sale:{findUnique:async()=>({...sale,channel:'WEB',status:'PAID',reception})}};
  tx.$transaction=fn=>fn(tx);
  await expireReceptions(tx);
  assert.equal(reception.deadline,null);
  assert.equal(reception.state,'WAITING');
});

test('el servidor reconoce la capacidad del POS web autenticado, sin confiar en parámetros de sucursal',async()=>{
  let last;
  const db={webSession:{updateMany: async a=>last=a}};
  const req={webSession:{role:'pos',...sale},query:{storeId:3},get:()=> 'Bearer '+'a'.repeat(64)};
  await observeWebPos(db,req);
  assert.equal(last.where.storeId,sale.storeId);
  assert.equal(last.data.posReceptionCapable,false);
  req.query.reception='1';
  await observeWebPos(db,req);
  assert.equal(last.data.posReceptionCapable,true);
});
