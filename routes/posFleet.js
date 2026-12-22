import express from 'express';
import { posFleetOverview } from '../services/posFleetHealth.js';

export default function posFleetRoutes(db) {
  const router = express.Router();
  router.get('/', async (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    if (req.webSession?.role !== 'global_admin') return res.sendStatus(403);
    try {
      res.json(await posFleetOverview(db));
    } catch (error) {
      next(error);
    }
  });
  return router;
}
