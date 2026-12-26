import { getOrderDisplayCode } from "./orderDisplayCode.js";
import { reserveSmsCreditForMessage, refundSmsCreditForMessage } from "./smsCredits.js";
import { isPartnerSmsServiceEnabled } from "./smsNotificationSettings.js";
import { estimateSmsParts, normalizeE164Phone, sendTelnyxSms } from "./telnyx.js";

const frontendBaseUrl = () =>
  String(
    process.env.PUBLIC_FRONTEND_URL ||
      process.env.FRONTEND_URL ||
      process.env.STOREFRONT_URL ||
      process.env.APP_URL ||
      "https://voltapizza.com"
  )
    .trim()
    .replace(/\/$/, "");

export const buildOrderTrackingUrl = (sale) =>
  `${frontendBaseUrl()}/seguimiento/${encodeURIComponent(sale.code)}`;

const readCustomerData = (sale) => {
  const data = sale?.customerData;
  return data && typeof data === "object" && !Array.isArray(data) ? data : {};
};

// Keep the full private link and payment meaning, even for long or Unicode brands.
const trackingCopy = {
  es: ["Pedido", "Pago OK", "Efectivo pendiente", "Seguimiento y chat"],
  en: ["Order", "Paid", "Cash due", "Tracking and chat"],
  it: ["Ordine", "Pagato", "Contanti da pagare", "Stato e chat"],
  fr: ["Commande", "Paiement OK", "A payer en liquide", "Suivi et chat"],
  pt: ["Pedido", "Pago", "Dinheiro a pagar", "Estado e chat"],
};

function trackingText(sale, name, url) {
  const { locale, paymentMode } = readCustomerData(sale);
  const [order, paid, due, link] = Object.hasOwn(trackingCopy, locale) ? trackingCopy[locale] : trackingCopy.es;
  const canceled = { es: 'Pedido cancelado', en: 'Order cancelled', it: 'Ordine annullato', fr: 'Commande annulee', pt: 'Pedido cancelado' };
  const payment = sale.status === 'CANCELED' ? canceled[locale] || canceled.es : paymentMode === "cash" ? due : paid;
  const body = sale.status === "CANCELED" ? `${payment} ${getOrderDisplayCode(sale)}. ${link}: ${url}` : `${order} ${getOrderDisplayCode(sale)}. ${payment}. ${link}: ${url}`;
  // The existing one-part policy allows 160 GSM units but only 70 in UCS-2.
  const ascii = name.normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-zA-Z0-9 &.,'()+-]/g, " ").replace(/\s+/g, " ").trim();
  const space = 160 - estimateSmsParts(body).length - 2;
  const short = space > 3 ? ascii.slice(0, space).trim() : "";
  return [`${name}: ${body}`, short && `${short}: ${body}`, body,
    `${payment}. ${link}: ${url}`, `${payment}. ${url}`, url]
    .find(text => text && estimateSmsParts(text).parts === 1);
}

const cleanSmsPart = (value) => String(value || "").replace(/\s+/g, " ").trim();

const resolvePartnerName = async (prisma, sale) => {
  const inlineName = cleanSmsPart(sale?.partner?.name || sale?.store?.partner?.name);
  if (inlineName) return inlineName;

  const partnerId = Number(sale?.partnerId || sale?.store?.partnerId || 0);
  if (!partnerId) return cleanSmsPart(process.env.TELNYX_SMS_BRAND || "VoltaPizza");

  try {
    const partner = await prisma.partner.findUnique({
      where: { id: partnerId },
      select: { name: true },
    });
    return cleanSmsPart(partner?.name || process.env.TELNYX_SMS_BRAND || "VoltaPizza");
  } catch {
    return cleanSmsPart(process.env.TELNYX_SMS_BRAND || "VoltaPizza");
  }
};

export async function sendOrderPaidTrackingSms(prisma, sale, deps = {}) {
  const reserve = deps.reserveSmsCreditForMessage || reserveSmsCreditForMessage;
  const refund = deps.refundSmsCreditForMessage || refundSmsCreditForMessage;
  const send = deps.sendTelnyxSms || sendTelnyxSms;
  const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
    partnerId: sale.partnerId,
    storeId: sale.storeId,
    serviceId: "customerPaymentSuccess",
  });
  if (!serviceEnabled) {
    return { ok: false, skipped: true, reason: "sms_service_disabled" };
  }

  const data = readCustomerData(sale);
  const to = normalizeE164Phone(data.phone || sale?.customer?.phone);
  if (!to) {
    return { ok: false, skipped: true, reason: "missing_phone" };
  }

  const trackingUrl = buildOrderTrackingUrl(sale);
  const partnerName = await resolvePartnerName(prisma, sale);
  const text = trackingText(sale, partnerName, trackingUrl);
  if (!text) return { ok: false, reason: "tracking_url_too_long" };
  const smsEstimate = estimateSmsParts(text);

  const reservation = await reserve(prisma, {
    partnerId: sale.partnerId,
    couponCode: sale.code,
    customerId: sale.customerId,
    to,
    quantity: smsEstimate.parts,
    meta: { smsEstimate },
  });

  if (!reservation.ok) {
    return { ok: false, skipped: true, reason: reservation.error, trackingUrl };
  }

  const result = await send({
    to,
    text,
    tags: [`order:${sale.id}`, `order-code:${sale.code}`, `partner:${sale.partnerId}`],
  });

  if (!result.ok) {
    await refund(prisma, {
      partnerId: sale.partnerId,
      couponCode: sale.code,
      customerId: sale.customerId,
      reason: result.error?.title || "order_tracking_sms_failed",
      quantity: smsEstimate.parts,
      meta: { smsEstimate },
    }).catch((error) => {
      console.error("[order-notifications.sms] refund error:", error);
    });
  }

  return {
    ...result,
    trackingUrl,
    ledgerId: reservation.ledgerId,
  };
}

