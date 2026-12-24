import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ticketSnapshot, withHistoricalPurchases } from '../services/posTicketPurchase.js';
import { formatSale } from '../routes/myorders.js';

test('customer purchase belongs to the partner, across stores, and is frozen at confirmation', async () => {
  let purchases=0;
  const tx = {
    $queryRaw: async (sql, ...args) => {
      assert.match(sql.join('?'), /FOR UPDATE/);
      assert.deepEqual(args,[4,7]);
      return [{id:4}];
    },
    sale: { findMany: async ({where,take}) => {
      assert.deepEqual(where,{partnerId:7, customerId:4, status:'PAID'});
      assert.equal(take,99);
      return Array(Math.min(take,purchases));
    } },
  };
  const sale={id:43,partnerId:7,storeId:3,customerId:4,status:'PAID',customerData:await ticketSnapshot(tx,7,4)};
  for (purchases of [1,2,98,99,235]) {
    const next = await ticketSnapshot(tx,7,4);
    assert.equal(next.ticketPurchase, Math.min(100,purchases+1));
    assert.equal(formatSale({...sale, customer:{_count:{sales:purchases+1}}}).ticketPurchase,1);
  }
  assert.equal(formatSale({...sale,status:'AWAITING_PAYMENT'}).ticketPurchase,null);
  assert.equal(formatSale({...sale,status:'CANCELED'}).ticketPurchase,null);
  assert.deepEqual(await ticketSnapshot(tx,7,null),{});
  assert.deepEqual(await ticketSnapshot({...tx,$queryRaw:async()=>[]},7,4),{});
  assert.deepEqual(await withHistoricalPurchases({},[sale]),[sale]);
});
test('one historical query for a mixed list, no inference from the live profile', async () => {
  const legacy={id:5,customerId:4,status:'PAID',customerData:{name:'Ana'}};
  const rows=[legacy,{...legacy,id:6},{...legacy,id:7,customerId:null},{...legacy,id:8,customerData:{ticketPurchase:8}}];
  const result=await withHistoricalPurchases({$queryRaw:async (sql,ids)=>{
    assert.deepEqual(ids.values,[5,6]);
    return [{id:6,ordinalNumber:99n},{id:5,ordinalNumber:1n}];
  }},rows);
  assert.deepEqual(result.map(r=>formatSale(r).ticketPurchase),[1,99,null,8]);
});

test('legacy history failure cannot hide an order or invent a first purchase', async t => {
  t.mock.method(console,'warn',()=>{});
  const sale={id:5,customerId:4,status:'PAID',customerData:{name:'Ana'}};
  const rows=await withHistoricalPurchases({$queryRaw:async()=>{throw new Error('offline');}},[sale]);
  assert.equal(rows[0],sale);
  assert.equal(formatSale(rows[0]).ticketPurchase,null);
});