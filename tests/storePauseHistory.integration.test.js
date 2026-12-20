import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { changeStorePause, storePauseHistory } from '../services/storePauseHistory.js';

// Requires a new empty local database and a client generated from this schema.
const url = process.env.PAUSE_TEST_DATABASE_URL;
test('MySQL pause ledger: concurrency, rollout, boundaries, payment origin, paging and rollback', {skip:!url}, async t => {
  assert.match(url, /^mysql:\/\/[^/]+@127\.0\.0\.1:\d+\/pos02_\d+$/);
  const { PrismaClient } = await import(process.env.PAUSE_TEST_CLIENT || '@prisma/client');
  const db = new PrismaClient({datasources:{db:{url}}});
  t.after(() => db.$disconnect());
  assert.equal((await db.$queryRawUnsafe('SHOW TABLES')).length, 0);
  await db.$executeRawUnsafe(`CREATE TABLE Store (id INT PRIMARY KEY, storeName VARCHAR(80), partnerId INT, active BOOLEAN DEFAULT TRUE, acceptingOrders BOOLEAN DEFAULT TRUE, updatedAt DATETIME(3), operationsPaused BOOLEAN DEFAULT FALSE)`);
  await db.$executeRawUnsafe(`CREATE TABLE Sale (id INT PRIMARY KEY AUTO_INCREMENT, storeId INT, partnerId INT, code VARCHAR(80), channel VARCHAR(20) DEFAULT 'WEB', type VARCHAR(20) DEFAULT 'WEB_ORDER', status VARCHAR(20), customerData JSON, createdAt DATETIME(3))`);
  await db.$executeRawUnsafe("INSERT INTO Store (id,storeName,partnerId,operationsPaused) VALUES (1,'Centro',7,0),(2,'Sur',8,1)");
  const sql = await readFile(new URL('../prisma/migrations/20261220130000_store_operations_history/migration.sql', import.meta.url), 'utf8');
  for(const statement of sql.replace(/^--.*$/gm,'').split(';').map(s=>s.trim()).filter(Boolean)) await db.$executeRawUnsafe(statement);
  assert.equal((await storePauseHistory(db,2)).pauses[0].startKnown,false);
  await changeStorePause(db,2,false);
  assert.ok((await storePauseHistory(db,2)).pauses[0].resumedAt);
  await Promise.all(Array.from({length:5},()=>changeStorePause(db,1,true)));
  const active = await storePauseHistory(db,1);
  assert.equal(active.pauses.length,1);
  assert.equal(active.pauses[0].resumedAt,null);
  await Promise.all([changeStorePause(db,1,false),changeStorePause(db,1,false)]);
  const id = active.pauses[0].id;
  const time = ms => new Date(Date.parse('2026-12-19T23:59:59Z') + ms);
  await db.storePause.update({where:{id},data:{startedAt:time(0),resumedAt:time(60000)}});
  for (const [code,created,confirmed,mode,store=1,partner=7] of [
    ['cash',0,null,'cash'],['prior',-5000,1000,'card'],['new',4000,4001,'card'],
    ['after',60000,null,'cash'],['end',4000,60000,'card'],['earlier',-1,null,'cash'],
    ['unpaid',1000,null,'card'],['foreign',3000,null,'cash',2,8],['wrong',1000,3000,'card',1,8],
  ]) {
    await db.$executeRawUnsafe("INSERT INTO Sale (code,storeId,partnerId,createdAt,stripeConfirmedAt,customerData,status) VALUES (?,?,?,?,?,?,?)",
      code,store,partner,time(created),confirmed==null?null:time(confirmed),JSON.stringify({paymentMode:mode,phone:'private',scheduledFor:time(99000)}),code==='unpaid'?'AWAITING_PAYMENT':'PAID');
  }
  const history=await storePauseHistory(db,1);
  assert.equal(history.pauses.length,1);
  const [pause]=history.pauses;
  assert.equal(pause.newOrders,2);
  assert.equal(pause.prior,1);
  assert.deepEqual(pause.orders.map(o=>o.code),['new','prior','cash']);
  assert.doesNotMatch(JSON.stringify(history),/private|phone|customerData/);
  assert.equal((await storePauseHistory(db,2)).pauses[0].orders.length,0);
  for(let n=0;n<10;n++){await changeStorePause(db,1,true);await changeStorePause(db,1,false);}
  const page=await storePauseHistory(db,1);
  assert.equal(page.pauses.length,10);
  assert.equal((await storePauseHistory(db,1,page.next)).pauses[0].id,id);
  // Old release changed the flag without a timestamp. Preserve the gap explicitly.
  await changeStorePause(db,2,true);
  await db.$executeRawUnsafe("UPDATE Store SET operationsPaused=FALSE WHERE id=2");
  const gap = (await storePauseHistory(db,2)).pauses[0];
  assert.equal(gap.incomplete,true);
  assert.equal(gap.newOrders,null);
  await changeStorePause(db,2,true);
  await changeStorePause(db,2,false);
  assert.equal((await storePauseHistory(db,2)).pauses[1].incomplete,true);
  await db.$executeRawUnsafe("ALTER TABLE Store ADD CONSTRAINT reject_test CHECK (operationsPaused = FALSE)");
  await assert.rejects(changeStorePause(db,1,true));
  assert.equal(await db.storePause.count({where:{storeId:1}}),11);
  assert.equal((await db.store.findUnique({where:{id:1},select:{operationsPaused:true}})).operationsPaused,false);
});
