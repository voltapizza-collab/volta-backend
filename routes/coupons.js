import { registerOfferRenewals } from "../services/offerRenewals.js";
import { offerPerformance, offerSections } from '../services/offerPerformance.js';
import { findCheckoutAttempt } from "../services/checkoutRecovery.js";
import express from "express";
import { isDeliveryClaimQr, claimCampaignAvailable, claimDeliveryQr, consumeQrClaimAttempt, qrClaimClientIp, normalizeClaimPhone, writeQrMessageMeta, QR_CLAIM_TERMS_VERSION } from "../services/couponQrClaims.js";
import { evaluateCoupon } from "../services/couponEvaluation.js";
import { getCouponCartContext } from "./checkout.js";
import { reconcileCouponReservations } from "../services/couponReservations.js";
import { retrieveCheckoutSession } from "../services/stripe.js";
import { estimateSmsParts, normalizeE164Phone, sendTelnyxSms } from "../services/telnyx.js";
import {
  reserveSmsCreditForMessage,
  refundSmsCreditForMessage,
} from "../services/smsCredits.js";
import { isPartnerSmsServiceEnabled } from "../services/smsNotificationSettings.js";
import {
  CUSTOMER_SEGMENTS,
  normalizeCustomerSegment,
} from "../services/customerSegments.js";
import {
  attachDirectDiscountUsage,
  ensureDirectDiscountUsageLimitColumn,
  fetchDirectDiscountUsageSummary,
  isDirectDiscountSoldOut,
} from "../services/directDiscountUsage.js";


const TZ = process.env.TIMEZONE || "Europe/Madrid";
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const PREFIX = {
  RANDOM_PERCENT: "VOL-RC",
  FIXED_PERCENT: "VOL-PF",
  FIXED_AMOUNT: "VOL-CD",
  SURPRISE_AMOUNT: "VOL-CS",
  DELIVERY_FREE: "VOL-DF",
};
const SURPRISE_AMOUNT_CAMPAIGN = "SURPRISE_AMOUNT";
const SURPRISE_AMOUNT_CAMPAIGNS = [SURPRISE_AMOUNT_CAMPAIGN, "PIZZA_GRATIS_QR"];
const DELIVERY_FREE_CAMPAIGN = "DELIVERY_FREE";
const CHANNEL_SHIFT_CAMPAIGN = "CHANNEL_SHIFT";
const SURPRISE_DISTRIBUTION = [
  { key: "min", weight: 75 },
  { key: "mid", weight: 15 },
  { key: "max", weight: 10 },
];
const VALID_ACTIVITIES = ["HOT", "COLD"];
const VALID_TYPES = ["RANDOM_PERCENT", "FIXED_PERCENT", "FIXED_AMOUNT", "SURPRISE_AMOUNT", "DELIVERY_FREE"];
const COLD_DAYS_THRESHOLD = 15;
const BUILT_IN_GAMES = [
  {
    name: "Numero ganador",
    slug: "winning-number",
    description: "Tres intentos para acertar el numero ganador.",
  },
  {
    name: "Perfect Timing",
    slug: "perfect-timing",
    description: "Deten el cronometro lo mas cerca posible de 9.99 segundos.",
  },
  {
    name: "Borde perfecto",
    slug: "crust-ring",
    description: "Ajusta el borde al diametro exacto de la pizza.",
  },
];

const toNum = (value) => {
  if (value == null) return null;
  if (typeof value === "object" && typeof value.toNumber === "function") {
    try {
      return value.toNumber();
    } catch {
      return null;
    }
  }
  const parsed = Number(String(value));
  return Number.isFinite(parsed) ? parsed : null;
};

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const parseDecimal = (value) => {
  if (value == null || value === "") return null;
  const normalized = Number(String(value).replace(",", "."));
  return Number.isFinite(normalized) ? normalized : null;
};

const toMoney = (value) => {
  const parsed = parseDecimal(value);
  return parsed == null ? null : String(parsed.toFixed(2));
};

const toCents = (value) => {
  const parsed = parseDecimal(value);
  return parsed == null ? null : Math.round(parsed * 100);
};

const moneyFromCents = (cents) => String((cents / 100).toFixed(2));

const numberFromCents = (cents) => Number((cents / 100).toFixed(2));

const defaultSurpriseMidCents = (minCents, maxCents) => {
  const halfMax = Math.floor(maxCents / 2);
  if (halfMax > minCents && halfMax < maxCents) return halfMax;
  return Math.floor((minCents + maxCents) / 2);
};

const normalizePhone = (value = "") => String(value).replace(/[^\d]/g, "");

const toE164ES = (value = "") => {
  const digits = normalizePhone(value);
  if (digits.length === 9) return `+34${digits}`;
  if (digits.length === 11 && digits.startsWith("34")) return `+${digits}`;
  return null;
};

const base9Phone = (value = "") => {
  const digits = normalizePhone(value);
  if (digits.length === 9) return digits;
  if (digits.length === 11 && digits.startsWith("34")) return digits.slice(2);
  return null;
};

const pick = (length) =>
  Array.from({ length }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join("");

const codePattern = (prefix) => `${prefix}${pick(6)}`;

const nowInTZ = () => {
  const snapshot = new Date().toLocaleString("sv-SE", { timeZone: TZ });
  return new Date(snapshot.replace(" ", "T"));
};

const minutesOfDay = (dateLike) => {
  const date = dateLike instanceof Date ? dateLike : new Date(dateLike);
  return date.getHours() * 60 + date.getMinutes();
};

const toNullableFloat = (value) => {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const esDayToNum = (value) => {
  const map = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    miércoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
    sábado: 6,
  };
  const normalized = String(value || "").toLowerCase();
  return normalized in map ? map[normalized] : null;
};

const normalizeDaysActive = (value) => {
  if (!value) return [];
  let list = value;

  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      list = [value];
    }
  }

  if (!Array.isArray(list)) list = [list];

  const mapped = list
    .map((item) => {
      if (typeof item === "number" && item >= 0 && item <= 6) return item;
      return esDayToNum(item);
    })
    .filter((item) => item != null);

  return [...new Set(mapped)].sort();
};

const normalizeTargetTags = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .map((item) => {
        const segment = normalizeCustomerSegment(item);
        if (segment) return segment;
        const activity = String(item || "").trim().toUpperCase();
        return VALID_ACTIVITIES.includes(activity) ? activity : "";
      })
      .filter(Boolean)
  )];
};

const splitTargetTags = (value) => {
  const tags = normalizeTargetTags(value);
  return {
    segments: tags.filter((item) => CUSTOMER_SEGMENTS.includes(item)),
    activities: tags.filter((item) => VALID_ACTIVITIES.includes(item)),
  };
};

const normalizeStoreIds = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .map((item) => parsePositiveInt(item))
      .filter(Boolean)
  )];
};

const normalizeZipCodes = (value) => {
  if (!Array.isArray(value)) return [];
  return [...new Set(
    value
      .map((item) => {
        const match = String(item || "").match(/\b(\d{5})\b/);
        return match ? match[1] : null;
      })
      .filter(Boolean)
  )];
};

const normalizeZipCode = (value) => {
  const match = String(value || "").match(/\b(\d{5})\b/);
  return match ? match[1] : null;
};

const postalAreaKey = (postalCode) => {
  const digits = String(postalCode || "").replace(/\D/g, "");
  return digits.length >= 3 ? digits.slice(0, 3) : "";
};

