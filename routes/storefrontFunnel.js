import express from 'express';
import { collectEvent, validEvent, report, modes, services } from '../services/storefrontFunnel.js';

const parseId = s => typeof s === 'string' && /^[1-9]\d{0,9}$/.test(s) && +s <= 2147483647 ? +s : null;

export default function storefrontFunnel(db) {
  const router = express.Router();
  const counts = new Map();
  let until = 0;
  router.post('/events', async (req, res) => {
    if (!validEvent(req.body)) return res.sendStatus(400);
    if (Date.now() >= until) {
      counts.clear();
      until = Date.now() + 60000;
    }
    const key = req.ip;
    const count = counts.get(key) || 0;
    if (count >= 240 || counts.size >= 10000) return res.sendStatus(429);
    counts.set(key, count + 1);
    try {
      return res.status(await collectEvent(db, req.body) ? 204 : 400).end();
    } catch { return res.sendStatus(503); }
  });

  router.get('/summary', async (req, res) => {
    const session = req.webSession;
    if (!['backoffice','global_admin'].includes(session?.role)) return res.sendStatus(403);
    const partnerId = parseId(req.query.partnerId);
    if (!partnerId || (session.role === 'backoffice' && session.partnerId !== partnerId)) return res.sendStatus(403);
    const storeId = parseId(req.query.storeId);
    const { mode, service, days = '7' } = req.query;
    if ((req.query.storeId !== undefined && !storeId) || !['1','7','30'].includes(days) ||
        (mode !== undefined && !modes.includes(mode)) || (service !== undefined && !services.includes(service))) return res.sendStatus(400);
    try {
      if (storeId && !await db.store.findFirst({ where: { id: storeId, partnerId }, select: { id: true } })) return res.sendStatus(403);
      res.set('Cache-Control', 'private, no-store');
      return res.json(await report(db, { partnerId, storeId, mode, service, days: +days }));
    } catch (error) {
      console.warn('[funnel] report unavailable', error.code);
      return res.sendStatus(503);
    }
  });
  return router;
}
