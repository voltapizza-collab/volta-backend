import { savedRewardTitle } from './incentiveVariants.js';
import { getOrderDisplayCode } from "./orderDisplayCode.js";
import crypto from "crypto";
import { getPaymentCollector } from "./platformIdentity.js";

const STRIPE_API_BASE = "https://api.stripe.com/v1";
const CHECKOUT_DISPLAY_NAME = getPaymentCollector().displayName;

const getStripeSecretKey = () => process.env.STRIPE_SECRET_KEY?.trim();
const getStripeWebhookSecret = () => process.env.STRIPE_WEBHOOK_SECRET?.trim();

export const isStripeCheckoutConfigured = () => Boolean(getStripeSecretKey());
export const isStripeWebhookConfigured = () => Boolean(getStripeWebhookSecret());

const appendParam = (params, key, value) => {
  if (value !== undefined && value !== null && value !== "") {
    params.append(key, String(value));
  }
};

const appendPaymentMethodTypes = (params, { includeKlarna = true } = {}) => {
  const methods = ["card"];
  if (includeKlarna && process.env.STRIPE_ENABLE_KLARNA !== "0") methods.push("klarna");

  methods.forEach((method, index) => {
    appendParam(params, `payment_method_types[${index}]`, method);
  });
};

export const getOrderCheckoutPaymentMethods = () => [
  "card", ...(process.env.STRIPE_ENABLE_KLARNA !== "0" ? ["klarna"] : []),
];

