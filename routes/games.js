import { allocatePoolCoupon, PoolClaimError } from "../services/couponPoolClaims.js";
import { BUILT_IN_GAMES } from "../services/gameCatalog.js";
import express from "express";
import { estimateSmsParts, normalizeE164Phone, sendTelnyxSms } from "../services/telnyx.js";
import {
  reserveSmsCreditForMessage,
  refundSmsCreditForMessage,
} from "../services/smsCredits.js";
import { isPartnerSmsServiceEnabled } from "../services/smsNotificationSettings.js";

const LOCK_HOURS = 24;

const cleanSmsPart = (value = "") => String(value || "").replace(/\s+/g, " ").trim();

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const couponTitle = (coupon) => {
  if (coupon.kind === "PERCENT" && coupon.variant === "RANGE") {
    return `${coupon.percentMin || 0}-${coupon.percentMax || 0}%`;
  }
  if (coupon.kind === "PERCENT") return `${coupon.percent || 0}%`;
  if (coupon.amount != null) return `${Number(coupon.amount).toFixed(2)} EUR`;
  return "Cupon";
};

async function ensureGame(prisma, partner, slug) {
  const builtIn = BUILT_IN_GAMES.find((item) => item.slug === slug);
  if (!builtIn) return null;

  return prisma.game.upsert({
    where: { partnerId_slug: { partnerId: partner.id, slug } },
    update: { active: true },
    create: {
      partnerId: partner.id,
      name: builtIn.name,
      slug: builtIn.slug,
      description: builtIn.description,
      active: true,
    },
  });
}

async function getPartnerAndGame(prisma, partnerSlug, gameSlug) {
  const partner = await prisma.partner.findUnique({
    where: { slug: partnerSlug },
    select: { id: true, name: true, slug: true, brandLogoUrl: true },
  });

  if (!partner) return { partner: null, game: null };
  const game = await ensureGame(prisma, partner, gameSlug);
  return { partner, game };
}

async function getLock(prisma, gameId) {
  const lastWin = await prisma.gamePlay.findFirst({
    where: { gameId, won: true },
    orderBy: { createdAt: "desc" },
  });

  if (!lastWin) return { lockedUntil: null, remainingMs: 0 };

  const lockedUntil = new Date(lastWin.createdAt.getTime() + LOCK_HOURS * 3600 * 1000);
  const remainingMs = lockedUntil.getTime() - Date.now();

  if (remainingMs <= 0) return { lockedUntil: null, remainingMs: 0 };
  return { lockedUntil, remainingMs };
}

function winningNumberFor(gameId) {
  const day = new Date().toISOString().slice(0, 10).replace(/\D/g, "");
  const seed = Number(day) + Number(gameId || 0) * 7919;
  return seed % 1000;
}

function evaluatePlay(game, body = {}) {
  if (game.slug === "perfect-timing") {
    const timeMs = Number(body.timeMs);
    const deltaMs = Math.abs(timeMs - 9990);
    return {
      won: Number.isFinite(timeMs) && deltaMs <= 40,
      result: { timeMs, targetMs: 9990, deltaMs, toleranceMs: 40 },
    };
  }

  if (game.slug === "crust-ring") {
    const fit = Number(body.fit);
    const delta = Math.abs(fit - 100);
    return {
      won: Number.isFinite(fit) && delta <= 3.5,
      result: { fit, target: 100, delta, tolerance: 3.5 },
    };
  }

  const target = winningNumberFor(game.id);
  const attempt = Math.floor(Math.random() * 1000);
  return {
    won: attempt === target,
    result: { attempt, target },
  };
}

export const buildGameCouponSms = ({ partnerName, couponCode }) =>
  cleanSmsPart(`${partnerName || process.env.TELNYX_SMS_BRAND || "VoltaPizza"}: premio ${couponCode}. STOP`);

