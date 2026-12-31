import { customerPhoneForPartner, customerWriteOptions, findBeforeCreate, findPhone } from "../services/customerPhone.js";
import express from "express";
import axios from "axios";
import {
  createCustomerSegmentCounts,
  CUSTOMER_SEGMENTS,
  DEFAULT_CUSTOMER_SEGMENT,
  normalizeCustomerSegment,
  VIP_CUSTOMER_SEGMENT,
} from "../services/customerSegments.js";

const COLD_DAYS_THRESHOLD = 15;
const postalGeocodeCache = new Map();

const getGoogleGeocodingKey = () => process.env.GOOGLE_GEOCODING_KEY;

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const validEmailField = value => !String(value ?? "").trim() ||
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());

const createWhereByPartner = (partnerId, extra = {}) => ({
  partnerId,
  ...extra,
});

const extractZipCode = (value) => {
  const match = String(value || "").match(/\b(\d{5})\b/);
  return match ? match[1] : null;
};

const resolveCustomerZipCode = (address, explicitZip) => {
  const directZip = String(explicitZip || "").trim();
  if (directZip) return directZip;
  return extractZipCode(address);
};

const toCoordinate = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const hasUsableCoordinates = (lat, lng) => {
  const safeLat = toCoordinate(lat);
  const safeLng = toCoordinate(lng);
  return safeLat != null && safeLng != null && !(safeLat === 0 && safeLng === 0);
};

const getCoordinates = (source) => {
  const lat = toCoordinate(source?.lat ?? source?.latitude);
  const lng = toCoordinate(source?.lng ?? source?.longitude);
  return hasUsableCoordinates(lat, lng) ? { lat, lng } : {};
};

const normalizeCountryCode = (value) => {
  const normalized = String(value || "ES").trim().toUpperCase();
  if (!normalized || normalized === "ESPAÑA" || normalized === "ESPANA" || normalized === "SPAIN") {
    return "ES";
  }
  return normalized.length === 2 ? normalized : "ES";
};

const geocodePostalCode = async (zipCode, country = "ES") => {
  const normalizedZip = String(zipCode || "").trim();
  const googleKey = getGoogleGeocodingKey();
  if (!googleKey || !normalizedZip) return {};

  const countryCode = normalizeCountryCode(country);
  const cacheKey = `${countryCode}:${normalizedZip}`;
  if (postalGeocodeCache.has(cacheKey)) return postalGeocodeCache.get(cacheKey);

  try {
    const response = await axios.get("https://maps.googleapis.com/maps/api/geocode/json", {
      params: {
        address: `${normalizedZip}, ${countryCode}`,
        components: `postal_code:${normalizedZip}|country:${countryCode}`,
        key: googleKey,
      },
    });

    const location = response.data?.results?.[0]?.geometry?.location;
    const coords = hasUsableCoordinates(location?.lat, location?.lng)
      ? { lat: Number(location.lat), lng: Number(location.lng) }
      : {};

    postalGeocodeCache.set(cacheKey, coords);
    return coords;
  } catch (error) {
    console.warn("[customers.territory] postal geocode failed:", normalizedZip, error?.message || error);
    postalGeocodeCache.set(cacheKey, {});
    return {};
  }
};

const readObject = (value) =>
  value && typeof value === "object" && !Array.isArray(value) ? value : {};

const resolveCouponMetaZipCode = (coupon) => {
  const meta = readObject(coupon?.meta);
  return resolveCustomerZipCode(
    "",
    meta.claimedFromZipCode || meta.targetCustomerZipCode || meta.zipCode
  );
};

const findTerritoryStore = (stores = [], zipCode) => {
  const normalizedZip = String(zipCode || "").trim();
  const area = postalAreaKey(normalizedZip);

  if (!normalizedZip && !area) return null;

  return (
    stores.find((store) => String(store?.zipCode || "").trim() === normalizedZip) ||
    stores.find((store) => area && postalAreaKey(store?.zipCode) === area) ||
    null
  );
};

const buildTerritory = ({ zipCode, source, storeId = null, coordinateSource = null }) => ({
  zipCode,
  source,
  storeId,
  ...getCoordinates(coordinateSource),
});

