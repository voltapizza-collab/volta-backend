import { incentiveCalendar } from "./incentiveSchedule.js";

// A date expiring is distinct from a merchant withdrawing a pool (status EXPIRED),
// stopping a token, or a customer redeeming a code.
export const renewalModels = { coupons: "coupon", qr: "coupon", promos: "promo", deals: "directDiscount" };

export function renewalFilter(partnerId, section, now) {
  const base = { partnerId, status: "ACTIVE", expiresAt: { lte: now } };
  if (section === "coupons") return {
    ...base, visibility: "PUBLIC", assignedToId: null, usedCount: 0, usedAt: null, sourceQrId: null,
    AND: [{ OR: [{ usageUnlimited: true }, { usageLimit: { gt: 0 } }] }],
    OR: [{ campaign: null }, { campaign: { not: "CHANNEL_SHIFT" } }],
    reservations: { none: { status: "RESERVED" } }, redemptions: { none: {} },
  };
  if (section === "qr") return {
    ...base, campaign: "CHANNEL_SHIFT", sourceQrId: null, assignedToId: null, usageUnlimited: true,
  };
  return base;
}

export const renewalSections = Object.keys(renewalModels);
const instant = value => typeof value === "string" && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString() === value;
const positive = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const changed = res => res.status(409).json({ ok:false, error:"offer_changed" });

export function registerOfferRenewals(router, db) {
  router.get("/renewals", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const { section, partnerId, id, page = "1" } = req.query;
    if (!renewalSections.includes(section) || !positive(partnerId) || !positive(page) || +page > 100000 ||
        (id !== undefined && !positive(id))) return res.status(400).json({ ok:false, error:"invalid_filter" });
    const model = renewalModels[section];
    const where = renewalFilter(+partnerId, section, new Date());
    if (id) where.id = +id;
    const size = 20;
    try {
      const rows = await db[model].findMany({
        where, take:size+1, skip:(+page-1)*size, orderBy:[{expiresAt:"desc"},{id:"desc"}],
        select:{ id:true, expiresAt:true, activeFrom:true,
          ...(model === "coupon" ? {code:true} : {title:true, updatedAt:true}) },
      });
      return res.json({ ok:true, more:rows.length > size, items:rows.slice(0,size).map(row => ({
        id:row.id, name:model === "coupon" ? row.code : row.title, activeFrom:row.activeFrom,
        expiresAt:row.expiresAt, updatedAt:row.updatedAt,
      })) });
    } catch (error) {
      console.error("[renewals.list]", error.code);
      return res.status(500).json({ ok:false, error:"renewals_unavailable" });
    }
  });

  router.patch("/renewals", async (req, res) => {
    const { section, partnerId, id, activeFrom, expiresAt, previousExpiry, updatedAt } = req.body || {};
    const now = new Date();
    if (!renewalSections.includes(section) || !positive(partnerId) || !positive(id) ||
        !instant(activeFrom) || !instant(expiresAt) || !instant(previousExpiry) ||
        Date.parse(previousExpiry) > +now || Date.parse(expiresAt) <= Math.max(+now, Date.parse(activeFrom))) {
      return res.status(400).json({ ok:false, error:"invalid_dates" });
    }
    const model = renewalModels[section];
    const where = { ...renewalFilter(+partnerId, section, now), id:+id, expiresAt:new Date(previousExpiry) };
    if (model !== "coupon") {
      if (!instant(updatedAt)) return changed(res);
      where.updatedAt = new Date(updatedAt);
    }
    const data = { activeFrom:new Date(activeFrom), expiresAt:new Date(expiresAt) };
    try {
      const outcome = await db.$transaction(async tx => {
        const row = await tx[model].findFirst({ where });
        if (!row) return "offer_changed";
        if (model === "coupon" && !row.usageUnlimited && row.usedCount >= row.usageLimit) return "offer_changed";
        const schedule = incentiveCalendar(+now, process.env.TIMEZONE || "Europe/Madrid");
        const { activeUntil, nextAt } = schedule({ ...row, startsAt:data.activeFrom, endsAt:data.expiresAt });
        if (!activeUntil && !nextAt) return "no_valid_window";
        // No status, codes, claims, pricing, sales, QR links or usage fields are rewritten.
        const result = await tx[model].updateMany({ where, data });
        return result.count === 1 ? null : "offer_changed";
      }, { isolationLevel:"Serializable" });
      if (outcome) return res.status(409).json({ ok:false, error:outcome });
      return res.json({ok:true});
    } catch (error) {
      if (error.code === "P2034") return changed(res);
      console.error("[renewals.save]", error.code);
      return res.status(500).json({ok:false, error:"renewal_failed"});
    }
  });
}
