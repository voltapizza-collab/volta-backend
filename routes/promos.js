import { multipartWebScope } from '../services/webAccess.js';
import express from "express";
import { promoDiagnostics } from "../services/promoDiagnostics.js";
import { withProductReferences, promoProductIds } from "../services/productLinks.js";
import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { assertCloudinaryConfigured } from "../services/cloudinaryConfig.js";

const upload = multer({ storage: multer.memoryStorage() });

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const normalizeItemType = (value) =>
  ["CATEGORY", "CHOICE"].includes(String(value || "PRODUCT").trim().toUpperCase())
    ? "CHOICE"
    : "PRODUCT";

const normalizePositiveIds = (value) => {
  if (!Array.isArray(value)) return [];
  return [
    ...new Set(
      value
        .map((item) => parsePositiveInt(item))
        .filter(Boolean)
    ),
  ];
};

const parseNullableDate = (value) => {
  if (value == null || value === "") return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const esDayToNum = (value) => {
  const map = {
    domingo: 0,
    lunes: 1,
    martes: 2,
    miercoles: 3,
    jueves: 4,
    viernes: 5,
    sabado: 6,
  };

  return map[String(value || "").trim().toLowerCase()] ?? null;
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

  const mapped = list
    .map((item) => {
      if (typeof item === "number" && item >= 0 && item <= 6) return item;
      return esDayToNum(item);
    })
    .filter((item) => item != null);

  return [...new Set(mapped)].sort();
};

const parseNullableMinutes = (value) => {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 24 * 60
    ? parsed
    : null;
};

const parseItems = (value, { diagnose = false } = {}) => {
  const source = typeof value === "string" ? JSON.parse(value || "[]") : value;
  if (!Array.isArray(source)) return [];

  return source
    .map((item) => {
      const type = normalizeItemType(item?.type);
      const quantity = Math.max(1, Number(item?.quantity || 1));
      const size = item?.size ? String(item.size).trim() : null;
      const sizeOptions = Array.isArray(item?.sizeOptions)
        ? item.sizeOptions.map((option) => String(option || "").trim()).filter(Boolean)
        : [];
      const priceBySize =
        item?.priceBySize && typeof item.priceBySize === "object"
          ? item.priceBySize
          : {};

      if (type === "CHOICE") {
        const categoryId = parsePositiveInt(item?.categoryId);
        const categoryName = String(item?.categoryName || item?.category || item?.name || "").trim();
        const optionProductIds = normalizePositiveIds(item?.optionProductIds);
        const choiceType =
          String(item?.choiceType || "").trim().toUpperCase() === "PRODUCTS" ||
          optionProductIds.length
            ? "PRODUCTS"
            : "CATEGORY";

        return {
          type,
          choiceType,
          categoryId,
          categoryName,
          name: categoryName,
          category: categoryName,
          quantity,
          optionProductIds,
          size,
          sizeOptions,
          priceBySize,
        };
      }

      return {
        type,
        pizzaId: parsePositiveInt(item?.pizzaId),
        name: String(item?.name || "").trim(),
        categoryId: parsePositiveInt(item?.categoryId),
        category: item?.category ? String(item.category).trim() : null,
        quantity,
        size,
        unitPrice: Number.isFinite(Number(item?.unitPrice)) ? Number(item.unitPrice) : null,
        sizeOptions,
        priceBySize,
      };
    })
    // Keep incomplete legacy references in the preview so their names can be reported.
    .filter((item) => diagnose || (
      item.type === "CHOICE"
        ? item.choiceType === "PRODUCTS"
          ? item.optionProductIds.length
          : item.categoryId || item.categoryName
        : item.pizzaId && item.name
    ));
};

const uploadPromoImage = async (file, partnerId) => {
  if (!file) return { image: null, imagePublicId: null };

  assertCloudinaryConfigured();

  const result = await cloudinary.uploader.upload(
    `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
    { folder: `volta/partners/${partnerId}/promos` }
  );

  return {
    image: result.secure_url,
    imagePublicId: result.public_id,
  };
};

const serializePromo = (promo) => ({
  id: promo.id,
  partnerId: promo.partnerId,
  title: promo.title,
  description: promo.description,
  items: Array.isArray(promo.items) ? promo.items : [],
  totalPrice: Number(promo.totalPrice || 0),
  activeFrom: promo.activeFrom,
  expiresAt: promo.expiresAt,
  daysActive: normalizeDaysActive(promo.daysActive),
  windowStart: promo.windowStart,
  windowEnd: promo.windowEnd,
  image: promo.image,
  status: promo.status,
  soldCount: Number(promo.soldCount || 0),
  createdAt: promo.createdAt,
});

const getPromoSoldCounts = async (prisma, partnerId) => {
  const sales = await prisma.sale.findMany({
    where: {
      partnerId,
      status: { not: "CANCELED" },
    },
    select: { products: true },
  });
  const counts = new Map();

  sales.forEach((sale) => {
    const products = Array.isArray(sale.products) ? sale.products : [];
    products.forEach((product) => {
      const promoId = parsePositiveInt(product?.promoId);
      if (!promoId) return;
      counts.set(promoId, (counts.get(promoId) || 0) + Math.max(1, Number(product.quantity || 1)));
    });
  });

  return counts;
};

export default function promosRoutes(prisma) {
  const router = express.Router();

  // GET checks saved offers. POST evaluates an unsaved selection without writing it.
  async function checkAvailability(req, res) {
    const partnerId = parsePositiveInt(req.query.partnerId);
    if (!partnerId) return res.status(400).json({ error:"partnerId required" });
    try {
      const draft = req.method === "POST";
      if (draft && !Array.isArray(req.body?.items)) return res.status(400).json({ error:"bad_items" });
      const promos = draft ? [{id:null, items:parseItems(req.body.items, {diagnose:true})}] :
        await prisma.promo.findMany({ where:{partnerId}, select:{id:true,items:true} });
      if (draft && !promos[0].items.length)
        return res.status(400).json({ error:"bad_items" });
      return res.json(await promoDiagnostics(prisma, partnerId, promos));
    } catch (error) {
      console.error("[promos.availability]",error.code || error.name);
      return res.status(500).json({ error:"promo_check_failed" });
    }
  }
  router.get("/availability", checkAvailability);
  router.post("/availability", checkAvailability);

  router.get("/", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId required" });
    }

    try {
      const promos = await prisma.promo.findMany({
        where: { partnerId },
        orderBy: { createdAt: "desc" },
      });
      const soldCounts = await getPromoSoldCounts(prisma, partnerId);
      const promosWithSoldCounts = promos.map((promo) => ({
        ...promo,
        soldCount: soldCounts.get(promo.id) || 0,
      }));

      return res.json({ ok: true, promos: promosWithSoldCounts.map(serializePromo) });
    } catch (error) {
      console.error("[promos.get] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/", upload.single("image"), multipartWebScope(prisma), async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const title = String(req.body.title || "").trim();
    const totalPrice = Number(req.body.totalPrice || 0);
    let items = [];

    try {
      items = parseItems(req.body.items);
    } catch {
      return res.status(400).json({ ok: false, error: "bad_items" });
    }

    if (!partnerId || !title || !items.length || !Number.isFinite(totalPrice)) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const partner = await prisma.partner.findUnique({
        where: { id: partnerId },
        select: { id: true },
      });

      if (!partner) {
        return res.status(404).json({ ok: false, error: "partner_not_found" });
      }

      const { image, imagePublicId } = await uploadPromoImage(req.file, partnerId);
      const promo = await withProductReferences(prisma, partnerId, promoProductIds(items), tx => tx.promo.create({
        data: {
          partnerId,
          title,
          description: req.body.description
            ? String(req.body.description).trim()
            : null,
          items,
          totalPrice,
          activeFrom: parseNullableDate(req.body.activeFrom),
          expiresAt: parseNullableDate(req.body.expiresAt),
          daysActive: normalizeDaysActive(req.body.daysActive),
          windowStart: parseNullableMinutes(req.body.windowStart),
          windowEnd: parseNullableMinutes(req.body.windowEnd),
          image,
          imagePublicId,
          status: req.body.status ? String(req.body.status) : "ACTIVE",
        },
      }));

      return res.json({ ok: true, promo: serializePromo(promo) });
    } catch (error) {
      console.error("[promos.post] error:", error);
      if (error.status === 400) return res.status(400).json({ ok:false,error:error.message });
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.put("/:id", upload.single("image"), multipartWebScope(prisma), async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId);
    const title = String(req.body.title || "").trim();
    const totalPrice = Number(req.body.totalPrice || 0);
    let items = [];

    try {
      items = parseItems(req.body.items);
    } catch {
      return res.status(400).json({ ok: false, error: "bad_items" });
    }

    if (!id || !partnerId || !title || !items.length || !Number.isFinite(totalPrice)) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const existing = await prisma.promo.findFirst({
        where: { id, partnerId },
      });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "promo_not_found" });
      }

      let image = existing.image;
      let imagePublicId = existing.imagePublicId;

      if (req.file) {
        if (imagePublicId) {
          assertCloudinaryConfigured();
          await cloudinary.uploader.destroy(imagePublicId);
        }

        const uploadedImage = await uploadPromoImage(req.file, partnerId);
        image = uploadedImage.image;
        imagePublicId = uploadedImage.imagePublicId;
      }

      const promo = await withProductReferences(prisma, partnerId, promoProductIds(items), tx => tx.promo.update({
        where: { id },
        data: {
          title,
          description: req.body.description
            ? String(req.body.description).trim()
            : null,
          items,
          totalPrice,
          activeFrom: parseNullableDate(req.body.activeFrom),
          expiresAt: parseNullableDate(req.body.expiresAt),
          daysActive: normalizeDaysActive(req.body.daysActive),
          windowStart: parseNullableMinutes(req.body.windowStart),
          windowEnd: parseNullableMinutes(req.body.windowEnd),
          image,
          imagePublicId,
          status: req.body.status ? String(req.body.status) : existing.status,
        },
      }));

      return res.json({ ok: true, promo: serializePromo(promo) });
    } catch (error) {
      console.error("[promos.put] error:", error);
      if (error.status === 400) return res.status(400).json({ ok:false,error:error.message });
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.delete("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.query.partnerId);

    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const existing = await prisma.promo.findFirst({
        where: { id, partnerId },
      });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "promo_not_found" });
      }

      if (existing.imagePublicId) {
        assertCloudinaryConfigured();
        await cloudinary.uploader.destroy(existing.imagePublicId);
      }

      await prisma.promo.delete({ where: { id } });
      return res.json({ ok: true });
    } catch (error) {
      console.error("[promos.delete] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  return router;
}
