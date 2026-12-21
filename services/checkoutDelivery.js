import {
  getGoogleGeocodingKey, resolveDestination, computeDrivingDistances,
  withinDeliveryRadius, validCoordinates, requiresDeliveryDistance,
} from './deliveryGeography.js';
import { verifiedDestination } from './publicCapabilities.js';
import { getDeliveryBlocks } from './fulfillmentPolicy.js';

const money = value => Math.round(Number(value) * 100) / 100;
const nonNegative = value => Number.isFinite(Number(value)) && Number(value) >= 0;
const unresolved = reason => ({ resolved:false, reason });

// Pure tariff calculation. Its distance argument must come from the server's
// resolver, never from a request body or a saved browser selection.
export function calculateDeliveryFee(partner, distanceKm) {
  if (partner.deliveryPricingMode !== 'VARIABLE') {
    if(!nonNegative(partner.deliveryFeeFixed ?? 0)) throw new Error('invalid_delivery_policy');
    return money(partner.deliveryFeeFixed || 0);
  }
  const base=partner.deliveryFeeBase ?? 0, includedKm=partner.deliveryBaseKm ?? 0, perKm=partner.deliveryExtraPerKm ?? 0;
  if(distanceKm == null || !nonNegative(distanceKm) || ![base,includedKm,perKm].every(nonNegative))
    throw new Error('invalid_delivery_policy');
  return money(Number(base) + Math.ceil(Math.max(0,Number(distanceKm)-Number(includedKm))) * Number(perKm));
}

// Resolves facts only. The policy for an unresolved route is handled separately.
// Dependencies are injectable so tests never contact mapping or payment services.
export async function resolveCheckoutDelivery(partner, store, delivery, dependencies = {}) {
  if(delivery.method !== 'COURIER') return { resolved:true, deliveryFee:0, distanceKm:null, source:'PICKUP', coords:null };
  const address=String(delivery.address || '').trim();
  if(!address) return unresolved('ADDRESS_REQUIRED');
  if(!requiresDeliveryDistance(partner))
    return { resolved:true, deliveryFee:calculateDeliveryFee(partner,0), distanceKm:null, source:'FIXED', coords:null };
  if(!validCoordinates(store.latitude,store.longitude)) return unresolved('STORE_COORDINATES_UNAVAILABLE');
  const key=(dependencies.getKey || getGoogleGeocodingKey)();
  if(!key) return unresolved('GEOCODING_NOT_CONFIGURED');
  const route=dependencies.route || computeDrivingDistances;
  try {
    // Ignore unsigned coordinates. Old carts and expired proofs use the same
    // geocoding and precision checks as the initial address selector.
    let location = verifiedDestination(partner, store, address, delivery);
    if (!location) {
      const result = await resolveDestination(address, partner, [store], key, { geocode: dependencies.geocode });
      if (!result.location) {
        return unresolved(result.reason.startsWith('ADDRESS_') ? 'ADDRESS_NOT_VERIFIED' : result.reason);
      }
      location = result.location;
    }
    const routes=await route({lat:Number(location.lat),lng:Number(location.lng)},[store],key);
    if(Array.isArray(routes) && routes.length === 0) return unresolved('OUTSIDE_DELIVERY_AREA');
    const matched=routes?.find(row=>Number(row.id)===Number(store.id));
    if(!matched || matched.distanciaKm == null || !nonNegative(matched.distanciaKm)) return unresolved('ROUTE_UNAVAILABLE');
    const distanceKm=Number(matched.distanciaKm);
    const radius=partner.deliveryRadiusKm == null ? null : Number(partner.deliveryRadiusKm);
    if(radius != null && (!Number.isFinite(radius) || radius < 0)) return unresolved('INVALID_DELIVERY_POLICY');
    if(!withinDeliveryRadius(partner, distanceKm)) return {resolved:false,reason:'OUTSIDE_DELIVERY_AREA'};
    return {resolved:true,deliveryFee:calculateDeliveryFee(partner,distanceKm),distanceKm,
      source:'DRIVING_ROUTE',coords:{lat:Number(location.lat),lng:Number(location.lng)},formattedAddress:location.formattedAddress};
  } catch {
    return unresolved('DELIVERY_PROVIDER_UNAVAILABLE');
  }
}

const reject = (error, details = {}) => { throw Object.assign(new Error(error), { status:409, details }); };

export async function validateCheckoutDelivery(partner, store, delivery, dependencies = {}) {
  let quote=await resolveCheckoutDelivery(partner,store,delivery,dependencies);
  if(!quote.resolved) {
    if(quote.reason==='ADDRESS_REQUIRED') reject('delivery_address_required');
    if(quote.reason==='OUTSIDE_DELIVERY_AREA') reject('delivery_outside_area');
    // A customer cannot waive a branch's coverage limit by accepting manual review.
    if(partner.deliveryRadiusKm != null || quote.reason==='INVALID_DELIVERY_POLICY') reject('delivery_unavailable', { deliveryReason: quote.reason });
    // Preserve the application's existing manual fallback policy. The server
    // supplies the base fee, and both customer and operator must see the review.
    quote={resolved:true,deliveryFee:calculateDeliveryFee(partner,0),distanceKm:null,coords:null,
      source:'MANUAL_FALLBACK',manualReviewRequired:true,reason:quote.reason};
  }
  const baseFee = quote.deliveryFee;
  const blocks = partner.deliveryPricingMode === 'VARIABLE' || delivery.method !== 'COURIER'
    ? 1 : getDeliveryBlocks(delivery.lines || [{}], partner.deliveryFeeBlockSize).totalBlocks;
  quote = { ...quote, baseFee, deliveryBlocks: blocks, deliveryFeeBlockSize: Math.max(1, Math.trunc(Number(partner.deliveryFeeBlockSize) || 5)), deliveryFee: money(baseFee * blocks) };
  if(delivery.method==='COURIER' &&
    (delivery.deliveryFee == null || !nonNegative(delivery.deliveryFee) || Math.abs(money(delivery.deliveryFee)-quote.deliveryFee)>0.004 ||
    (quote.manualReviewRequired && delivery.manualReviewAccepted!==true)))
    reject('delivery_price_changed',{deliveryQuote:quote});
  return quote;
}

export function deliveryPolicyFingerprint(partner,store) {
  return JSON.stringify([
    partner.country || 'ES',partner.deliveryPricingMode || 'FIXED',
    Number(partner.deliveryFeeFixed || 0),Number(partner.deliveryFeeBase || 0),
    Number(partner.deliveryFeeBlockSize || 5),
    Number(partner.deliveryBaseKm || 0),Number(partner.deliveryExtraPerKm || 0),
    partner.deliveryRadiusKm == null ? null : Number(partner.deliveryRadiusKm),
    store.latitude == null ? null : Number(store.latitude),store.longitude == null ? null : Number(store.longitude),
  ]);
}
