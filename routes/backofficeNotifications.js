import { renewalFilter, renewalModels, renewalSections } from "../services/offerRenewals.js";
import express from "express";
import { Prisma } from "@prisma/client";
import { buildBackofficeNotifications } from "../services/backofficeNotifications.js";

// Read only existence, never customer data or coupon codes. A scheduled pool
// still counts while outside today's window. QR claims are not merchant campaigns.
export async function couponSetup(coupon, partnerId, now) {
  const exists = async where => Boolean(await coupon.findFirst({
    where: { ...where, partnerId }, select: { id: true },
  }));
  const ordinary = { sourceQrId: null, OR: [{ campaign: null }, { campaign: { not: "CHANNEL_SHIFT" } }] };
  const [hasCoupons, hasQrTokens] = await Promise.all([
    exists(ordinary), exists({ campaign: "CHANNEL_SHIFT" }),
  ]);
  const hasPublicPool = hasCoupons && await exists({
    ...ordinary, status: "ACTIVE", visibility: "PUBLIC", assignedToId: null,
    AND: [
      { OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] },
      { OR: [{ segments: { equals: Prisma.AnyNull } }, { segments: { equals: [] } }] },
      { OR: [{ usageUnlimited: true }, { usedCount: { lt: coupon.fields.usageLimit } }] },
    ],
  });
  return { hasCoupons, hasQrTokens, hasPublicPool };
}

export default function backofficeNotificationsRoutes(prisma) {
  const router = express.Router();
  router.get("/:partnerId", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const partnerId = Number(req.params.partnerId);
    if (!/^\d+$/.test(req.params.partnerId) || !Number.isSafeInteger(partnerId) || partnerId <= 0) {
      return res.status(400).json({ ok: false, error: "invalid_partner_id" });
    }
    try {
      const partner = await prisma.partner.findUnique({
        where: { id: partnerId },
        select: { id: true, smsCredits: true, smsLowBalanceThreshold: true, _count: { select: { incentives: true, promos: true, directDiscounts: true } } },
      });
      if (!partner) return res.status(404).json({ ok: false, error: "partner_not_found" });
      const checkedAt = new Date();
      const setup = await couponSetup(prisma.coupon, partnerId, checkedAt).catch(error => {
        // Keep SMS and release notices available without guessing configuration.
        console.warn("[backoffice-notifications] coupon status unavailable", error.code);
        return {};
      });
      const expiredGifts = partner._count?.incentives ? await prisma.incentive.findMany({
        where: { partnerId, active: true, endsAt: { lte: checkedAt } },
        select: { id: true, name: true, endsAt: true },
        orderBy: [{ endsAt: "desc" }, { id: "desc" }],
      }).catch(error => {
        console.warn("[backoffice-notifications] gift status unavailable", error.code);
        return [];
      }) : [];
      // One summary per section even for thousands of codes. No customer data or codes in the feed.
      const expiredOffers = await Promise.all(renewalSections.map(async section => {
        if ((section === "coupons" && setup.hasCoupons === false) ||
            (section === "qr" && setup.hasQrTokens === false) ||
            (section === "promos" && !partner._count?.promos) ||
            (section === "deals" && !partner._count?.directDiscounts)) return null;
        try {
          const totals = await prisma[renewalModels[section]].aggregate({
            where: renewalFilter(partnerId, section, checkedAt),
            _count: { _all: true }, _max: { expiresAt: true },
          });
          return { section, count: totals._count._all, latest: totals._max.expiresAt };
        } catch (error) {
          console.warn("[backoffice-notifications] renewals unavailable", section, error.code);
          return null;
        }
      }));
      return res.json({
        ok: true,
        checkedAt: checkedAt.toISOString(),
        notifications: buildBackofficeNotifications({ ...partner, ...setup, expiredGifts, expiredOffers: expiredOffers.filter(Boolean) }, { now: checkedAt }),
      });
    } catch (error) {
      console.error("[backoffice-notifications]", error);
      return res.status(503).json({ ok: false, error: "notifications_unavailable" });
    }
  });
  return router;
}
