import { receptionInstalled, refundStatus } from "../services/orderReception.js";
import { requestSchedule, scheduleChangeView, writeChat, changeError } from "../services/orderScheduleChange.js";
import { confirmedTracking } from "../services/checkoutRecovery.js";
import { getOrderDisplayCode } from "../services/orderDisplayCode.js";
import express from "express";
import { normalizeBoostSettings } from "../services/boostSettings.js";
import { clearOrderCaches, getScheduledFor, loadStoreQueue, normalizeSalePaymentStatus } from "./myorders.js";
import { trackingReceipt, trackingStage } from "../services/orderTracking.js";

const parseMaybeJson = (value, fallback) => {
  if (value == null) return fallback;
  if (typeof value !== "string") return value;

  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const asObject = (value) => {
  const parsed = parseMaybeJson(value, {});
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
};

const cleanChatText = (value) => String(value || "").trim().replace(/\s+/g, " ");

const getChatMessages = (customerData) => {
  const data = asObject(customerData);
  const messages = Array.isArray(data.chatMessages) ? data.chatMessages : [];

  return messages
    .map((message) => ({
      id: String(message?.id || ""),
      sender: String(message?.sender || "").toUpperCase() === "CUSTOMER" ? "CUSTOMER" : "OPERATOR",
      text: cleanChatText(message?.text).slice(0, 600),
      createdAt: message?.createdAt || null,
      readAt: message?.readAt || null,
    }))
    .filter((message) => message.id && message.text);
};

const appendChatMessage = (customerData, message) => {
  const data = asObject(customerData);
  const messages = getChatMessages(data);

  return {
    ...data,
    chatMessages: [...messages, message].slice(-50),
    chatUpdatedAt: message.createdAt,
  };
};

const getMessage = (stage, sale, queuePosition) => {
  if (stage === "SCHEDULED") return "Pedido programado. La tienda ha recibido tu pedido.";
  if (stage === "PENDING") return "Tu pedido está pendiente de confirmación.";
  if (stage === "AWAITING_PAYMENT") return "Estamos esperando la confirmacion del pago.";
  if (stage === "CANCELED") return "Este pedido aparece como cancelado.";
  if (stage === "READY") {
    return sale.delivery === "COURIER"
      ? "Tu pedido ya esta listo. La tienda esta gestionando la salida."
      : "Tu pedido esta listo para recoger.";
  }

  if (queuePosition > 1) return `Tu pedido esta en cocina. Ahora mismo va en la posicion ${queuePosition}.`;
  return "Tu pedido está en la cola de cocina.";
};

export default function salesRoutes(prisma) {
  const router = express.Router();

  router.get("/seguimiento/:code", async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const code = String(req.params.code || "").trim().toUpperCase();
    if (!code) return res.status(400).json({ ok: false, message: "Codigo de pedido requerido" });

    try {
      const sale = await prisma.sale.findUnique({
        where: { code },
        include: {
          ...(receptionInstalled() && { reception: { select: { state: true, deadline: true, refunds: { select: { state: true } } } } }),
          partner: { select: {
            name: true, slug: true, currency: true, brandPrimary: true, brandSecondary: true,
            brandAccent: true, brandSurface: true, brandTextColor: true, brandFontFamily: true, brandLogoUrl: true,
          } },
          store: { select: { storeName: true, slug: true, address: true, zipCode: true, city: true } },
        },
      });

      if (!sale) {
        return res.status(404).json({ ok: false, message: "No encontramos ese pedido" });
      }

      const customerData = asObject(sale.customerData);
      const scheduledFor = getScheduledFor(sale);
      const waiting = sale.status === "PAID" && !sale.processed && sale.reception?.state === "WAITING" && !!sale.reception.deadline;
      const stage = waiting ? "AWAITING_ACCEPTANCE" : trackingStage(sale, scheduledFor);
      const queue = stage === "PREPARING" ? await loadStoreQueue(prisma, sale) : [];
      const queuePosition = queue.findIndex(row => row.id === sale.id) + 1;
      // Tracking is read-only. Only fetch Boost settings when a jump is possible.
      let boostSettings = null;
      if (queuePosition > 1 && !sale.boostActive) {
        try {
          boostSettings = normalizeBoostSettings(await prisma.boostSetting.findUnique({ where: { id: 1 } }) || {});
        } catch {
          console.warn("[tracking] Boost settings unavailable");
        }
      }
      const receipt = trackingReceipt(sale, customerData, parseMaybeJson(sale.products, []),
        scheduledFor, normalizeSalePaymentStatus(sale, customerData));

      return res.json({
        ok: true,
        code: sale.code,
        displayCode: getOrderDisplayCode(sale),
        stage,
        ...(stage === "CANCELED" && sale.reception && { refundStatus: refundStatus(sale.reception.refunds) }),
        status: sale.status,
        processed: sale.processed,
        message: waiting ? "Pendiente de aceptación por la tienda." : getMessage(stage, sale, queuePosition),
        queuePosition: queuePosition || null,
        storeName: sale.store?.storeName || "",
        partnerName: sale.partner?.name || "",
        partnerSlug: sale.partner?.slug || "",
        storeSlug: sale.store?.slug || "",
        ...(receipt && {
          storeId: sale.storeId, partnerId: sale.partnerId,
          trackingUntil: confirmedTracking(sale).trackingUntil,
          scheduleChange: scheduleChangeView(sale, customerData),
          canRequestSchedule: !sale.processed,
        }),
        branding: sale.partner,
        receipt,
        chatMessages: getChatMessages(customerData),
        total: Number(sale.total || 0),
        currency: sale.currency || sale.partner?.currency || "EUR",
        delivery: sale.delivery,
        boost: {
          active: Boolean(sale.boostActive),
          targetPosition: sale.boostTargetPosition,
          originalPosition: sale.boostOriginalPosition,
          queueCredit: Number(sale.boostQueueCredit || 0),
          amount: sale.boostAmount == null ? 0 : Number(sale.boostAmount || 0),
          paidAt: sale.boostPaidAt,
          available: Boolean(boostSettings?.active),
          maxOptions: boostSettings?.maxOptions ?? 0,
        },
      });
    } catch (error) {
      console.error("[sales.tracking] error:", error);
      return res.status(500).json({ ok: false, message: "No se pudo obtener el estado del pedido" });
    }
  });

  router.post("/seguimiento/:code/schedule-request", async (req, res) => {
    try {
      const scheduleChange = await requestSchedule(prisma, req.params.code.trim().toUpperCase(), req.body);
      clearOrderCaches();
      return res.json({ scheduleChange });
    } catch (error) {
      return changeError(res, error);
    }
  });

  router.post("/seguimiento/:code/messages", async (req, res) => {
    const code = String(req.params.code || "").trim().toUpperCase();
    const text = cleanChatText(req.body?.text).slice(0, 600);

    if (!code) {
      return res.status(400).json({ ok: false, message: "Codigo de pedido requerido" });
    }

    if (text.length < 2) {
      return res.status(400).json({ ok: false, message: "Escribe una respuesta." });
    }

    try {
      const sale = await prisma.sale.findUnique({
        where: { code },
        select: { id: true, code: true, status: true, customerData: true },
      });

      if (!sale || sale.status === "CANCELED") {
        return res.status(404).json({ ok: false, message: "No encontramos ese pedido" });
      }

      const message = {
        id: `cu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        sender: "CUSTOMER",
        text,
        createdAt: new Date().toISOString(),
        readAt: null,
      };
      const customerData = await writeChat(prisma, sale.id, data => appendChatMessage(data, message));

      return res.json({
        ok: true,
        message,
        messages: getChatMessages(customerData),
      });
    } catch (error) {
      console.error("[sales.tracking.messages] error:", error);
      return res.status(500).json({ ok: false, message: "No se pudo enviar la respuesta" });
    }
  });

  return router;
}
