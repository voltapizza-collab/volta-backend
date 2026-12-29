import { beginReception, receptionInstalled } from "../services/orderReception.js";
import { queueRefund, reconcileRefundEvent } from "../services/orderRefunds.js";
import { ticketSnapshot } from "../services/posTicketPurchase.js";
import { storefrontPhone, phoneVariants } from "../services/storefrontPhone.js";
import { enqueuePosEffect, posOutboxEnabled } from "../services/posOutbox.js";
import { confirmedTracking, checkoutKeyHash, checkoutQuoteHash, findCheckoutAttempt, resolveCheckout, resumeCheckout } from "../services/checkoutRecovery.js";
import crypto from 'node:crypto';
import { signPublicAction } from '../services/publicCapabilities.js';
import express from "express";
import { getOrderMinimum, getShippingBenefitFee, getDeliveryBlocks } from "../services/fulfillmentPolicy.js";
import { acceptsRecoveryMeasurement, paymentSignal, registerAttempt } from "../services/checkoutRecoveryMetrics.js";
import { linkAttempt, noteOutcome } from "../services/storefrontFunnel.js";
import { validateCheckoutAvailability } from "../services/checkoutAvailability.js";
import { validateCheckoutPricing } from "../services/checkoutPricing.js";
import { validateCheckoutDelivery, deliveryPolicyFingerprint, calculateDeliveryFee } from "../services/checkoutDelivery.js";
import { validateIngredientRemovals } from "../services/ingredientRemovals.js";
import { lockCheckoutCoupon, reserveCouponForSale, releaseCouponReservation, reconcileCouponReservations } from "../services/couponReservations.js";
import { evaluateCoupon, calculateCouponDiscount, isDeliveryFreeCoupon } from "../services/couponEvaluation.js";
import { assertQrCouponCustomer } from "../services/couponQrClaims.js";
export { calculateCouponDiscount } from "../services/couponEvaluation.js";
import { buildOrderAvailability, validateOrderSchedule } from "../services/orderAvailability.js";
import {
  constructStripeWebhookEvent,
  createOrderCheckoutSession,
  getOrderCheckoutPaymentMethods,
  isStripeCheckoutConfigured,
  retrieveCheckoutSession,
} from "../services/stripe.js";
import { sendOrderPaidTrackingSms } from "../services/orderNotifications.js";
import { sendBoostPurchasedTrackingSms } from "../services/trackingNotifications.js";
import {
  attachDirectDiscountUsage,
  ensureDirectDiscountUsageLimitColumn,
  fetchDirectDiscountUsageSummary,
  getDirectDiscountCartQuantities,
  getDirectDiscountRemainingQuantity,
  getLineDirectDiscountId,
  isDirectDiscountSoldOut,
} from "../services/directDiscountUsage.js";

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const roundMoney = (value) => Math.round(Number(value || 0) * 100) / 100;
const toCents = (value) => Math.round(roundMoney(value) * 100);
const PRISMA_CONNECTIVITY_CODES = new Set(["P1001", "P1002", "P1017"]);
const PROMO_LINE_SOURCES = new Set(["promo"]);
const PROMO_LINE_TYPES = new Set(["PROMO"]);
const TOP_DEAL_LINE_SOURCES = new Set(["discount", "direct_discount", "direct-discount", "top_deal", "topdeal", "offer"]);
const TOP_DEAL_LINE_TYPES = new Set(["DISCOUNT", "DIRECT_DISCOUNT", "DIRECT-DISCOUNT", "TOP_DEAL", "TOPDEAL", "OFFER"]);
const TZ = process.env.TIMEZONE || "Europe/Madrid";

const isPrismaConnectivityError = (error) => {
  const code = error?.code || error?.errorCode;
  const message = String(error?.message || error?.meta?.error || "");

  return (
    PRISMA_CONNECTIVITY_CODES.has(code) ||
    (code === "P2028" && message.includes("Transaction not found")) ||
    message.includes("Can't reach database server") ||
    message.includes("Server has closed the connection")
  );
};

const ensurePartnerCheckoutPolicyColumns = async (prisma) => {
  const columns = [
    ["minimumPaymentAmount", "DOUBLE NULL DEFAULT 0"],
    ["deliveryFeeBlockSize", "INT NULL DEFAULT 5"],
    ["paymentPolicySettings", "JSON NULL"],
  ];

  for (const [columnName, definition] of columns) {
    try {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE \`Partner\` ADD COLUMN \`${columnName}\` ${definition}`
      );
    } catch (error) {
      const message = String(error?.message || "");
      const metaMessage = String(error?.meta?.message || "");
      if (!message.includes("Duplicate column name") && !metaMessage.includes("Duplicate column name")) {
        throw error;
      }
    }
  }
};

const asArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};
const normalizeEmail = (value) => {
  const email = String(value || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : "";
};

const parseMaybeJson = (value, fallback) => {
  if (value == null || value === "") return fallback;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const normalizePositiveIds = (value) => {
  const parsed = parseMaybeJson(value, value);
  const list = Array.isArray(parsed) ? parsed : parsed == null || parsed === "" ? [] : [parsed];

  return [
    ...new Set(
      list
        .map((item) => Number(item))
        .filter((item) => Number.isInteger(item) && item > 0)
    ),
  ];
};

const normalizePaymentDestination = (...values) =>
  values
    .map((value) => String(value || "").trim())
    .find(Boolean) || "";

const normalizePaymentPolicySettings = (value) => {
  const parsed = parseMaybeJson(parseMaybeJson(value, {}), {});
  const source = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  const paypalEmail = normalizePaymentDestination(source.paypalEmail, source.paypalAddress);
  const cryptoWalletAddress = normalizePaymentDestination(
    source.cryptoWalletAddress,
    source.cryptoAddress,
    source.walletAddress
  );

  return {
    card: true,
    cash: Boolean(source.cash),
    cashStoreIds: normalizePositiveIds(source.cashStoreIds),
    paypal: Boolean(source.paypal) && Boolean(paypalEmail),
    paypalStoreIds: normalizePositiveIds(source.paypalStoreIds),
    paypalEmail,
    crypto: Boolean(source.crypto) && Boolean(cryptoWalletAddress),
    cryptoStoreIds: normalizePositiveIds(source.cryptoStoreIds),
    cryptoWalletAddress,
  };
};

const paymentStoreKey = (methodId) => `${methodId}StoreIds`;

const isPaymentMethodAllowedForStore = (settings, methodId, storeId) => {
  if (!settings?.[methodId]) return false;
  const storeIds = normalizePositiveIds(settings[paymentStoreKey(methodId)]);
  const numericStoreId = Number(storeId);

  return !storeIds.length || storeIds.includes(numericStoreId);
};


const getLineQty = (line) => {
  const qty = Number(line?.qty ?? line?.quantity ?? 1);
  return Number.isFinite(qty) && qty > 0 ? qty : 1;
};

const asIdSet = (value) => {
  const list = asArray(value);
  return new Set(
    list
      .map((item) => Number(item))
      .filter((item) => Number.isInteger(item) && item > 0)
  );
};

const normalizeComparableText = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const nowInTZ = () => {
  const snapshot = new Date().toLocaleString("sv-SE", { timeZone: TZ });
  return new Date(snapshot.replace(" ", "T"));
};

const minutesOfDay = (dateLike) => {
  const date = dateLike instanceof Date ? dateLike : new Date(dateLike);
  return date.getHours() * 60 + date.getMinutes();
};

const esDayToNum = (value) => {
  const map = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    "miércoles": 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
    "sábado": 6,
  };
  const normalized = String(value || "").trim().toLowerCase();
  return normalized in map ? map[normalized] : null;
};

const normalizeDaysActive = (value) => {
  if (!value) return [];
  let list = value;

  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      list = value.split(",");
    }
  }

  if (!Array.isArray(list)) return [];

  return [
    ...new Set(
      list
        .map((item) => {
          if (typeof item === "number" && item >= 0 && item <= 6) return item;
          return esDayToNum(item);
        })
        .filter((item) => item != null)
    ),
  ].sort();
};

const isCouponLine = (line) => {
  const type = String(line?.type || "").toUpperCase();
  const source = String(line?.source || "").toLowerCase();
  return type === "COUPON" || source === "coupon";
};

const isIncentiveRewardLine = (line) => {
  const type = String(line?.type || "").toUpperCase();
  const source = String(line?.source || "").toLowerCase();
  return type === "INCENTIVE_REWARD" || source === "incentive_reward";
};

