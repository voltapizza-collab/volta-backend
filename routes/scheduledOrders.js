import { findBeforeCreate, customerWriteOptions } from "../services/customerPhone.js";
import { storefrontPhone } from "../services/storefrontPhone.js";
import express from "express";
import { reserveSmsCreditForMessage, refundSmsCreditForMessage } from "../services/smsCredits.js";
import { isPartnerSmsServiceEnabled } from "../services/smsNotificationSettings.js";
import { estimateSmsParts, sendTelnyxSms } from "../services/telnyx.js";

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const formatDateES = (date) => {
  try {
    return new Date(date).toLocaleDateString("es-ES", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  } catch {
    return "";
  }
};

const formatTimeES = (date) => {
  try {
    return new Date(date).toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const formatMoney = (value, currency = "EUR") =>
  `${currency} ${Number(value || 0).toFixed(2)}`;

async function genCustomerCode(prisma) {
  let code;
  do {
    code = `CUS-${Math.floor(10000 + Math.random() * 90000)}`;
  } while (await prisma.customer.findUnique({ where: { code } }));
  return code;
}

async function upsertScheduledOrderCustomer(tx, { partnerId, country, customerName, normalizedPhone }) {
  const existing = await findBeforeCreate(tx, { partnerId, phone: normalizedPhone, country });
  if (existing) return existing;

  return tx.customer.create({
    data: {
      partnerId,
      code: await genCustomerCode(tx),
      origin: "PHONE",
      name: customerName,
      phone: normalizedPhone,
      address_1: `(PEDIDO PROGRAMADO) ${normalizedPhone}`,
    },
  });
}

const buildScheduledOrderSms = ({
  customerName,
  scheduledFor,
  total,
  currency,
  storeName,
  storeAddress,
  partnerName,
}) => {
  const place = String(storeName || storeAddress || "tienda").replace(/\s+/g, " ").trim();
  const brand = String(partnerName || process.env.TELNYX_SMS_BRAND || "VoltaPizza").replace(/\s+/g, " ").trim();

  return `${brand}: pedido programado OK ${formatDateES(scheduledFor)} ${formatTimeES(scheduledFor)}, ${place}. Total ${formatMoney(total, currency)}.`;
};

export default function scheduledOrdersRoutes(prisma) {
  const router = express.Router();

  router.post("/confirm", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const storeId = parsePositiveInt(req.body.storeId);
    const customerName = String(req.body.customerName || "").trim();
    const customerPhone = String(req.body.customerPhone || "").trim();
    const scheduledFor = new Date(req.body.scheduledFor || "");
    const total = Number(req.body.total || 0);
    const currency = String(req.body.currency || "EUR").trim().toUpperCase();

    if (
      !partnerId ||
      !storeId ||
      !customerName ||
      !customerPhone ||
      Number.isNaN(scheduledFor.getTime())
    ) {
      return res.status(400).json({ error: "missing fields" });
    }

    if (scheduledFor.getTime() < Date.now()) {
      return res.status(400).json({ error: "scheduled time has passed" });
    }

    try {
      const { store, customer, recipient } = await prisma.$transaction(async (tx) => {
        const store = await tx.store.findFirst({
          where: {
            id: storeId,
            partnerId,
          },
          select: {
            id: true,
            storeName: true,
            address: true,
            city: true,
            partner: {
              select: {
                name: true,
                country: true,
              },
            },
          },
        });

        if (!store) throw new Error("store not found");

        const country = store.partner.country;
        const recipient = storefrontPhone(customerPhone, country);
        if (!recipient) throw new Error("invalid_phone");
        const customer = await upsertScheduledOrderCustomer(tx, {
          partnerId, country,
          customerName,
          normalizedPhone: recipient,
        });

        return { store, customer, recipient };
      }, customerWriteOptions);

      const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
        partnerId,
        storeId,
        serviceId: "customerScheduledOrderConfirmation",
      });
      if (!serviceEnabled) {
        return res.json({
          ok: true,
          customerId: customer?.id || null,
          sms: { ok: false, skipped: true, reason: "sms_service_disabled" },
        });
      }

      const text = buildScheduledOrderSms({
        customerName,
        scheduledFor,
        total,
        currency,
        storeName: store.storeName,
        storeAddress: [store.address, store.city].filter(Boolean).join(", "),
        partnerName: store.partner?.name,
      });
      const smsEstimate = estimateSmsParts(text);
      const smsReservation = await reserveSmsCreditForMessage(prisma, {
        partnerId,
        reference: `scheduled-order:${storeId}:${customer?.id || "customer"}`,
        to: recipient,
        quantity: smsEstimate.parts,
        meta: {
          smsEstimate,
          serviceId: "scheduledOrderConfirmation",
          storeId,
          customerId: customer?.id || null,
        },
      });
      let sms = { ok: false, skipped: true, reason: smsReservation.error, balance: smsReservation.balance || 0 };

      if (smsReservation.ok) {
        sms = await sendTelnyxSms({
          to: recipient,
          text,
          tags: [`scheduled-order:${storeId}`],
        });

        if (!sms.ok) {
          await refundSmsCreditForMessage(prisma, {
            partnerId,
            reference: `scheduled-order:${storeId}:${customer?.id || "customer"}`,
            quantity: smsEstimate.parts,
            reason: sms.error?.title || sms.status || "scheduled_order_sms_failed",
            meta: {
              smsEstimate,
              serviceId: "scheduledOrderConfirmation",
              storeId,
              customerId: customer?.id || null,
            },
          }).catch((refundError) => {
            console.error("[scheduled-orders.sms] refund error:", refundError);
          });
        }
      }

      return res.json({
        ok: true,
        customerId: customer?.id || null,
        sms,
      });
    } catch (error) {
      console.error("[POST /scheduled-orders/confirm]", error);
      return res.status(400).json({ error: error.message || "internal error" });
    }
  });

  return router;
}