const readCouponMeta = (coupon) => {
  if (!coupon?.meta) {
    return {};
  }

  if (typeof coupon.meta === "string") {
    try {
      const parsed = JSON.parse(coupon.meta);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  if (typeof coupon.meta !== "object" || Array.isArray(coupon.meta)) {
    return {};
  }

  return coupon.meta;
};

const isSurpriseAmountCoupon = (coupon) => {
  const campaign = String(coupon?.campaign || "").toUpperCase();
  const meta = readCouponMeta(coupon);
  return SURPRISE_AMOUNT_CAMPAIGNS.includes(campaign) || Boolean(meta.surpriseAmount);
};

const isDeliveryFreeCoupon = (coupon) => {
  const campaign = String(coupon?.campaign || "").toUpperCase();
  const code = String(coupon?.code || "").toUpperCase();
  const meta = readCouponMeta(coupon);
  const amount = toNum(coupon?.amount);
  return (
    campaign === DELIVERY_FREE_CAMPAIGN ||
    code.startsWith(PREFIX.DELIVERY_FREE) ||
    Boolean(meta.deliveryFree) ||
    (coupon?.kind === "AMOUNT" && coupon?.variant === "FIXED" && amount === 0)
  );
};

const readSurpriseAmountMeta = (coupon) => {
  const meta = readCouponMeta(coupon);
  const surprise =
    meta.surpriseAmount && typeof meta.surpriseAmount === "object" && !Array.isArray(meta.surpriseAmount)
      ? meta.surpriseAmount
      : {};

  return {
    minAmount: toNum(surprise.minAmount),
    midAmount: toNum(surprise.midAmount),
    maxAmount: toNum(surprise.maxAmount),
  };
};

const readCouponTargeting = (coupon) => {
  const meta = readCouponMeta(coupon);
  const targeting =
    meta.targeting && typeof meta.targeting === "object" && !Array.isArray(meta.targeting)
      ? meta.targeting
      : {};
  const targetStores = Array.isArray(meta.targetStores) ? meta.targetStores : [];

  return {
    storeIds: normalizeStoreIds(targeting.storeIds),
    zipCodes: normalizeZipCodes(targeting.zipCodes),
    targetStores: targetStores
      .map((store) => ({
        id: parsePositiveInt(store?.id),
        zipCode: normalizeZipCode(store?.zipCode),
      }))
      .filter((store) => store.id || store.zipCode),
  };
};

const hasTerritorialTargeting = (coupon) => {
  const { storeIds, zipCodes } = readCouponTargeting(coupon);
  return Boolean(storeIds.length || zipCodes.length);
};

const matchesCouponTerritory = (coupon, zipCode) => {
  const { storeIds, zipCodes, targetStores } = readCouponTargeting(coupon);
  if (!storeIds.length && !zipCodes.length) return true;

  const normalizedZip = normalizeZipCode(zipCode);
  if (!normalizedZip) return false;

  const areaKey = postalAreaKey(normalizedZip);
  if (zipCodes.includes(normalizedZip)) return true;

  if (!storeIds.length) return false;

  return targetStores.some((store) => {
    const storeZip = normalizeZipCode(store.zipCode);
    if (!storeZip) return false;
    if (storeZip === normalizedZip) return true;

    const storeArea = postalAreaKey(storeZip);
    return Boolean(areaKey && storeArea && areaKey === storeArea);
  });
};

const matchesCouponStoreScope = (coupon, store) => {
  const { storeIds, zipCodes, targetStores } = readCouponTargeting(coupon);
  if (!storeIds.length && !zipCodes.length) return true;

  const storeId = parsePositiveInt(store?.id);
  if (storeId && storeIds.includes(storeId)) return true;
  if (storeId && targetStores.some((target) => target.id === storeId)) return true;

  return matchesCouponTerritory(coupon, store?.zipCode);
};

const isPortalClaimedCoupon = (coupon) =>
  coupon?.visibility === "RESERVED" &&
  coupon?.acquisition === "CLAIM" &&
  coupon?.channel === "WEB" &&
  coupon?.assignedToId != null;

const parseMaybeJson = (value, fallback) => {
  if (value == null) return fallback;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const asArray = (value) => {
  const first = parseMaybeJson(value, []);
  const second = parseMaybeJson(first, []);
  return Array.isArray(second) ? second : [];
};

const getSaleLineQty = (item) => {
  const parsed = Number(item?.quantity ?? item?.qty ?? item?.cantidad ?? 1);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
};

const getSaleLineName = (item) =>
  String(
    item?.name ||
      item?.pizzaName ||
      item?.title ||
      item?.productName ||
      (item?.leftName && item?.rightName ? `${item.leftName} / ${item.rightName}` : "") ||
      (item?.pizzaId ? `Producto #${item.pizzaId}` : "Producto")
  ).trim();

const isSalePromoLine = (item) => {
  const type = String(item?.type || "").toUpperCase();
  const source = String(item?.source || "").toLowerCase();
  return Boolean(parsePositiveInt(item?.promoId)) || type === "PROMO" || source === "promo";
};

const isSaleCouponLine = (item) => {
  const type = String(item?.type || "").toUpperCase();
  const source = String(item?.source || "").toLowerCase();
  return type === "COUPON" || source === "coupon";
};

const isSaleIncentiveLine = (item) => {
  const type = String(item?.type || "").toUpperCase();
  const source = String(item?.source || "").toLowerCase();
  return type === "INCENTIVE_REWARD" || source === "incentive_reward";
};

const isOfferCurrentlyOperational = (offer, reference = nowInTZ()) => {
  if (String(offer?.status || "ACTIVE").toUpperCase() !== "ACTIVE") return false;
  return isActiveByDate(offer, reference) && isWithinWindow(offer, reference);
};

const isIncentiveCurrentlyOperational = (incentive, reference = nowInTZ()) => {
  if (!incentive?.active) return false;
  return isActiveByDate(incentive, reference) && isWithinWindow(incentive, reference);
};

const uniqueCustomers = (rows = []) => {
  const map = new Map();
  rows.forEach((item) => {
    if (item?.id && !map.has(item.id)) map.set(item.id, item);
  });
  return Array.from(map.values());
};

const isActiveByDate = (coupon, reference = nowInTZ()) => {
  const current = reference.getTime();
  if (coupon.activeFrom && new Date(coupon.activeFrom).getTime() > current) return false;
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= current) return false;
  return true;
};

const isWithinWindow = (coupon, reference = nowInTZ()) => {
  const days = normalizeDaysActive(coupon.daysActive);
  if (!days.length && coupon.windowStart == null && coupon.windowEnd == null) return true;

  if (days.length && !days.includes(reference.getDay())) return false;

  const start = coupon.windowStart == null ? 0 : Number(coupon.windowStart);
  const end = coupon.windowEnd == null ? 24 * 60 : Number(coupon.windowEnd);
  const minutes = minutesOfDay(reference);

  if (start <= end) return minutes >= start && minutes < end;
  return minutes >= start || minutes < end;
};

const buildCouponTitle = (coupon) => {
  if (isDeliveryFreeCoupon(coupon)) return "Delivery Free";
  if (isSurpriseAmountCoupon(coupon)) return "Cupon sorpresa";

  const percent = toNum(coupon.percent);
  const percentMin = toNum(coupon.percentMin);
  const percentMax = toNum(coupon.percentMax);
  const amount = toNum(coupon.amount);

  if (coupon.kind === "PERCENT" && percent != null) {
    return `${percent}%`;
  }

  if (coupon.kind === "PERCENT" && coupon.variant === "RANGE" && percentMin != null && percentMax != null) {
    return `${percentMin}-${percentMax}%`;
  }

  if (coupon.kind === "AMOUNT" && amount != null) {
    return `${amount.toFixed(2)} EUR`;
  }

  return "Cupon";
};

const buildCouponType = (coupon) => {
  if (isDeliveryFreeCoupon(coupon)) return "DELIVERY_FREE";
  if (isSurpriseAmountCoupon(coupon)) return "SURPRISE_AMOUNT";
  if (coupon.kind === "PERCENT" && coupon.variant === "RANGE") return "RANDOM_PERCENT";
  if (coupon.kind === "PERCENT" && coupon.variant === "FIXED") return "FIXED_PERCENT";
  if (coupon.kind === "AMOUNT" && coupon.variant === "FIXED") return "FIXED_AMOUNT";
  return "UNKNOWN";
};

const hasSegmentTargeting = (coupon) => normalizeTargetTags(Array.isArray(coupon?.segments) ? coupon.segments : []).length > 0;

const haversineKm = (leftLat, leftLng, rightLat, rightLng) => {
  const toRad = (value) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(rightLat - leftLat);
  const dLng = toRad(rightLng - leftLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(leftLat)) * Math.cos(toRad(rightLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
};

const buildCouponKey = (coupon) => {
  if (isDeliveryFreeCoupon(coupon)) return "DELIVERY_FREE";

  if (isSurpriseAmountCoupon(coupon)) {
    const { minAmount, midAmount, maxAmount } = readSurpriseAmountMeta(coupon);
    if (minAmount != null && midAmount != null && maxAmount != null) {
      return `SURPRISE:${minAmount.toFixed(2)}:${midAmount.toFixed(2)}:${maxAmount.toFixed(2)}`;
    }
    return "SURPRISE";
  }

  const amount = toNum(coupon.amount);
  const percent = toNum(coupon.percent);
  const percentMin = toNum(coupon.percentMin);
  const percentMax = toNum(coupon.percentMax);

  if (coupon.kind === "PERCENT" && coupon.variant === "RANGE" && percentMin != null && percentMax != null) {
    return `${percentMin}-${percentMax}`;
  }

  if (coupon.kind === "PERCENT" && percent != null) {
    return String(percent);
  }

  if (coupon.kind === "AMOUNT" && amount != null) {
    return amount.toFixed(2);
  }

  return coupon.code;
};

const couponAmountNumber = (value) => {
  const parsed = toNum(value);
  return parsed == null ? 0 : parsed;
};

const calculateCouponDiscount = (coupon, subtotal, { deliveryFee = 0 } = {}) => {
  if (isDeliveryFreeCoupon(coupon)) {
    return numberFromCents(Math.max(0, Math.round(Number(deliveryFee || 0) * 100)));
  }

  const base = Math.max(0, Number(subtotal || 0));
  if (base <= 0) return 0;

  if (coupon.kind === "AMOUNT") {
    return numberFromCents(Math.min(Math.round(couponAmountNumber(coupon.amount) * 100), Math.round(base * 100)));
  }

  if (coupon.kind === "PERCENT") {
    const percent = toNum(coupon.percent) || 0;
    const rawCents = Math.round(base * percent);
    const maxAmount = toNum(coupon.maxAmount);
    const cappedCents = maxAmount != null ? Math.min(rawCents, Math.round(maxAmount * 100)) : rawCents;
    return numberFromCents(cappedCents);
  }

  return 0;
};

const serializeCouponValidation = (coupon) => ({
  id: coupon.id,
  code: coupon.code,
  title: buildCouponTitle(coupon),
  type: buildCouponType(coupon),
  kind: coupon.kind,
  variant: coupon.variant,
  percent: toNum(coupon.percent),
  percentMin: toNum(coupon.percentMin),
  percentMax: toNum(coupon.percentMax),
  amount: toNum(coupon.amount),
  minAmount: toNum(coupon.minAmount),
  maxAmount: toNum(coupon.maxAmount),
  expiresAt: coupon.expiresAt,
  activeFrom: coupon.activeFrom,
  usageLimit: toNum(coupon.usageLimit),
  usageUnlimited: Boolean(coupon.usageUnlimited),
  usedCount: toNum(coupon.usedCount) || 0,
  acquisition: coupon.acquisition,
  channel: coupon.channel,
  campaign: coupon.campaign,
});

const calculateCouponPotentialDiscount = (coupon, { deliveryFee = 0 } = {}) => {
  if (isDeliveryFreeCoupon(coupon)) {
    return deliveryFee > 0 ? numberFromCents(Math.round(deliveryFee * 100)) : 0;
  }

  if (coupon.kind === "AMOUNT") {
    return couponAmountNumber(coupon.amount);
  }

  return 0;
};

const buildGalleryPoolCards = (rows, now = nowInTZ()) => {
  const groups = new Map();

  rows.forEach((coupon) => {
    const type = buildCouponType(coupon);
    const key = buildCouponKey(coupon);
    const meta = readCouponMeta(coupon);
    const rawGalleryOrder = Number(meta.galleryOrder);
    const galleryOrder = Number.isFinite(rawGalleryOrder) ? rawGalleryOrder : null;
    const gameScoped = coupon.acquisition === "GAME" || coupon.channel === "GAME" || coupon.gameId;
    const mapKey = `${gameScoped ? `GAME:${coupon.gameId || "unknown"}:` : ""}${type}:${key}`;
  const usedCount = toNum(coupon.usedCount) ?? 0;
  const usageLimit = toNum(coupon.usageLimit);
  const usageUnlimited = Boolean(coupon.usageUnlimited);
  const available =
    coupon.assignedToId == null &&
    isActiveByDate(coupon, now) &&
    isWithinWindow(coupon, now) &&
    (usageUnlimited || usageLimit == null || usageLimit > usedCount);

    const current = groups.get(mapKey) || {
      type,
      key,
      title: type === "RANDOM_PERCENT" ? `${key}%` : buildCouponTitle(coupon),
      subtitle:
        type === "DELIVERY_FREE"
          ? "Envio Gratis"
          : type === "RANDOM_PERCENT"
            ? "Descuento aleatorio"
          : type === "FIXED_AMOUNT" || type === "SURPRISE_AMOUNT"
            ? "Canjea y descubre"
            : "Descuento para tu pedido",
      cta: "Canjear",
      remaining: 0,
      total: 0,
      active: 0,
      gameId: coupon.gameId || null,
      sample: coupon,
      galleryOrder,
    };

    if (galleryOrder != null) {
      current.galleryOrder = current.galleryOrder == null ? galleryOrder : Math.min(current.galleryOrder, galleryOrder);
    }

    current.total += 1;
    if (coupon.status === "ACTIVE") current.active += 1;

    if (available) {
      if (usageUnlimited) current.remaining = null;
      if (usageLimit == null) current.remaining = null;
      else if (current.remaining !== null) current.remaining += Math.max(0, usageLimit - usedCount);
    }

    if (!current.sample || new Date(coupon.createdAt) > new Date(current.sample.createdAt)) {
      current.sample = coupon;
    }

    groups.set(mapKey, current);
  });

  return Array.from(groups.values())
    .map((group) => {
      const targeting = readCouponTargeting(group.sample);
      return {
        type: group.type,
        key: group.key,
        title: group.title,
        subtitle: group.subtitle,
        cta: group.cta,
        remaining: group.remaining,
        total: group.total,
        active: group.active,
        galleryOrder: group.galleryOrder,
        sampleCode: group.sample.code,
        constraints: {
          daysActive: normalizeDaysActive(group.sample.daysActive),
          windowStart: group.sample.windowStart,
          windowEnd: group.sample.windowEnd,
        },
        lifetime: {
          activeFrom: group.sample.activeFrom,
          expiresAt: group.sample.expiresAt,
        },
        territory: {
          storeIds: targeting.storeIds,
          zipCodes: targeting.zipCodes,
        },
        visibility: group.sample.visibility,
        acquisition: group.sample.acquisition,
        channel: group.sample.channel,
        gameId: group.gameId,
        game: group.sample.game
          ? {
              id: group.sample.game.id,
              name: group.sample.game.name,
              slug: group.sample.game.slug,
              description: group.sample.game.description,
              image: group.sample.game.image,
            }
          : null,
        campaign: group.sample.campaign,
        meta: readCouponMeta(group.sample),
        isSegmented: hasSegmentTargeting(group.sample),
      };
    })
    .sort((left, right) => {
      const leftOrder = Number(left.galleryOrder);
      const rightOrder = Number(right.galleryOrder);
      const leftHasOrder = Number.isFinite(leftOrder);
      const rightHasOrder = Number.isFinite(rightOrder);
      if (leftHasOrder || rightHasOrder) {
        if (leftHasOrder !== rightHasOrder) return leftHasOrder ? -1 : 1;
        if (leftOrder !== rightOrder) return leftOrder - rightOrder;
      }
      const leftGame = left.acquisition === "GAME" || left.channel === "GAME" || left.gameId;
      const rightGame = right.acquisition === "GAME" || right.channel === "GAME" || right.gameId;
      if (leftGame !== rightGame) return leftGame ? -1 : 1;
      return String(left.title).localeCompare(String(right.title), "es");
    });
};

const normalizeCouponInputCode = (value = "") =>
  String(value || "").trim().toUpperCase().replace(/\s+/g, "");

const normalizeQrCouponCode = (value = "") =>
  String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_-]/g, "")
    .slice(0, 80);

const buildCouponLookupCodes = (code) => {
  const normalized = normalizeCouponInputCode(code);
  if (!normalized) return [];

  const candidates = [normalized];
  if (!normalized.startsWith("VOL-")) {
    candidates.push(`VOL-${normalized}`);
  }

  return [...new Set(candidates)];
};

const findCouponByInputCode = async (prisma, code) => {
  const candidates = buildCouponLookupCodes(code);
  if (!candidates.length) return null;

  const rows = await prisma.coupon.findMany({
    where: { code: { in: candidates } },
  });

  return rows.sort(
    (left, right) => candidates.indexOf(left.code) - candidates.indexOf(right.code)
  )[0] || null;
};

const buildTypeWhere = (type, key) => {
  if (type === "SURPRISE_AMOUNT" || key === "SURPRISE") {
    return { campaign: { in: SURPRISE_AMOUNT_CAMPAIGNS }, kind: "AMOUNT", variant: "FIXED" };
  }

  if (type === "DELIVERY_FREE" || key === "DELIVERY_FREE") {
    return { campaign: DELIVERY_FREE_CAMPAIGN, kind: "AMOUNT", variant: "FIXED" };
  }

  if (type === "FIXED_PERCENT") {
    const percent = Number(String(key || "").replace("%", "").trim());
    if (!Number.isFinite(percent)) return null;
    return { kind: "PERCENT", variant: "FIXED", percent };
  }

  if (type === "RANDOM_PERCENT") {
    const match = String(key || "").match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (!match) return null;
    const percentMin = Number(match[1]);
    const percentMax = Number(match[2]);
    return { kind: "PERCENT", variant: "RANGE", percentMin, percentMax };
  }

  if (type === "FIXED_AMOUNT") {
    const amount = Number(String(key || "").replace(",", "."));
    if (!Number.isFinite(amount) || amount <= 0) return null;
    return { kind: "AMOUNT", variant: "FIXED", amount: String(amount.toFixed(2)) };
  }

  return null;
};

const customerActivityTag = (customer) =>
  Number(customer?.daysOff || 0) > COLD_DAYS_THRESHOLD ? "COLD" : "HOT";

const customerMatchesCouponTargetTags = (customer, coupon) => {
  const tags = normalizeTargetTags(Array.isArray(coupon?.segments) ? coupon.segments : []);
  if (!tags.length) return true;

  const requiredSegments = tags.filter((tag) => CUSTOMER_SEGMENTS.includes(tag));
  const requiredActivities = tags.filter((tag) => VALID_ACTIVITIES.includes(tag));

  if (requiredSegments.length) {
    const customerSegment = normalizeCustomerSegment(customer?.segment);
    if (!requiredSegments.includes(customerSegment)) return false;
  }

  if (requiredActivities.length) {
    const activity = customerActivityTag(customer);
    if (!requiredActivities.includes(activity)) return false;
  }

  return true;
};

const parseCouponDefinition = (type, source) => {
  let kind;
  let variant;
  let percent = null;
  let percentMin = null;
  let percentMax = null;
  let amount = null;
  let surprise = null;

  if (type === "RANDOM_PERCENT") {
    kind = "PERCENT";
    variant = "RANGE";
    percentMin = Number(source.percentMin);
    percentMax = Number(source.percentMax);
    if (!Number.isFinite(percentMin) || !Number.isFinite(percentMax) || percentMin < 1 || percentMax > 90 || percentMin > percentMax) {
      return { error: "bad_range" };
    }
  } else if (type === "FIXED_PERCENT") {
    kind = "PERCENT";
    variant = "FIXED";
    percent = Number(source.percent);
    if (!Number.isFinite(percent) || percent < 1 || percent > 90) {
      return { error: "bad_percent" };
    }
  } else if (type === "FIXED_AMOUNT") {
    kind = "AMOUNT";
    variant = "FIXED";
    amount = Number(source.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { error: "bad_amount" };
    }
  } else if (type === "SURPRISE_AMOUNT") {
    kind = "AMOUNT";
    variant = "FIXED";

    const minCents = toCents(source.surpriseMinAmount);
    const maxCents = toCents(source.surpriseMaxAmount);
    const midCents =
      source.surpriseMidAmount == null || source.surpriseMidAmount === ""
        ? minCents != null && maxCents != null
          ? defaultSurpriseMidCents(minCents, maxCents)
          : null
        : toCents(source.surpriseMidAmount);

    if (
      minCents == null ||
      midCents == null ||
      maxCents == null ||
      minCents <= 0 ||
      maxCents <= 0 ||
      minCents > maxCents ||
      midCents < minCents ||
      midCents > maxCents
    ) {
      return { error: "bad_surprise_amounts" };
    }

    surprise = {
      minCents,
      midCents,
      maxCents,
      minAmount: numberFromCents(minCents),
      midAmount: numberFromCents(midCents),
      maxAmount: numberFromCents(maxCents),
    };
  } else if (type === "DELIVERY_FREE") {
    kind = "AMOUNT";
    variant = "FIXED";
    amount = 0;
  } else {
    return { error: "bad_type" };
  }

  return { kind, variant, percent, percentMin, percentMax, amount, surprise };
};

const shuffle = (items) => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
};

const buildSurpriseAmountAssignments = (total, surprise) => {
  if (!surprise || total <= 0) return [];

  const bucketCents = {
    min: surprise.minCents,
    mid: surprise.midCents,
    max: surprise.maxCents,
  };

  if (total < 5) {
    return shuffle(
      Array.from({ length: total }, () => ({
        bucket: "min",
        cents: bucketCents.min,
      }))
    );
  }

  if (total < 10) {
    return shuffle([
      ...Array.from({ length: total - 1 }, () => ({
        bucket: "min",
        cents: bucketCents.min,
      })),
      {
        bucket: "mid",
        cents: bucketCents.mid,
      },
    ]);
  }

  const planned = SURPRISE_DISTRIBUTION.map((bucket) => {
    const exact = (total * bucket.weight) / 100;
    return {
      ...bucket,
      exact,
      cents: bucketCents[bucket.key],
      count: Math.floor(exact),
      fraction: exact - Math.floor(exact),
    };
  });

  const bucketByKey = new Map(planned.map((bucket) => [bucket.key, bucket]));

  if (total >= 10 && bucketByKey.get("max")?.count === 0) {
    bucketByKey.get("max").count = 1;
  }

  if (total >= 5 && bucketByKey.get("mid")?.count === 0) {
    bucketByKey.get("mid").count = 1;
  }

  let remaining = total - planned.reduce((sum, bucket) => sum + bucket.count, 0);
  const tiePriority = { mid: 3, min: 2, max: 1 };

  if (remaining > 0) {
    const remainderOrder = [...planned].sort(
      (left, right) =>
        right.exact - right.count - (left.exact - left.count) ||
        (tiePriority[right.key] || 0) - (tiePriority[left.key] || 0)
    );

    for (let index = 0; remaining > 0; index = (index + 1) % remainderOrder.length) {
      remainderOrder[index].count += 1;
      remaining -= 1;
    }
  }

  while (remaining < 0) {
    const donor = [...planned]
      .filter((bucket) => bucket.count > 0)
      .sort((left, right) => left.weight - right.weight)[0];

    if (!donor) break;
    donor.count -= 1;
    remaining += 1;
  }

  const assignments = planned.flatMap((bucket) =>
    Array.from({ length: bucket.count }, () => ({
      bucket: bucket.key,
      cents: bucket.cents,
    }))
  );

  return shuffle(assignments);
};

async function genCouponCode(prisma, prefix) {
  let code;
  do {
    code = codePattern(prefix);
  } while (await prisma.coupon.findUnique({ where: { code } }));
  return code;
}

async function genManualCouponCode(prisma, requestedCode, fallbackPrefix = "QR") {
  const normalized = normalizeQrCouponCode(requestedCode);
  if (normalized && !(await prisma.coupon.findUnique({ where: { code: normalized } }))) {
    return normalized;
  }

  let code;
  do {
    code = `${fallbackPrefix}-${pick(8)}`;
  } while (await prisma.coupon.findUnique({ where: { code } }));
  return code;
}

async function genCustomerCode(prisma) {
  let code;
  do {
    code = `CUS-${Math.floor(10000 + Math.random() * 90000)}`;
  } while (await prisma.customer.findUnique({ where: { code } }));
  return code;
}

async function findOrCreateCustomer(prisma, { partnerId, phone, name, zipCode }) {
  const normalizedPhone = toE164ES(phone);
  const base9 = base9Phone(phone);
  const normalizedZip = normalizeZipCode(zipCode);
  if (!normalizedPhone || !base9) {
    throw new Error("invalid_phone");
  }

  const existing = await prisma.customer.findFirst({
    where: {
      partnerId,
      phone: { contains: base9 },
    },
  });

  if (existing) {
    if (normalizedZip && !existing.zipCode) {
      return prisma.customer.update({
        where: { id: existing.id },
        data: { zipCode: normalizedZip },
      });
    }

    return existing;
  }

  const code = await genCustomerCode(prisma);

  return prisma.customer.create({
    data: {
      partnerId,
      code,
      name: name || `Cliente ${base9}`,
      phone: normalizedPhone,
      address_1: `(GALLERY) ${normalizedPhone}`,
      zipCode: normalizedZip || null,
      portal: "COUPON_GALLERY",
      origin: "QR",
    },
  });
}

const buildStoreRecipientScope = (storeIds, targetStores = []) => {
  if (!storeIds.length) return null;

  const storeZipCodes = [...new Set(targetStores.map((store) => normalizeZipCode(store.zipCode)).filter(Boolean))];
  const storeAreas = [...new Set(storeZipCodes.map((zipCode) => postalAreaKey(zipCode)).filter(Boolean))];
  const storeCities = [...new Set(targetStores.map((store) => String(store.city || "").trim()).filter(Boolean))];

  return {
    OR: [
      { sales: { some: { storeId: { in: storeIds } } } },
      ...storeZipCodes.flatMap((zipCode) => [
        { zipCode },
        { address_1: { contains: zipCode } },
      ]),
      ...storeAreas.flatMap((area) => [
        { zipCode: { startsWith: area } },
        { address_1: { contains: area } },
      ]),
      ...storeCities.map((city) => ({ address_1: { contains: city } })),
    ],
  };
};

async function resolvePrivateRecipients(prisma, { partnerId, segments, activities, storeIds, zipCodes, targetStores = [] }) {
  const customers = [];
  const zipWhere = zipCodes.length
    ? {
        OR: zipCodes.flatMap((zipCode) => [
          { zipCode },
          { address_1: { contains: zipCode } },
        ]),
      }
    : null;
  const storeWhere = buildStoreRecipientScope(storeIds, targetStores);

  if (segments.length || activities.length || storeIds.length || zipCodes.length) {
    const filteredCustomers = await prisma.customer.findMany({
      where: {
        partnerId,
        isRestricted: false,
        marketingSuppressed: false,
        ...(segments.length ? { segment: { in: segments } } : {}),
        ...(activities.length ? { activity: { in: activities } } : {}),
        ...(storeWhere || zipWhere ? { AND: [storeWhere, zipWhere].filter(Boolean) } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        segment: true,
        activity: true,
        zipCode: true,
      },
    });

    customers.push(...filteredCustomers);
  }

  return uniqueCustomers(customers);
}

const formatCouponExpiry = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("es-ES", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
};

const cleanSmsPart = (value) => String(value || "").replace(/\s+/g, " ").trim();

const COUPON_PUBLIC_FRONTEND_FALLBACK = "https://voltapizza.com";
const LOCAL_FRONTEND_HOSTS = new Set(["localhost", "127.0.0.1", "::1"]);

const cleanFrontendBaseUrl = (value) => String(value || "").trim().replace(/\/+$/, "");

const isLocalFrontendBaseUrl = (value) => {
  try {
    const url = new URL(value);
    return LOCAL_FRONTEND_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
};

export const resolveCouponFrontendBaseUrl = (env = process.env) => {
  const candidates = [
    env.PUBLIC_FRONTEND_URL,
    env.STOREFRONT_URL,
    env.FRONTEND_URL,
    env.APP_URL,
    env.FRONT_BASE_URL,
  ];

  return (
    candidates
      .map(cleanFrontendBaseUrl)
      .find((value) => value && !isLocalFrontendBaseUrl(value)) ||
    COUPON_PUBLIC_FRONTEND_FALLBACK
  );
};

const frontendBaseUrl = () => resolveCouponFrontendBaseUrl();

export const buildCouponShortUrl = (coupon, env = process.env) =>
  coupon?.code ? `${resolveCouponFrontendBaseUrl(env)}/c/${encodeURIComponent(coupon.code)}` : null;

const safeCouponRedeemUrlForSms = (value) => {
  const url = cleanFrontendBaseUrl(value);
  return url && !isLocalFrontendBaseUrl(url) ? url : null;
};

const buildCouponRedeemUrl = async (prisma, { coupon, zipCode }) => {
  const targeting = readCouponTargeting(coupon);
  const partner = await prisma.partner.findUnique({
    where: { id: coupon.partnerId },
    select: { slug: true },
  });

  if (!partner?.slug) return null;

  const stores = await prisma.store.findMany({
    where: {
      partnerId: coupon.partnerId,
      active: true,
      ...(coupon.sourceQrId ? { id: { in: targeting.storeIds } } : { acceptingOrders: true }),
    },
    select: {
      id: true,
      slug: true,
      zipCode: true,
    },
    orderBy: { id: "asc" },
  });

  if (!stores.length) return null;

  const normalizedZip = normalizeZipCode(zipCode || readCouponMeta(coupon).claimedFromZipCode);
  const areaKey = postalAreaKey(normalizedZip);
  const selectedStore =
    stores.find((store) => targeting.storeIds.includes(store.id)) ||
    stores.find((store) => normalizeZipCode(store.zipCode) === normalizedZip) ||
    stores.find((store) => areaKey && postalAreaKey(store.zipCode) === areaKey) ||
    stores.find((store) => matchesCouponStoreScope(coupon, store)) ||
    stores[0];

  if (!selectedStore?.slug) return null;

  const params = new URLSearchParams({
    coupon: coupon.code,
    openCoupon: "1",
  });

  return `${frontendBaseUrl()}/${partner.slug}/${selectedStore.slug}?${params.toString()}`;
};

export const buildPrivateCouponSms = ({ partnerName, coupon, redeemUrl }) => {
  const brand = cleanSmsPart(partnerName || process.env.TELNYX_SMS_BRAND || "VoltaPizza");
  const safeRedeemUrl = safeCouponRedeemUrlForSms(redeemUrl);
  const code = coupon.code;
  const compactBrand = brand.length > 28 ? brand.slice(0, 28).trim() : brand;
  if (coupon.sourceQrId) {
    const smsBrand = compactBrand.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\x20-\x7E]/g, "").trim() || "Tu pizzeria";
    return cleanSmsPart(`${smsBrand}: Envio gratis, 1 uso hasta ${formatCouponExpiry(coupon.expiresAt)}. ${safeRedeemUrl || code}`);
  }

  const candidates = safeRedeemUrl
    ? [
        `${brand}: Para Ti ${code}. Canjealo: ${safeRedeemUrl} STOP`,
        `${brand}: Disfruta de ${code}. Canjealo: ${safeRedeemUrl} STOP`,
        `${compactBrand}: Para Ti ${code}. Canjealo: ${safeRedeemUrl} STOP`,
        `Para Ti ${code}. Canjealo: ${safeRedeemUrl} STOP`,
        `${code}. Canjealo: ${safeRedeemUrl} STOP`,
        `${code}: ${safeRedeemUrl} STOP`,
      ]
    : [`${brand}: Para Ti ${code}. STOP`, `${brand}: Disfruta de ${code}. STOP`, `${brand}: cupon ${code}. STOP`];

  return candidates
    .map(cleanSmsPart)
    .find((candidate) => estimateSmsParts(candidate).parts <= 1) || cleanSmsPart(`${code}: ${safeRedeemUrl || ""} STOP`);
};

const telnyxConcurrency = () => {
  const parsed = Number(process.env.TELNYX_SEND_CONCURRENCY);
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 20) : 5;
};

