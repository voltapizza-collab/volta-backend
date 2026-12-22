import axios from "axios";

export const GOOGLE_GEOCODING_URL =
  "https://maps.googleapis.com/maps/api/geocode/json";
export const GOOGLE_ROUTE_MATRIX_URL =
  "https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix";
export function requiresDeliveryDistance(partner) {
  return partner.deliveryRadiusKm != null || partner.deliveryPricingMode === 'VARIABLE';
}

export const getGoogleGeocodingKey = () =>
  process.env.GOOGLE_GEOCODING_KEY ||
  process.env.GOOGLE_MAPS_API_KEY ||
  "";


export async function geocodeAddress(address, region, key, placeId, language) {
  const response = await axios.get(GOOGLE_GEOCODING_URL, {
    timeout: 8000,
    params: placeId ? { place_id: placeId, language, key } : { address, region, key },
  });

  if (response.data?.status && !['OK', 'ZERO_RESULTS'].includes(response.data.status)) {
    throw new Error('GEOCODING_UNAVAILABLE');
  }
  const result = response.data?.results?.[0];

  if (!result?.geometry?.location) {
    return null;
  }

  return {
    formattedAddress: result.formatted_address,
    lat: Number(result.geometry.location.lat),
    lng: Number(result.geometry.location.lng),
    locationType: result.geometry.location_type,
    // A named street is a valid delivery reference even without a house number.
    street: result.address_components?.find(part => part.types?.includes('route'))?.long_name,
    partialMatch: Boolean(result.partial_match),
    ambiguous: response.data.results.length > 1,
    types: Array.isArray(result.types) ? result.types : [],
  };
}

export async function geocodeCustomerAddress(address, partner, stores, key, placeId, language) {
  if (placeId) return geocodeAddress(address, partner.country, key, placeId, language);
  const directMatch = await geocodeAddress(address, partner.country || "ES", key);
  if (directMatch) return directMatch;

  // A partner can operate in different cities. Never choose by list order.
  const cities = new Set(stores.map(store => String(store?.city || "").trim()));
  if (cities.size !== 1 || cities.has("")) return null;
  const [fallbackCity] = cities;
  const enrichedAddress = [address, fallbackCity, partner.country]
    .filter(Boolean)
    .join(", ");

  if (enrichedAddress !== address) {
    return geocodeAddress(enrichedAddress, partner.country || "ES", key);
  }

  return null;
}

// Each matrix row starts at a store. The customer is the only destination.
// null means the provider could not answer, [] means no road route exists.
export async function computeDrivingDistances(customer, stores, key) {
  if (!key || !validCoordinates(customer?.lat, customer?.lng) || !stores.length) return null;
  const origins = stores.filter(store => validCoordinates(store.latitude, store.longitude));
  if (!origins.length) return null;
  const waypoint = (latitude, longitude) => ({
    waypoint: { location: { latLng: { latitude: Number(latitude), longitude: Number(longitude) } } },
  });
  try {
    const response = await axios.post(
      GOOGLE_ROUTE_MATRIX_URL,
      {
        origins: origins.map(store => waypoint(store.latitude, store.longitude)),
        destinations: [waypoint(customer.lat, customer.lng)],
        travelMode: "DRIVE",
        routingPreference: "TRAFFIC_UNAWARE",
      },
      {
        timeout: 8000,
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
          "X-Goog-FieldMask":
            "originIndex,destinationIndex,duration,distanceMeters,status,condition",
        },
      }
    );

    const rows = Array.isArray(response.data) ? response.data : [];
    const byOrigin = new Map();
    const unreachable = new Set();
    for (const row of rows) {
      const index = row?.originIndex;
      if (!Number.isInteger(index) || index < 0 || index >= origins.length ||
          row.destinationIndex !== 0 || (row.status?.code ?? 0) !== 0) continue;
      if (row.condition === "ROUTE_NOT_FOUND") {
        unreachable.add(index);
        continue;
      }
      if (row.condition !== "ROUTE_EXISTS" ||
          !Number.isFinite(row.distanceMeters) || row.distanceMeters < 0) continue;
      byOrigin.set(index, {
        ...origins[index],
        distanciaKm: row.distanceMeters / 1000,
        routeDuration: row.duration || null,
        distanceSource: "DRIVING_ROUTE",
      });
    }
    const routes = origins.flatMap((_, index) =>
      byOrigin.has(index) && !unreachable.has(index) ? [byOrigin.get(index)] : []);
    if (routes.length || unreachable.size === origins.length) return routes;
    return null;
  } catch (error) {
    console.warn("GOOGLE ROUTE MATRIX ERROR:", error?.response?.status || error?.code || "unavailable");
    return null;
  }
}

export function validCoordinates(lat, lng) {
  return lat != null && lng != null && lat !== '' && lng !== '' &&
    Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) &&
    Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;
}


export function isPreciseCustomerGeocode(geocode) {
  if (!geocode) return false;

  const preciseTypes = new Set([
    "street_address",
    "premise",
    "subpremise",
    "establishment",
    "point_of_interest",
  ]);

  return (
    geocode.partialMatch !== true && geocode.ambiguous !== true &&
    (geocode.types || []).some((type) => preciseTypes.has(type))
  );
}


export async function resolveDestination(address, partner, stores, key, { placeId, language, geocode = geocodeCustomerAddress } = {}) {
  if (!key) return { reason: 'GEOCODING_NOT_CONFIGURED' };
  try {
    let location = await geocode(address, partner, stores, key, placeId, language);
    // Retry an unmatched portal only for typed addresses. Keep the complete
    // input for the courier and the signed quote. Never retry a coverage failure.
    if (!placeId && location?.partialMatch && !location.ambiguous) {
      const streetOnly = address.replace(/(?:,\s*|\s+)(?:n[º°.]?\s*)?\d{1,4}[a-z]?(?=\s*(?:,|$))/i, '').trim();
      if (streetOnly !== address && streetOnly.length >= 3) {
        const candidate = await geocode(streetOnly, partner, stores, key, undefined, language);
        if (candidate?.street && candidate.types?.includes('route')) location = candidate;
      }
    }
    if (!location) return { reason: 'ADDRESS_NOT_FOUND' };
    // Use the provider's street position for both manual entry and autocomplete.
    // Never use coordinates sent by the browser or a city/postcode alone.
    const street = location.types?.includes('route') && location.street?.trim() &&
      location.formattedAddress?.trim() && !location.partialMatch && !location.ambiguous;
    if (!validCoordinates(location.lat, location.lng) || (!isPreciseCustomerGeocode(location) && !street) ||
        (placeId && !location.formattedAddress?.trim())) return { reason: 'ADDRESS_NOT_PRECISE' };
    return { location };
  } catch {
    return { reason: 'DELIVERY_PROVIDER_UNAVAILABLE' };
  }
}

export function withinDeliveryRadius(partner, distanceKm) {
  if (partner.deliveryRadiusKm == null) return true;
  const radius = Number(partner.deliveryRadiusKm);
  return Number.isFinite(radius) && radius >= 0 && distanceKm <= radius;
}