const stripeApiRequest = async ({ method = "POST", path, params, idempotencyKey }) => {
  if (!globalThis.fetch) {
    throw new Error("fetch_not_available");
  }

  const secretKey = getStripeSecretKey();
  if (!secretKey) {
    throw new Error("stripe_not_configured");
  }

  const response = await fetch(`${STRIPE_API_BASE}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${secretKey}`,
      ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    ...(method === "POST" ? { body: params } : {}),
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : {};

  if (!response.ok) {
    const message = data?.error?.message || "stripe_request_failed";
    const error = new Error(message);
    error.statusCode = response.status;
    error.stripeError = data?.error;
    throw error;
  }

  return data;
};

const stripeRequest = (path, params, idempotencyKey) =>
  stripeApiRequest({ method: "POST", path, params, idempotencyKey });

export const retrieveCheckoutSession = async (sessionId, { expandPayment = false } = {}) => {
  const cleanSessionId = String(sessionId || "").trim();
  if (!cleanSessionId) {
    throw new Error("stripe_session_id_required");
  }

  return stripeApiRequest({
    method: "GET",
    path: `/checkout/sessions/${encodeURIComponent(cleanSessionId)}${expandPayment ? "?expand[]=payment_intent" : ""}`,
  });
};

export const expireOrderSession = id => stripeRequest(
  `/checkout/sessions/${encodeURIComponent(id)}/expire`, new URLSearchParams(), `order-expire-${id}`
);

export const retrieveOnboardingIntent = id => stripeApiRequest({ method: 'GET', path: `/payment_intents/${encodeURIComponent(id)}?expand[]=latest_charge` });
export const expireOnboardingSession = id => stripeRequest(`/checkout/sessions/${encodeURIComponent(id)}/expire`, new URLSearchParams(), `onboarding-expire-${id}`);
export const retrieveOnboardingRefund = id => stripeApiRequest({ method: 'GET', path: `/refunds/${encodeURIComponent(id)}` });
export const refundOnboardingPayment = ({ intentId, amount, key, requestId }) => stripeRequest('/refunds', new URLSearchParams({
  payment_intent: intentId, amount: String(amount), 'metadata[purpose]': 'onboarding_initial', 'metadata[requestId]': String(requestId),
}), key);
export const createOnboardingCheckout = ({ request, offer, payment, returnUrl }) => {
  const params = new URLSearchParams({ mode: 'payment', success_url: `${returnUrl}&payment=return`, cancel_url: `${returnUrl}&payment=cancel`,
    client_reference_id: `onboarding:${request.id}:${offer.id}`, customer_email: request.formalData.businessEmail || request.email,
    expires_at: String(Math.floor(new Date(payment.createdAt).getTime() / 1000) + 3600), locale: 'es',
  });
  // Preserve parameters for uncertain pre-release operations sharing an idempotency key.
  if (payment.checkoutUi !== 'LEGACY_AUTO') {
    params.set('payment_method_types[0]', 'card');
    params.set('wallet_options[link][display]', 'never');
  }
  offer.lines.forEach((line, i) => {
    params.set(`line_items[${i}][quantity]`, '1');
    params.set(`line_items[${i}][price_data][currency]`, 'eur');
    params.set(`line_items[${i}][price_data][unit_amount]`, String(line.amountCents));
    params.set(`line_items[${i}][price_data][product_data][name]`, line.label);
  });
  for (const [key, value] of Object.entries({ purpose: 'onboarding_initial', requestId: request.id, offerId: offer.id, offerHash: offer.hash, paymentId: payment.id })) {
    params.set(`metadata[${key}]`, String(value)); params.set(`payment_intent_data[metadata][${key}]`, String(value));
  }
  return stripeRequest('/checkout/sessions', params, `onboarding-${payment.id}`);
};

export const createSmsCreditsCheckoutSession = async ({
  partner,
  amountCents,
  credits,
  unitPriceEur,
  successUrl,
  cancelUrl,
}) => {
  const params = new URLSearchParams();
  const partnerId = String(partner.id);
  const creditsLabel = new Intl.NumberFormat("es-ES").format(credits);

  appendParam(params, "mode", "payment");
  appendParam(params, "branding_settings[display_name]", CHECKOUT_DISPLAY_NAME);
  appendParam(params, "success_url", successUrl);
  appendParam(params, "cancel_url", cancelUrl);
  appendParam(params, "client_reference_id", `sms:${partnerId}`);
  appendParam(params, "line_items[0][quantity]", 1);
  appendParam(params, "line_items[0][price_data][currency]", "eur");
  appendParam(params, "line_items[0][price_data][unit_amount]", amountCents);
  appendParam(params, "line_items[0][price_data][product_data][name]", `Paquete ${CHECKOUT_DISPLAY_NAME} SMS - ${creditsLabel} SMS cortos`);
  appendParam(params, "line_items[0][price_data][product_data][description]", partner.name);
  appendParam(params, "metadata[purpose]", "sms_credit_purchase");
  appendParam(params, "metadata[partnerId]", partnerId);
  appendParam(params, "metadata[credits]", credits);
  appendParam(params, "metadata[amountCents]", amountCents);
  if (unitPriceEur) appendParam(params, "metadata[unitPriceEur]", unitPriceEur);
  appendParam(params, "payment_intent_data[metadata][purpose]", "sms_credit_purchase");
  appendParam(params, "payment_intent_data[metadata][partnerId]", partnerId);
  appendParam(params, "payment_intent_data[metadata][credits]", credits);
  appendParam(params, "payment_intent_data[metadata][amountCents]", amountCents);

  return stripeRequest(
    "/checkout/sessions",
    params,
    `sms-credits-${partnerId}-${amountCents}-${credits}-${Date.now()}`
  );
};

const orderCopy = {
  es: ["Pedido", "Pedido programado", "Cobro gestionado por", "Restaurante", "Para cambiar de método de pago, vuelve al carrito."],
  en: ["Order", "Scheduled order", "Payment managed by", "Restaurant", "Return to your cart to change payment methods."],
  it: ["Ordine", "Ordine programmato", "Pagamento gestito da", "Ristorante", "Per cambiare metodo di pagamento, torna al carrello."],
  fr: ["Commande", "Commande programmée", "Paiement géré par", "Restaurant", "Pour changer de moyen de paiement, revenez au panier."],
  pt: ["Pedido", "Pedido agendado", "Pagamento gerido por", "Restaurante", "Para mudar o método de pagamento, volte ao carrinho."],
};

export const createOrderCheckoutSession = async ({
  locale,
  sale,
  partner,
  store,
  amountCents,
  currency = "eur",
  paymentMethod = "card",
  cashAvailable = false,
  successUrl,
  cancelUrl,
}) => {
  if (!getOrderCheckoutPaymentMethods().includes(paymentMethod)) {
    throw new Error("payment_method_not_available");
  }
  const params = new URLSearchParams();
  const partnerId = String(partner.id);
  const storeId = String(store.id);
  const saleId = String(sale.id);
  const orderCode = String(sale.code);
  const cleanCurrency = String(currency || "eur").trim().toLowerCase();
  // Commercial identity comes from the partner loaded by checkout, never the client.
  // This does not change the Stripe account, settlement merchant or bank descriptor.
  const language = typeof locale === "string" && Object.hasOwn(orderCopy, locale) ? locale : "es";
  const [order, scheduled, managedBy, fallback, changeHint] = orderCopy[language];
  const canChange = cashAvailable || getOrderCheckoutPaymentMethods().some(method => method !== paymentMethod);
  const checkoutName = String(partner.name || "").trim() || String(store.storeName || "").trim() || fallback;
  const customerData = sale.customerData && typeof sale.customerData === "object" ? sale.customerData : {};

  appendParam(params, "mode", "payment");
  appendParam(params, "branding_settings[display_name]", checkoutName);
  appendParam(params, "custom_text[submit][message]", `${managedBy} ${getPaymentCollector().displayName}.${canChange ? " " + changeHint : ""}`);
  appendParam(params, "payment_method_types[0]", paymentMethod);
  appendParam(params, "wallet_options[link][display]", "never");
  if (paymentMethod === "klarna") {
    appendParam(params, "billing_address_collection", "required");
  }
  appendParam(params, "success_url", successUrl);
  appendParam(params, "cancel_url", cancelUrl);
  appendParam(params, "locale", language);
  appendParam(params, "client_reference_id", `order:${saleId}`);
  appendParam(params, "expires_at", Math.floor(new Date(sale.createdAt || Date.now()).getTime() / 1000) + 35 * 60);
  appendParam(params, "customer_email", customerData.email);
  appendParam(params, "customer_creation", "if_required");
  appendParam(params, "phone_number_collection[enabled]", "false");
  appendParam(params, "line_items[0][quantity]", 1);
  appendParam(params, "line_items[0][price_data][currency]", cleanCurrency);
  appendParam(params, "line_items[0][price_data][unit_amount]", amountCents);
  appendParam(params, "line_items[0][price_data][product_data][name]", `${order} ${checkoutName} - ${getOrderDisplayCode(sale)}`);
  const orderDetail = customerData.scheduledFor
    ? `${store.storeName} - ${scheduled}: ${new Intl.DateTimeFormat(language, {
        timeZone: process.env.TIMEZONE || "Europe/Madrid", dateStyle: "medium", timeStyle: "short",
      }).format(new Date(customerData.scheduledFor))}`
    : store.storeName;
  appendParam(params, "line_items[0][price_data][product_data][description]",
    [orderDetail, savedRewardTitle(sale)].filter(Boolean).join(" · "));
  appendParam(params, "metadata[scheduledFor]", customerData.scheduledFor);
  appendParam(params, "metadata[purpose]", "order_checkout");
  appendParam(params, "metadata[partnerId]", partnerId);
  appendParam(params, "metadata[storeId]", storeId);
  appendParam(params, "metadata[saleId]", saleId);
  appendParam(params, "metadata[orderCode]", orderCode);
  appendParam(params, "metadata[customerName]", customerData.name);
  appendParam(params, "metadata[customerPhone]", customerData.phone);
  appendParam(params, "metadata[customerEmail]", customerData.email);
  appendParam(params, "payment_intent_data[metadata][purpose]", "order_checkout");
  appendParam(params, "payment_intent_data[metadata][partnerId]", partnerId);
  appendParam(params, "payment_intent_data[metadata][storeId]", storeId);
  appendParam(params, "payment_intent_data[metadata][saleId]", saleId);
  appendParam(params, "payment_intent_data[metadata][orderCode]", orderCode);
  appendParam(params, "payment_intent_data[metadata][customerName]", customerData.name);
  appendParam(params, "payment_intent_data[metadata][customerPhone]", customerData.phone);
  appendParam(params, "payment_intent_data[metadata][customerEmail]", customerData.email);

  return stripeRequest(
    "/checkout/sessions",
    params,
    `order-${saleId}-${amountCents}-${paymentMethod}`
  );
};

export const createBoostCheckoutSession = async ({
  sale,
  quote,
  amountCents,
  currency = "eur",
  successUrl,
  cancelUrl,
}) => {
  const params = new URLSearchParams();
  const cleanCurrency = String(currency || "eur").trim().toLowerCase();
  const saleId = String(sale.id);
  const orderCode = String(sale.code);

  appendParam(params, "mode", "payment");
  appendParam(params, "branding_settings[display_name]", CHECKOUT_DISPLAY_NAME);
  appendPaymentMethodTypes(params);
  appendParam(params, "success_url", successUrl);
  appendParam(params, "cancel_url", cancelUrl);
  appendParam(params, "locale", "es");
  appendParam(params, "client_reference_id", `boost:${saleId}`);
  appendParam(params, "line_items[0][quantity]", 1);
  appendParam(params, "line_items[0][price_data][currency]", cleanCurrency);
  appendParam(params, "line_items[0][price_data][unit_amount]", amountCents);
  appendParam(params, "line_items[0][price_data][product_data][name]", `Boost pedido ${getOrderDisplayCode(sale)}`);
  appendParam(
    params,
    "line_items[0][price_data][product_data][description]",
    `Subir de #${quote.currentPosition} a #${quote.targetPosition}`
  );
  appendParam(params, "metadata[purpose]", "boost_checkout");
  appendParam(params, "metadata[saleId]", saleId);
  appendParam(params, "metadata[orderCode]", orderCode);
  appendParam(params, "metadata[targetPosition]", quote.targetPosition);
  appendParam(params, "metadata[currentPosition]", quote.currentPosition);
  appendParam(params, "metadata[positionsToJump]", quote.positionsToJump);
  appendParam(params, "metadata[amountCents]", amountCents);
  appendParam(params, "metadata[unitPrice]", quote.unitPrice);
  appendParam(params, "metadata[voltaSharePercent]", quote.voltaSharePercent);
  appendParam(params, "metadata[partnerSharePercent]", quote.partnerSharePercent);
  appendParam(params, "payment_intent_data[metadata][purpose]", "boost_checkout");
  appendParam(params, "payment_intent_data[metadata][saleId]", saleId);
  appendParam(params, "payment_intent_data[metadata][orderCode]", orderCode);

  return stripeRequest(
    "/checkout/sessions",
    params,
    `boost-${saleId}-${amountCents}-${quote.targetPosition}-${Date.now()}`
  );
};

const parseStripeSignature = (header = "") =>
  String(header)
    .split(",")
    .reduce((acc, item) => {
      const [key, value] = item.split("=");
      if (!key || !value) return acc;
      if (!acc[key]) acc[key] = [];
      acc[key].push(value);
      return acc;
    }, {});

const safeCompare = (left, right) => {
  const leftBuffer = Buffer.from(left, "hex");
  const rightBuffer = Buffer.from(right, "hex");
  return leftBuffer.length === rightBuffer.length && crypto.timingSafeEqual(leftBuffer, rightBuffer);
};

export const constructStripeWebhookEvent = (payload, signatureHeader, secretOverride) => {
  const webhookSecret = secretOverride || getStripeWebhookSecret();
  if (!webhookSecret) {
    throw new Error("stripe_webhook_not_configured");
  }

  const signatures = parseStripeSignature(signatureHeader);
  const timestamp = signatures.t?.[0];
  const v1Signatures = signatures.v1 || [];

  if (!timestamp || !v1Signatures.length) {
    throw new Error("bad_stripe_signature");
  }

  const signedPayload = `${timestamp}.${payload}`;
  const expectedSignature = crypto
    .createHmac("sha256", webhookSecret)
    .update(signedPayload, "utf8")
    .digest("hex");

  const valid = v1Signatures.some((signature) => safeCompare(expectedSignature, signature));
  if (!valid) {
    throw new Error("bad_stripe_signature");
  }

  return JSON.parse(payload);
};

export const refundOrderCharge = (paymentIntent, jobId) => stripeRequest('/refunds', new URLSearchParams({
  payment_intent: paymentIntent,
  'metadata[volta_order_refund]': String(jobId),
}), 'volta-order-refund-' + paymentIntent);

export const readOrderRefund = id => stripeApiRequest({
  method: 'GET', path: '/refunds/' + encodeURIComponent(id),
});
export const listOrderRefunds = intent => stripeApiRequest({
  method: 'GET', path: '/refunds?payment_intent=' + encodeURIComponent(intent) + '&limit=100',
});
