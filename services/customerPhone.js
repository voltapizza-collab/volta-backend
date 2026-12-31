import { phoneVariants, storefrontPhone } from "./storefrontPhone.js";

export const customerWriteOptions = { isolationLevel: "ReadCommitted", maxWait: 10000, timeout: 20000 };

export async function customerPhoneForPartner(db, partnerId, value) {
  const partner = await db.partner.findUnique({ where: { id: partnerId }, select: { country: true } });
  if (!partner) return null;
  const phone = storefrontPhone(value, partner.country);
  return phone ? { partnerId, country: partner.country, phone } : null;
}

// A contact match is a CRM lookup, never proof of ownership or authorization.
export async function findPhone(db, { partnerId, phone, country }, select) {
  const variants = phoneVariants(phone, country);
  const existing = await db.customer.findFirst({
    where: { partnerId, phone: { in: variants } },
    ...(select ? { select } : {}),
  });
  if (existing) return existing;

  // Older imports may retain spacing or punctuation. Keep the leading + and
  // match the complete value only. Validate again before using the candidate.
  const rows = await db.$queryRawUnsafe(
    "SELECT id, phone FROM Customer WHERE partnerId = ? AND REGEXP_REPLACE(phone, '[^0-9+]', '') IN (" +
      variants.map(() => "?").join(",") + ") ORDER BY id",
    partnerId, ...variants
  );
  const match = rows.find(row => storefrontPhone(row.phone, country) === phone);
  return match ? db.customer.findFirst({
    where: { partnerId, id: match.id, phone: match.phone }, ...(select ? { select } : {}),
  }) : null;
}

// Call inside a ReadCommitted transaction. QR claims use the same partner lock.
// Never hold it while waiting for geocoding, Stripe or SMS delivery.
export async function findBeforeCreate(tx, key, select) {
  const found = await findPhone(tx, key, select);
  if (found) return found;
  await tx.$queryRawUnsafe("SELECT id FROM Partner WHERE id = ? FOR UPDATE", key.partnerId);
  return findPhone(tx, key, select);
}