async function sendGameCouponSms(prisma, { partner, coupon, customer }) {
  const to = normalizeE164Phone(customer?.phone);
  if (!to) return { sent: false, status: "failed", error: "invalid_phone" };

  const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
    partnerId: coupon.partnerId,
    storeId: coupon.storeId,
    serviceId: "gameCouponDelivery",
  });
  if (!serviceEnabled) return { sent: false, status: "skipped", error: "sms_service_disabled" };

  const text = buildGameCouponSms({ partnerName: partner.name, couponCode: coupon.code });
  const smsEstimate = estimateSmsParts(text);

  const reservation = await reserveSmsCreditForMessage(prisma, {
    partnerId: coupon.partnerId,
    couponCode: coupon.code,
    customerId: customer.id,
    to,
    quantity: smsEstimate.parts,
    meta: { smsEstimate },
  });

  if (!reservation.ok) {
    return { sent: false, status: "skipped", error: reservation.error || "insufficient_sms_credits" };
  }

  const result = await sendTelnyxSms({ to, text, tags: [`game-coupon:${coupon.code}`] });

  if (!result.ok) {
    await refundSmsCreditForMessage(prisma, {
      partnerId: coupon.partnerId,
      couponCode: coupon.code,
      customerId: customer.id,
      reason: result.error?.title || result.status,
      quantity: smsEstimate.parts,
      meta: { smsEstimate },
    });
  }

  return {
    sent: Boolean(result.ok),
    status: result.status,
    error: result.error || null,
  };
}

export default function gamesRoutes(prisma) {
  const router = express.Router();
  router.get("/:partnerSlug/:gameSlug/status", async (req, res) => {
    const { partner, game } = await getPartnerAndGame(prisma, req.params.partnerSlug, req.params.gameSlug);
    if (!partner || !game) return res.status(404).json({ ok: false, error: "game_not_found" });

    const lock = await getLock(prisma, game.id);
    return res.json({
      ok: true,
      partner,
      game,
      ...lock,
      targetNumber: game.slug === "winning-number" ? winningNumberFor(game.id) : null,
    });
  });

  router.post("/:partnerSlug/:gameSlug/play", async (req, res) => {
    const { partner, game } = await getPartnerAndGame(prisma, req.params.partnerSlug, req.params.gameSlug);
    if (!partner || !game) return res.status(404).json({ ok: false, error: "game_not_found" });

    const lock = await getLock(prisma, game.id);
    if (lock.remainingMs > 0) {
      return res.status(423).json({ ok: false, error: "locked", ...lock });
    }

    const evaluation = evaluatePlay(game, req.body);
    const play = await prisma.gamePlay.create({
      data: {
        gameId: game.id,
        partnerId: partner.id,
        won: evaluation.won,
        result: evaluation.result,
        ip: req.ip,
      },
    });

    const nextLock = evaluation.won ? await getLock(prisma, game.id) : { lockedUntil: null, remainingMs: 0 };

    return res.json({
      ok: true,
      won: evaluation.won,
      playId: play.id,
      result: evaluation.result,
      ...nextLock,
    });
  });

  router.post("/:partnerSlug/:gameSlug/claim", async (req, res) => {
    const { partner, game } = await getPartnerAndGame(prisma, req.params.partnerSlug, req.params.gameSlug);
    if (!partner || !game) return res.status(404).json({ ok: false, error: "game_not_found" });

    const playId = parsePositiveInt(req.body.playId);
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();

    if (!playId) return res.status(400).json({ ok: false, error: "playId required" });
    if (!phone) return res.status(400).json({ ok: false, error: "phone required" });

    try {
      const { updated, customer } = await allocatePoolCoupon(prisma, {
        partnerId: partner.id, phone, name, where: { gameId: game.id },
        game: { gameId: game.id, gameSlug: game.slug, playId },
      });

      const sms = await sendGameCouponSms(prisma, { partner, coupon: updated, customer });

      return res.json({
        ok: true,
        coupon: {
          code: updated.code,
          title: couponTitle(updated),
          expiresAt: updated.expiresAt,
        },
        sms,
      });
    } catch (error) {
      if (error instanceof PoolClaimError) return res.status(error.status).json({ ok: false, error: error.message });
      console.error("[games.claim] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  return router;
}
