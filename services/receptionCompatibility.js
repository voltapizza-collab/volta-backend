import { RECENT_MINUTES } from './posFleetHealth.js';
import { tokenHash } from './webSessions.js';

// The currently installed Android build is evidence. The assigned build is not.
export const MIN_RECEPTION_BUILD = 36;
const age = RECENT_MINUTES * 60000;

export async function observeWebPos(db, req) {
  if (req.webSession?.role !== 'pos' || req.posDevice) return;
  const token = /^Bearer ([a-f0-9]{64})$/i.exec(req.get('authorization') || '')?.[1];
  if (!token) return;
  const posReceptionCapable = req.query.reception === '1';
  const { partnerId, storeId } = req.webSession;
  await db.webSession.updateMany({
    where: { tokenHash: tokenHash(token), role: 'pos', partnerId, storeId,
      OR: [{ posLastSeenAt: null }, { posLastSeenAt: { lt: new Date(Date.now() - 60000) } },
        { posReceptionCapable: !posReceptionCapable }] },
    data: { posLastSeenAt: new Date(), posReceptionCapable },
  });
}

export async function receptionCompatibility(db, sale, now) {
  const cutoff = new Date(+now - age);
  const devices = await db.posDevice.findMany({
    where: { status: 'AUTHORIZED', lastSeenAt: { gte: cutoff } },
    select: { session: { select: { storeId: true, partnerId: true, expiresAt: true } },
      softwareStatus: { select: { versionCode: true, lastReportAt: true, state: true } } },
  });
  const browsers = await db.webSession.findMany({
    where: { role: 'pos', posLastSeenAt: { gte: cutoff }, expiresAt: { gt: now } },
    select: { partnerId: true, storeId: true, posReceptionCapable: true },
  });
  const matches = terminal => terminal?.storeId === sale.storeId && terminal.partnerId === sale.partnerId;
  const nativeReady = devices.every(({ softwareStatus: report }) =>
    report?.versionCode >= MIN_RECEPTION_BUILD && report.lastReportAt >= cutoff &&
    !['failed','installing','confirmation_required'].includes(report.state));
  const webReady = browsers.every(browser => browser.posReceptionCapable === true);
  const covered = browsers.some(matches) || devices.some(({ session }) => matches(session) && session.expiresAt > now);
  return { nativeReady, webReady, covered, automatic: nativeReady && webReady && covered };
}

export async function automaticAllowed(tx, sale, now) {
  if (process.env.POS_ORDER_AUTO_IF_COMPATIBLE !== 'true') return false;
  try {
    return (await receptionCompatibility(tx, sale, now)).automatic;
  } catch (error) {
    console.error('[reception.compatibility]', error.code || error.name);
    return false;
  }
}
