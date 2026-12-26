import { expireReceptions, receptionInstalled } from './orderReception.js';
import { processOrderRefunds } from './orderRefunds.js';

export function startReceptionWorker(db, invalidate) {
  if (!receptionInstalled() || process.env.NODE_ENV === 'test') return;
  // Independent sweeps. Stripe latency must never postpone the kitchen cutoff.
  const timers = [expireReceptions, processOrderRefunds].map(task => {
    let running = false;
    const run = async () => {
      if (running) return;
      running = true;
      try {
        if (task === expireReceptions) await expireReceptions(db, invalidate);
        else await processOrderRefunds(db);
      } catch (e) { console.error('[reception]', task.name, e.code || e.name); }
      finally { running = false; }
    };
    void run();
    const timer = setInterval(run, 3000);
    timer.unref?.();
    return timer;
  });
  return { stop: () => timers.forEach(clearInterval) };
}
