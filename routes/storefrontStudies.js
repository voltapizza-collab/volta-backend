import express from 'express';
import { id, modes, day } from '../services/storefrontFunnel.js';
import { DEMO_PARTNER_SLUG } from '../services/backofficeDemoSession.js';
import { begin, count, durations, running, summary, validCount, zone } from '../services/storefrontStudies.js';

const number = s => typeof s === 'string' && /^[1-9]\d{0,9}$/.test(s) && id(+s) ? +s : null;
const scope = q => {
  const partnerId = number(q.partnerId), storeId = number(q.storeId);
  return partnerId && (q.storeId === undefined || storeId) ? {partnerId,storeId} : null;
};
const handler = fn => async (req,res) => {
  try { await fn(req,res); }
  catch { res.sendStatus(503); }
};

export default function storefrontStudies(db) {
  const router = express.Router();
  router.use((_req,res,next) => { res.set('Cache-Control','private, no-store'); next(); });
  // No active study is the common case. Cache only that fact, never a business
  // decision. Invalidation on start is immediate here and bounded on other replicas.
  let inactiveUntil = 0;
  let generation = 0;
  const hits = new Map();
  let until = 0;
  function limit(req,res,next) {
    if (Date.now() >= until) { hits.clear(); until = Date.now() + 60000; }
    const n = hits.get(req.ip) || 0;
    if (n >= 480 || hits.size >= 10000) return res.sendStatus(429);
    hits.set(req.ip,n+1);
    next();
  }

  router.get('/active', limit, handler(async (req,res) => {
    const s = scope(req.query);
    if (!s) return res.sendStatus(400);
    const now = new Date();
    if (+now < inactiveUntil) return res.json({});
    const atCheck = generation;
    const study = await db.storefrontStudy.findFirst({
      where: running(now), select:{id:true,endsAt:true},
    });
    if (!study && atCheck === generation) inactiveUntil = +now + 10000;
    if (study && !await db.partner.findFirst({
      where: {id:s.partnerId, active:true, slug:{not:DEMO_PARTNER_SLUG},
        ...(s.storeId && {stores:{some:{id:s.storeId,active:true}}})},select:{id:true},
    })) return res.json({});
    res.json(study ? {studyId:study.id,remainingMs:+study.endsAt - now} : {});
  }));

  router.post('/count', limit, handler(async (req,res) => {
    if (!validCount(req.body)) return res.sendStatus(400);
    if (req.get('Sec-GPC') === '1' || req.get('DNT') === '1') return res.status(204).end();
    const accepted = await count(db,req.body);
    res.status(accepted ? 204 : 409).end();
  }));

  router.use((req,res,next) => req.webSession?.role === 'global_admin' ? next() : res.sendStatus(403));
  router.get('/', handler(async (_req,res) => {
    const now = new Date();
    const studies = await db.storefrontStudy.findMany({
      where:{startsAt:{gte:new Date(+now-62*day)}},orderBy:{startsAt:'desc'},
    });
    const partners = await db.partner.findMany({
      where:{slug:{not:DEMO_PARTNER_SLUG}},
      select:{id:true,name:true,slug:true,stores:{
        select:{id:true,storeName:true},orderBy:{storeName:'asc'},
      }}, orderBy:{name:'asc'},
    });
    res.json({partners,studies,now,zone,durations});
  }));

  router.post('/', handler(async (req,res) => {
    const {days} = req.body || {};
    if (!durations.includes(days) || Object.keys(req.body).length !== 1) return res.sendStatus(400);
    const {status, study} = await begin(db,days);
    generation++;
    inactiveUntil = 0;
    res.status(status).json(study || {});
  }));

  router.post('/:id/stop', handler(async (req,res) => {
    const studyId = number(req.params.id);
    if (!studyId || Object.keys(req.body || {}).length) return res.sendStatus(400);
    const stopped = await db.$executeRaw`
      UPDATE StorefrontStudy SET stoppedAt = UTC_TIMESTAMP(3), activeSlot = NULL
      WHERE id = ${studyId} AND activeSlot = 1 AND stoppedAt IS NULL AND endsAt > UTC_TIMESTAMP(3)`;
    res.status(stopped ? 204 : 409).end();
  }));

  router.get('/:id/report', handler(async (req,res) => {
    const studyId = number(req.params.id);
    const s = req.query.partnerId === undefined && req.query.storeId === undefined ? {} : scope(req.query);
    const {mode,from,to} = req.query;
    if (!studyId || !s || (mode !== undefined && !modes.includes(mode))) return res.sendStatus(400);
    const study = await db.storefrontStudy.findFirst({where:{id:studyId}});
    if (!study) return res.sendStatus(404);
    if (s.partnerId && !await db.partner.findFirst({
      where:{id:s.partnerId,slug:{not:DEMO_PARTNER_SLUG},
        ...(s.storeId && {stores:{some:{id:s.storeId}}})},select:{id:true},
    })) return res.sendStatus(404);
    const data = await summary(db, study, {...s, mode, from, to});
    if (!data) return res.sendStatus(400);
    res.json(data);
  }));
  return router;
}