export async function sendOrderReadySms(prisma, sale, deps = {}) {
  const reserve = deps.reserveSmsCreditForMessage || reserveSmsCreditForMessage;
  const refund = deps.refundSmsCreditForMessage || refundSmsCreditForMessage;
  const send = deps.sendTelnyxSms || sendTelnyxSms;
  const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
    partnerId: sale.partnerId,
    storeId: sale.storeId,
    serviceId: "customerOrderReady",
  });
  if (!serviceEnabled) {
    return { ok: false, skipped: true, reason: "sms_service_disabled" };
  }

  const data = readCustomerData(sale);
  const to = normalizeE164Phone(data.phone || sale?.customer?.phone);
  if (!to) {
    return { ok: false, skipped: true, reason: "missing_phone" };
  }

  const storeName = sale?.store?.storeName || "la tienda";
  const partnerName = await resolvePartnerName(prisma, sale);
  const isDelivery = sale.delivery === "COURIER";
  const text = isDelivery
    ? `${partnerName}: pedido ${getOrderDisplayCode(sale)} en camino desde ${storeName}.`
    : `${partnerName}: pedido ${getOrderDisplayCode(sale)} listo para recoger en ${storeName}.`;
  const smsEstimate = estimateSmsParts(text);

  const reservation = await reserve(prisma, {
    partnerId: sale.partnerId,
    couponCode: sale.code,
    customerId: sale.customerId,
    to,
    quantity: smsEstimate.parts,
    meta: { smsEstimate },
  });

  if (!reservation.ok) {
    return { ok: false, skipped: true, reason: reservation.error };
  }

  const result = await send({
    to,
    text,
    tags: [`order:${sale.id}`, `order-ready:${sale.code}`, `partner:${sale.partnerId}`],
  });

  if (!result.ok) {
    await refund(prisma, {
      partnerId: sale.partnerId,
      couponCode: sale.code,
      customerId: sale.customerId,
      reason: result.error?.title || "order_ready_sms_failed",
      quantity: smsEstimate.parts,
      meta: { smsEstimate },
    }).catch((error) => {
      console.error("[order-notifications.ready-sms] refund error:", error);
    });
  }

  return {
    ...result,
    ledgerId: reservation.ledgerId,
  };
}

export async function sendOrderCustomerMessageSms(prisma, sale, message, deps = {}) {
  const reserve = deps.reserveSmsCreditForMessage || reserveSmsCreditForMessage;
  const refund = deps.refundSmsCreditForMessage || refundSmsCreditForMessage;
  const send = deps.sendTelnyxSms || sendTelnyxSms;
  const serviceEnabled = await isPartnerSmsServiceEnabled(prisma, {
    partnerId: sale.partnerId,
    storeId: sale.storeId,
    serviceId: "customerOrderChatMessage",
  });
  if (!serviceEnabled) {
    return { ok: false, skipped: true, reason: "sms_service_disabled" };
  }

  const data = readCustomerData(sale);
  const to = normalizeE164Phone(data.phone || sale?.customer?.phone);
  if (!to) {
    return { ok: false, skipped: true, reason: "missing_phone" };
  }

  const cleanMessage = String(message || "").trim().replace(/\s+/g, " ").slice(0, 70);
  if (!cleanMessage) {
    return { ok: false, skipped: true, reason: "missing_message" };
  }

  const trackingUrl = `${buildOrderTrackingUrl(sale)}?chat=1#chat`;
  const partnerName = await resolvePartnerName(prisma, sale);
  const text = `${partnerName}: ${cleanMessage} Responde: ${trackingUrl}`;
  const smsEstimate = estimateSmsParts(text);

  const reservation = await reserve(prisma, {
    partnerId: sale.partnerId,
    couponCode: sale.code,
    customerId: sale.customerId,
    to,
    quantity: smsEstimate.parts,
    meta: { smsEstimate },
  });

  if (!reservation.ok) {
    return { ok: false, skipped: true, reason: reservation.error, trackingUrl };
  }

  const result = await send({
    to,
    text,
    tags: [`order:${sale.id}`, `order-chat:${sale.code}`, `partner:${sale.partnerId}`],
  });

  if (!result.ok) {
    await refund(prisma, {
      partnerId: sale.partnerId,
      couponCode: sale.code,
      customerId: sale.customerId,
      reason: result.error?.title || "order_chat_sms_failed",
      quantity: smsEstimate.parts,
      meta: { smsEstimate },
    }).catch((error) => {
      console.error("[order-notifications.chat-sms] refund error:", error);
    });
  }

  return {
    ...result,
    trackingUrl,
    ledgerId: reservation.ledgerId,
  };
}
