import { randomInt } from "node:crypto";
import { customerWriteOptions, findBeforeCreate } from "./customerPhone.js";
import { couponAvailabilityError } from "./couponEvaluation.js";
import { couponMeta, isDeliveryClaimQr, normalizeClaimPhone } from "./couponQrClaims.js";

export class PoolClaimError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.status = status;
  }
}

async function lockWinningPlay(tx, partnerId, { playId, gameId }) {
  const [play] = await tx.$queryRawUnsafe(
    "SELECT playerId FROM GamePlay WHERE id = ? AND gameId = ? AND partnerId = ? AND won = 1 FOR UPDATE",
    playId, gameId, partnerId
  );
  if (!play) throw new PoolClaimError("winning_play_not_found");
  // Older awards recorded the play in the coupon only.
  if (play.playerId != null || await tx.coupon.findFirst({
    where: { partnerId, gameId, meta: { path: "$.claimedFromGame.playId", equals: playId } },
    select: { id: true },
  })) throw new PoolClaimError("already_claimed");
}

async function claimCustomer(tx, { partnerId, phone, country, name, zipCode, game }) {
  const existing = await findBeforeCreate(tx, { partnerId, phone, country });
  if (existing) {
    if (zipCode && !existing.zipCode) {
      await tx.customer.updateMany({ where: { id: existing.id, partnerId, OR: [{ zipCode: null }, { zipCode: "" }] },
        data: { zipCode } });
    }
    return existing;
  }
  let code;
  do { code = `CUS-${randomInt(10000, 100000)}`; }
  while (await tx.customer.findUnique({ where: { code }, select: { id: true } }));
  return tx.customer.create({ data: {
    partnerId, code, name: name || `Cliente ${phone}`, phone, origin: "QR",
    address_1: `(${game ? "GAME" : "GALLERY"}) ${phone}`, zipCode: zipCode || null,
    portal: game ? "GAME_COUPON" : "COUPON_GALLERY",
  } });
}

// Gallery and game awards share the checkout lock order (coupon, then customer).
// The caller may send the SMS only once this transaction has committed.
export async function allocatePoolCoupon(prisma, { partnerId, phone, name, zipCode, where, game, eligibility }) {
  return prisma.$transaction(async tx => {
    const partner = await tx.partner.findUnique({ where: { id: partnerId }, select: { name: true, country: true } });
    if (!partner) throw new PoolClaimError("partner_not_found", 404);
    // Retain the Spanish SMS scope of existing gallery and game campaigns.
    const normalized = normalizeClaimPhone(phone);
    if (!normalized) throw new PoolClaimError("invalid_phone", 400);
    if (game) await lockWinningPlay(tx, partnerId, game);
    const pool = {
      ...where, partnerId, status: "ACTIVE", visibility: "PUBLIC", assignedToId: null,
      sourceQrId: null, reservations: { none: { status: "RESERVED" } },
    };
    const candidates = await tx.coupon.findMany({ where: pool, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    let reason = "out_of_stock";
    for (const candidate of candidates) {
      if (isDeliveryClaimQr(candidate) || couponAvailabilityError(candidate)) continue;
      const rejection = eligibility?.(candidate);
      if (rejection) {
        if (rejection !== "out_of_stock") reason = rejection;
        continue;
      }
      await tx.$queryRawUnsafe("SELECT id FROM Coupon WHERE id = ? AND partnerId = ? FOR UPDATE", candidate.id, partnerId);
      const coupon = await tx.coupon.findFirst({ where: { ...pool, id: candidate.id } });
      if (!coupon || isDeliveryClaimQr(coupon) || eligibility?.(coupon) || couponAvailabilityError(coupon)) continue;
      const customer = await claimCustomer(tx, { partnerId, phone: normalized, country: partner.country, name, zipCode, game });
      const now = new Date();
      if (couponAvailabilityError(coupon, now)) throw new PoolClaimError("out_of_stock");
      const claimedAt = now.toISOString();
      const updated = await tx.coupon.update({
        where: { id: coupon.id },
        data: {
          assignedToId: customer.id, visibility: "RESERVED", acquisition: game ? "GAME" : "CLAIM",
          channel: game ? "GAME" : "WEB",
          expiresAt: coupon.expiresAt || new Date(now.getTime() + 48 * 3600000),
          meta: { ...couponMeta(coupon), ...(game ? { claimedFromGame: { ...game, claimedAt } } :
            { claimedAt, claimedByCustomerId: customer.id, claimedFromZipCode: zipCode, messageStatus: "pending" }) },
        },
      });
      if (game) await tx.gamePlay.update({ where: { id: game.playId }, data: { playerId: customer.id } });
      return { updated, customer, partner };
    }
    throw new PoolClaimError(reason);
  }, customerWriteOptions);
}