async function mapWithConcurrency(items, limit, worker) {
  const results = [];
  let cursor = 0;
  const workerCount = Math.min(limit, items.length);

  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (cursor < items.length) {
        const index = cursor;
        cursor += 1;
        results[index] = await worker(items[index], index);
      }
    })
  );

  return results;
}

const buildMessageMeta = ({ result, phone }) => {
  const now = new Date().toISOString();

  return {
    provider: "telnyx",
    status: result.status,
    to: result.to || normalizeE164Phone(phone) || null,
    providerMessageId: result.providerMessageId || null,
    parts: result.parts || null,
    cost: result.cost || null,
    sentAt: result.ok ? result.sentAt || now : null,
    failedAt: result.ok ? null : now,
    skipped: Boolean(result.skipped),
    error: result.error || null,
    updatedAt: now,
  };
};

const saveCouponMessageMeta = (prisma, coupon, patch) => coupon.sourceQrId
  ? writeQrMessageMeta(prisma, coupon.id, patch)
  : prisma.coupon.update({ where: { code: coupon.code }, data: { meta: { ...readCouponMeta(coupon), ...patch } } });

async function sendCouponSms(prisma, { coupon, recipient, partnerName }) {
  const normalizedTo = normalizeE164Phone(recipient?.phone);

  if (!normalizedTo) {
    const result = {
      ok: false,
      status: "failed",
      skipped: true,
      error: { title: "invalid_recipient_phone" },
    };
    const message = buildMessageMeta({ result, phone: recipient?.phone });

    await saveCouponMessageMeta(prisma, coupon, { messageStatus: result.status, message });

    return {
      code: coupon.code,
      customerId: recipient?.id || null,
      ok: false,
      status: result.status,
      skipped: true,
      error: result.error,
    };
  }

  let reservation = null;
  let smsEstimate = null;

  try {
    const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
      partnerId: coupon.partnerId,
      storeId: coupon.storeId,
      serviceId: "privateCouponDelivery",
    });
    if (!serviceEnabled) {
      const result = {
        ok: false,
        status: "skipped",
        skipped: true,
        error: { title: "sms_service_disabled" },
      };
      const message = buildMessageMeta({ result, phone: recipient?.phone });

      await saveCouponMessageMeta(prisma, coupon, { messageStatus: result.status, message });

      return {
        code: coupon.code,
        customerId: recipient?.id || null,
        ok: false,
        status: result.status,
        skipped: true,
        error: result.error,
      };
    }

    const redeemUrl = coupon.sourceQrId ? buildCouponShortUrl(coupon) : await buildCouponRedeemUrl(prisma, {
      coupon,
      zipCode: readCouponMeta(coupon).claimedFromZipCode,
    });
    const text = buildPrivateCouponSms({ partnerName, coupon, redeemUrl });
    smsEstimate = estimateSmsParts(text);
    reservation = await reserveSmsCreditForMessage(prisma, {
      partnerId: coupon.partnerId,
      couponCode: coupon.code,
      customerId: recipient?.id || null,
      to: normalizedTo,
      quantity: smsEstimate.parts,
      meta: { smsEstimate },
    });

    if (!reservation.ok) {
      const result = {
        ok: false,
        status: "skipped",
        skipped: true,
        error: {
          title: reservation.error || "insufficient_sms_credits",
          detail: "No SMS credits available for this partner.",
          balance: reservation.balance || 0,
        },
      };
      const message = buildMessageMeta({ result, phone: recipient?.phone });

      await saveCouponMessageMeta(prisma, coupon, { messageStatus: result.status, message });

      return {
        code: coupon.code,
        customerId: recipient?.id || null,
        ok: false,
        status: result.status,
        skipped: true,
        error: result.error,
      };
    }

    const result = await sendTelnyxSms({
      to: normalizedTo,
      text,
      tags: [`coupon:${coupon.code}`],
    });

    if (!result.ok) {
      try {
        await refundSmsCreditForMessage(prisma, {
          partnerId: coupon.partnerId,
          couponCode: coupon.code,
          customerId: recipient?.id || null,
          quantity: smsEstimate.parts,
          reason: result.error?.title || result.status,
          meta: { smsEstimate },
        });
      } catch (refundError) {
        console.error("[coupons.sms] refund error:", refundError);
      }
    }

    const message = buildMessageMeta({ result, phone: recipient?.phone });

    await saveCouponMessageMeta(prisma, coupon, { messageStatus: result.status, redeemUrl, message });

    return {
      code: coupon.code,
      customerId: recipient?.id || null,
      ok: Boolean(result.ok),
      status: result.status,
      skipped: Boolean(result.skipped),
      error: result.error || null,
      redeemUrl,
      smsCredit: {
        reserved: true,
        charged: Boolean(result.ok),
        credits: smsEstimate.parts,
        balanceAfter: reservation.balanceAfter,
      },
    };
  } catch (error) {
    if (reservation?.ok) {
      try {
        await refundSmsCreditForMessage(prisma, {
          partnerId: coupon.partnerId,
          couponCode: coupon.code,
          customerId: recipient?.id || null,
          quantity: smsEstimate?.parts || 1,
          reason: "send_exception",
          meta: smsEstimate ? { smsEstimate } : null,
        });
      } catch (refundError) {
        console.error("[coupons.sms] refund error:", refundError);
      }
    }
    console.error("[coupons.sms] error:", error);
    return {
      code: coupon.code,
      customerId: recipient?.id || null,
      ok: false,
      status: "failed",
      skipped: false,
      error: {
        title: "sms_delivery_failed",
        detail: error?.message || null,
      },
    };
  }
}