const resolveCustomerTerritory = (customer, stores = []) => {
  const explicitZip = String(customer?.zipCode || "").trim();
  if (explicitZip) {
    return buildTerritory({
      zipCode: explicitZip,
      source: "customer",
      coordinateSource: hasUsableCoordinates(customer?.lat, customer?.lng)
        ? customer
        : findTerritoryStore(stores, explicitZip),
    });
  }

  const addressZip = extractZipCode(customer?.address_1);
  if (addressZip) {
    return buildTerritory({
      zipCode: addressZip,
      source: "address",
      coordinateSource: hasUsableCoordinates(customer?.lat, customer?.lng)
        ? customer
        : findTerritoryStore(stores, addressZip),
    });
  }

  const latestSale = customer?.sales?.[0] || null;
  if (latestSale) {
    const saleAddressZip = extractZipCode(latestSale.address_1);
    if (saleAddressZip) {
      return buildTerritory({
        zipCode: saleAddressZip,
        source: "last_sale_address",
        storeId: latestSale.storeId || null,
        coordinateSource: hasUsableCoordinates(latestSale.lat, latestSale.lng)
          ? latestSale
          : latestSale.store || findTerritoryStore(stores, saleAddressZip),
      });
    }

    const saleStoreZip = String(latestSale.store?.zipCode || "").trim();
    if (saleStoreZip) {
      return buildTerritory({
        zipCode: saleStoreZip,
        source: "last_sale_store",
        storeId: latestSale.storeId || latestSale.store?.id || null,
        coordinateSource: latestSale.store || findTerritoryStore(stores, saleStoreZip),
      });
    }
  }

  const latestRedemption = customer?.redemptions?.[0] || null;
  if (latestRedemption) {
    const redemptionStoreZip = String(latestRedemption.store?.zipCode || "").trim();
    if (redemptionStoreZip) {
      return buildTerritory({
        zipCode: redemptionStoreZip,
        source: "last_coupon_store",
        storeId: latestRedemption.storeId || latestRedemption.store?.id || null,
        coordinateSource: latestRedemption.store || findTerritoryStore(stores, redemptionStoreZip),
      });
    }

    const redemptionCouponZip = resolveCouponMetaZipCode(latestRedemption.coupon);
    if (redemptionCouponZip) {
      return buildTerritory({
        zipCode: redemptionCouponZip,
        source: "last_coupon",
        storeId: latestRedemption.storeId || null,
        coordinateSource: findTerritoryStore(stores, redemptionCouponZip),
      });
    }
  }

  const assignedCouponZip = resolveCouponMetaZipCode(customer?.assignedCoupons?.[0]);
  if (assignedCouponZip) {
    return buildTerritory({
      zipCode: assignedCouponZip,
      source: "assigned_coupon",
      coordinateSource: findTerritoryStore(stores, assignedCouponZip),
    });
  }

  return { zipCode: null, source: null };
};

const serializeCustomerWithTerritory = (customer, stores = [], summaryOptions = {}) => {
  const territory = resolveCustomerTerritory(customer, stores);
  const { sales, redemptions, assignedCoupons, ...rest } = customer;
  const summary = summarizeCustomerSales(sales || [], new Date(), summaryOptions);
  const topProducts = summarizeCustomerProducts(sales || [], summaryOptions.pizzaMetaById);

  return {
    ...rest,
    orderCount: summary.orderCount,
    averageTicket: summary.averageTicket,
    lastTicket: summary.lastTicket,
    lifetimeValue: summary.lifetimeValue,
    lastOrderAt: summary.lastOrderAt,
    storeAverageTicket: summary.storeAverageTicket,
    isAboveStoreAverage: summary.isAboveStoreAverage,
    daysOff: summary.daysOff ?? rest.daysOff,
    trend: summary.trend,
    segment: summary.segment,
    topProducts,
    favoriteProduct: topProducts[0] || null,
    zipCode: rest.zipCode || territory.zipCode,
    lat: hasUsableCoordinates(rest.lat, rest.lng) ? rest.lat : territory.lat ?? rest.lat,
    lng: hasUsableCoordinates(rest.lat, rest.lng) ? rest.lng : territory.lng ?? rest.lng,
    territoryZipCode: territory.zipCode,
    territorySource: territory.source,
    territoryStoreId: territory.storeId || null,
    territoryLat: territory.lat ?? null,
    territoryLng: territory.lng ?? null,
  };
};

const normalizeComparableText = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const postalAreaKey = (postalCode) => {
  const digits = String(postalCode || "").replace(/\D/g, "");
  return digits.length >= 3 ? digits.slice(0, 3) : "";
};

const QUALIFYING_SALE_STATUS = "PAID";

