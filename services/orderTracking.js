import { orderTimeZone } from "./orderAvailability.js";

const text = value => typeof value === "string" ? value.trim().slice(0, 250) : "";
const list = value => Array.isArray(value) ? value : [];
const quantity = value => Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : 1;
const amount = value => value != null && value !== "" && Number.isFinite(Number(value)) ? Number(value) : null;
const names = values => list(values).map(item => text(item?.name || item)).filter(Boolean);

function items(products) {
  // Only return receipt fields. Checkout lines can contain entire coupon and pricing records.
  return list(products).filter(line => line && typeof line === "object" &&
    text(line.type).toUpperCase() !== "COUPON" && text(line.source).toLowerCase() !== "coupon")
    .map(line => ({
      name: text(line.name || line.title),
      quantity: quantity(line.qty ?? line.quantity),
      ...((line.type === "INCENTIVE_REWARD" || line.source === "incentive_reward") && { reward: true }),
      size: text(line.size),
      ...(text(line.sizeDescription) && { sizeDescription: text(line.sizeDescription) }),
      subtotal: amount(line.subtotal),
      halves: [text(line.leftName), text(line.rightName)].filter(Boolean),
      extras: names(line.extras),
      without: names(line.removedIngredients),
      ingredients: list(line.customDetails?.ingredients).map(i => text(i?.label || i?.name)).filter(Boolean),
      contents: list(line.promoItems).map(item => ({
        ...(text(item?.sizeDescription) && { sizeDescription: text(item.sizeDescription) }),
        name: text(item?.name), size: text(item?.size), quantity: quantity(item?.quantity ?? item?.qty),
      })).filter(item => item.name),
    }));
}

export function trackingStage(sale, scheduledFor, now = Date.now()) {
  if (sale.status === "CANCELED") return "CANCELED";
  if (sale.status === "AWAITING_PAYMENT") return "AWAITING_PAYMENT";
  if (sale.status !== "PAID") return "PENDING";
  if (sale.processed) return "READY";
  return Date.parse(scheduledFor) > now ? "SCHEDULED" : "PREPARING";
}

export function trackingReceipt(sale, data, products, scheduledFor, paymentStatus) {
  // Never attach a private receipt to a legacy, short or predictable order number.
  if (sale.channel !== "WEB" || !/^WEB-[A-F0-9]{32}$/i.test(sale.code) || sale.status !== "PAID") return null;
  const delivery = data.delivery || {};
  const courier = sale.delivery === "COURIER";
  const store = sale.store || {};
  const address = courier
    ? [text(delivery.address), text(delivery.addressLine2)].filter(Boolean).join(", ") || text(sale.address_1)
    : [store.address, store.zipCode, store.city].map(text).filter(Boolean).join(", ");
  return {
    items: items(products),
    address,
    scheduledFor,
    placedAt: sale.stripeConfirmedAt || sale.createdAt || sale.date || null,
    timeZone: orderTimeZone(),
    paymentStatus: ["card_paid", "cash_pending", "cash_paid"].includes(paymentStatus) ? paymentStatus : null,
    manualReview: courier && delivery.manualReviewRequired === true,
    deliveryFee: courier ? amount(delivery.deliveryFee) : null,
    discounts: amount(sale.discounts),
  };
}