const summarizeDelivery = (items) => {
  const errors = items
    .filter((item) => !item.ok && item.error)
    .map((item) => ({
      code: item.error.code || null,
      statusCode: item.error.statusCode || null,
      title: item.error.title || null,
      detail: item.error.detail || null,
    }));

  return {
    provider: "telnyx",
    total: items.length,
    sent: items.filter((item) => item.ok).length,
    failed: items.filter((item) => !item.ok && !item.skipped).length,
    skipped: items.filter((item) => item.skipped).length,
    statuses: items.reduce((summary, item) => {
      summary[item.status] = (summary[item.status] || 0) + 1;
      return summary;
    }, {}),
    errors: errors.slice(0, 3),
  };
};

async function sendPrivateCouponSmsBatch(prisma, { coupons, recipients, partnerName }) {
  if (!coupons.length) {
    return summarizeDelivery([]);
  }

  const recipientsById = new Map(recipients.map((recipient) => [recipient.id, recipient]));
  const items = coupons.map((coupon) => ({
    coupon,
    recipient: recipientsById.get(coupon.assignedToId),
  }));

  const results = await mapWithConcurrency(items, telnyxConcurrency(), (item) =>
    sendCouponSms(prisma, {
      coupon: item.coupon,
      recipient: item.recipient,
      partnerName,
    })
  );

  return summarizeDelivery(results);
}

