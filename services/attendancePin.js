import crypto from 'node:crypto';

const key = () => {
  const secret = process.env.ATTENDANCE_SECRET;
  if (Buffer.byteLength(secret || '') < 32) throw new Error('Attendance secret unavailable');
  return crypto.createHmac('sha256', secret).update('volta:attendance:pin-display:v1').digest();
};
const context = (partnerId, pinLookup) => Buffer.from(JSON.stringify([partnerId, pinLookup]));

export function encryptWorkerPin(pin, partnerId, pinLookup) {
  if (!/^\d{6}$/.test(pin)) throw new Error('Invalid worker PIN');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(context(partnerId, pinLookup));
  const encrypted = Buffer.concat([cipher.update(pin, 'utf8'), cipher.final()]);
  return 'v1:' + Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
}

// Old records have only the verification hash. Never replace their PIN implicitly.
export function decryptWorkerPin(encryptedPin, partnerId, pinLookup) {
  if (!encryptedPin?.startsWith('v1:')) return null;
  try {
    const bytes = Buffer.from(encryptedPin.slice(3), 'base64');
    if (bytes.length !== 34) return null;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
    decipher.setAAD(context(partnerId, pinLookup));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const pin = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
    return /^\d{6}$/.test(pin) ? pin : null;
  } catch {
    return null;
  }
}