const isPromoLine = (line) => {
  const type = String(line?.type || "").trim().toUpperCase();
  const source = String(line?.source || "").trim().toLowerCase();
  const cartLineId = String(line?.cartLineId || "").trim().toLowerCase();
  return (
    Boolean(parsePositiveInt(line?.promoId)) ||
    asArray(line?.promoItems).length > 0 ||
    PROMO_LINE_TYPES.has(type) ||
    PROMO_LINE_SOURCES.has(source) ||
    cartLineId.startsWith("promo-")
  );
};

const isTopDealLine = (line) => {
  const type = String(line?.type || "").trim().toUpperCase();
  const source = String(line?.source || "").trim().toLowerCase();
  return Boolean(line?.directDiscount) || TOP_DEAL_LINE_TYPES.has(type) || TOP_DEAL_LINE_SOURCES.has(source);
};

const isBoostLine = (line) => {
  const type = String(line?.type || "").trim().toLowerCase();
  const source = String(line?.source || "").trim().toLowerCase();
  return type === "queue_boost" || source === "queue_boost";
};

const isDirectDiscountActive = (discount, reference) => {
  const current = reference.getTime();
  if (String(discount?.status || "ACTIVE").toUpperCase() !== "ACTIVE") return false;
  if (discount.activeFrom && new Date(discount.activeFrom).getTime() > current) return false;
  if (discount.expiresAt && new Date(discount.expiresAt).getTime() <= current) return false;

  const days = normalizeDaysActive(discount.daysActive);
  if (days.length && !days.includes(reference.getDay())) return false;

  if (discount.windowStart != null || discount.windowEnd != null) {
    const start = discount.windowStart == null ? 0 : Number(discount.windowStart);
    const end = discount.windowEnd == null ? 24 * 60 : Number(discount.windowEnd);
    const minutes = minutesOfDay(reference);

    if (start <= end && (minutes < start || minutes >= end)) return false;
    if (start > end && minutes < start && minutes >= end) return false;
  }

  return true;
};

const discountAppliesToStore = (discount, storeId) => {
  const storeIds = asIdSet(discount?.storeIds);
  return storeIds.size === 0 || storeIds.has(Number(storeId));
};

const discountAppliesToCartLine = (discount, line) => {
  const targetType = String(discount?.targetType || "").toUpperCase();
  const productIds = asIdSet(discount?.productIds);
  const pizzaId = parsePositiveInt(line?.pizzaId);

  if (pizzaId && productIds.has(pizzaId)) return true;
  if (targetType === "PRODUCT") return false;
  if (targetType !== "CATEGORY") return false;

  const categoryIds = asIdSet(discount?.categoryIds);
  const categoryId = parsePositiveInt(line?.categoryId);
  if (categoryId && categoryIds.has(categoryId)) return true;

  const categoryNames = asArray(discount?.categoryNames);
  const lineCategory = normalizeComparableText(line?.category);
  return Boolean(
    lineCategory &&
      categoryNames.some((categoryName) => normalizeComparableText(categoryName) === lineCategory)
  );
};

const lineHasActiveTopDeal = (line, activeTopDeals, storeId) =>
  activeTopDeals.some(
    (discount) => discountAppliesToStore(discount, storeId) && discountAppliesToCartLine(discount, line)
  );

export const validateTopDealAvailability = (lines, { activeTopDeals = [], storeId = null } = {}) => {
  const activeTopDealsById = new Map(
    activeTopDeals
      .map((discount) => [Number(discount?.id), discount])
      .filter(([discountId]) => Number.isInteger(discountId) && discountId > 0)
  );
  const requestedByDiscountId = new Map();

  asArray(lines).forEach((line) => {
    const discountId = getLineDirectDiscountId(line);
    if (!discountId || requestedByDiscountId.has(`invalid:${discountId}`)) return;

    const discount = activeTopDealsById.get(discountId);
    if (!discount || !discountAppliesToStore(discount, storeId) || !discountAppliesToCartLine(discount, line)) {
      requestedByDiscountId.set(`invalid:${discountId}`, {
        error: "top_deal_not_available",
        discountId,
        remainingQuantity: 0,
      });
      return;
    }

    requestedByDiscountId.set(discountId, (requestedByDiscountId.get(discountId) || 0) + getLineQty(line));
  });

  const invalidEntry = [...requestedByDiscountId.values()].find((value) => value?.error);
  if (invalidEntry) return invalidEntry;

  for (const [discountId, requestedQuantity] of requestedByDiscountId.entries()) {
    const discount = activeTopDealsById.get(discountId);
    const remainingQuantity = getDirectDiscountRemainingQuantity(discount, discount?.usedCount);

    if (remainingQuantity != null && requestedQuantity > remainingQuantity) {
      return {
        error: "top_deal_quantity_unavailable",
        discountId,
        requestedQuantity,
        remainingQuantity,
      };
    }
  }

  return null;
};

