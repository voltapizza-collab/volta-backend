import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { problem } from './attendanceRules.js';
const derive = promisify(crypto.scrypt);

export const attendanceEnabled = () =>
  process.env.ATTENDANCE_ENABLED === 'true' &&
  Buffer.byteLength(process.env.ATTENDANCE_SECRET || '') >= 32;

export const digest = (...parts) =>
  crypto.createHmac('sha256', process.env.ATTENDANCE_SECRET).update(JSON.stringify(parts)).digest('hex');

export async function makeHash(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await derive(secret, salt, 64);
  return ['scrypt', salt, hash.toString('hex')].join(':');
}

export async function checkAttempts(db, ...scope) {
  const row = await db.posLoginThrottle.findUnique({ where: { key: digest('attempts', ...scope) } });
  if (row && row.attempts >= 15 && row.expiresAt > new Date())
    throw problem(429, 'Demasiados intentos. Espera un minuto.');
}

// Shared fixed windows across API replicas. Bound expensive credential checks before hashing.
export async function limitAttempts(db, ...scope) {
  const windowMs = 60_000;
  const key = digest('attempts', ...scope);
  const now = new Date();
  const expires = new Date(+now + windowMs);
  await db.$executeRaw`INSERT INTO PosLoginThrottle (\`key\`, attempts, expiresAt) VALUES (${key},1,${expires})
    ON DUPLICATE KEY UPDATE attempts=IF(expiresAt<=${now},1,LEAST(attempts+1,1000)),
    expiresAt=IF(expiresAt<=${now},${expires},expiresAt)`;
  const row = await db.posLoginThrottle.findUnique({ where: { key } });
  if (row.attempts > 15) throw problem(429, 'Demasiados intentos. Espera un minuto.');
}

// webAccess has already validated the session, account status and expiry.
export function requireStaffSession(session) {
  if (!session || session.role !== 'backoffice' || session.isDemo ||
      !Number.isSafeInteger(session.partnerId) || session.partnerId <= 0 ||
      typeof session.partnerSlug !== 'string' || !session.partnerSlug) {
    throw problem(403, 'Acceso a personal denegado.');
  }
  return 'backoffice:' + session.partnerSlug;
}