export default function couponsRoutes(prisma, { sendQrSms = sendCouponSms } = {}) {
  const router = express.Router();
  const serializeChannelShiftCoupon = async (coupon, client = prisma) => {
    const meta = readCouponMeta(coupon);
    const targeting = readCouponTargeting(coupon);
    const redeemUrl = buildCouponShortUrl(coupon) || await buildCouponRedeemUrl(prisma, { coupon });
    let claimStats;
    if (isDeliveryClaimQr(coupon)) {
      const where = { sourceQrId: coupon.id };
      const [issued, newCustomers, existingCustomers, smsSent, smsFailed, redemptions] = await Promise.all([
        client.coupon.count({ where }),
        client.coupon.count({ where: { ...where, meta: { path: '$.qrCustomerCreated', equals: true } } }),
        client.coupon.count({ where: { ...where, meta: { path: '$.qrCustomerCreated', equals: false } } }),
        client.coupon.count({ where: { ...where, OR: ['sent', 'queued', 'delivered'].map(status => ({ meta: { path: '$.messageStatus', equals: status } })) } }),
        client.coupon.count({ where: { ...where, OR: ['failed', 'skipped'].map(status => ({ meta: { path: '$.messageStatus', equals: status } })) } }),
        client.couponRedemption.aggregate({ where: { coupon: where }, _count: { _all: true }, _sum: { discountValue: true } }),
      ]);
      claimStats = { issued, newCustomers, existingCustomers, unclassifiedCustomers: issued - newCustomers - existingCustomers,
        smsSent, smsFailed, smsPending: issued - smsSent - smsFailed,
        redeemed: redemptions._count._all, shippingDiscountTotal: Number(redemptions._sum.discountValue || 0) };
    }

    return {
      id: coupon.id,
      code: coupon.code,
      campaign: coupon.campaign,
      campaignName: meta.campaignName || coupon.campaign || "",
      benefitType: isDeliveryClaimQr(coupon) ? "DELIVERY_FREE" : isDeliveryFreeCoupon(coupon) ? "DELIVERY_FREE_DIRECT" : "FIXED_AMOUNT",
      claimValidityDays: meta.claimValidityDays || 30,
      qrViewCount: coupon.qrViewCount || 0,
      ...(claimStats ? { claimStats } : {}),
      amount: toNum(coupon.amount),
      activeFrom: coupon.activeFrom,
      expiresAt: coupon.expiresAt,
      status: coupon.status,
      usageUnlimited: Boolean(coupon.usageUnlimited),
      usedCount: toNum(coupon.usedCount) || 0,
      visibility: coupon.visibility,
      storeIds: targeting.storeIds,
      targetStores: Array.isArray(meta.targetStores) ? meta.targetStores : [],
      redeemUrl,
    };
  };

  router.get("/channel-shift-qr", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const coupons = await prisma.coupon.findMany({
        where: {
          partnerId,
          campaign: CHANNEL_SHIFT_CAMPAIGN,
        },
        orderBy: { createdAt: "desc" },
      });

      const items = await Promise.all(coupons.map(coupon => serializeChannelShiftCoupon(coupon)));
      return res.json({ ok: true, partnerId, items });
    } catch (error) {
      console.error("[coupons.channel-shift-qr.get] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/channel-shift-qr", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const requestedStoreIds = Array.isArray(req.body.storeIds)
      ? req.body.storeIds
      : [req.body.storeId];
    const storeIds = [
      ...new Set(requestedStoreIds.map(parsePositiveInt).filter((id) => id > 0)),
    ];
    const benefitType = req.body.benefitType;
    if (!["FIXED_AMOUNT", "DELIVERY_FREE", "DELIVERY_FREE_DIRECT"].includes(benefitType)) return res.status(400).json({ ok: false, error: "bad_benefit_type" });
    const claimValidityDays = Number(req.body.claimValidityDays ?? 30);
    if (benefitType === "DELIVERY_FREE" && ![15, 20, 30].includes(claimValidityDays))
      return res.status(400).json({ ok: false, error: "bad_claim_validity" });
    const amount = benefitType === "FIXED_AMOUNT" ? parseDecimal(req.body.amount) : 0;
    const campaignName = String(req.body.campaignName || "").trim();
    const requestedCode = normalizeQrCouponCode(req.body.code || campaignName);
    const namesShippingBenefit = [campaignName, requestedCode].some(value => {
      const normalized = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      return /DELIVERYFREE|FREEDELIVERY|ENVIOGRATIS|ENVIOGRATUITO|FREESHIPPING/.test(normalized);
    });
    if (benefitType === "FIXED_AMOUNT" && (namesShippingBenefit || requestedCode.startsWith("VOL-DF"))) {
      return res.status(400).json({ ok: false, error: "shipping_benefit_type_required" });
    }
    const activeFrom = req.body.activeFrom ? new Date(req.body.activeFrom) : null;
    const expiresAt = req.body.expiresAt ? new Date(req.body.expiresAt) : null;

    if (!partnerId || !storeIds.length || !campaignName) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    if (amount == null || (benefitType === "FIXED_AMOUNT" && amount <= 0)) {
      return res.status(400).json({ ok: false, error: "bad_amount" });
    }

    if (activeFrom && Number.isNaN(activeFrom.getTime())) {
      return res.status(400).json({ ok: false, error: "bad_active_from" });
    }

    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      return res.status(400).json({ ok: false, error: "bad_expires_at" });
    }

    if (activeFrom && expiresAt && expiresAt <= activeFrom) {
      return res.status(400).json({ ok: false, error: "bad_date_range" });
    }

    try {
      const stores = await prisma.store.findMany({
        where: {
          id: { in: storeIds },
          partnerId,
        },
        select: {
          id: true,
          storeName: true,
          city: true,
          zipCode: true,
          active: true,
          acceptingOrders: true,
        },
        orderBy: { storeName: "asc" },
      });

      if (stores.length !== storeIds.length) {
        return res.status(404).json({ ok: false, error: "store_not_found" });
      }

      if (requestedCode && await prisma.coupon.findUnique({ where: { code: requestedCode } })) {
        return res.status(409).json({ ok: false, error: "code_already_exists" });
      }

      const code = await genManualCouponCode(prisma, requestedCode || campaignName);
      const zipCodes = [
        ...new Set(stores.map((store) => normalizeZipCode(store.zipCode)).filter(Boolean)),
      ];
      const result = await prisma.$transaction(async tx => {
        const coupon = await tx.coupon.create({
          data: {
            partnerId,
            code,
            kind: "AMOUNT",
            variant: "FIXED",
            amount: String(amount.toFixed(2)),
            visibility: "RESERVED",
            assignedToId: null,
            status: "ACTIVE",
            acquisition: "DIRECT",
            channel: "WEB",
            campaign: CHANNEL_SHIFT_CAMPAIGN,
            activeFrom,
            expiresAt,
            usageLimit: 1,
            usageUnlimited: true,
            usedCount: 0,
            meta: {
              channelShiftQr: true,
              ...(benefitType === "DELIVERY_FREE" ? { qrBenefit: "DELIVERY_FREE", claimValidityDays } : {}),
              ...(benefitType === "DELIVERY_FREE_DIRECT" ? { qrBenefit: "DELIVERY_FREE_DIRECT", deliveryFree: true } : {}),
              campaignName,
              targeting: {
                storeIds: stores.map((store) => store.id),
                zipCodes: benefitType === "FIXED_AMOUNT" ? zipCodes : [],
              },
              targetStores: stores.map((store) => ({
                id: store.id,
                storeName: store.storeName,
                city: store.city,
                zipCode: store.zipCode,
                active: store.active,
                acceptingOrders: store.acceptingOrders,
              })),
              ...(req.body.notes ? { notes: String(req.body.notes) } : {}),
            },
          },
        });

        return serializeChannelShiftCoupon(coupon, tx);
      });

      return res.json({ ok: true, coupon: result });
    } catch (error) {
      console.error("[coupons.channel-shift-qr.post] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.patch("/channel-shift-qr/:id/stop", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);

    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const coupon = await prisma.coupon.findFirst({
        where: {
          id,
          partnerId,
          campaign: CHANNEL_SHIFT_CAMPAIGN,
        },
      });

      if (!coupon) {
        return res.status(404).json({ ok: false, error: "coupon_not_found" });
      }

      const updated = await prisma.coupon.update({
        where: { id: coupon.id },
        data: { status: "DISABLED" },
      });

      return res.json({
        ok: true,
        coupon: await serializeChannelShiftCoupon(updated),
      });
    } catch (error) {
      console.error("[coupons.channel-shift-qr.stop] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.patch("/channel-shift-qr/:id/reactivate", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);

    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const coupon = await prisma.coupon.findFirst({
        where: {
          id,
          partnerId,
          campaign: CHANNEL_SHIFT_CAMPAIGN,
        },
      });

      if (!coupon) {
        return res.status(404).json({ ok: false, error: "coupon_not_found" });
      }

      const updated = await prisma.coupon.update({
        where: { id: coupon.id },
        data: { status: "ACTIVE" },
      });

      return res.json({
        ok: true,
        coupon: await serializeChannelShiftCoupon(updated),
      });
    } catch (error) {
      console.error("[coupons.channel-shift-qr.reactivate] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.delete("/channel-shift-qr/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);
    const confirmCode = normalizeCouponInputCode(req.body.confirmCode || req.query.confirmCode);

    if (!id || !partnerId || !confirmCode) {
      return res.status(400).json({ ok: false, error: "bad_delete_payload" });
    }

    try {
      const result = await prisma.$transaction(async tx => {
        const rows = await tx.$queryRawUnsafe("SELECT * FROM Coupon WHERE id = ? AND partnerId = ? FOR UPDATE", id, partnerId);
        const coupon = rows[0];
        if (!coupon || coupon.campaign !== CHANNEL_SHIFT_CAMPAIGN)
          return { status: 404, ok: false, error: "coupon_not_found" };
        if (coupon.code !== confirmCode)
          return { status: 409, ok: false, error: "confirm_code_mismatch" };
        const redemptionCount = await tx.couponRedemption.count({ where: { couponId: coupon.id } });
        const claimCount = await tx.coupon.count({ where: { sourceQrId: coupon.id } });
        if (redemptionCount > 0 || claimCount > 0 || Number(coupon.usedCount || 0) > 0) {
          await tx.coupon.update({ where: { id }, data: { status: "DISABLED" } });
          return { status: 409, ok: false, error: "coupon_has_redemptions", redemptionCount, claimCount };
        }
        await tx.coupon.delete({ where: { id } });
        return { status: 200, ok: true, deleted: true, id };
      });
      const { status, ...body } = result;
      return res.status(status).json(body);
    } catch (error) {
      console.error("[coupons.channel-shift-qr.delete] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/resolve-link/:code", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const code = normalizeCouponInputCode(req.params.code);

    if (!code) {
      return res.status(400).json({ ok: false, error: "coupon required" });
    }

    try {
      const coupon = await findCouponByInputCode(prisma, code);

      if (!coupon) {
        return res.status(404).json({ ok: false, error: "coupon_not_found" });
      }

      if (isDeliveryClaimQr(coupon)) {
        const partner = await prisma.partner.findUnique({ where: { id: coupon.partnerId }, select: { name: true, slug: true, brandLogoUrl: true } });
        const meta = readCouponMeta(coupon);
        await prisma.coupon.update({ where: { id: coupon.id }, data: { qrViewCount: { increment: 1 } } });
        return res.json({ ok: true, mode: "claim", campaign: {
          code: coupon.code, partnerName: partner?.name || "Tu pizzería", logoUrl: partner?.brandLogoUrl || null,
          storeUrl: partner?.slug ? `${frontendBaseUrl()}/${partner.slug}` : null,
          title: "Envío gratis para tu próximo pedido", claimValidityDays: meta.claimValidityDays || 30,
          available: claimCampaignAvailable(coupon), termsVersion: QR_CLAIM_TERMS_VERSION,
          stores: (meta.targetStores || []).map(store => ({ id: store.id, name: store.storeName })),
        } });
      }

      const redeemUrl = await buildCouponRedeemUrl(prisma, {
        coupon,
        zipCode: readCouponMeta(coupon).claimedFromZipCode,
      });

      if (!redeemUrl) {
        return res.status(404).json({ ok: false, error: "redeem_url_unavailable" });
      }

      return res.json({ ok: true, code: coupon.code, redeemUrl });
    } catch (error) {
      console.error("[coupons.resolve-link] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/qr-claim/:code", async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      const phone = normalizeClaimPhone(req.body.phone);
      if (!await consumeQrClaimAttempt(prisma, { ip: qrClaimClientIp(req), phone })) {
        res.set("Retry-After", "3600");
        return res.status(429).json({ ok: false, error: "claim_rate_limited" });
      }
      const result = await claimDeliveryQr(prisma, {
        code: normalizeCouponInputCode(req.params.code), name: req.body.name, phone: req.body.phone,
        termsVersion: req.body.termsVersion,
      }, async (coupon, recipient) => {
        const partner = await prisma.partner.findUnique({ where: { id: coupon.partnerId }, select: { name: true } });
        return sendQrSms(prisma, { coupon, recipient, partnerName: partner?.name });
      });
      return res.json(result);
    } catch (error) {
      if (!error.status) console.error("[coupons.qr-claim]", error.code || error.name);
      return res.status(error.status || 500).json({ ok: false, error: error.status ? error.message : "server" });
    }
  });

  router.post("/validate", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const storeId = parsePositiveInt(req.body.storeId);
    const code = normalizeCouponInputCode(req.body.code);
    const subtotal = Math.max(0, Number(req.body.subtotal || 0));
    const deliveryFee = Math.max(0, Number(req.body.deliveryFee || 0));

    if (!code) {
      return res.json({
        ok: true,
        valid: false,
        status: "empty",
        message: "Escribe un cupon para validarlo.",
      });
    }

    if (!partnerId) {
      return res.json({
        ok: true,
        valid: false,
        status: "missing_partner",
        message: "No pudimos validar el cupon en esta tienda.",
      });
    }

    try {
      const coupon = await findCouponByInputCode(prisma, code);

      if (!coupon || Number(coupon.partnerId) !== partnerId) {
        return res.json({
          ok: true,
          valid: false,
          status: "not_found",
          message: "Cupon no encontrado.",
          code,
        });
      }

      const store = storeId ? await prisma.store.findFirst({
        where: { id: storeId, partnerId }, select: { id: true, zipCode: true },
      }) : null;
      const context = Array.isArray(req.body.cart)
        ? await getCouponCartContext(prisma, partnerId, storeId, req.body.cart)
        : { eligibleSubtotal: subtotal, hasProducts: subtotal > 0 };
      const evaluation = evaluateCoupon(coupon, { ...context, deliveryFee, store });
      if (evaluation.valid && !coupon.usageUnlimited) {
        await reconcileCouponReservations(prisma, coupon.id, retrieveCheckoutSession);
        const attempt = store && req.body.attemptKey
          ? await findCheckoutAttempt(prisma, { partnerId, storeId, attemptKey: req.body.attemptKey }) : null;
        const reserved = await prisma.couponReservation.count({ where: {
          couponId: coupon.id, status: "RESERVED",
          ...(attempt?.sale.status === "AWAITING_PAYMENT" ? { saleId: { not: attempt.saleId } } : {}),
        } });
        if (Number(coupon.usedCount || 0) + reserved >= Number(coupon.usageLimit ?? 1)) {
          Object.assign(evaluation, { valid: false, status: "reserved", discount: 0,
            message: "El cupón está reservado en un pago pendiente. Vuelve a ese pago o espera a que caduque." });
        }
      }

      return res.json({
        ok: true,
        ...evaluation,
        discountPotential: calculateCouponPotentialDiscount(coupon, { deliveryFee }),
        coupon: serializeCouponValidation(coupon),
      });
    } catch (error) {
      console.error("[coupons.validate] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/games", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      await Promise.all(
        BUILT_IN_GAMES.map((game) =>
          prisma.game.upsert({
            where: { partnerId_slug: { partnerId, slug: game.slug } },
            update: { active: true },
            create: {
              partnerId,
              name: game.name,
              slug: game.slug,
              description: game.description,
              active: true,
            },
          })
        )
      );

      const games = await prisma.game.findMany({
        where: { partnerId, active: true },
        orderBy: [{ createdAt: "asc" }],
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          image: true,
          storeId: true,
        },
      });

      return res.json({ ok: true, partnerId, games });
    } catch (error) {
      console.error("[coupons.games] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/gallery", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const zipCode = normalizeZipCode(req.query.zipCode);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const now = nowInTZ();
      const rows = await prisma.coupon.findMany({
        where: {
          partnerId,
          status: "ACTIVE",
          visibility: "PUBLIC",
        },
        include: {
          game: {
            select: {
              id: true,
              name: true,
              slug: true,
              description: true,
              image: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });
      const scopedRows = rows.filter(
        (coupon) => !hasSegmentTargeting(coupon) && matchesCouponTerritory(coupon, zipCode)
      );

      const cards = buildGalleryPoolCards(scopedRows, now);

      return res.json({
        ok: true,
        partnerId,
        zipCode,
        cards,
      });
    } catch (error) {
      console.error("[coupons.gallery] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/gallery-pools", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const rows = await prisma.coupon.findMany({
        where: {
          partnerId,
          status: "ACTIVE",
          visibility: "PUBLIC",
        },
        include: {
          game: {
            select: {
              id: true,
              name: true,
              slug: true,
              description: true,
              image: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
      });

      return res.json({
        ok: true,
        partnerId,
        cards: buildGalleryPoolCards(rows, nowInTZ()),
      });
    } catch (error) {
      console.error("[coupons.gallery-pools] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  // The list is business-scoped. Never expose a private redemption link or customer.
  const unclaimed = {
    status: "ACTIVE", visibility: "PUBLIC", assignedToId: null, usedCount: 0, sourceQrId: null,
    reservations: { none: { status: "RESERVED" } }, redemptions: { none: {} },
  };
  const ordinaryCoupon = { sourceQrId: null, OR: [{ campaign: null }, { campaign: { not: CHANNEL_SHIFT_CAMPAIGN } }] };
  const snapshot = row => JSON.stringify([row.percent, row.amount, row.activeFrom, row.expiresAt, row.windowStart, row.windowEnd]);

  router.put("/gallery-pools/order", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const items = Array.isArray(req.body.items) ? req.body.items : [];

    if (!partnerId || !items.length) {
      return res.status(400).json({ ok: false, error: "bad_gallery_order_payload" });
    }

    try {
      const rows = await prisma.coupon.findMany({
        where: {
          partnerId,
          status: "ACTIVE",
          visibility: "PUBLIC",
        },
        select: {
          id: true,
          code: true,
          kind: true,
          variant: true,
          amount: true,
          percent: true,
          percentMin: true,
          percentMax: true,
          campaign: true,
          meta: true,
          acquisition: true,
          channel: true,
          gameId: true,
          createdAt: true,
        },
      });

      const updates = [];

      items.forEach((item, index) => {
        const type = String(item?.type || "").trim().toUpperCase();
        const key = String(item?.key || "").trim();
        const gameId = item?.gameId ? parsePositiveInt(item.gameId) : null;
        const galleryOrder = Number.isFinite(Number(item?.galleryOrder)) ? Number(item.galleryOrder) : index;

        if (!type || !key) return;

        rows
          .filter((coupon) => {
            if (buildCouponType(coupon) !== type) return false;
            if (buildCouponKey(coupon) !== key) return false;
            if (gameId && Number(coupon.gameId || 0) !== gameId) return false;
            if (!gameId && coupon.gameId) return false;
            return true;
          })
          .forEach((coupon) => {
            const meta = readCouponMeta(coupon);
            updates.push(
              prisma.coupon.updateMany({
                where: { id: coupon.id, partnerId, ...unclaimed },
                data: {
                  meta: {
                    ...meta,
                    galleryOrder,
                    galleryOrderUpdatedAt: new Date().toISOString(),
                  },
                },
              })
            );
          });
      });

      const changed = await Promise.all(updates);

      return res.json({
        ok: true,
        partnerId,
        updated: changed.reduce((n, result) => n + result.count, 0),
      });
    } catch (error) {
      console.error("[coupons.gallery-pools.order] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.delete("/gallery-pools", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const type = String(req.query.type || "").trim().toUpperCase();
    const key = String(req.query.key || "").trim();
    const gameId = req.query.gameId ? parsePositiveInt(req.query.gameId) : null;

    if (!partnerId || !type || !key) {
      return res.status(400).json({ ok: false, error: "bad_gallery_pool_payload" });
    }

    try {
      const rows = await prisma.coupon.findMany({
        where: {
          partnerId,
          status: "ACTIVE",
          visibility: "PUBLIC",
        },
        select: {
          id: true,
          code: true,
          kind: true,
          variant: true,
          amount: true,
          percent: true,
          percentMin: true,
          percentMax: true,
          campaign: true,
          meta: true,
          acquisition: true,
          channel: true,
          gameId: true,
          createdAt: true,
        },
      });

      const ids = rows
        .filter((coupon) => {
          if (buildCouponType(coupon) !== type) return false;
          if (buildCouponKey(coupon) !== key) return false;
          if ((coupon.gameId || null) !== gameId) return false;
          return true;
        })
        .map((coupon) => coupon.id);

      if (!ids.length) {
        return res.status(404).json({ ok: false, error: "gallery_pool_not_found" });
      }

      const result = await prisma.coupon.updateMany({
        where: { partnerId, id: { in: ids }, ...unclaimed },
        data: { status: "EXPIRED" },
      });

      return res.json({
        ok: true,
        partnerId,
        removed: result.count,
      });
    } catch (error) {
      console.error("[coupons.gallery-pools.delete] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/gallery-context", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const latitude = toNullableFloat(req.query.lat);
    const longitude = toNullableFloat(req.query.lng);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const [rows, stores] = await Promise.all([
        prisma.coupon.findMany({
          where: {
            partnerId,
            status: "ACTIVE",
            visibility: "PUBLIC",
          },
          select: {
            meta: true,
            segments: true,
          },
        }),
        prisma.store.findMany({
          where: { partnerId, active: true },
          select: {
            id: true,
            storeName: true,
            city: true,
            zipCode: true,
            latitude: true,
            longitude: true,
          },
        }),
      ]);

      const zipSet = new Set();

      rows.filter((coupon) => !hasSegmentTargeting(coupon)).forEach((coupon) => {
        const { zipCodes, targetStores } = readCouponTargeting(coupon);
        zipCodes.forEach((zipCode) => zipSet.add(zipCode));
        targetStores.forEach((store) => {
          if (store.zipCode) zipSet.add(store.zipCode);
        });
      });

      stores.forEach((store) => {
        const zipCode = normalizeZipCode(store.zipCode);
        if (zipCode) zipSet.add(zipCode);
      });

      const zipCodes = [...zipSet].sort((left, right) => String(left).localeCompare(String(right), "es"));

      let resolvedZipCode = null;
      let resolvedStore = null;

      if (latitude != null && longitude != null) {
        const nearestStore = stores
          .map((store) => ({
            ...store,
            zipCode: normalizeZipCode(store.zipCode),
            latitude: toNullableFloat(store.latitude),
            longitude: toNullableFloat(store.longitude),
          }))
          .filter((store) => store.zipCode && store.latitude != null && store.longitude != null)
          .map((store) => ({
            ...store,
            distanceKm: haversineKm(latitude, longitude, store.latitude, store.longitude),
          }))
          .sort((left, right) => left.distanceKm - right.distanceKm)[0];

        if (nearestStore) {
          resolvedZipCode = nearestStore.zipCode;
          resolvedStore = {
            id: nearestStore.id,
            storeName: nearestStore.storeName,
            city: nearestStore.city,
            zipCode: nearestStore.zipCode,
            distanceKm: Number(nearestStore.distanceKm.toFixed(2)),
          };
        }
      }

      return res.json({
        ok: true,
        partnerId,
        zipCodes,
        resolvedZipCode,
        resolvedStore,
      });
    } catch (error) {
      console.error("[coupons.gallery-context] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/bulk-generate", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const type = String(req.body.type || "").toUpperCase();

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ ok: false, error: "bad_type" });
    }

    const quantity = Math.max(1, Math.min(parsePositiveInt(req.body.quantity) || 1, 1000));
    const usageLimit = Math.max(1, parsePositiveInt(req.body.usageLimit) || 1);
    const requestedVisibility = String(
      req.body.visibility == null
        ? req.body.isVisible === false
          ? "RESERVED"
          : "PUBLIC"
        : req.body.visibility
    ).toUpperCase();
    const isVisible = !["RESERVED", "PRIVATE"].includes(requestedVisibility);
    const visibility = isVisible ? "PUBLIC" : "RESERVED";
    const { segments: requestedSegments, activities: requestedActivities } = splitTargetTags(req.body.segments);
    if (isVisible && (requestedSegments.length || requestedActivities.length)) {
      return res.status(400).json({ ok: false, error: "public_coupons_cannot_have_segments" });
    }

    const segments = isVisible ? [] : requestedSegments;
    const activities = isVisible ? [] : requestedActivities;
    const storeIds = normalizeStoreIds(req.body.storeIds);
    const zipCodes = normalizeZipCodes(req.body.zipCodes);
    const targetTags = [...segments, ...activities];
    const daysActive = normalizeDaysActive(req.body.daysActive || null);
    const windowStart = req.body.windowStart == null || req.body.windowStart === "" ? null : Number(req.body.windowStart);
    const windowEnd = req.body.windowEnd == null || req.body.windowEnd === "" ? null : Number(req.body.windowEnd);
    const minAmount = parseDecimal(req.body.minAmount);

    const definition = parseCouponDefinition(type, req.body);
    if (definition.error) {
      return res.status(400).json({ ok: false, error: definition.error });
    }

    const { kind, variant, percent, percentMin, percentMax, amount, surprise } = definition;

    if (minAmount != null && minAmount < 0) {
      return res.status(400).json({ ok: false, error: "bad_min_amount" });
    }

    try {
      const prefix = PREFIX[type];
      let recipients = [];
      let totalToCreate = quantity;
      let targetStores = [];
      let partner = null;

      if (storeIds.length) {
        targetStores = await prisma.store.findMany({
          where: {
            partnerId,
            id: { in: storeIds },
          },
          select: {
            id: true,
            storeName: true,
            city: true,
            zipCode: true,
          },
        });

        if (targetStores.length !== storeIds.length) {
          return res.status(400).json({ ok: false, error: "bad_store_ids" });
        }
      }

      if (!isVisible) {
        partner = await prisma.partner.findUnique({
          where: { id: partnerId },
          select: { name: true, smsCredits: true },
        });

        recipients = await resolvePrivateRecipients(prisma, {
          partnerId,
          segments,
          activities,
          storeIds,
          zipCodes,
          targetStores,
        });

        if (!recipients.length) {
          return res.status(400).json({ ok: false, error: "no_recipients" });
        }

        if ((partner?.smsCredits || 0) < recipients.length) {
          return res.status(402).json({
            ok: false,
            error: "insufficient_sms_credits",
            required: recipients.length,
            balance: partner?.smsCredits || 0,
            recharge: {
              minimumMessages: recipients.length - (partner?.smsCredits || 0),
            },
          });
        }

        totalToCreate = recipients.length;
      }

      const codes = [];
      while (codes.length < totalToCreate) {
        const code = await genCouponCode(prisma, prefix);
        codes.push(code);
      }

      const surpriseAssignments =
        type === "SURPRISE_AMOUNT" ? buildSurpriseAmountAssignments(totalToCreate, surprise) : [];

      const rows = codes.map((code, index) => {
        const randomPercent =
          type === "RANDOM_PERCENT"
            ? Math.floor(Math.random() * (percentMax - percentMin + 1)) + percentMin
            : null;
        const surpriseAssignment = surpriseAssignments[index] || null;
        const targetCustomer = !isVisible ? recipients[index] : null;
        const targeting =
          segments.length || activities.length || storeIds.length || zipCodes.length
            ? {
                segments,
                activities,
                storeIds,
                zipCodes,
              }
            : null;
        const meta = {
          ...(req.body.notes ? { notes: String(req.body.notes) } : {}),
          ...(targeting ? { targeting } : {}),
          ...(targetStores.length
            ? {
                targetStores: targetStores.map((store) => ({
                  id: store.id,
                  storeName: store.storeName,
                  city: store.city,
                  zipCode: store.zipCode,
                })),
              }
            : {}),
          ...(targetCustomer
            ? {
                targetCustomerId: targetCustomer.id,
                targetCustomerName: targetCustomer.name || null,
                targetCustomerSegment: targetCustomer.segment || null,
                targetCustomerActivity: targetCustomer.activity || null,
                targetCustomerZipCode: targetCustomer.zipCode || null,
              }
            : {}),
          ...(surprise
            ? {
                surpriseAmount: {
                  minAmount: surprise.minAmount,
                  midAmount: surprise.midAmount,
                  maxAmount: surprise.maxAmount,
                  weights: {
                    min: 75,
                    mid: 15,
                    max: 10,
                  },
                  assignedBucket: surpriseAssignment?.bucket || null,
                  assignedAmount:
                    surpriseAssignment?.cents != null ? numberFromCents(surpriseAssignment.cents) : null,
                },
              }
            : {}),
          ...(type === "DELIVERY_FREE"
            ? {
                deliveryFree: true,
              }
            : {}),
          ...(!isVisible ? { messageStatus: "pending" } : {}),
        };

        return {
          partnerId,
          code,
          kind,
          variant,
          percent: type === "RANDOM_PERCENT" ? randomPercent : percent,
          ...(minAmount != null && minAmount > 0 ? { minAmount: toMoney(minAmount) } : {}),
          percentMin,
          percentMax,
          amount:
            surpriseAssignment?.cents != null
              ? moneyFromCents(surpriseAssignment.cents)
              : amount != null
                ? String(amount.toFixed(2))
                : null,
          maxAmount: toMoney(req.body.maxAmount),
          segments: targetTags.length ? targetTags : null,
          assignedToId: targetCustomer?.id || null,
          visibility,
          activeFrom: req.body.activeFrom ? new Date(req.body.activeFrom) : null,
          expiresAt: req.body.expiresAt ? new Date(req.body.expiresAt) : null,
          daysActive: daysActive.length ? daysActive : null,
          windowStart,
          windowEnd,
          usageLimit,
          status: "ACTIVE",
          campaign:
            type === "DELIVERY_FREE"
              ? DELIVERY_FREE_CAMPAIGN
              : type === "SURPRISE_AMOUNT"
                ? SURPRISE_AMOUNT_CAMPAIGN
                : req.body.campaign || null,
          channel: req.body.channel ? String(req.body.channel).toUpperCase() : isVisible ? null : "SMS",
          acquisition: req.body.acquisition
            ? String(req.body.acquisition).toUpperCase()
            : isVisible
              ? null
              : "DIRECT",
          gameId: req.body.gameId ? Number(req.body.gameId) : null,
          meta: Object.keys(meta).length ? meta : null,
        };
      });

      const createResult = await prisma.coupon.createMany({ data: rows, skipDuplicates: true });
      const delivery = isVisible
        ? { provider: "telnyx", total: 0, sent: 0, failed: 0, skipped: 0, statuses: {} }
        : await sendPrivateCouponSmsBatch(prisma, {
            coupons: rows,
            recipients,
            partnerName: partner?.name,
          });

      return res.json({
        ok: true,
        created: createResult.count,
        visibility,
        recipients: recipients.length,
        surpriseDistribution:
          type === "SURPRISE_AMOUNT"
            ? surpriseAssignments.reduce(
                (summary, item) => ({
                  ...summary,
                  [item.bucket]: (summary[item.bucket] || 0) + 1,
                }),
                { min: 0, mid: 0, max: 0 }
              )
            : null,
        targeting: {
          storeIds,
          zipCodes,
          segments,
          activities,
        },
        delivery,
        sample: rows.slice(0, 10).map((row) => row.code),
      });
    } catch (error) {
      console.error("[coupons.bulk-generate] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/push-customer", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const customerId = parsePositiveInt(req.body.customerId);
    const type = String(req.body.type || "").toUpperCase();
    const minAmount = parseDecimal(req.body.minAmount);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    if (!customerId) {
      return res.status(400).json({ ok: false, error: "customerId required" });
    }

    if (!VALID_TYPES.includes(type)) {
      return res.status(400).json({ ok: false, error: "bad_type" });
    }

    if (!req.body.expiresAt) {
      return res.status(400).json({ ok: false, error: "expiresAt required" });
    }

    const definition = parseCouponDefinition(type, req.body);
    if (definition.error) {
      return res.status(400).json({ ok: false, error: definition.error });
    }

    if (minAmount != null && minAmount < 0) {
      return res.status(400).json({ ok: false, error: "bad_min_amount" });
    }

    try {
      const customer = await prisma.customer.findFirst({
        where: {
          id: customerId,
          partnerId,
        },
        select: {
          id: true,
          name: true,
          phone: true,
          zipCode: true,
          segment: true,
          activity: true,
          isRestricted: true,
          marketingSuppressed: true,
        },
      });

      if (!customer) {
        return res.status(404).json({ ok: false, error: "customer_not_found" });
      }

      if (customer.marketingSuppressed) {
        return res.status(409).json({ ok: false, error: "customer_marketing_suppressed" });
      }
      if (customer.isRestricted) {
        return res.status(409).json({ ok: false, error: "customer_restricted" });
      }

      if (!normalizeE164Phone(customer.phone)) {
        return res.status(400).json({ ok: false, error: "invalid_recipient_phone" });
      }

      const code = await genCouponCode(prisma, PREFIX[type]);
      const { kind, variant, percent, percentMin, percentMax, amount, surprise } = definition;
      const randomPercent =
        type === "RANDOM_PERCENT"
          ? Math.floor(Math.random() * (percentMax - percentMin + 1)) + percentMin
          : null;
      const surpriseAssignment =
        type === "SURPRISE_AMOUNT" ? buildSurpriseAmountAssignments(1, surprise)[0] : null;
      const partner = await prisma.partner.findUnique({
        where: { id: partnerId },
        select: { name: true, smsCredits: true },
      });
      const stores = await prisma.store.findMany({
        where: {
          partnerId,
          active: true,
          acceptingOrders: true,
        },
        select: {
          id: true,
          storeName: true,
          city: true,
          zipCode: true,
        },
        orderBy: { id: "asc" },
      });
      const customerZipCode = normalizeZipCode(customer.zipCode);
      const customerAreaKey = postalAreaKey(customerZipCode);
      const targetStore =
        stores.find((store) => normalizeZipCode(store.zipCode) === customerZipCode) ||
        stores.find((store) => customerAreaKey && postalAreaKey(store.zipCode) === customerAreaKey) ||
        stores[0] ||
        null;
      const targeting = {
        segments: [customer.segment].filter(Boolean),
        activities: [customer.activity].filter(Boolean),
        storeIds: targetStore?.id ? [targetStore.id] : [],
        zipCodes: customerZipCode ? [customerZipCode] : [],
      };

      if ((partner?.smsCredits || 0) < 1) {
        return res.status(402).json({
          ok: false,
          error: "insufficient_sms_credits",
          required: 1,
          balance: partner?.smsCredits || 0,
          recharge: {
            minimumMessages: 1,
          },
        });
      }

      const created = await prisma.coupon.create({
        data: {
          partnerId,
          code,
          kind,
          variant,
          percent: type === "RANDOM_PERCENT" ? randomPercent : percent,
          percentMin,
          percentMax,
          amount:
            surpriseAssignment?.cents != null
              ? moneyFromCents(surpriseAssignment.cents)
              : amount != null
                ? String(amount.toFixed(2))
                : null,
          ...(minAmount != null && minAmount > 0 ? { minAmount: toMoney(minAmount) } : {}),
          maxAmount: toMoney(req.body.maxAmount),
          assignedToId: customer.id,
          visibility: "RESERVED",
          status: "ACTIVE",
          acquisition: "DIRECT",
          channel: "SMS",
          campaign:
            type === "DELIVERY_FREE"
              ? DELIVERY_FREE_CAMPAIGN
              : type === "SURPRISE_AMOUNT"
                ? SURPRISE_AMOUNT_CAMPAIGN
                : null,
          usageLimit: 1,
          usedCount: 0,
          expiresAt: new Date(req.body.expiresAt),
          segments: [customer.segment, customer.activity].filter(Boolean),
          meta: {
            targeting,
            ...(targetStore
              ? {
                  targetStores: [
                    {
                      id: targetStore.id,
                      storeName: targetStore.storeName,
                      city: targetStore.city,
                      zipCode: targetStore.zipCode,
                    },
                  ],
                }
              : {}),
            targetCustomerId: customer.id,
            targetCustomerName: customer.name || null,
            targetCustomerSegment: customer.segment || null,
            targetCustomerActivity: customer.activity || null,
            targetCustomerZipCode: customerZipCode || null,
            messageStatus: "pending",
            ...(surprise
              ? {
                  surpriseAmount: {
                    minAmount: surprise.minAmount,
                    midAmount: surprise.midAmount,
                    maxAmount: surprise.maxAmount,
                    weights: {
                      min: 75,
                      mid: 15,
                      max: 10,
                    },
                    assignedBucket: surpriseAssignment?.bucket || null,
                    assignedAmount:
                      surpriseAssignment?.cents != null ? numberFromCents(surpriseAssignment.cents) : null,
                  },
                }
              : {}),
            ...(type === "DELIVERY_FREE"
              ? {
                  deliveryFree: true,
                }
              : {}),
          },
        },
      });
      const deliveryResult = await sendCouponSms(prisma, {
        coupon: created,
        recipient: customer,
        partnerName: partner?.name,
      });

      return res.json({
        ok: true,
        coupon: {
          id: created.id,
          code: created.code,
          title: buildCouponTitle(created),
          expiresAt: created.expiresAt,
        },
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
        },
        delivery: {
          status: deliveryResult.status,
          channel: "SMS",
          provider: "telnyx",
          sent: deliveryResult.ok,
          error: deliveryResult.error,
          redeemUrl: deliveryResult.redeemUrl || null,
        },
      });
    } catch (error) {
      console.error("[coupons.push-customer] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  registerOfferRenewals(router, prisma);

  router.get("/manage", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const partnerId = parsePositiveInt(req.query.partnerId);
    if (!partnerId) return res.status(400).json({ ok:false, error:"partnerId_required" });
    const page = Math.min(parsePositiveInt(req.query.page) || 1, 100000);
    const search = String(req.query.search || "").trim().slice(0, 64);
    const type = String(req.query.type || "");
    const key = String(req.query.key || "");
    const gameId = parsePositiveInt(req.query.gameId);
    const where = { partnerId, ...ordinaryCoupon };
    if (search) where.AND = [{ OR: [
      { code: { contains: search } }, ...(parsePositiveInt(search) ? [{ id: Number(search) }] : []),
    ] }];
    if (type) {
      const match = buildTypeWhere(type, key);
      if (!match) return res.status(400).json({ ok:false, error:"invalid_pool" });
      Object.assign(where, match, { gameId, status: "ACTIVE", visibility: "PUBLIC" });
    }
    try {
      const size = 20;
      const select = {
        id:true, code:true, status:true, visibility:true, assignedToId:true, usedCount:true, usedAt:true, usageLimit:true, usageUnlimited:true,
        activeFrom:true, expiresAt:true, windowStart:true, windowEnd:true, createdAt:true,
        percent:true, percentMin:true, percentMax:true, amount:true, kind:true, variant:true,
        campaign:true, meta:true, gameId:true, segments:true,
        reservations: { where: { status:"RESERVED" }, select: { id:true }, take:1 },
        redemptions: { select:{id:true}, take:1 },
      };
      // Surprise tiers are held in JSON. Match the exact group before paging.
      const precise = type === "SURPRISE_AMOUNT";
      const [rows, count] = await Promise.all([
        prisma.coupon.findMany({ where, orderBy:{id:"desc"}, select,
          ...(!precise && { skip:(page-1)*size, take:size }) }),
        precise ? null : prisma.coupon.count({where}),
      ]);
      const matches = precise ? rows.filter(row => buildCouponKey(row) === key) : rows;
      const items = (precise ? matches.slice((page-1)*size, page*size) : rows).map(row => {
        const editable = row.status === "ACTIVE" && row.visibility === "PUBLIC" &&
          !row.assignedToId && !row.usedCount && !row.reservations.length && !row.redemptions.length;
        return {
          id:row.id, code:editable ? row.code : "••••" + row.code.slice(-4),
          title:buildCouponTitle(row), type:buildCouponType(row), visibility:row.visibility,
          status:row.status, createdAt:row.createdAt, activeFrom:row.activeFrom, expiresAt:row.expiresAt,
          windowStart:row.windowStart, windowEnd:row.windowEnd, editable,
          renewable:editable && !row.usedAt && (row.usageUnlimited || row.usageLimit > 0),
          ...(editable && { revision:snapshot(row), percent:row.percent, amount:row.amount }),
        };
      });
      return res.json({ ok:true, items, page, total:count ?? matches.length, size });
    } catch (error) {
      console.error("[coupons.manage]", error.code || error.name);
      return res.status(500).json({ok:false,error:"list_failed"});
    }
  });

  router.patch("/manage", async (req,res) => {
    const partnerId = parsePositiveInt(req.body.partnerId), id = parsePositiveInt(req.body.id);
    const invalid = () => res.status(400).json({ok:false,error:"invalid_coupon_changes"});
    const stale = () => res.status(409).json({ok:false,error:"coupon_no_longer_editable"});
    if (!partnerId || !id) return invalid();
    const where = { partnerId, id, ...ordinaryCoupon, ...unclaimed };
    try {
      const row = await prisma.coupon.findFirst({where});
      if (!row || snapshot(row) !== req.body.revision) return stale();
      const type = buildCouponType(row);
      const data = {};
      for (const field of ["activeFrom","expiresAt"]) {
        if (req.body[field] === undefined) continue;
        const value = req.body[field];
        if (value !== null && (typeof value !== "string" || !Number.isFinite(Date.parse(value)))) return invalid();
        data[field] = value === null ? null : new Date(value);
      }
      const updated = {...row,...data};
      if (updated.activeFrom && updated.expiresAt && updated.activeFrom >= updated.expiresAt) return invalid();
      if (req.body.windowStart !== undefined || req.body.windowEnd !== undefined) {
        const {windowStart, windowEnd} = req.body;
        if (!(windowStart === null && windowEnd === null) &&
            (!Number.isInteger(windowStart) || !Number.isInteger(windowEnd) || windowStart < 0 ||
             windowStart >= 1440 || windowEnd < 0 || windowEnd > 1440 || windowStart === windowEnd)) return invalid();
        Object.assign(data,{windowStart,windowEnd});
      }
      if (req.body.value !== undefined) {
        const value = req.body.value;
        if (type === "FIXED_PERCENT" && Number.isInteger(value) && value >= 1 && value <= 90) data.percent = value;
        else if (type === "FIXED_AMOUNT" && Number.isFinite(value) && value > 0 && value < 1e8 &&
          Number(value.toFixed(2)) === value) data.amount = value.toFixed(2);
        else return invalid();
      }
      if (!Object.keys(data).length) return invalid();
      const result = await prisma.coupon.updateMany({
        where: { ...where, percent:row.percent, amount:row.amount, activeFrom:row.activeFrom, expiresAt:row.expiresAt,
          windowStart:row.windowStart, windowEnd:row.windowEnd }, data,
      });
      if (result.count !== 1) return stale();
      return res.json({ok:true});
    } catch (error) {
      console.error("[coupons.edit]", error.code || error.name);
      return res.status(500).json({ok:false,error:"edit_failed"});
    }
  });

  router.get("/performance", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const partnerId = parsePositiveInt(req.query.partnerId);
    const section = req.query.section;
    if (!partnerId || !offerSections.includes(section)) {
      return res.status(400).json({ ok: false, error: "invalid_offer_query" });
    }
    try {
      const report = await offerPerformance(prisma, partnerId, section);
      if (!report) return res.status(404).json({ ok: false, error: "partner_not_found" });
      return res.json({ ok: true, report });
    } catch (error) {
      console.error("[coupons.performance]", error.code || error.name);
      return res.status(500).json({ ok: false, error: "report_unavailable" });
    }
  });

  router.get("/metrics", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 864e5);
    const to = req.query.to ? new Date(req.query.to) : new Date();
    const segment = normalizeCustomerSegment(req.query.segment);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const couponWhere = {
        partnerId,
        createdAt: { gte: from, lte: to },
      };

      const redemptionWhere = {
        partnerId,
        redeemedAt: { gte: from, lte: to },
        ...(segment ? { segmentAtRedeem: segment } : {}),
      };

      await ensureDirectDiscountUsageLimitColumn(prisma);

      const [
        issued,
        redemptions,
        activeCouponRows,
        promoRows,
        directDiscountRows,
        incentiveRows,
        sales,
      ] = await Promise.all([
        prisma.coupon.count(couponWhere ? { where: couponWhere } : undefined),
        prisma.couponRedemption.findMany({
          where: redemptionWhere,
          select: {
            couponCode: true,
            redeemedAt: true,
            kind: true,
            discountValue: true,
            segmentAtRedeem: true,
          },
          orderBy: { redeemedAt: "asc" },
        }),
        prisma.coupon.findMany({
          where: { partnerId, status: "ACTIVE" },
          select: {
            id: true,
            status: true,
            activeFrom: true,
            expiresAt: true,
            daysActive: true,
            windowStart: true,
            windowEnd: true,
            usageLimit: true,
          },
        }),
        prisma.promo.findMany({
          where: { partnerId },
          select: {
            id: true,
            title: true,
            status: true,
            activeFrom: true,
            expiresAt: true,
            daysActive: true,
            windowStart: true,
            windowEnd: true,
          },
        }),
        prisma.directDiscount.findMany({
          where: { partnerId },
          select: {
            id: true,
            title: true,
            status: true,
            activeFrom: true,
            expiresAt: true,
            daysActive: true,
            windowStart: true,
            windowEnd: true,
            usageLimit: true,
            dailyOverrides: true,
            value: true,
          },
        }),
        prisma.incentive.findMany({
          where: { partnerId },
          select: {
            id: true,
            name: true,
            active: true,
            startsAt: true,
            endsAt: true,
            daysActive: true,
            windowStart: true,
            windowEnd: true,
          },
        }),
        prisma.sale.findMany({
          where: {
            partnerId,
            date: { gte: from, lte: to },
            status: { not: "CANCELED" },
          },
          select: {
            date: true,
            createdAt: true,
            products: true,
            incentiveId: true,
            incentiveAmount: true,
          },
        }),
      ]);

      const byKindMap = new Map();
      const byCodeMap = new Map();
      const bySegmentMap = new Map();
      const byDayMap = new Map();

      let discountTotal = 0;
      let promoSales = 0;
      let topDealSales = 0;
      let incentiveRewards = 0;
      const trendingMap = new Map();

      redemptions.forEach((item) => {
        const kind = item.kind || "UNKNOWN";
        byKindMap.set(kind, (byKindMap.get(kind) || 0) + 1);
        byCodeMap.set(item.couponCode, (byCodeMap.get(item.couponCode) || 0) + 1);
        if (item.segmentAtRedeem) {
          bySegmentMap.set(item.segmentAtRedeem, (bySegmentMap.get(item.segmentAtRedeem) || 0) + 1);
        }
        const day = new Date(item.redeemedAt).toISOString().slice(0, 10);
        byDayMap.set(day, (byDayMap.get(day) || 0) + 1);
        discountTotal += toNum(item.discountValue) || 0;
      });

      sales.forEach((sale) => {
        const products = asArray(sale.products);
        let saleHasIncentiveLine = false;

        products.forEach((item) => {
          const qty = getSaleLineQty(item);

          if (isSaleCouponLine(item)) return;

          if (isSalePromoLine(item)) {
            promoSales += qty;
            return;
          }

          if (item?.directDiscount) {
            topDealSales += qty;
          }

          if (isSaleIncentiveLine(item)) {
            incentiveRewards += qty;
            saleHasIncentiveLine = true;
            return;
          }

          const name = getSaleLineName(item);
          if (!name) return;

          const saleDate = new Date(sale.date || sale.createdAt);
          const current = trendingMap.get(name) || {
            name,
            units: 0,
            lastOrderedAt: null,
          };
          current.units += qty;
          if (!current.lastOrderedAt || saleDate > current.lastOrderedAt) {
            current.lastOrderedAt = saleDate;
          }
          trendingMap.set(name, current);
        });

        if (!saleHasIncentiveLine && (sale.incentiveId || Number(sale.incentiveAmount || 0) > 0)) {
          incentiveRewards += 1;
        }
      });

      const now = nowInTZ();
      const activeCoupons = activeCouponRows.filter((item) =>
        isOfferCurrentlyOperational(item, now)
      ).length;
      const activePromos = promoRows.filter((item) =>
        isOfferCurrentlyOperational(item, now)
      ).length;
      const directDiscountUsageSummary = await fetchDirectDiscountUsageSummary(prisma, {
        partnerId,
        discountIds: directDiscountRows.map((item) => item.id),
        reference: now,
      });
      const directDiscountRowsWithUsage = attachDirectDiscountUsage(
        directDiscountRows,
        directDiscountUsageSummary,
        { reference: now }
      );
      const activeTopDeals = directDiscountRowsWithUsage.filter((item) =>
        isOfferCurrentlyOperational(item, now) && !isDirectDiscountSoldOut(item)
      ).length;
      const activeIncentives = incentiveRows.filter((item) =>
        isIncentiveCurrentlyOperational(
          {
            ...item,
            activeFrom: item.startsAt,
            expiresAt: item.endsAt,
          },
          now
        )
      ).length;

      const interactionMix = [
        { key: "coupons", label: "Cupones", value: redemptions.length },
        { key: "promos", label: "Promos", value: promoSales },
        { key: "topDeals", label: "Top Deals", value: topDealSales },
        { key: "incentives", label: "Incentivos", value: incentiveRewards },
      ];

      const topTrending = Array.from(trendingMap.values())
        .sort((left, right) => {
          if (right.units !== left.units) return right.units - left.units;
          return String(left.name).localeCompare(String(right.name));
        })
        .slice(0, 5);

      const dailySpark = [];
      for (let time = new Date(from); time <= to; time = new Date(time.getTime() + 864e5)) {
        const day = time.toISOString().slice(0, 10);
        dailySpark.push({ day, value: byDayMap.get(day) || 0 });
      }

      return res.json({
        ok: true,
        kpi: {
          issued,
          redeemed: redemptions.length,
          redemptionRate: issued > 0 ? redemptions.length / issued : null,
          discountTotal,
          activeOperational: activeCoupons + activePromos + activeTopDeals + activeIncentives,
          operational: {
            coupons: activeCoupons,
            promos: activePromos,
            topDeals: activeTopDeals,
            incentives: activeIncentives,
          },
          interactions: {
            couponsUsed: redemptions.length,
            promosSold: promoSales,
            topDealsUsed: topDealSales,
            incentivesUsed: incentiveRewards,
            mix: interactionMix,
          },
          trending: {
            totalUnits: topTrending.reduce((sum, item) => sum + item.units, 0),
            topProducts: topTrending.map((item) => ({
              name: item.name,
              units: item.units,
              lastOrderedAt: item.lastOrderedAt,
            })),
          },
          byKind: Array.from(byKindMap.entries()).map(([kind, count]) => ({ kind, count })),
          byCodeTop: Array.from(byCodeMap.entries())
            .map(([code, count]) => ({ code, count }))
            .sort((left, right) => right.count - left.count)
            .slice(0, 5),
          bySegment: Array.from(bySegmentMap.entries()).map(([segmentKey, count]) => ({
            segment: segmentKey,
            count,
            penetration: redemptions.length ? count / redemptions.length : 0,
          })),
          dailySpark,
        },
      });
    } catch (error) {
      console.error("[coupons.metrics] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/redemptions", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const take = Math.max(1, Math.min(parsePositiveInt(req.query.take) || 25, 100));
    const skip = Math.max(Number(req.query.skip) || 0, 0);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const where = {
        partnerId,
      };

      const [items, total] = await Promise.all([
        prisma.couponRedemption.findMany({
          where,
          take,
          skip,
          orderBy: { redeemedAt: "desc" },
          include: {
            customer: {
              select: {
                id: true,
                name: true,
                phone: true,
                segment: true,
              },
            },
            coupon: {
              select: {
                code: true,
              },
            },
          },
        }),
        prisma.couponRedemption.count({ where }),
      ]);

      return res.json({ ok: true, total, items });
    } catch (error) {
      console.error("[coupons.redemptions] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/direct-claim", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const type = String(req.body.type || "").toUpperCase();
    const key = String(req.body.key || "").trim();
    const name = String(req.body.name || "").trim();
    const phone = String(req.body.phone || "").trim();
    const zipCode = normalizeZipCode(req.body.zipCode);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    if (!phone) {
      return res.status(400).json({ ok: false, error: "phone required" });
    }

    if (!zipCode) {
      return res.status(400).json({ ok: false, error: "zipCode required" });
    }

    const typeWhere = buildTypeWhere(type, key);
    if (!typeWhere) {
      return res.status(400).json({ ok: false, error: "bad_coupon_type" });
    }

    try {
      const customer = await findOrCreateCustomer(prisma, { partnerId, phone, name, zipCode });
      const now = nowInTZ();
      const candidates = await prisma.coupon.findMany({
        where: {
          partnerId,
          visibility: "PUBLIC",
          status: "ACTIVE",
          assignedToId: null,
          ...typeWhere,
        },
        orderBy: { createdAt: "asc" },
      });
      const coupon = candidates.find(
        (candidate) =>
          !hasSegmentTargeting(candidate) &&
          buildCouponKey(candidate) === key &&
          matchesCouponTerritory(candidate, zipCode) &&
          customerMatchesCouponTargetTags(customer, candidate) &&
          isActiveByDate(candidate, now) &&
          isWithinWindow(candidate, now)
      );

      if (!coupon) {
        const hasTerritorialCandidates = candidates.some((candidate) => hasTerritorialTargeting(candidate));
        const hasSegmentCandidates = candidates.some((candidate) => !customerMatchesCouponTargetTags(customer, candidate));
        return res.status(409).json({
          ok: false,
          error: hasTerritorialCandidates
            ? "unavailable_in_area"
            : hasSegmentCandidates
              ? "segment_not_eligible"
              : "out_of_stock",
        });
      }

      const expiresAt = coupon.expiresAt || new Date(now.getTime() + 48 * 3600 * 1000);
      const existingMeta = readCouponMeta(coupon);

      const [updated, partner] = await Promise.all([
        prisma.coupon.update({
          where: { id: coupon.id },
          data: {
            assignedToId: customer.id,
            visibility: "RESERVED",
            acquisition: "CLAIM",
            channel: "WEB",
            expiresAt,
            meta: {
              ...existingMeta,
              claimedAt: new Date().toISOString(),
              claimedByCustomerId: customer.id,
              claimedFromZipCode: zipCode,
              messageStatus: "pending",
            },
          },
        }),
        prisma.partner.findUnique({
          where: { id: partnerId },
          select: { name: true },
        }),
      ]);

      const deliveryResult = await sendCouponSms(prisma, {
        coupon: updated,
        recipient: customer,
        partnerName: partner?.name,
      });

      return res.json({
        ok: true,
        coupon: {
          code: updated.code,
          title: buildCouponTitle(updated),
          expiresAt: updated.expiresAt,
        },
        customer: {
          id: customer.id,
          name: customer.name,
          phone: customer.phone,
        },
        delivery: {
          status: deliveryResult.status,
          channel: "SMS",
          provider: "telnyx",
          sent: deliveryResult.ok,
          error: deliveryResult.error,
          redeemUrl: deliveryResult.redeemUrl || null,
        },
      });
    } catch (error) {
      console.error("[coupons.direct-claim] error:", error);
      return res.status(500).json({ ok: false, error: error.message === "invalid_phone" ? "invalid_phone" : "server" });
    }
  });

  return router;
}