const loadActiveTopDeals = async (prismaClient, partnerId, reference) => {
  const directDiscountRows = await prismaClient.directDiscount.findMany({
    where: {
      partnerId,
      status: "ACTIVE",
      AND: [
        {
          OR: [
            { activeFrom: null },
            { activeFrom: { lte: new Date() } },
          ],
        },
        {
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
      ],
    },
  });
  const usageSummary = await fetchDirectDiscountUsageSummary(prismaClient, {
    partnerId,
    discountIds: directDiscountRows.map((discount) => discount.id),
    reference,
  });

  return attachDirectDiscountUsage(directDiscountRows, usageSummary, { reference }).filter((discount) =>
    isDirectDiscountActive(discount, reference)
  );
};

const throwCheckoutError = (error, status = 409, details = {}) => {
  const checkoutError = new Error(error);
  checkoutError.status = status;
  checkoutError.details = details;
  throw checkoutError;
};

const isCustomBuildLine = (line) => {
  const type = String(line?.type || "").toUpperCase();
  const cartLineId = String(line?.cartLineId || "");
  return type === "CUSTOM_BUILD" || cartLineId.startsWith("custom-");
};

const sanitizeCustomIngredient = (ingredient) => ({
  ingredientId: parsePositiveInt(ingredient?.ingredientId ?? ingredient?.id),
  name: String(ingredient?.name || ingredient?.label || "Ingrediente").trim().slice(0, 120),
  category: String(ingredient?.category || "OTROS").trim().slice(0, 80),
  placement: String(ingredient?.placement || "").trim().slice(0, 40),
  quantity: String(ingredient?.quantity || "SIMPLE").trim().slice(0, 40),
  placementLabel: String(ingredient?.placementLabel || "").trim().slice(0, 80),
  quantityLabel: String(ingredient?.quantityLabel || "").trim().slice(0, 80),
  label: String(ingredient?.label || "").trim().slice(0, 180),
});

const sanitizeCustomDetails = (details, fallbackIngredients = []) => {
  const sourceIngredients = asArray(details?.ingredients).length
    ? asArray(details.ingredients)
    : fallbackIngredients;
  const ingredients = sourceIngredients.map(sanitizeCustomIngredient);

  if (!ingredients.length && (!details || typeof details !== "object")) {
    return null;
  }

  return {
    categoryName: String(details?.categoryName || "").trim().slice(0, 120),
    baseProductName: String(details?.baseProductName || "").trim().slice(0, 160),
    summary: String(details?.summary || "").trim().slice(0, 1000),
    ingredients,
  };
};

const sanitizeTrendingPricing = (value) => {
  if (!value || typeof value !== "object") return null;

  const basePrice = roundMoney(value.basePrice);
  const chargedPrice = roundMoney(value.chargedPrice);
  const rawBand = Number(value.band);
  const band = Number.isFinite(rawBand) && rawBand > 0 ? roundMoney(rawBand) : 0.5;
  const adjustment = roundMoney(value.adjustment);
  const adjustmentTotal = roundMoney(value.adjustmentTotal);
  const safeAdjustment =
    Math.abs(adjustment) <= band + 0.001
      ? adjustment
      : Math.max(-band, Math.min(band, adjustment));

  return {
    mode: String(value.mode || "FLOATING_BAND").trim().slice(0, 60),
    rank: parsePositiveInt(value.rank),
    sourceCategoryId: parsePositiveInt(value.sourceCategoryId),
    sourceCategory: String(value.sourceCategory || "").trim().slice(0, 120),
    band,
    size: String(value.size || "").trim().slice(0, 80),
    basePrice,
    chargedPrice,
    adjustment: roundMoney(safeAdjustment),
    adjustmentTotal,
    floorPrice: roundMoney(value.floorPrice),
    ceilingPrice: roundMoney(value.ceilingPrice),
    label: String(value.label || "").trim().slice(0, 60),
    lockedAt: value.lockedAt ? String(value.lockedAt).trim().slice(0, 80) : null,
  };
};

const getLineTotal = (line) => {
  if (isIncentiveRewardLine(line)) return 0;
  if (Number.isFinite(Number(line?.subtotal))) return roundMoney(line.subtotal);
  return roundMoney(Number(line?.price || 0) * getLineQty(line));
};

const sanitizeLine = (line, index) => ({
  cartLineId: String(line?.cartLineId || `line-${index}`),
  pizzaId: parsePositiveInt(line?.pizzaId),
  name: String(line?.name || line?.title || "Producto").trim().slice(0, 160),
  leftPizzaId: parsePositiveInt(line?.leftPizzaId),
  rightPizzaId: parsePositiveInt(line?.rightPizzaId),
  leftName: line?.leftName ? String(line.leftName).trim().slice(0, 160) : null,
  rightName: line?.rightName ? String(line.rightName).trim().slice(0, 160) : null,
  categoryId: parsePositiveInt(line?.categoryId),
  category: String(line?.category || "").trim().slice(0, 120),
  size: String(line?.size || "").trim().slice(0, 80),
  qty: getLineQty(line),
  price: roundMoney(line?.price),
  subtotal: getLineTotal(line),
  type: line?.type ? String(line.type).trim().slice(0, 60) : null,
  source: line?.source ? String(line.source).trim().slice(0, 60) : null,
  extras: asArray(line?.extras),
  removedIngredients: asArray(line?.removedIngredients),
  ingredients: asArray(line?.ingredients),
  allergens: asArray(line?.allergens),
  customDetails: sanitizeCustomDetails(line?.customDetails, asArray(line?.ingredients)),
  customMeta: line?.customMeta && typeof line.customMeta === "object" ? line.customMeta : null,
  halfMeta: line?.halfMeta && typeof line.halfMeta === "object" ? line.halfMeta : null,
  promoId: parsePositiveInt(line?.promoId),
  promoItems: asArray(line?.promoItems),
  couponId: parsePositiveInt(line?.couponId),
  couponCode: line?.couponCode ? String(line.couponCode).trim().toUpperCase() : null,
  coupon: line?.coupon && typeof line.coupon === "object" ? line.coupon : null,
  directDiscount: line?.directDiscount || null,
  trendingPricing: sanitizeTrendingPricing(line?.trendingPricing),
  incentiveId: parsePositiveInt(line?.incentiveId),
  rewardPizzaId: parsePositiveInt(line?.rewardPizzaId),
  ...(line?.rewardVariantId != null && { rewardVariantId: line.rewardVariantId }),
  boost: line?.boost && typeof line.boost === "object" ? line.boost : null,
});

export const getEligibleCouponSubtotal = (lines, { activeTopDeals = [], storeId = null } = {}) =>
  lines
    .filter((line) => {
      if (isCouponLine(line) || isIncentiveRewardLine(line)) return false;
      if (isBoostLine(line) || isPromoLine(line) || isTopDealLine(line)) return false;
      if (storeId && lineHasActiveTopDeal(line, activeTopDeals, storeId)) return false;
      return true;
    })
    .reduce((sum, line) => sum + Math.max(0, getLineTotal(line)), 0);

export const getCouponLines = (lines) => lines.filter(isCouponLine);

export const validateCouponForCheckout = (coupon, context) => {
  const result = evaluateCoupon(coupon, context);
  if (result.valid) {
    if (context.submittedDiscount != null && Math.abs(Number(context.submittedDiscount) - result.discount) > 0.004) {
      return "coupon_changed";
    }
    return null;
  }
  return ["no_delivery_fee", "no_eligible_products", "empty_cart", "min_not_met"].includes(result.status)
    ? "coupon_not_applicable" : "coupon_not_available";
};

export const getCouponCartContext = async (prisma, partnerId, storeId, cart) => {
  const lines = asArray(cart).map(sanitizeLine);
  const activeTopDeals = (await loadActiveTopDeals(prisma, partnerId, nowInTZ())).filter(d => !isDirectDiscountSoldOut(d));
  return { eligibleSubtotal: getEligibleCouponSubtotal(lines, { activeTopDeals, storeId }),
    hasProducts: lines.some(line => !isCouponLine(line) && !isBoostLine(line) && !isIncentiveRewardLine(line)) };
};

const buildReturnUrl = (req, status, fallbackPath = "/", extraParams = {}) => {
  const origin = String(req.body.frontendOrigin || process.env.FRONT_BASE_URL || process.env.PUBLIC_FRONTEND_URL || "").replace(/\/$/, "");
  const path = String(req.body.returnPath || fallbackPath || "/");
  const separator = path.includes("?") ? "&" : "?";
  const params = new URLSearchParams({ payment: status });
  Object.entries(extraParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      params.set(key, String(value));
    }
  });
  return `${origin}${path}${separator}${params.toString()}&session_id={CHECKOUT_SESSION_ID}`;
};

const genSaleCode = async (prisma) => {
  let code;
  do {
    code = `WEB-${crypto.randomBytes(16).toString("hex").toUpperCase()}`;
  } while (await prisma.sale.findUnique({ where: { code } }));
  return code;
};

const genCustomerCode = async (prisma) => {
  let code;
  do {
    code = `CUS-${Math.floor(10000 + Math.random() * 90000)}`;
  } while (await prisma.customer.findUnique({ where: { code } }));
  return code;
};

const resolveDeliveryMethod = (value) => {
  const method = String(value || "").trim().toUpperCase();
  if (["PICKUP", "COURIER", "MARKETPLACE", "OTHER"].includes(method)) return method;
  return "PICKUP";
};

export const canStoreFulfillDeliveryMethod = (store, method) => {
  const normalizedMethod = resolveDeliveryMethod(method);
  if (normalizedMethod === "PICKUP") return store?.pickupEnabled !== false;
  if (normalizedMethod === "COURIER") return store?.deliveryEnabled !== false;
  return true;
};

export const computeCheckoutDeliveryFee = (partner, delivery) => {
  if (delivery?.method !== "COURIER") return 0;
  // Compatibility export for internal callers with an already resolved route.
  // The HTTP handler uses validateCheckoutDelivery instead.
  return calculateDeliveryFee(partner, delivery.distanceKm ?? 0);
};

const extractZipCode = (value) => {
  const match = String(value || "").match(/\b(\d{5})\b/);
  return match ? match[1] : null;
};

const isUsableCoordinatePair = (lat, lng) => {
  const safeLat = Number(lat);
  const safeLng = Number(lng);
  return Number.isFinite(safeLat) && Number.isFinite(safeLng) && !(safeLat === 0 && safeLng === 0);
};

export const resolveCheckoutCustomer = async (tx, { country, partnerId, customer, delivery, store }) => {
  const customerId = parsePositiveInt(customer?.id || customer?.customerId);
  const rawName = String(customer?.name || "").trim();
  const email = normalizeEmail(customer?.email);
  const normalizedPhone = storefrontPhone(customer?.phone, country);
  if (customer?.phone && !normalizedPhone) return null;
  const phones = phoneVariants(normalizedPhone, country);
  const address = String(
    customer?.address_1 ||
      customer?.address ||
      delivery?.address ||
      (delivery?.method === "PICKUP" && normalizedPhone ? `(PICKUP) ${normalizedPhone}` : "")
  ).trim();

  if (customerId) {
    const existing = await tx.customer.findFirst({
      where: { id: customerId, partnerId },
    });

    if (!existing || (normalizedPhone && existing.phone && storefrontPhone(existing.phone, country) !== normalizedPhone)) return null;

    const updateData = {
      ...(rawName && !existing.name ? { name: rawName } : {}),
      ...(normalizedPhone && !existing.phone ? { phone: normalizedPhone } : {}),
      ...(email && !existing.email ? { email } : {}),
      ...(address && (!existing.address_1 || /^\(PICKUP\)/i.test(existing.address_1))
        ? {
            address_1: address,
            zipCode: extractZipCode(address) || (delivery?.method === "PICKUP" ? String(store?.zipCode || "").trim() || null : null),
          }
        : {}),
      ...(isUsableCoordinatePair(delivery?.lat, delivery?.lng)
        ? { lat: Number(delivery.lat), lng: Number(delivery.lng) }
        : delivery?.method === "PICKUP" && isUsableCoordinatePair(store?.latitude, store?.longitude)
          ? { lat: Number(store.latitude), lng: Number(store.longitude) }
          : {}),
    };

    return Object.keys(updateData).length
      ? tx.customer.update({ where: { id: existing.id }, data: updateData })
      : existing;
  }

  if (!rawName || !normalizedPhone) return null;

  const existing = await tx.customer.findFirst({
    where: {
      partnerId,
      phone: { in: phones },
    },
  });

  const storeZipCode = String(store?.zipCode || "").trim();
  const zipCode = extractZipCode(address) || (delivery?.method === "PICKUP" ? storeZipCode : null);
  const geo = {
    ...(isUsableCoordinatePair(delivery?.lat, delivery?.lng)
      ? { lat: Number(delivery.lat), lng: Number(delivery.lng) }
      : delivery?.method === "PICKUP" && isUsableCoordinatePair(store?.latitude, store?.longitude)
        ? { lat: Number(store.latitude), lng: Number(store.longitude) }
        : {}),
  };

  if (existing) {
    return tx.customer.update({
      where: { id: existing.id },
      data: {
        name: rawName || existing.name,
        phone: normalizedPhone,
        ...(email ? { email } : {}),
        ...(address ? { address_1: address } : {}),
        ...(zipCode ? { zipCode } : {}),
        ...geo,
      },
    });
  }

  return tx.customer.create({
    data: {
      partnerId,
      code: await genCustomerCode(tx),
      origin: "PHONE",
      name: rawName,
      phone: normalizedPhone,
      email: email || null,
      address_1: address || `(PICKUP) ${normalizedPhone}`,
      zipCode,
      ...geo,
    },
  });
};