const parseMaybeJson = (value, fallback = null) => {
  if (typeof value !== "string") return value ?? fallback;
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

const SALE_COUPON_LINE_TYPES = new Set(["COUPON"]);
const SALE_COUPON_LINE_SOURCES = new Set(["coupon"]);
const SALE_PROMO_LINE_TYPES = new Set(["PROMO"]);
const SALE_PROMO_LINE_SOURCES = new Set(["promo"]);
const SALE_TOP_DEAL_LINE_TYPES = new Set(["DISCOUNT", "DIRECT_DISCOUNT", "DIRECT-DISCOUNT", "TOP_DEAL", "TOPDEAL", "OFFER"]);
const SALE_TOP_DEAL_LINE_SOURCES = new Set(["discount", "direct_discount", "direct-discount", "top_deal", "topdeal", "offer"]);
const SALE_REWARD_LINE_TYPES = new Set(["INCENTIVE_REWARD"]);
const SALE_REWARD_LINE_SOURCES = new Set(["incentive_reward"]);
const NON_PIZZA_CATEGORY_WORDS = [
  "bebida",
  "bebidas",
  "drink",
  "drinks",
  "complemento",
  "complementos",
  "entrante",
  "entrantes",
  "postre",
  "postres",
  "dessert",
  "desserts",
];

const isSaleCouponLine = (item) => {
  const type = String(item?.type || "").trim().toUpperCase();
  const source = String(item?.source || "").trim().toLowerCase();
  return Boolean(item?.couponId || item?.couponCode || item?.coupon) || SALE_COUPON_LINE_TYPES.has(type) || SALE_COUPON_LINE_SOURCES.has(source);
};

const isSalePromoLine = (item) => {
  const type = String(item?.type || "").trim().toUpperCase();
  const source = String(item?.source || "").trim().toLowerCase();
  const cartLineId = String(item?.cartLineId || "").trim().toLowerCase();
  return Boolean(item?.promoId) || asArray(item?.promoItems).length > 0 || SALE_PROMO_LINE_TYPES.has(type) || SALE_PROMO_LINE_SOURCES.has(source) || cartLineId.startsWith("promo-");
};

const isSaleTopDealLine = (item) => {
  const type = String(item?.type || "").trim().toUpperCase();
  const source = String(item?.source || "").trim().toLowerCase();
  return Boolean(item?.directDiscount) || SALE_TOP_DEAL_LINE_TYPES.has(type) || SALE_TOP_DEAL_LINE_SOURCES.has(source);
};

const isSaleRewardLine = (item) => {
  const type = String(item?.type || "").trim().toUpperCase();
  const source = String(item?.source || "").trim().toLowerCase();
  return SALE_REWARD_LINE_TYPES.has(type) || SALE_REWARD_LINE_SOURCES.has(source);
};

const isSaleBoostLine = (item) => {
  const type = String(item?.type || "").trim().toLowerCase();
  const source = String(item?.source || "").trim().toLowerCase();
  return type === "queue_boost" || source === "queue_boost" || Boolean(item?.boost);
};

const isCommercialLine = (item) =>
  isSaleCouponLine(item) ||
  isSalePromoLine(item) ||
  isSaleTopDealLine(item) ||
  isSaleRewardLine(item) ||
  isSaleBoostLine(item);

const getSaleLinePizzaId = (item) => {
  const parsed = Number(item?.pizzaId ?? item?.menuPizzaId ?? item?.productId ?? item?.legacyPizzaId);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const normalizeSaleLineName = (value) =>
  String(value || "")
    .trim()
    .replace(/^demo\s+/i, "")
    .replace(/\s+/g, " ");

const getSaleLineName = (item, pizzaMetaById = new Map(), salePartnerId = null) => {
  const pizzaId = getSaleLinePizzaId(item);
  const scopedKey = salePartnerId && pizzaId ? `${salePartnerId}:${pizzaId}` : "";
  const mappedName = normalizeSaleLineName(scopedKey ? pizzaMetaById.get(scopedKey)?.name : "");
  const type = String(item?.type || "").toUpperCase();
  const customBaseName =
    item?.customMeta?.baseProductName ||
    item?.customDetails?.baseProductName ||
    item?.baseProductName;
  const directName = normalizeSaleLineName(
    item?.name || item?.pizzaName || item?.title || item?.productName
  );

  return String(
    mappedName ||
      directName ||
      (item?.leftName && item?.rightName ? `${item.leftName} / ${item.rightName}` : "") ||
      (type === "CUSTOM_BUILD" ? customBaseName || "Pizza personalizada" : "") ||
      "Producto sin nombre"
  ).trim();
};

const collectSalePizzaIds = (sales = []) => {
  const ids = new Set();

  sales.forEach((sale) => {
    asArray(sale.products).forEach((item) => {
      if (isCommercialLine(item)) return;
      const pizzaId = getSaleLinePizzaId(item);
      if (pizzaId) ids.add(pizzaId);
    });
  });

  return [...ids];
};

const isPizzaCatalogProduct = (pizza) => {
  if (!pizza) return false;
  if (String(pizza.type || "").toUpperCase() !== "SELLABLE") return false;

  const categoryName = normalizeComparableText(pizza.category || pizza.categoryRef?.name || "");
  if (NON_PIZZA_CATEGORY_WORDS.some((word) => categoryName.includes(word))) return false;

  return true;
};

const getPizzaMetaById = async (prisma, sales = []) => {
  const ids = collectSalePizzaIds(sales);
  if (!ids.length) return new Map();
  const partnerIds = [
    ...new Set(sales.map((sale) => Number(sale?.partnerId || 0)).filter((id) => id > 0)),
  ];

  const pizzas = await prisma.menuPizza.findMany({
    where: {
      id: { in: ids },
      ...(partnerIds.length ? { partnerId: { in: partnerIds } } : {}),
    },
    select: {
      id: true,
      partnerId: true,
      name: true,
      category: true,
      type: true,
      categoryRef: {
        select: {
          name: true,
          customizable: true,
          halfAndHalf: true,
        },
      },
    },
  });

  return new Map(
    pizzas
      .filter(isPizzaCatalogProduct)
      .map((pizza) => [`${pizza.partnerId}:${pizza.id}`, pizza])
  );
};

const getCustomerActivity = (daysOff, orders = 0) => {
  if (!orders) return "COLD";
  return Number(daysOff || 0) > COLD_DAYS_THRESHOLD ? "COLD" : "HOT";
};

const daysBetween = (left, right = new Date()) => {
  if (!left) return null;
  const leftDate = new Date(left);
  const rightDate = new Date(right);
  if (Number.isNaN(leftDate.getTime()) || Number.isNaN(rightDate.getTime())) return null;
  return Math.max(0, Math.floor((rightDate.getTime() - leftDate.getTime()) / 86400000));
};

const getCustomerTrend = ({ orders, avgTicket, lastTicket }) => {
  if (!orders) return "Sin compras";
  if (orders === 1) return "Inicial";
  if (lastTicket >= avgTicket * 1.15) return "En alza";
  if (lastTicket < avgTicket * 0.85) return "Bajando";
  return "Estable";
};

const getCustomerSegment = ({ orders, daysOff, avgTicket, storeAverageTicket }) => {
  if (orders === 0) return DEFAULT_CUSTOMER_SEGMENT;
  if (orders === 1) return "nuevo";
  if (orders > 5 && Number(storeAverageTicket || 0) > 0 && avgTicket > storeAverageTicket) return VIP_CUSTOMER_SEGMENT;
  if (orders > 1 && Number(daysOff || 0) > 30) return "dormido";
  return "activo";
};

const summarizeCustomerProducts = (sales = [], pizzaMetaById = new Map()) => {
  const productCounts = new Map();

  sales
    .filter((row) => String(row.status || "").toUpperCase() === QUALIFYING_SALE_STATUS)
    .forEach((sale) => {
      asArray(sale.products).forEach((item) => {
        if (isCommercialLine(item)) return;

        const pizzaId = getSaleLinePizzaId(item);
        const scopedKey = sale.partnerId && pizzaId ? `${sale.partnerId}:${pizzaId}` : "";
        if (!scopedKey || !pizzaMetaById.has(scopedKey)) return;

        const name = getSaleLineName(item, pizzaMetaById, sale.partnerId);
        if (!name) return;
        productCounts.set(name, (productCounts.get(name) || 0) + getSaleLineQty(item));
      });
    });

  return [...productCounts.entries()]
    .map(([name, units]) => ({ name, units }))
    .sort((left, right) => {
      if (right.units !== left.units) return right.units - left.units;
      const leftUnnamed = normalizeComparableText(left.name) === "producto sin nombre";
      const rightUnnamed = normalizeComparableText(right.name) === "producto sin nombre";
      if (leftUnnamed !== rightUnnamed) return leftUnnamed ? 1 : -1;
      return left.name.localeCompare(right.name, "es", { sensitivity: "base" });
    });
};

const summarizeCustomerSales = (sales = [], now = new Date(), options = {}) => {
  const rows = sales
    .filter((row) => String(row.status || "").toUpperCase() === QUALIFYING_SALE_STATUS)
    .map((row) => ({
      total: Number(row.total || 0),
      soldAt: row.date || row.createdAt,
      storeId: row.storeId ? Number(row.storeId) : null,
    }))
    .filter((row) => Number.isFinite(row.total) && row.total > 0)
    .sort((left, right) => new Date(right.soldAt).getTime() - new Date(left.soldAt).getTime());

  const orders = rows.length;
  const sum = rows.reduce((acc, row) => acc + row.total, 0);
  const avgTicket = orders ? sum / orders : 0;
  const lastTicket = rows[0]?.total || 0;
  const daysOff = orders ? daysBetween(rows[0]?.soldAt, now) ?? 0 : null;
  const comparisonStoreId = Number(options.storeId || rows[0]?.storeId || 0) || null;
  const storeAverageTicket = comparisonStoreId
    ? Number(options.storeAverageByStoreId?.get(comparisonStoreId) || 0)
    : 0;

  return {
    orderCount: orders,
    averageTicket: avgTicket,
    lastTicket,
    lifetimeValue: sum,
    lastOrderAt: rows[0]?.soldAt || null,
    storeAverageTicket,
    isAboveStoreAverage: orders > 0 && storeAverageTicket > 0 ? avgTicket > storeAverageTicket : false,
    daysOff,
    trend: getCustomerTrend({ orders, avgTicket, lastTicket }),
    segment: getCustomerSegment({ orders, daysOff, avgTicket, storeAverageTicket }),
  };
};

const getStoreAverageTickets = async (prisma, partnerId) => {
  const rows = await prisma.sale.groupBy({
    by: ["storeId"],
    where: { partnerId, status: QUALIFYING_SALE_STATUS },
    _avg: { total: true },
  });

  return new Map(
    rows
      .filter((row) => row.storeId && Number(row._avg?.total || 0) > 0)
      .map((row) => [Number(row.storeId), Number(row._avg.total)])
  );
};

const buildStoreScopeFilters = (storeId, selectedStore) => {
  const storeZip = String(selectedStore?.zipCode || "").trim();
  const storeArea = postalAreaKey(storeZip);
  const storeCity = String(selectedStore?.city || "").trim();

  return [
    {
      sales: {
        some: {
          storeId,
        },
      },
    },
    ...(storeZip
      ? [
          { zipCode: storeZip },
          { address_1: { contains: storeZip } },
        ]
      : []),
    ...(storeArea
      ? [
          { zipCode: { startsWith: storeArea } },
          { address_1: { contains: storeArea } },
        ]
      : []),
    ...(storeCity
      ? [{ address_1: { contains: storeCity } }]
      : []),
  ];
};

async function buildCustomerWhere(prisma, filters) {
  const {
    partnerId,
    query = "",
    zip = "",
    storeId = null,
    country = "",
    segment = "",
    temperature = "",
  } = filters;

  const digits = String(query || "").replace(/\D/g, "");
  const extraWhere = {};
  const andFilters = [];

  if (digits) {
    extraWhere.phone = { contains: digits };
  }

  if (zip) {
    andFilters.push({
      OR: [
        { zipCode: zip },
        { address_1: { contains: zip } },
      ],
    });
  }

  const normalizedSegment = normalizeCustomerSegment(segment);
  if (normalizedSegment && CUSTOMER_SEGMENTS.includes(normalizedSegment)) {
    extraWhere.segment = normalizedSegment;
  }

  if (temperature === "COLD") {
    extraWhere.daysOff = { gt: COLD_DAYS_THRESHOLD };
    extraWhere.sales = { some: {} };
  } else if (temperature === "HOT") {
    extraWhere.daysOff = { lte: COLD_DAYS_THRESHOLD };
    extraWhere.sales = { some: {} };
  }

  if (storeId) {
    const selectedStore = await prisma.store.findFirst({
      where: {
        id: storeId,
        partnerId,
      },
      select: {
        id: true,
        zipCode: true,
        city: true,
      },
    });

    if (!selectedStore) {
      return { where: null, empty: true };
    }

    andFilters.push({
      OR: buildStoreScopeFilters(storeId, selectedStore),
    });
  }

  if (country) {
    const partner = await prisma.partner.findUnique({
      where: { id: partnerId },
      select: { country: true },
    });

    if (!partner || String(partner.country || "").trim().toUpperCase() !== country) {
      return { where: null, empty: true };
    }
  }

  if (andFilters.length) {
    extraWhere.AND = andFilters;
  }

  return {
    where: createWhereByPartner(partnerId, extraWhere),
    empty: false,
  };
}

export default function customersRoutes(prisma) {
  const router = express.Router();

  async function genCustomerCode() {
    let code;
    do {
      code = `CUS-${Math.floor(10000 + Math.random() * 90000)}`;
    } while (await prisma.customer.findUnique({ where: { code } }));
    return code;
  }

  const phoneMatchFields = {
    id: true,
    code: true,
    name: true,
    phone: true,
    email: true,
    address_1: true,
    portal: true,
    observations: true,
    isRestricted: true,
    restrictedAt: true,
    restrictionReason: true,
    segment: true,
    segmentUpdatedAt: true,
    createdAt: true,
    updatedAt: true,
  };

  router.get("/", async (req, res) => {
    try {
      const partnerId = req.query.partnerId
        ? parsePositiveInt(req.query.partnerId)
        : null;

      const where = partnerId ? { partnerId } : undefined;

      const [list, territoryStores, partnerTerritory, storeAverageByStoreId, reviewVoteRows] = await Promise.all([
        prisma.customer.findMany({
          where,
          select: {
            id: true,
            partnerId: true,
            name: true,
            phone: true,
            email: true,
            address_1: true,
            zipCode: true,
            lat: true,
            lng: true,
            daysOff: true,
            segment: true,
            createdAt: true,
            observations: true,
            sales: {
              orderBy: { date: "desc" },
              select: {
                partnerId: true,
                storeId: true,
                address_1: true,
                lat: true,
                lng: true,
                date: true,
                createdAt: true,
                total: true,
                status: true,
                products: true,
                store: {
                  select: {
                    id: true,
                    storeName: true,
                    zipCode: true,
                    latitude: true,
                    longitude: true,
                  },
                },
              },
            },
            redemptions: {
              orderBy: { redeemedAt: "desc" },
              take: 1,
              select: {
                storeId: true,
                redeemedAt: true,
                store: {
                  select: {
                    id: true,
                    storeName: true,
                    zipCode: true,
                    latitude: true,
                    longitude: true,
                  },
                },
                coupon: {
                  select: {
                    meta: true,
                  },
                },
              },
            },
            assignedCoupons: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                meta: true,
                createdAt: true,
              },
            },
          },
          orderBy: { updatedAt: "desc" },
        }),
        partnerId
          ? prisma.store.findMany({
              where: { partnerId },
              select: {
                id: true,
                storeName: true,
                city: true,
                zipCode: true,
                latitude: true,
                longitude: true,
              },
            })
          : Promise.resolve([]),
        partnerId
          ? prisma.partner.findUnique({
              where: { id: partnerId },
              select: { country: true },
            })
          : Promise.resolve(null),
        partnerId ? getStoreAverageTickets(prisma, partnerId) : Promise.resolve(new Map()),
        partnerId
          ? prisma.productReviewVote.groupBy({
              by: ["customerId", "vote"],
              where: {
                partnerId,
                customerId: { not: null },
              },
              _count: { _all: true },
              _max: { createdAt: true },
            })
          : Promise.resolve([]),
      ]);

      const reviewStatsByCustomerId = new Map();
      reviewVoteRows.forEach((row) => {
        if (!row.customerId) return;
        const current = reviewStatsByCustomerId.get(row.customerId) || {
          reviewLikes: 0,
          reviewDislikes: 0,
          reviewLastVoteAt: null,
        };
        if (row.vote === "LIKE") current.reviewLikes += row._count?._all || 0;
        if (row.vote === "DISLIKE") current.reviewDislikes += row._count?._all || 0;
        const lastVoteAt = row._max?.createdAt || null;
        if (
          lastVoteAt &&
          (!current.reviewLastVoteAt ||
            new Date(lastVoteAt).getTime() > new Date(current.reviewLastVoteAt).getTime())
        ) {
          current.reviewLastVoteAt = lastVoteAt;
        }
        reviewStatsByCustomerId.set(row.customerId, current);
      });

      const pizzaMetaById = await getPizzaMetaById(
        prisma,
        list.flatMap((customer) => customer.sales || [])
      );

      const serialized = await Promise.all(
        list.map(async (customer) => {
          const row = serializeCustomerWithTerritory(customer, territoryStores, {
            storeAverageByStoreId,
            pizzaMetaById,
          });
          const reviewStats = reviewStatsByCustomerId.get(customer.id) || {
            reviewLikes: 0,
            reviewDislikes: 0,
            reviewLastVoteAt: null,
          };
          const rowWithReviews = {
            ...row,
            ...reviewStats,
            reviewVotes: reviewStats.reviewLikes + reviewStats.reviewDislikes,
          };
          if (hasUsableCoordinates(row.lat, row.lng) || !row.territoryZipCode) return rowWithReviews;

          const coords = await geocodePostalCode(row.territoryZipCode, partnerTerritory?.country || "ES");
          if (!hasUsableCoordinates(coords.lat, coords.lng)) return rowWithReviews;

          return {
            ...rowWithReviews,
            lat: coords.lat,
            lng: coords.lng,
            territoryLat: coords.lat,
            territoryLng: coords.lng,
            territorySource: row.territorySource ? `${row.territorySource}_postal_geocode` : "postal_geocode",
          };
        })
      );

      return res.json(serialized);
    } catch (error) {
      console.error("[CUSTOMERS /] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.get("/admin", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const query = String(req.query.q || "").trim();
    const zip = String(req.query.zip || "").trim();
    const storeId = parsePositiveInt(req.query.storeId);
    const country = String(req.query.country || "").trim().toUpperCase();
    const segment = normalizeCustomerSegment(req.query.segment);
    const temperature = String(req.query.temperature || "").trim().toUpperCase();
    const takeAll = String(req.query.take || "").trim().toLowerCase() === "all";
    const take = takeAll ? null : Math.min(parsePositiveInt(req.query.take) || 50, 5000);
    const skip = Math.max(Number(req.query.skip) || 0, 0);

    if (!partnerId) {
      return res.status(400).json({ error: "partnerId required" });
    }

    const digits = query.replace(/\D/g, "");

    const extraWhere = {};
    const andFilters = [];

    if (query) {
      const queryFilters = [
        { code: { contains: query } },
        { name: { contains: query } },
        { phone: { contains: query } },
        { email: { contains: query } },
        { address_1: { contains: query } },
        { zipCode: { contains: query } },
        { portal: { contains: query } },
        { observations: { contains: query } },
      ];

      if (digits) {
        queryFilters.push(
          { phone: { contains: digits } },
          { zipCode: { contains: digits } },
          { address_1: { contains: digits } }
        );
      }

      andFilters.push({
        OR: queryFilters,
      });
    }

    if (zip) {
      andFilters.push({
        OR: [
        { zipCode: zip },
        { address_1: { contains: zip } },
        ],
      });
    }

    // 🔥 filtro por segmento
    if (temperature === "COLD") {
      extraWhere.daysOff = { gt: COLD_DAYS_THRESHOLD };
      extraWhere.sales = { some: {} };
    } else if (temperature === "HOT") {
      extraWhere.daysOff = { lte: COLD_DAYS_THRESHOLD };
      extraWhere.sales = { some: {} };
    }

    try {
      let selectedStore = null;

      if (storeId) {
        selectedStore = await prisma.store.findFirst({
          where: {
            id: storeId,
            partnerId,
          },
          select: {
            id: true,
            zipCode: true,
            city: true,
          },
        });

        if (!selectedStore) {
          return res.json({ items: [], total: 0, skip, take });
        }

        andFilters.push({
          OR: buildStoreScopeFilters(storeId, selectedStore),
        });
      }

      if (country) {
        const partner = await prisma.partner.findUnique({
          where: { id: partnerId },
          select: { country: true },
        });

        if (!partner || String(partner.country || "").trim().toUpperCase() !== country) {
          return res.json({ items: [], total: 0, skip, take });
        }
      }

      if (andFilters.length) {
        extraWhere.AND = andFilters;
      }

      const where = createWhereByPartner(partnerId, extraWhere);

      const [items, storeAverageByStoreId] = await Promise.all([
        prisma.customer.findMany({
          where,
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            code: true,
            name: true,
            phone: true,
            email: true,
            address_1: true,
            zipCode: true,
            portal: true,
            observations: true,
            isRestricted: true,
            restrictedAt: true,
            restrictionReason: true,
            segment: true,
            segmentUpdatedAt: true,
            daysOff: true,
            activity: true,
            sales: {
              select: {
                total: true,
                status: true,
                date: true,
                createdAt: true,
                partnerId: true,
                storeId: true,
                products: true,
              },
            },
            createdAt: true,
            updatedAt: true,
          },
        }),
        getStoreAverageTickets(prisma, partnerId),
      ]);

      const pizzaMetaById = await getPizzaMetaById(
        prisma,
        items.flatMap((customer) => customer.sales || [])
      );

      const computedItems = items.map((customer) => {
        const { sales, ...rest } = customer;
        const topProducts = summarizeCustomerProducts(sales, pizzaMetaById);
        return {
          ...rest,
          ...summarizeCustomerSales(sales, new Date(), {
            storeId,
            storeAverageByStoreId,
          }),
          topProducts,
          favoriteProduct: topProducts[0] || null,
        };
      });
      const filteredItems =
        segment && CUSTOMER_SEGMENTS.includes(segment)
          ? computedItems.filter((customer) => customer.segment === segment)
          : computedItems;

      return res.json({
        items: take == null ? filteredItems.slice(skip) : filteredItems.slice(skip, skip + take),
        total: filteredItems.length,
        skip,
        take: take == null ? filteredItems.length : take,
      });
    } catch (error) {
      console.error("[CUSTOMERS /admin] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.get("/search", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const query = String(req.query.q || "").trim();

    if (!partnerId) {
      return res.status(400).json({ error: "partnerId required" });
    }

    if (!query) return res.json([]);

    const digits = query.replace(/\D/g, "");
    const text = query.toUpperCase();

    try {
      const found = await prisma.customer.findMany({
        where: createWhereByPartner(partnerId, {
          OR: [
            digits ? { phone: { contains: digits } } : undefined,
            { address_1: { contains: text } },
            { name: { contains: query } },
          ].filter(Boolean),
        }),
        take: 5,
        orderBy: { updatedAt: "desc" },
      });

      return res.json(found);
    } catch (error) {
      console.error("[CUSTOMERS /search] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.get("/segment-stats", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ error: "partnerId required" });
    }

    try {
      const [customerRows, total, restricted, zipRows, territoryStores, storeAverageByStoreId] = await Promise.all([
        prisma.customer.findMany({
          where: { partnerId },
          select: {
            sales: {
              select: {
                total: true,
                status: true,
                date: true,
                createdAt: true,
                storeId: true,
              },
            },
          },
        }),
        prisma.customer.count({ where: { partnerId } }),
        prisma.customer.count({
          where: {
            partnerId,
            isRestricted: true,
          },
        }),
        prisma.customer.findMany({
          where: { partnerId },
          select: {
            zipCode: true,
            address_1: true,
            sales: {
              orderBy: { date: "desc" },
              take: 1,
              select: {
                storeId: true,
                address_1: true,
                lat: true,
                lng: true,
                store: {
                  select: {
                    id: true,
                    zipCode: true,
                    latitude: true,
                    longitude: true,
                  },
                },
              },
            },
            redemptions: {
              orderBy: { redeemedAt: "desc" },
              take: 1,
              select: {
                storeId: true,
                store: {
                  select: {
                    id: true,
                    zipCode: true,
                    latitude: true,
                    longitude: true,
                  },
                },
                coupon: {
                  select: {
                    meta: true,
                  },
                },
              },
            },
            assignedCoupons: {
              orderBy: { createdAt: "desc" },
              take: 1,
              select: {
                meta: true,
              },
            },
          },
        }),
        prisma.store.findMany({
          where: { partnerId },
          select: {
            id: true,
            zipCode: true,
            latitude: true,
            longitude: true,
          },
        }),
        getStoreAverageTickets(prisma, partnerId),
      ]);

      const counts = createCustomerSegmentCounts();
      const zipCodes = [...new Set(
        zipRows
          .map((row) => resolveCustomerTerritory(row, territoryStores).zipCode)
          .filter(Boolean)
      )].sort((left, right) => String(left).localeCompare(String(right)));

      customerRows.forEach((customer) => {
        const summary = summarizeCustomerSales(customer.sales, new Date(), { storeAverageByStoreId });
        if (summary.segment && Object.prototype.hasOwnProperty.call(counts, summary.segment)) {
          counts[summary.segment] += 1;
        }
      });

      return res.json({
        total,
        counts,
        active: {
          restricted,
          unrestricted: Math.max(total - restricted, 0),
        },
        zipCodes,
        updatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("[CUSTOMERS /segment-stats] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.get("/restriction", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    const query = req.query.phone || req.query.q || "";
    if (!partnerId) return res.status(400).json({ error: "partnerId required" });
    try {
      const key = await customerPhoneForPartner(prisma, partnerId, query);
      const customer = key ? await findPhone(prisma, key, phoneMatchFields) : null;

      if (!customer) {
        return res.json({
          exists: false,
          isRestricted: 0,
          restricted: false,
          reason: "",
          code: "",
        });
      }

      const isRestricted = Boolean(customer.isRestricted);

      return res.json({
        exists: true,
        isRestricted: isRestricted ? 1 : 0,
        restricted: isRestricted,
        reason: customer.restrictionReason || "",
        code: customer.code || "",
        restrictedAt: customer.restrictedAt || null,
      });
    } catch (error) {
      console.error("[CUSTOMERS /restriction] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.post("/resegment", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ error: "partnerId required" });
    }

    try {
      const [customers, storeAverageByStoreId] = await Promise.all([
        prisma.customer.findMany({
          where: { partnerId },
          select: {
            id: true,
            segment: true,
            daysOff: true,
            activity: true,
            sales: {
              select: {
                total: true,
                status: true,
                date: true,
                createdAt: true,
                storeId: true,
              },
            },
          },
        }),
        getStoreAverageTickets(prisma, partnerId),
      ]);

      const updates = [];
      const counts = createCustomerSegmentCounts();
      let changed = 0;
      const now = new Date();

      customers.forEach((customer) => {
        const summary = summarizeCustomerSales(customer.sales, now, { storeAverageByStoreId });
        const segment = summary.segment;
        const daysOff = summary.daysOff ?? customer.daysOff ?? null;

        counts[segment] += 1;
        const activity = getCustomerActivity(daysOff, summary.orderCount);

        if (segment !== customer.segment || activity !== customer.activity || daysOff !== customer.daysOff) {
          changed += 1;
        }

        updates.push(
          prisma.customer.update({
            where: { id: customer.id },
            data: {
              segment,
              activity,
              daysOff,
              segmentUpdatedAt: new Date(),
            },
          })
        );
      });

      if (updates.length) {
        await prisma.$transaction(updates);
      }

      return res.json({ ok: true, changed, counts });
    } catch (error) {
      console.error("[CUSTOMERS /resegment] error:", error);
      return res.status(500).json({
        error: "internal",
        message: error?.message || "unknown",
      });
    }
  });

  router.get("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);

    if (!id) {
      return res.status(400).json({ error: "invalid_id" });
    }

    try {
      const customer = await prisma.customer.findUnique({
        where: { id },
        select: {
          id: true,
          partnerId: true,
          code: true,
          name: true,
          phone: true,
          email: true,
          address_1: true,
          portal: true,
          observations: true,
          lat: true,
          lng: true,
          segment: true,
          isRestricted: true,
          restrictedAt: true,
          restrictionReason: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (!customer) {
        return res.status(404).json({ error: "not_found" });
      }

      return res.json(customer);
    } catch (error) {
      console.error("[CUSTOMERS /:id] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.post("/", async (req, res) => {
    try {
      const partnerId = parsePositiveInt(req.body.partnerId);
      if (!partnerId) {
        return res.status(400).json({ error: "partnerId required" });
      }

      const key = await customerPhoneForPartner(prisma, partnerId, req.body.phone);
      if (!key) return res.status(400).json({ error: "invalid_phone" });
      if (!validEmailField(req.body.email)) return res.status(400).json({ error: "invalid_email" });
      const normalizedPhone = key.phone;
      const existing = await findPhone(prisma, key, phoneMatchFields);
      if (existing) return res.status(409).json({ error: "phone_exists", customer: existing });

      let address = String(req.body.address_1 || "").trim();
      if (!address) {
        address = `(PICKUP) ${normalizedPhone}`;
      }

      const geo = {};
      const latNum = Number(req.body.lat);
      const lngNum = Number(req.body.lng);

      if (Number.isFinite(latNum)) geo.lat = latNum;
      if (Number.isFinite(lngNum)) geo.lng = lngNum;

      const isPickup = /^\(PICKUP\)/i.test(address);

      const googleKey = getGoogleGeocodingKey();
      if (!isPickup && (!geo.lat || !geo.lng) && googleKey) {
        try {
          const response = await axios.get(
            "https://maps.googleapis.com/maps/api/geocode/json",
            {
              params: {
                address,
                components: "country:ES",
                key: googleKey,
              },
            }
          );

          const location = response.data?.results?.[0]?.geometry?.location;
          if (location && typeof location.lat === "number" && typeof location.lng === "number") {
            geo.lat = location.lat;
            geo.lng = location.lng;
          }
        } catch (error) {
          console.warn("[CUSTOMERS POST] Geocode error:", error?.message || error);
        }
      }

      const code = await genCustomerCode();
      const zipCode = resolveCustomerZipCode(address, req.body.zipCode);

      const result = await prisma.$transaction(async tx => {
        const conflict = await findBeforeCreate(tx, key, phoneMatchFields);
        if (conflict) return { conflict };
        const saved = await tx.customer.create({
          data: {
            partnerId,
            code,
            origin: "PHONE",
            name: req.body.name != null ? String(req.body.name).trim() : null,
            phone: normalizedPhone,
            email: req.body.email != null ? String(req.body.email).trim() : null,
            address_1: address,
            zipCode,
            portal: req.body.portal != null ? String(req.body.portal).trim() : null,
            observations:
              req.body.observations != null ? String(req.body.observations).trim() : null,
            ...geo,
          },
        });
        return { saved };
      }, customerWriteOptions);
      if (result.conflict) return res.status(409).json({ error: "phone_exists", customer: result.conflict });
      return res.json(result.saved);
    } catch (error) {
      console.error("[CUSTOMERS POST] error:", error);
      return res.status(500).json({
        error: "internal",
        message: error?.message || "unknown",
      });
    }
  });

  router.patch("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "invalid_id" });
    }

    try {
      const existing = await prisma.customer.findUnique({
        where: { id },
        select: { id: true, partnerId: true, phone: true, email: true },
      });

      if (!existing) {
        return res.status(404).json({ error: "not_found" });
      }

      const data = {
        ...(req.body.name != null ? { name: String(req.body.name).trim() } : {}),
        ...(req.body.email != null ? { email: String(req.body.email).trim() } : {}),
        ...(req.body.address_1 != null ? { address_1: String(req.body.address_1).trim() } : {}),
        ...(req.body.zipCode != null ? { zipCode: String(req.body.zipCode).trim() || null } : {}),
        ...(req.body.portal != null ? { portal: String(req.body.portal).trim() } : {}),
        ...(req.body.observations != null
          ? { observations: String(req.body.observations).trim() }
          : {}),
      };

      if (req.body.address_1 != null && req.body.zipCode == null) {
        data.zipCode = resolveCustomerZipCode(req.body.address_1, null);
      }

      const latNum = Number(req.body.lat);
      const lngNum = Number(req.body.lng);
      if (Number.isFinite(latNum)) data.lat = latNum;
      if (Number.isFinite(lngNum)) data.lng = lngNum;

      if (data.email !== existing.email && !validEmailField(data.email)) {
        return res.status(400).json({ error: "invalid_email" });
      }
      // Edits to unrelated fields must still work on historical nonstandard numbers.
      if (req.body.phone != null && String(req.body.phone).trim() !== existing.phone) {
        const key = await customerPhoneForPartner(prisma, existing.partnerId, req.body.phone);
        if (!key) return res.status(400).json({ error: "invalid_phone" });
        const result = await prisma.$transaction(async tx => {
          const conflict = await findBeforeCreate(tx, key, phoneMatchFields);
          if (conflict && conflict.id !== id) return { conflict };
          return { updated: await tx.customer.update({ where: { id }, data: { ...data, phone: key.phone } }) };
        }, customerWriteOptions);
        if (result.conflict) return res.status(409).json({ error: "phone_exists", customer: result.conflict });
        return res.json(result.updated);
      }
      return res.json(await prisma.customer.update({ where: { id }, data }));
    } catch (error) {
      console.error("[CUSTOMERS PATCH] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.patch("/:id/restrict", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "invalid_id" });
    }

    try {
      const flag = Boolean(req.body.isRestricted);
      const reason = String(req.body.reason || "").trim();

      const updated = await prisma.customer.update({
        where: { id },
        data: {
          isRestricted: flag,
          restrictionReason: reason || null,
          restrictedAt: flag ? new Date() : null,
        },
      });

      return res.json(updated);
    } catch (error) {
      console.error("[CUSTOMERS RESTRICT] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  router.delete("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "invalid_id" });
    }

    try {
      await prisma.customer.delete({ where: { id } });
      return res.json({ ok: true });
    } catch (error) {
      console.error("[CUSTOMERS DELETE] error:", error);
      return res.status(500).json({ error: "internal" });
    }
  });

  return router;
}
