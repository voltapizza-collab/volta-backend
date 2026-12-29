import { findCouponByInputCode } from './couponLookup.js';
import { evaluateCoupon, isDeliveryFreeCoupon } from './couponEvaluation.js';
import { claimCampaignAvailable, couponMeta, isDeliveryClaimQr } from './couponQrClaims.js';
import { verifyPublicAction } from './publicCapabilities.js';
import { BUILT_IN_GAMES } from './gameCatalog.js';

// Only return public branding. Never load a customer, sale details or delivery address.
const brand = { name: true, slug: true, brandLogoUrl: true, brandPrimary: true };
const select = { partner: { select: brand } };
const couponFields = {
  kind: true, variant: true, amount: true, percent: true, percentMin: true, percentMax: true,
  minAmount: true, maxAmount: true, campaign: true, meta: true, activeFrom: true, expiresAt: true,
  daysActive: true, windowStart: true, windowEnd: true, usageLimit: true, usageUnlimited: true,
  usedCount: true, status: true,
  partner: { select: { ...brand, currency: true, stores: {
    where: { active: true }, select: { slug: true, id: true, zipCode: true, deliveryEnabled: true },
  } } },
};

function benefit(coupon, stores) {
  if (isDeliveryClaimQr(coupon)) return claimCampaignAvailable(coupon) ? { type: 'claim' } : null;
  const delivery = isDeliveryFreeCoupon(coupon);
  // Reuse checkout rules for store scope, dates, time windows and usage limits.
  const available = stores.some(store => (!delivery || store.deliveryEnabled !== false) &&
    evaluateCoupon(coupon, { store, eligibleSubtotal: Math.max(1, Number(coupon.minAmount || 0)), deliveryFee: 1 }).valid);
  if (!available) return null;
  const terms = { minimum: Number(coupon.minAmount || 0) };
  if (delivery) return { type: 'delivery', ...terms };
  if (['SURPRISE_AMOUNT', 'PIZZA_GRATIS_QR'].includes(String(coupon.campaign).toUpperCase()) || couponMeta(coupon)?.surpriseAmount)
    return { type: 'surprise', ...terms };
  if (coupon.kind === 'AMOUNT' && Number(coupon.amount) > 0)
    return { type: 'amount', value: Number(coupon.amount), ...terms };
  if (coupon.kind !== 'PERCENT') return null;
  const cap = Number(coupon.maxAmount || 0);
  if (coupon.percent > 0) return { type: 'percent', value: coupon.percent, cap, ...terms };
  if (coupon.variant === 'RANGE' && coupon.percentMin > 0 && coupon.percentMax >= coupon.percentMin)
    return { type: 'range', from: coupon.percentMin, to: coupon.percentMax, cap, ...terms };
  return null;
}

export async function resolvePreview(db, input) {
  const { kind, key, partnerSlug, storeSlug, token } = input || {};
  if (typeof key !== 'string' || !key || key.length > 191) return null;
  if (kind === 'coupon') {
    const coupon = await findCouponByInputCode(db, key, couponFields);
    if (!coupon?.partner) return null;
    const { stores, ...partner } = coupon.partner;
    if (partnerSlug != null && partner.slug !== partnerSlug) return null;
    const scope = storeSlug == null ? stores : stores.filter(store => store.slug === storeSlug);
    if (storeSlug != null && !scope.length) return null;
    return { partner, benefit: benefit(coupon, scope) };
  }
  if (kind === 'game' && typeof partnerSlug === 'string' && partnerSlug.length <= 191) {
    const game = BUILT_IN_GAMES.find(item => item.slug === key);
    if (!game) return null;
    const partner = await db.partner.findUnique({ where: { slug: partnerSlug }, select: { ...brand, id: true } });
    if (!partner) return null;
    const { id, ...identity } = partner;
    const current = await db.game.findUnique({
      where: { partnerId_slug: { partnerId: id, slug: key } }, select: { name: true },
    });
    return { partner: identity, name: current?.name || game.name };
  }
  if (kind === 'tracking' && /^WEB-[a-f0-9]{32}$/i.test(key))
    return db.sale.findUnique({ where: { code: key.toUpperCase() }, select });
  if (kind === 'review' && /^[a-zA-Z0-9_-]{24}$/.test(key))
    return db.productReviewRequest.findUnique({ where: { token: key }, select });
  if (kind === 'reservation' && /^[1-9]\d{0,9}$/.test(key) && typeof token === 'string' &&
      verifyPublicAction(token, 'cancel') === Number(key))
    return db.reservation.findUnique({ where: { id: Number(key) }, select });
  return null;
}

// POST keeps private capabilities out of API URLs. This endpoint never redeems,
// increments QR views, creates games, or changes the state of a public action.
export const commercialPreview = db => async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const preview = await resolvePreview(db, req.body);
    return res.status(preview ? 200 : 404).json(preview);
  } catch {
    return res.status(503).json(null);
  }
};