export const createCouponRedemptionsForSale = async (tx, sale) => {
  await tx.$queryRawUnsafe("SELECT id FROM Sale WHERE id = ? FOR UPDATE", sale.id);
  const lines = asArray(sale.products);
  const couponLines = lines.filter((line) => isCouponLine(line) && line.couponCode);

  for (const line of couponLines) {
    const existing = await tx.couponRedemption.findFirst({
      where: {
        saleId: sale.id,
        couponCode: line.couponCode,
      },
      select: { id: true },
    });

    if (existing) continue;

    const rows = await tx.$queryRawUnsafe("SELECT * FROM Coupon WHERE partnerId = ? AND code = ? FOR UPDATE", sale.partnerId, line.couponCode);
    const coupon = rows[0];
    if (!coupon) throwCheckoutError("coupon_not_available", 409);
    const reservation = await tx.couponReservation.findUnique({ where: { saleId: sale.id } });
    if (reservation?.status === "RELEASED") throwCheckoutError("coupon_reservation_released", 409);
    if (!coupon.usageUnlimited && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit ?? 1))
      throwCheckoutError("coupon_not_available", 409);

    await tx.couponRedemption.create({
      data: {
        partnerId: sale.partnerId,
        couponId: coupon.id,
        saleId: sale.id,
        customerId: sale.customerId || null,
        storeId: sale.storeId,
        gameId: coupon.gameId || null,
        couponCode: coupon.code,
        acquisition: coupon.acquisition || null,
        channel: coupon.channel || null,
        campaign: coupon.campaign || null,
        kind: coupon.kind,
        variant: coupon.variant,
        percentApplied: coupon.percent || null,
        amountApplied: coupon.amount || null,
        discountValue: String(Math.abs(Number(line.subtotal || line.discount || 0)).toFixed(2)),
      },
    });

    const nextUsedCount = Number(coupon.usedCount || 0) + 1;
    const usageLimit = Number(coupon.usageLimit || 1);
    const usageUnlimited = Boolean(coupon.usageUnlimited);
    await tx.coupon.update({
      where: { id: coupon.id },
      data: {
        usedCount: { increment: 1 },
        usedAt: new Date(),
        status: usageUnlimited ? coupon.status : nextUsedCount >= usageLimit ? "USED" : coupon.status,
      },
    });
    if (reservation) await tx.couponReservation.update({ where: { saleId: sale.id }, data: { status: "CONSUMED" } });
  }
};

export default function checkoutRoutes(prisma) {
  const router = express.Router();
  const queuedTracking = posOutboxEnabled();
  const queueTracking = async (tx, sale) => {
    if (queuedTracking) await enqueuePosEffect(tx, "ORDER_TRACKING", { saleId: sale.id }, `order-tracking:${sale.id}`);
  };
  // Deployments without an outbox worker retain post-commit delivery.
  const notifyAfterCommit = sale => {
    if (queuedTracking) return;
    void sendOrderPaidTrackingSms(prisma, sale).then(result => {
      if (!result.ok && result.reason !== "sms_service_disabled") {
        console.warn("[checkout.tracking]", sale.id, result.reason || "send_failed");
      }
    }).catch(() => console.error("[checkout.tracking]", sale.id, "send_failed"));
  };

  router.get("/availability/:storeId", async (req, res) => {
    const id = parsePositiveInt(req.params.storeId);
    if (!id) return res.status(400).json({ error: "invalid_store" });
    try {
      const store = await prisma.store.findUnique({ where: { id }, include: { hours: true } });
      if (!store) return res.status(404).json({ error: "store_not_found" });
      res.set("Cache-Control", "no-store");
      const now = new Date();
      return res.json({ ...buildOrderAvailability(store, now), serverTime: now.toISOString(), paymentMethods: getOrderCheckoutPaymentMethods() });
    } catch (error) {
      return res.status(503).json({ error: "availability_unavailable" });
    }
  });

  const recovery = close => async (req, res) => {
    res.set("Cache-Control", "no-store");
    const partnerId = parsePositiveInt(req.body?.partnerId);
    const storeId = parsePositiveInt(req.body?.storeId);
    if (!partnerId || !storeId) return res.status(400).json({ ok: false, error: "invalid_checkout_context" });
    try {
      const result = await resolveCheckout(prisma, { partnerId, storeId, attemptKey: req.body.attemptKey }, close,
        (saleId, sessionId, signal) => {
          if (acceptsRecoveryMeasurement(req)) void paymentSignal(prisma, saleId, sessionId, signal);
          else if (close || req.body.measureRecovery === false || req.get("Sec-GPC") === "1" || req.get("DNT") === "1") {
            void paymentSignal(prisma, saleId, sessionId, "exclude");
          }
        });
      if (result.status === "CASH" && receptionInstalled()) {
        const row = await prisma.orderReception.findUnique({ where: { saleId: result.saleId } });
        result.awaitingAcceptance = row?.state === "WAITING" && !!row.deadline;
      }
      return res.json({ ok: true, partnerId, storeId, ...result });
    } catch (error) {
      return res.status(error.status || 503).json({ ok: false, error: error.status ? error.message : "checkout_status_unavailable" });
    }
  };
  router.post("/session/status", recovery(false));
  router.post("/session/close", recovery(true));

  // One validator for both paths. Resume has no route to create a sale,
  // even when a client hits a server from before the recovery rollout.
  const submitCheckout = resume => async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const storeId = parsePositiveInt(req.body.storeId);
    const rawLines = asArray(req.body.cart);
    const paymentMode = String(req.body.paymentMode || "card").trim().toLowerCase() === "cash" ? "cash" : "card";
    const paymentMethod = String(req.body.paymentMethod || "card").trim().toLowerCase();

    if (!partnerId || !storeId || !rawLines.length || rawLines.length > 100 || rawLines.some(line => !line || !Number.isSafeInteger(Number(line.qty ?? line.quantity ?? 1)) || Number(line.qty ?? line.quantity ?? 1) < 1 || Number(line.qty ?? line.quantity ?? 1) > 100)) {
      return res.status(400).json({ ok: false, error: "bad_checkout_payload" });
    }

    if (paymentMode === "card" && !isStripeCheckoutConfigured()) {
      return res.status(503).json({ ok: false, error: "stripe_not_configured" });
    }
    if (paymentMode === "card" && !getOrderCheckoutPaymentMethods().includes(paymentMethod)) {
      return res.status(400).json({ ok: false, error: "payment_method_not_available" });
    }

    try {
      // Legacy clients can still submit without a key during a rolling release.
      const context = { partnerId, storeId, attemptKey: req.body.attemptKey };
      const keyHash = context.attemptKey !== undefined ? checkoutKeyHash(context) : null;
      const previous = keyHash && await findCheckoutAttempt(prisma, context);
      if ((resume && (!previous || paymentMode !== "card")) || (!resume && (previous || req.body.resume))) {
        throwCheckoutError("checkout_recheck", 409);
      }

      await ensurePartnerCheckoutPolicyColumns(prisma);

      const [partner, store] = await Promise.all([
        prisma.$queryRawUnsafe(
          `SELECT id, name, slug, country, currency, minimumPaymentAmount, deliveryRadiusKm,
                  deliveryPricingMode, deliveryFeeBlockSize, deliveryFeeFixed, deliveryFeeBase,
                  deliveryBaseKm, deliveryExtraPerKm, paymentPolicySettings, priceAdjustmentRules
             FROM Partner
            WHERE id = ?
            LIMIT 1`,
          partnerId
        ).then((rows) => rows?.[0] || null),
        prisma.store.findFirst({
          where: { id: storeId, partnerId, active: true },
          select: {
            id: true,
            storeName: true,
            slug: true,
            address: true,
            city: true,
            zipCode: true,
            latitude: true,
            longitude: true,
            pickupEnabled: true,
            deliveryEnabled: true,
            active: true,
            acceptingOrders: true,
            operationsPaused: true,
            hours: true,
          },
        }),
      ]);

      if (!partner || !store) {
        return res.status(404).json({ ok: false, error: "store_not_found" });
      }

      const currency = String(partner.currency || "EUR").trim().toUpperCase();

      validateOrderSchedule(store, req.body.scheduledFor);

      const paymentPolicySettings = normalizePaymentPolicySettings(partner.paymentPolicySettings);

      const cashAvailable = isPaymentMethodAllowedForStore(paymentPolicySettings, "cash", storeId);
      if (paymentMode === "cash" && !cashAvailable) {
        return res.status(403).json({ ok: false, error: "cash_payment_not_allowed" });
      }

      let lines = (await validateIngredientRemovals(prisma, rawLines, partnerId, storeId)).map(sanitizeLine);
      const incompleteCustomLine = lines.find(
        (line) =>
          isCustomBuildLine(line) &&
          !asArray(line.ingredients).length &&
          !asArray(line.customDetails?.ingredients).length
      );

      if (incompleteCustomLine) {
        return res.status(400).json({
          ok: false,
          error: "custom_build_missing_ingredients",
          line: incompleteCustomLine.name || "Personalizada",
        });
      }

      await ensureDirectDiscountUsageLimitColumn(prisma);
      const activeTopDeals = await loadActiveTopDeals(prisma, partnerId, nowInTZ());
      lines = await validateCheckoutPricing(prisma, lines, { partner, store, activeTopDeals, checkRewards: false });
      const topDealAvailabilityError = validateTopDealAvailability(lines, {
        activeTopDeals,
        storeId,
      });

      if (topDealAvailabilityError) {
        return res.status(409).json({
          ok: false,
          ...topDealAvailabilityError,
        });
      }

      const couponEligibleTopDeals = activeTopDeals.filter((discount) => !isDirectDiscountSoldOut(discount));

      const delivery = req.body.delivery && typeof req.body.delivery === "object" ? req.body.delivery : {};
      const rawDeliveryAddress = delivery.address ? String(delivery.address).trim() : "";
      const rawDeliveryAddressLine2 = delivery.addressLine2 ? String(delivery.addressLine2).trim() : "";
      const requestedDeliveryMethod = resolveDeliveryMethod(delivery.method);
      const sanitizedDelivery = {
        method: requestedDeliveryMethod === "PICKUP" && rawDeliveryAddress ? "COURIER" : requestedDeliveryMethod,
        address: rawDeliveryAddress,
        addressLine2: rawDeliveryAddressLine2,
        lat: Number.isFinite(Number(delivery.lat)) ? Number(delivery.lat) : null,
        lng: Number.isFinite(Number(delivery.lng)) ? Number(delivery.lng) : null,
        distanceKm: null,
      };
      if (!canStoreFulfillDeliveryMethod(store, sanitizedDelivery.method)) {
        return res.status(403).json({ ok: false, error: "delivery_method_not_allowed" });
      }
      const deliveryQuote = await validateCheckoutDelivery(partner, store, {
        ...sanitizedDelivery,
        destinationProof: delivery.destinationProof,
        deliveryFee: delivery.deliveryFee,
        lines,
        manualReviewAccepted: delivery.manualReviewAccepted === true,
      });
      const deliveryFee = deliveryQuote.deliveryFee;
      const shippingBenefitFee = getShippingBenefitFee(lines, partner, deliveryFee);
      let shippingDiscount = 0;
      const quotedDeliveryPolicy = deliveryPolicyFingerprint(partner,store);
      sanitizedDelivery.deliveryFee = deliveryFee;
      sanitizedDelivery.distanceKm = deliveryQuote.distanceKm;
      sanitizedDelivery.distanceSource = deliveryQuote.source;
      sanitizedDelivery.manualReviewRequired = deliveryQuote.manualReviewRequired === true;
      if(sanitizedDelivery.method === "COURIER" && deliveryQuote.source !== "FIXED") {
        sanitizedDelivery.lat = deliveryQuote.coords?.lat ?? null;
        sanitizedDelivery.lng = deliveryQuote.coords?.lng ?? null;
      }
      const fullDeliveryAddress = [sanitizedDelivery.address, sanitizedDelivery.addressLine2]
        .filter(Boolean)
        .join(", ");

      const couponLines = getCouponLines(lines);
      if (couponLines.length > 1) {
        return res.status(409).json({ ok: false, error: "coupon_not_stackable" });
      }

      const couponLine = couponLines[0] || null;
      const eligibleSubtotal = getEligibleCouponSubtotal(lines, { activeTopDeals: couponEligibleTopDeals, storeId });

      if (couponLine && !couponLine.couponCode) {
        return res.status(409).json({ ok: false, error: "coupon_not_available" });
      }

      if (couponLine?.couponCode) {
        const coupon = await prisma.coupon.findFirst({
          where: {
            partnerId,
            code: couponLine.couponCode,
            status: "ACTIVE",
          },
        });

        if (!coupon) {
          return res.status(409).json({ ok: false, error: "coupon_not_available" });
        }

        if (!coupon.usageUnlimited) await reconcileCouponReservations(prisma, coupon.id, retrieveCheckoutSession);

        const couponCheckoutError = validateCouponForCheckout(coupon, {
          eligibleSubtotal,
          deliveryFee: shippingBenefitFee,
          submittedDiscount: Math.abs(getLineTotal(couponLine)),
          store,
          reference: new Date(),
        });
        if (couponCheckoutError) {
          return res.status(409).json({ ok: false, error: couponCheckoutError });
        }

        const expectedDiscount = calculateCouponDiscount(coupon, eligibleSubtotal, { deliveryFee: shippingBenefitFee });
        shippingDiscount = isDeliveryFreeCoupon(coupon) ? expectedDiscount : 0;
        if (expectedDiscount <= 0) {
          return res.status(409).json({ ok: false, error: "coupon_not_applicable" });
        }

        lines = lines.map((line) =>
          isCouponLine(line)
            ? {
                ...line,
                couponId: coupon.id,
                couponCode: coupon.code,
                coupon,
                name: `Cupon ${coupon.code}`,
                subtotal: -expectedDiscount,
                price: -expectedDiscount,
                discount: expectedDiscount,
              }
            : line
        );
      }

      const totalProducts = roundMoney(
        lines
          .filter((line) => !isCouponLine(line))
          .reduce((sum, line) => sum + Math.max(0, getLineTotal(line)), 0)
      );
      const discounts = roundMoney(
        lines
          .filter(isCouponLine)
          .reduce((sum, line) => sum + Math.abs(getLineTotal(line)), 0)
      );

      const total = roundMoney(Math.max(0, totalProducts + deliveryFee - discounts));
      const amountCents = toCents(total);
      const minimumPaymentAmount = Math.max(0, Number(partner.minimumPaymentAmount || 0));

      const orderMinimum = getOrderMinimum(lines, sanitizedDelivery.method, minimumPaymentAmount, shippingDiscount);
      if (!orderMinimum.met) {
        return res.status(400).json({
          ok: false,
          error: "minimum_payment_not_met",
          ...orderMinimum,
          canSwitchToPickup: sanitizedDelivery.method === "COURIER" && store.pickupEnabled !== false,
          total,
        });
      }

      if (amountCents < 50) {
        return res.status(400).json({ ok: false, error: "amount_too_low" });
      }

      const scheduledFor = req.body.scheduledFor ? new Date(req.body.scheduledFor) : null;
      const customerInput = req.body.customer && typeof req.body.customer === "object" ? req.body.customer : {};
      const sale = await prisma.$transaction(async (tx) => {
        await validateCheckoutAvailability(tx, lines, partnerId, storeId);
        const lockedCoupon = couponLine?.couponCode ? await lockCheckoutCoupon(tx, {
          partnerId, code: couponLine.couponCode, eligibleSubtotal, deliveryFee: shippingBenefitFee, store,
          resumingSaleId: previous?.saleId,
        }) : null;
        if (lockedCoupon && Math.abs(lockedCoupon.evaluation.discount - discounts) > 0.004)
          throwCheckoutError("coupon_changed", 409);
        // Serialize the last availability check and order creation with changes from the POS.
        // Confirmations of already issued Stripe sessions use the separate confirmation path.
        await tx.$queryRawUnsafe("SELECT id FROM Store WHERE id = ? FOR UPDATE", storeId);
        const currentStore = await tx.store.findUnique({ where: { id: storeId }, include: { hours: true } });
        validateOrderSchedule(currentStore, req.body.scheduledFor);
        const topDealQuantities = getDirectDiscountCartQuantities(lines);
        const topDealIds = [...topDealQuantities.keys()];

        if (topDealIds.length) {
          const placeholders = topDealIds.map(() => "?").join(",");
          await tx.$queryRawUnsafe(
            `SELECT id FROM \`DirectDiscount\` WHERE partnerId = ? AND id IN (${placeholders}) FOR UPDATE`,
            partnerId,
            ...topDealIds
          );
          const lockedActiveTopDeals = await loadActiveTopDeals(tx, partnerId, nowInTZ());
          const lockedTopDealAvailabilityError = validateTopDealAvailability(lines, {
            activeTopDeals: lockedActiveTopDeals,
            storeId,
          });

          if (lockedTopDealAvailabilityError) {
            throwCheckoutError(
              lockedTopDealAvailabilityError.error,
              409,
              lockedTopDealAvailabilityError
            );
          }
        }

        // Re-read the authoritative quote inside the sale transaction. Offer edits
        // cannot race this check; no customer, order or payment is created first.
        for (const [table, field] of [["Promo", "promoId"], ["Incentive", "incentiveId"]]) {
          const ids = [...new Set(lines.map(line => line[field]).filter(Boolean))].sort((a,b) => a-b);
          if (ids.length) await tx.$queryRawUnsafe(
            `SELECT id FROM ${table} WHERE partnerId = ? AND id IN (${ids.map(() => "?").join(",")}) ORDER BY id FOR UPDATE`, partnerId, ...ids);
        }
        const currentPartner = (await tx.$queryRawUnsafe(
          `SELECT id, priceAdjustmentRules, country, deliveryPricingMode, deliveryRadiusKm,
            minimumPaymentAmount, deliveryFeeBlockSize, deliveryFeeFixed, deliveryFeeBase, deliveryBaseKm, deliveryExtraPerKm FROM Partner WHERE id = ?`, partnerId))[0];
        if(!canStoreFulfillDeliveryMethod(currentStore,sanitizedDelivery.method)) throwCheckoutError("delivery_method_not_allowed",409);
        if(sanitizedDelivery.method === "COURIER" && deliveryPolicyFingerprint(currentPartner,currentStore)!==quotedDeliveryPolicy)
          throwCheckoutError("delivery_policy_changed",409);
        const finalTopDeals = await loadActiveTopDeals(tx, partnerId, nowInTZ());
        lines = await validateCheckoutPricing(tx, lines, {
          partner: currentPartner, store: currentStore,
          activeTopDeals: finalTopDeals,
        });
        if(couponLine && Math.abs(getEligibleCouponSubtotal(lines, {activeTopDeals:finalTopDeals.filter(discount=>!isDirectDiscountSoldOut(discount)),storeId}) - eligibleSubtotal)>0.004)
          throwCheckoutError("coupon_changed",409);

        const finalMinimum = getOrderMinimum(lines, sanitizedDelivery.method, currentPartner.minimumPaymentAmount, shippingDiscount);
        if (!finalMinimum.met) throwCheckoutError("minimum_payment_not_met", 400, finalMinimum);
        if (Math.abs(getShippingBenefitFee(lines, currentPartner, deliveryFee) - shippingBenefitFee) > 0.004)
          throwCheckoutError("delivery_policy_changed", 409);
        if (sanitizedDelivery.method === "COURIER" && currentPartner.deliveryPricingMode !== "VARIABLE" &&
            getDeliveryBlocks(lines, currentPartner.deliveryFeeBlockSize).totalBlocks !== deliveryQuote.deliveryBlocks)
          throwCheckoutError("delivery_policy_changed", 409);

        assertQrCouponCustomer(lockedCoupon?.coupon, customerInput);
        const quoteHash = keyHash && checkoutQuoteHash({
          lines, delivery: sanitizedDelivery, scheduledFor, currency, amountCents, paymentMethod,
          phone: storefrontPhone(customerInput.phone, currentPartner.country),
        });
        // Do not touch the customer, allocate a coupon or create another sale on resume.
        if (previous) return { quoteHash };
        const customer = await resolveCheckoutCustomer(tx, {
          country: currentPartner.country,
          partnerId,
          customer: customerInput,
          delivery: {
            ...sanitizedDelivery,
            address: fullDeliveryAddress || sanitizedDelivery.address,
          },
          store,
        });

        if (!customer) {
          const error = new Error("customer_profile_required");
          error.status = 400;
          throw error;
        }

        assertQrCouponCustomer(lockedCoupon?.coupon, customer);
        const checkoutEmail = normalizeEmail(customer.email || customerInput.email);

        const createdSale = await tx.sale.create({
          data: {
            code: await genSaleCode(tx),
            partnerId,
            storeId,
            customerId: customer.id,
            type: "WEB_ORDER",
            delivery: sanitizedDelivery.method,
            customerData: {
              source: "storefront",
              locale: ["en", "it", "fr", "pt"].includes(req.body.locale) ? req.body.locale : "es",
              ...(paymentMode === "cash" ? await ticketSnapshot(tx, partnerId, customer.id) : {}),
              name: customer.name || String(customerInput.name || "").trim(),
              phone: storefrontPhone(customerInput.phone || customer.phone, currentPartner.country),
              email: checkoutEmail || null,
              address_1: fullDeliveryAddress || sanitizedDelivery.address || customer.address_1 || "",
              zipCode: customer.zipCode || extractZipCode(sanitizedDelivery.address),
              customerId: customer.id,
              customerCode: customer.code,
              delivery: sanitizedDelivery,
              paymentMode,
              ...(paymentMode === "card" ? { paymentMethod } : {}),
              paymentStatus: paymentMode === "cash" ? "cash_pending" : "awaiting_card_payment",
              scheduledFor: scheduledFor && !Number.isNaN(scheduledFor.getTime()) ? scheduledFor.toISOString() : null,
            },
            products: lines,
            extras: [],
            totalProducts,
            discounts,
            total,
            status: paymentMode === "cash" ? "PAID" : "AWAITING_PAYMENT",
            channel: "WEB",
            currency,
            address_1: fullDeliveryAddress || sanitizedDelivery.address || customer.address_1 || null,
            lat: sanitizedDelivery.lat,
            lng: sanitizedDelivery.lng,
            incentiveId: lines.find((line) => line.incentiveId)?.incentiveId || null,
            incentiveAmount: Math.abs(lines.find(isIncentiveRewardLine)?.subtotal || 0) || 0,
            boostActive: lines.some((line) => line.source === "queue_boost"),
            boostTargetPosition: lines.find((line) => line.source === "queue_boost")?.boost?.targetPosition || null,
            boostOriginalPosition: lines.find((line) => line.source === "queue_boost")?.boost?.currentPosition || null,
            boostQueueCredit: lines.find((line) => line.source === "queue_boost")?.boost?.positionsToJump || 0,
            boostAmount: lines.find((line) => line.source === "queue_boost")?.subtotal
              ? String(Math.abs(Number(lines.find((line) => line.source === "queue_boost").subtotal)).toFixed(2))
              : null,
            boostMeta: lines.find((line) => line.source === "queue_boost")?.boost || null,
          },
        });

        if (keyHash) {
          // A uniqueness conflict rolls back the entire transaction, including cash.
          await tx.checkoutAttempt.create({ data: { keyHash, quoteHash, saleId: createdSale.id } });
        }
        await reserveCouponForSale(tx, lockedCoupon?.coupon, createdSale);
        if (paymentMode === "cash") {
          await createCouponRedemptionsForSale(tx, createdSale);
          createdSale.awaitingAcceptance = await beginReception(tx, createdSale);
          await queueTracking(tx, createdSale);
        }

        return createdSale;
      }, { isolationLevel: "ReadCommitted", maxWait: 10000, timeout: 20000 });

      if (previous) {
        const session = await resumeCheckout(previous, sale.quoteHash);
        void paymentSignal(prisma, previous.saleId, session.sessionId, acceptsRecoveryMeasurement(req) ? "resume" : "exclude");
        return res.json(session);
      }
      if (keyHash && acceptsRecoveryMeasurement(req)) void registerAttempt(prisma, sale, context);
      void linkAttempt(prisma, req.body.funnel, sale, paymentMode);
      if (paymentMode === "cash") {
        notifyAfterCommit(sale);
        return res.json({
          ok: true,
          ...confirmedTracking(sale),
          ...(sale.awaitingAcceptance && { awaitingAcceptance: true }),
          customerId: sale.customerId,
          paymentMode,
          paymentStatus: "cash_pending",
          total,
          currency,
        });
      }

      const sessionOptions = {
        cashAvailable,
        locale: req.body.locale,
        sale,
        partner,
        store,
        paymentMethod,
        amountCents,
        currency,
        successUrl: buildReturnUrl(req, "success", `/${partner.slug}/${store.slug}`, {
          order_code: sale.code,
        }),
        cancelUrl: buildReturnUrl(req, "cancel", `/${partner.slug}/${store.slug}`),
      };
      let session;
      try {
        try {
          session = await createOrderCheckoutSession(sessionOptions);
        } catch (error) {
          // Retry an uncertain transport/server outcome with the same idempotency key.
          if (error.statusCode >= 400 && error.statusCode < 500) throw error;
          session = await createOrderCheckoutSession(sessionOptions);
        }
      } catch (error) {
        if (error.statusCode >= 400 && error.statusCode < 500 && ![408, 409, 429].includes(error.statusCode)) {
          if (keyHash) await prisma.checkoutAttempt.update({ where: { keyHash }, data: { failed: true } });
          void noteOutcome(prisma, sale.id, "failed");
          await prisma.couponReservation.updateMany({ where: { saleId: sale.id, status: "RESERVED" }, data: { status: "RELEASED" } });
        }
        // An ambiguous outcome must keep its reservation: Stripe may still accept payment.
        console.error("[checkout.session-reservation]", { saleId: sale.id, requiresReconciliation: !error.statusCode || error.statusCode >= 500 });
        throw error;
      }

      // Persist the reference before secondary work, including when a URL was omitted.
      if (session?.id) {
        await prisma.sale.update({
          where: { id: sale.id },
          data: {
            stripeCheckoutSessionId: session.id,
            stripePaymentIntentId: session.payment_intent || null,
          },
        });
        await prisma.couponReservation.updateMany({
          where: { saleId: sale.id, status: "RESERVED" }, data: { stripeSessionId: session.id },
        });
      }
      if (!session?.id || !session.url) {
        return res.status(502).json({ ok: false, error: "stripe_session_url_missing" });
      }

      return res.json({
        ok: true,
        saleId: sale.id,
        customerId: sale.customerId,
        orderCode: sale.code,
        sessionId: session.id,
        url: session.url,
        paymentMode,
        total,
        currency,
      });
    } catch (error) {
      if (error?.code === "P2002" && req.body.attemptKey) {
        return res.status(409).json({ ok: false, error: "checkout_recheck" });
      }
      // Keep operational reasons separate from addresses, coordinates and quotes.
      if (error?.status === 409 && error.message?.startsWith("delivery_")) {
        console.warn("[checkout.session] delivery check", {
          partnerId, storeId, error: error.message, reason: error.details?.deliveryReason,
        });
      } else {
        console.error("[checkout.session] error:", error);
      }
      if (error?.status === 400 && error?.message === "customer_profile_required") {
        return res.status(400).json({ ok: false, error: "customer_profile_required" });
      }
      if (error?.status) {
        return res.status(error.status).json({
          ok: false,
          error: error.message,
          ...(error.availability ? { availability: error.availability } : {}),
          ...(error.details || {}),
        });
      }
      if (isPrismaConnectivityError(error)) {
        return res.status(503).json({ ok: false, error: "database_unavailable" });
      }
      return res.status(500).json({ ok: false, error: "checkout_failed" });
    }
  };
  router.post("/session", submitCheckout(false));
  router.post("/session/resume", submitCheckout(true));

  const markPaidFromStripeSession = async (session, expectedContext = null) => {
    const metadata = session.metadata || {};
    const stripeEmail = normalizeEmail(
      session.customer_details?.email || session.customer_email
    );

    if (metadata.purpose !== "order_checkout") {
      const error = new Error("not_order_checkout");
      error.status = 400;
      throw error;
    }

    if (session.payment_status !== "paid") {
      const error = new Error("payment_not_paid");
      error.status = 409;
      throw error;
    }

    const saleId = parsePositiveInt(metadata.saleId);
    if (!saleId) {
      const error = new Error("bad_order_metadata");
      error.status = 400;
      throw error;
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe("SELECT id FROM Sale WHERE id = ? FOR UPDATE", saleId);
      const sale = await tx.sale.findUnique({ where: { id: saleId } });
      if (!sale) {
        const error = new Error("sale_not_found");
        error.status = 404;
        throw error;
      }

      if (expectedContext && (sale.partnerId !== expectedContext.partnerId || sale.storeId !== expectedContext.storeId)) {
        throwCheckoutError("payment_context_mismatch", 409);
      }
      if (sale.stripeCheckoutSessionId && sale.stripeCheckoutSessionId !== session.id) throwCheckoutError("payment_session_mismatch", 409);
      if (sale.status === "PAID" || sale.status === "CANCELED") {
        return { sale, shouldNotify: false };
      }

      const existingCustomerData =
        sale.customerData && typeof sale.customerData === "object" && !Array.isArray(sale.customerData)
          ? sale.customerData
          : {};
      const customerData = {
        ...existingCustomerData,
        paymentMode: "card",
        paymentStatus: "card_paid",
        ...(stripeEmail && !normalizeEmail(existingCustomerData.email) ? { email: stripeEmail } : {}),
      };

      // Serialize confirmation with the POS flag. A pre-existing Stripe session can
      // complete during a pause. Keep the first confirmation independent of analytics.
      await tx.$queryRawUnsafe("SELECT id FROM Store WHERE id = ? FOR UPDATE", sale.storeId);
      Object.assign(customerData, await ticketSnapshot(tx, sale.partnerId, sale.customerId));
      const [{ confirmedAt }] = await tx.$queryRawUnsafe("SELECT CURRENT_TIMESTAMP(3) AS confirmedAt");
      const paidSale = await tx.sale.update({
        where: { id: sale.id },
        data: {
          status: "PAID",
          stripeConfirmedAt: sale.stripeConfirmedAt || confirmedAt,
          stripeCheckoutSessionId: session.id || sale.stripeCheckoutSessionId,
          stripePaymentIntentId: session.payment_intent || sale.stripePaymentIntentId,
          customerData,
          ...(sale.boostActive && !sale.boostPaidAt ? { boostPaidAt: new Date() } : {}),
        },
      });

      if (stripeEmail && sale.customerId) {
        await tx.customer.updateMany({
          where: {
            id: sale.customerId,
            OR: [{ email: null }, { email: "" }],
          },
          data: { email: stripeEmail },
        });
      }

      await createCouponRedemptionsForSale(tx, paidSale);
      await beginReception(tx, paidSale);
      await queueTracking(tx, paidSale);
      return { sale: paidSale, shouldNotify: true };
    }, { isolationLevel: "ReadCommitted" });

    if (result.shouldNotify) {
      void paymentSignal(prisma, result.sale.id, session.id, "paid");
      notifyAfterCommit(result.sale);
    }

    return result;
  };

  const markBoostPaidFromStripeSession = async (session) => {
    const metadata = session.metadata || {};

    if (metadata.purpose !== "boost_checkout") {
      const error = new Error("not_boost_checkout");
      error.status = 400;
      throw error;
    }

    if (session.payment_status && session.payment_status !== "paid") {
      const error = new Error("payment_not_paid");
      error.status = 409;
      throw error;
    }

    const saleId = parsePositiveInt(metadata.saleId);
    if (!saleId) {
      const error = new Error("bad_boost_metadata");
      error.status = 400;
      throw error;
    }

    return prisma.$transaction(async (tx) => {
      await tx.$queryRawUnsafe("SELECT id FROM Sale WHERE id = ? FOR UPDATE", saleId);
      const sale = await tx.sale.findUnique({ where: { id: saleId } });
      if (!sale) {
        const error = new Error("sale_not_found");
        error.status = 404;
        throw error;
      }

      // A paid Boost can finish after the POS rejected the order.
      if (sale.status === "CANCELED") {
        if (receptionInstalled() && await tx.orderReception.findUnique({ where: { saleId } })) {
          await queueRefund(tx, saleId, "BOOST", session.id);
        }
        return { sale, canceled: true, alreadyApplied: true };
      }
      if (sale.processed) {
        const error = new Error("order_already_ready");
        error.status = 409;
        throw error;
      }

      if (sale.boostActive && sale.boostPaidAt) {
        return { sale, alreadyApplied: true };
      }

      const targetPosition = parsePositiveInt(metadata.targetPosition) || 1;
      const currentPosition = parsePositiveInt(metadata.currentPosition) || null;
      const positionsToJump = parsePositiveInt(metadata.positionsToJump) || 0;
      const amountCents = parsePositiveInt(metadata.amountCents) || 0;
      const amount = roundMoney(amountCents / 100);

      const updated = await tx.sale.update({
        where: { id: sale.id },
        data: {
          boostActive: true,
          boostTargetPosition: targetPosition,
          boostOriginalPosition: sale.boostOriginalPosition || currentPosition,
          boostQueueCredit: positionsToJump,
          boostAmount: amount ? String(amount.toFixed(2)) : sale.boostAmount,
          boostPaidAt: new Date(),
          boostMeta: {
            ...(sale.boostMeta && typeof sale.boostMeta === "object" ? sale.boostMeta : {}),
            source: "tracking",
            paymentMode: "stripe_boost_checkout",
            stripeCheckoutSessionId: session.id || null,
            stripePaymentIntentId: session.payment_intent || null,
            quotedAt: new Date().toISOString(),
            unitPrice: Number(metadata.unitPrice || 0),
            voltaSharePercent: Number(metadata.voltaSharePercent || 0),
            partnerSharePercent: Number(metadata.partnerSharePercent || 0),
            previousTargetPosition: sale.boostTargetPosition || null,
          },
        },
      });

      return { sale: updated, alreadyApplied: false };
    });
  };

  const sendBoostPurchasedNotification = async (sale) => {
    const boostedSale = await prisma.sale.findUnique({
      where: { id: sale.id },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        store: {
          select: {
            id: true,
            partnerId: true,
            storeName: true,
            partner: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!boostedSale) {
      return { ok: false, skipped: true, reason: "sale_not_found" };
    }

    if (boostedSale.partnerId) {
      const partnerRows = await prisma.$queryRawUnsafe(
        "SELECT trackingNotificationSettings FROM Partner WHERE id = ?",
        boostedSale.partnerId
      );
      boostedSale.store.partner = {
        ...(boostedSale.store.partner || {}),
        trackingNotificationSettings:
          partnerRows?.[0]?.trackingNotificationSettings || null,
      };
    }

    return sendBoostPurchasedTrackingSms(prisma, { sale: boostedSale });
  };

  router.post("/session/confirm", async (req, res) => {
    const sessionId = String(req.body?.sessionId || req.body?.session_id || "").trim();
    const hasContext = req.body?.partnerId !== undefined || req.body?.storeId !== undefined;
    const expectedContext = hasContext ? {
      partnerId: parsePositiveInt(req.body.partnerId), storeId: parsePositiveInt(req.body.storeId),
    } : null;

    if (!sessionId) {
      return res.status(400).json({ ok: false, error: "stripe_session_id_required" });
    }
    if (expectedContext && (!expectedContext.partnerId || !expectedContext.storeId)) {
      return res.status(400).json({ ok: false, error: "invalid_checkout_context" });
    }

    try {
      const session = await retrieveCheckoutSession(sessionId);
      if (session.metadata?.purpose === "boost_checkout") {
        if (expectedContext) throwCheckoutError("not_order_checkout", 400);
        const result = await markBoostPaidFromStripeSession(session);

        if (!result.alreadyApplied) {
          sendBoostPurchasedNotification(result.sale)
            .then((sms) => {
              if (!sms.ok) console.warn("[checkout.boost-purchased-sms]", sms);
            })
            .catch((error) => console.error("[checkout.boost-purchased-sms] error:", error));
        }

        return res.json({
          ok: true,
          status: result.canceled ? "CANCELED" : "BOOST_PAID",
          saleId: result.sale.id,
          orderCode: result.sale.code,
          alreadyApplied: result.alreadyApplied,
        });
      }

      // Older redirects only carry the Stripe reference. A confirmed expiry
      // lets these clients return to the cart without granting a resume URL.
      if (expectedContext && session.id === sessionId && session.status === "expired" &&
          session.payment_status === "unpaid" && session.metadata?.purpose === "order_checkout") {
        const sale = await prisma.sale.findUnique({ where: { stripeCheckoutSessionId: sessionId } });
        if (!sale || sale.status !== "AWAITING_PAYMENT" || sale.id !== Number(session.metadata.saleId) ||
            sale.partnerId !== expectedContext.partnerId || sale.storeId !== expectedContext.storeId) {
          throwCheckoutError("payment_context_mismatch", 409);
        }
        return res.json({ ok: true, status: "EXPIRED", ...expectedContext });
      }
      const result = await markPaidFromStripeSession(session, expectedContext);
      const reception = receptionInstalled() && await prisma.orderReception.findUnique({ where: { saleId: result.sale.id } });

      return res.json({
        ok: true,
        status: result.sale.status,
        ...(reception?.state === "WAITING" && reception.deadline && { awaitingAcceptance: true }),
        partnerId: result.sale.partnerId,
        storeId: result.sale.storeId,
        ...(result.sale.status === "CANCELED" ? { orderCode: result.sale.code } : confirmedTracking(result.sale)),
        notified: result.shouldNotify,
        repeatReceipt: signPublicAction("repeat", result.sale.id, new Date(result.sale.createdAt).getTime() + 365 * 86400000),
      });
    } catch (error) {
      console.error("[checkout.session.confirm] error:", error);
      return res.status(error.status || 500).json({
        ok: false,
        error: error.message || "confirm_failed",
      });
    }
  });

  router.post("/stripe/webhook", async (req, res) => {
    let event;

    try {
      const payload = req.rawBody || JSON.stringify(req.body || {});
      event = constructStripeWebhookEvent(payload, req.get("stripe-signature"));
    } catch (error) {
      console.error("[checkout.stripe-webhook] signature error:", error.message);
      return res.status(400).json({ ok: false, error: "bad_stripe_signature" });
    }

    if (receptionInstalled() && ["refund.updated", "refund.failed"].includes(event.type)) {
      try {
        await reconcileRefundEvent(prisma, event.data?.object);
        return res.json({ ok: true });
      } catch { return res.status(500).json({ error: "refund_reconciliation_failed" }); }
    }
    if (!["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type)) {
      return res.json({ ok: true, ignored: true });
    }

    const session = event.data?.object || {};

    try {
      if (["checkout.session.expired", "checkout.session.async_payment_failed"].includes(event.type)) {
        await releaseCouponReservation(prisma, session);
        if (session.metadata?.purpose === "order_checkout" && session.id) {
          const outcome = event.type === "checkout.session.expired" ? "expired" : "failed";
          void paymentSignal(prisma, Number(session.metadata.saleId), session.id, outcome);
          void noteOutcome(prisma, Number(session.metadata.saleId), outcome, {
            sale: { stripeCheckoutSessionId: session.id },
          });
        }
        return res.json({ ok: true });
      }
      if (session.metadata?.purpose === "boost_checkout") {
        const result = await markBoostPaidFromStripeSession(session);

        if (!result.alreadyApplied) {
          sendBoostPurchasedNotification(result.sale)
            .then((sms) => {
              if (!sms.ok) console.warn("[checkout.boost-purchased-sms]", sms);
            })
            .catch((error) => console.error("[checkout.boost-purchased-sms] error:", error));
        }

        return res.json({
          ok: true,
          status: "boost_paid",
          saleId: result.sale.id,
          orderCode: result.sale.code,
        });
      }

      const result = await markPaidFromStripeSession(session);

      return res.json({
        ok: true,
        status: result.sale.status === "CANCELED" ? "canceled" : "order_paid",
        saleId: result.sale.id,
        orderCode: result.sale.code,
      });
    } catch (error) {
      if (["not_order_checkout", "not_boost_checkout", "payment_not_paid"].includes(error.message)) {
        return res.json({ ok: true, ignored: true, status: error.message });
      }
      console.error("[checkout.stripe-webhook] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  return router;
}
