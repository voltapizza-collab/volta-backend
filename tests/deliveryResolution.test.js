import assert from "node:assert/strict";
import { test } from "node:test";
import express from 'express';
import axios from 'axios';
import router from '../routes/partners.js';
import { validateCheckoutDelivery } from '../services/checkoutDelivery.js';
import prisma from '../services/prisma.js';
import {
  buildManualDeliveryResolution,
  computeDeliveryFee,
  isPreciseCustomerGeocode,
  selectDeliveryCoverageStores,
} from "../routes/partners.js";

const store = {
  id: 12,
  slug: "centro",
  storeName: "Centro",
  city: "Madrid",
};

test("an unverified address cannot bypass the configured delivery radius", () => {
  const resolution = buildManualDeliveryResolution({
    address: "Calle Mayor 1, Madrid",
    partner: {
      deliveryRadiusKm: 5,
      deliveryPricingMode: "FIXED",
      deliveryFeeFixed: 2.5,
      deliveryFeeBlockSize: 5,
      deliveryMaxPizzasPerOrder: 20,
    },
    stores: [store],
    reason: "GOOGLE_GEOCODING_KEY not configured",
  });

  assert.equal(resolution.withinRange, false);
  assert.equal(resolution.coverageDistanceAvailable, false);
  assert.equal(resolution.coverageDistanceRequired, "MANUAL_REVIEW");
  assert.equal(resolution.deliveryFee, null);
  assert.equal(resolution.nearestStore, null);
});

test("variable pricing cannot be quoted without a distance", () => {
  const resolution = buildManualDeliveryResolution({
    address: "Calle Mayor 1, Madrid",
    partner: {
      deliveryRadiusKm: 5,
      deliveryPricingMode: "VARIABLE",
      deliveryFeeBase: 3,
      deliveryBaseKm: 2,
      deliveryExtraPerKm: 1,
    },
    stores: [store],
    reason: "NO_STORES_WITH_COORDS",
  });

  assert.equal(resolution.withinRange, false);
  assert.equal(resolution.deliveryFee, null);
});

test('manual address entry is allowed only for a single fixed-fee store without a radius', () => {
  const input = { address: 'Manual', partner: { deliveryRadiusKm: null, deliveryPricingMode: 'FIXED', deliveryFeeFixed: 2.5 }, stores: [store] };
  assert.equal(buildManualDeliveryResolution(input).withinRange, true);
  assert.equal(buildManualDeliveryResolution({ ...input, stores: [store, { ...store, id: 13 }] }).nearestStore, null);
});

test('delivery resolution pins the requested store and never approves coverage without a route', async t => {
  const partner = { id: 1, deliveryRadiusKm: 5, deliveryPricingMode: 'FIXED', deliveryFeeFixed: 2.5 };
  const ourense = { id: 1, slug: 'ourense', active: true, acceptingOrders: true, latitude: 42.34, longitude: -7.86 };
  const vigo = { id: 2, slug: 'vigo', active: true, acceptingOrders: false, latitude: 42.238, longitude: -8.725 };
  for (const key of ['GOOGLE_GEOCODING_KEY', 'GOOGLE_MAPS_API_KEY', 'REACT_APP_GOOGLE_KEY']) {
    const previous = process.env[key]; process.env[key] = '';
    t.after(() => { if (previous === undefined) delete process.env[key]; else process.env[key] = previous; });
  }
  t.mock.method(prisma, '$executeRawUnsafe', async () => 0);
  t.mock.method(prisma, '$queryRawUnsafe', async () => [partner]);
  const originalFindMany = prisma.store.findMany;
  prisma.store.findMany = async () => [ourense, vigo];
  t.after(() => { prisma.store.findMany = originalFindMany; });
  const app = express(); app.use(express.json()); app.use(router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const request = body => fetch(`http://127.0.0.1:${server.address().port}/test/delivery/resolve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ address: 'Vigo', ...body }),
  }).then(r => r.json());
  for (const storeSlug of ['vigo', 'missing']) {
    const result = await request({ storeSlug });
    assert.equal(result.withinRange, false);
    assert.equal(result.nearestStore, null);
    assert.equal(result.status, 'store_unavailable');
  }
  const coords = { lat: vigo.latitude, lng: vigo.longitude };
  const unscoped = await request({ coords });
  assert.equal(unscoped.withinRange, false); // Ourense cannot serve Vigo across 70 km.
  assert.equal(unscoped.deliveryFee, null);
  const unknownAddress = await request({});
  assert.equal(unknownAddress.canSuggestAddress, true);
  assert.equal(unknownAddress.withinRange, false);
  partner.deliveryRadiusKm = null;
  const manual = await request({storeSlug:'ourense'});
  assert.equal(manual.withinRange,true);
  assert.equal(manual.canSuggestAddress,false);
  partner.deliveryPricingMode = 'VARIABLE';
  assert.equal((await request({storeSlug:'ourense'})).canSuggestAddress,true);
  partner.deliveryPricingMode = 'FIXED';
  partner.deliveryRadiusKm = 5;
  assert.equal(unknownAddress.nearestStore, null);
  vigo.acceptingOrders = true; vigo.operationsPaused = true;
  const scheduled = await request({ storeSlug: 'vigo', coords });
  assert.equal(scheduled.withinRange, false);
  assert.equal(scheduled.nearestStore, null);
  assert.equal(scheduled.status, 'store_unavailable');
  assert.equal((await request({storeSlug:'vigo'})).nearestStore, null);
  vigo.operationsPaused = false;
  assert.equal((await request({storeSlug:'vigo', coords})).geocodingReason, 'GEOCODING_NOT_CONFIGURED');
  partner.deliveryRadiusKm = null;
  const fixed = await request({storeSlug:'vigo', coords});
  assert.equal(fixed.nearestStore.slug,'vigo');
  assert.deepEqual(fixed.coords,coords);
  assert.equal(fixed.deliveryFee,2.5);
});

test("delivery fee still applies the kilometer policy when distance is known", () => {
  const fee = computeDeliveryFee(
    {
      deliveryPricingMode: "VARIABLE",
      deliveryFeeBase: 3,
      deliveryBaseKm: 2,
      deliveryExtraPerKm: 1.25,
    },
    4.1
  );

  assert.equal(fee, 6.75);
});

test('manual geocoding uses the server key and the requested branch for coverage and pricing', async t => {
  const previous = process.env.GOOGLE_GEOCODING_KEY;
  process.env.GOOGLE_GEOCODING_KEY = 'test-server-key';
  t.after(() => {
    if (previous === undefined) delete process.env.GOOGLE_GEOCODING_KEY;
    else process.env.GOOGLE_GEOCODING_KEY = previous;
  });
  const signingKey = process.env.WEB_ACTION_SIGNING_KEY;
  process.env.WEB_ACTION_SIGNING_KEY = 'test-destination';
  t.after(() => {
    if (signingKey === undefined) delete process.env.WEB_ACTION_SIGNING_KEY;
    else process.env.WEB_ACTION_SIGNING_KEY = signingKey;
  });
  const partner = { id: 8, country: 'PT', deliveryPricingMode: 'VARIABLE', deliveryRadiusKm: 5,
    deliveryFeeBase: 3, deliveryBaseKm: 2, deliveryExtraPerKm: 1.25 };
  const branch = { id: 3, slug: 'centro', city: 'Porto', latitude: 41.15, longitude: -8.61 };
  t.mock.method(prisma, '$executeRawUnsafe', async () => 0);
  t.mock.method(prisma, '$queryRawUnsafe', async () => [partner]);
  const original = prisma.store.findMany;
  prisma.store.findMany = async () => [{ ...branch, id: 4, slug: 'norte', city: 'Braga' }, branch];
  t.after(() => { prisma.store.findMany = original; });
  const queries = [];
  t.mock.method(axios, 'get', async (_, { params }) => {
    queries.push([params.address, params.region, params.key === 'test-server-key']);
    if (params.place_id === 'selected-place') {
      assert.equal(params.address, undefined);
      assert.equal(params.language, 'pt');
      return {data:{results:[{geometry:{location:{lat:41.16,lng:-8.62}},
        formatted_address:'Rua A 1, Porto, PT',types:['street_address']}]}};
    }
    const candidate = { geometry:{location:{lat:41.16,lng:-8.62}}, formatted_address:params.address, types:['street_address'] };
    if (params.place_id === 'street-id' || params.address === 'Rua do Sol, Porto') {
      return {data:{results:[{...candidate,types:['route'],formatted_address:'Rua do Sol, Porto',
        address_components:[{types:['route'],long_name:'Rua do Sol'}]}]}};
    }
    if (params.address === 'Porto') return {data:{results:[{...candidate,types:['locality']}]}};
    if (params.address === 'Rua sem número') return {data:{results:[{...candidate,types:['route']}]}};
    if (params.address === 'Parcial' || params.address === 'Rua do Sol, 999, Porto') return {data:{results:[{...candidate,partial_match:true}]}};
    if (params.address === 'Ambígua') return {data:{results:[candidate,candidate]}};
    const results = params.address === 'Rua A 1, Porto, PT' ? [{
      geometry: { location: { lat: 41.16, lng: -8.62 } }, types: ['street_address'],
      formatted_address: 'Rua A 1, Porto, PT',
    }] : [];
    return { data: { results } };
  });
  let distanceMeters = 4100;
  const route = t.mock.method(axios, 'post', async () => ({
    data: distanceMeters === null ? [] : [{ originIndex: 0, destinationIndex: 0, distanceMeters, condition: distanceMeters === -1 ? 'ROUTE_NOT_FOUND' : 'ROUTE_EXISTS' }],
  }));
  const app = express();
  app.use(express.json(), router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const request = (address, extra = {}) => fetch(`http://127.0.0.1:${server.address().port}/test/delivery/resolve`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': 'pt-PT, en;q=0.8' },
    body: JSON.stringify({ address, storeSlug: 'centro', coords: null, ...extra }),
  }).then(r => r.json());
  const inside = await request('Rua A 1');
  assert.deepEqual(queries, [['Rua A 1', 'PT', true], ['Rua A 1, Porto, PT', 'PT', true]]);
  assert.equal(inside.nearestStore.slug, 'centro');
  assert.equal(inside.deliveryFee, 6.75);
  assert.ok(inside.destinationProof?.signature);
  const geocode = t.mock.fn(async () => null);
  const routed = t.mock.fn(async point => {
    assert.deepEqual(point, {lat:41.16,lng:-8.62});
    return [{id:branch.id,distanciaKm:4.1}];
  });
  const verify = (address, result, overrides = {}) => validateCheckoutDelivery(partner, branch,
    {method:'COURIER',address,...result.coords,destinationProof:result.destinationProof,deliveryFee:result.deliveryFee,...overrides},
    {geocode,route:routed});
  assert.equal((await verify('Rua A 1', inside)).deliveryFee,6.75);
  assert.equal(geocode.mock.callCount(),0);
  assert.equal(routed.mock.callCount(),1);
  distanceMeters = 5001;
  const outside = await request('Rua A 1');
  assert.equal(outside.withinRange, false);
  assert.equal(outside.deliveryFee, null);
  const unknown = await request('Sin coincidencias');
  assert.equal(unknown.withinRange, false);
  assert.equal(unknown.nearestStore, null);
  for (const address of ['Rua sem número','Parcial','Ambígua','Porto']) {
    const incomplete = await request(address);
    assert.equal(incomplete.withinRange,false);
    assert.equal(incomplete.geocodingReason,'ADDRESS_NOT_PRECISE');
    assert.equal(incomplete.deliveryFee,null);
    assert.equal(incomplete.canSuggestAddress,false);
  }
  assert.equal(route.mock.callCount(), 2);
  const selected = {placeId:'selected-place',coords:{lat:0,lng:0}};
  const suggestion = await request('Different address',selected);
  assert.equal(suggestion.status,'confirm_address');
  assert.equal(suggestion.withinRange,false);
  assert.equal(suggestion.destinationProof,undefined);
  assert.equal(route.mock.callCount(),2);
  const canonical = suggestion.formattedAddress;
  distanceMeters = 4100;
  const approved = await request(canonical,selected);
  assert.deepEqual(approved.coords,{lat:41.16,lng:-8.62});
  assert.equal((await verify(canonical,approved)).deliveryFee,6.75);
  assert.equal(geocode.mock.callCount(),0);
  await assert.rejects(verify('Another city',approved),e=>e.details.deliveryReason==='ADDRESS_NOT_VERIFIED');
  await assert.rejects(verify(canonical,approved,{lat:0}),e=>e.details.deliveryReason==='ADDRESS_NOT_VERIFIED');
  const forged = await request('Ambígua',{coords:approved.coords});
  assert.equal(forged.withinRange,false);
  assert.equal(forged.destinationProof,undefined);
  distanceMeters = 5001;
  partner.deliveryPricingMode = 'FIXED';
  partner.deliveryFeeFixed = 2.5;
  assert.equal((await request('Rua A 1')).withinRange, false);
  distanceMeters = 5000;
  const edge = await request('Rua A 1');
  assert.equal(edge.deliveryFee, 2.5);
  assert.equal(edge.nearestStore.distanceSource, 'DRIVING_ROUTE');
  distanceMeters = -1;
  assert.equal((await request('Rua A 1')).status,'route_not_found');
  distanceMeters = null;
  const outage = await request('Rua A 1');
  assert.equal(outage.geocodingReason,'ROUTE_UNAVAILABLE');
  assert.equal(outage.withinRange,false);
  distanceMeters = 4100;
  for (const extra of [{}, { placeId:'street-id', coords:{lat:0,lng:0} }]) {
    const street = await request('Rua do Sol, Porto', extra);
    assert.equal(street.withinRange, true);
    assert.deepEqual(street.coords, {lat:41.16,lng:-8.62});
    assert.ok(street.destinationProof?.signature);
    assert.equal((await verify('Rua do Sol, Porto',street)).deliveryFee, 2.5);
  }
  distanceMeters = 5001;
  assert.equal((await request('Rua do Sol, Porto')).withinRange, false);
  distanceMeters = 4100;
  const portal = 'Rua do Sol, 999, Porto';
  const fallback = await request(portal);
  assert.equal(fallback.withinRange, true);
  assert.equal((await verify(portal, fallback)).deliveryFee, 2.5);
  assert.equal((await request('Porto 999')).withinRange, false);
  const calls = queries.length;
  partner.deliveryRadiusKm = null;
  assert.equal((await request('Rua A 1')).deliveryFee,2.5);
  assert.equal(queries.length,calls);
  assert.equal(route.mock.callCount(),11);
});

test("manual text geocodes can be approximate while still carrying usable coords", () => {
  assert.equal(
    isPreciseCustomerGeocode({
      partialMatch: false,
      types: ["route"],
      lat: 40.4168,
      lng: -3.7038,
    }),
    false
  );
});

test("delivery coverage keeps active stores when schedule filtering would leave none", () => {
  const closedByScheduleStore = {
    ...store,
    active: true,
    acceptingOrders: true,
    hours: [{ dayOfWeek: 1, openTime: 0, closeTime: 60 }],
  };
  const inactiveStore = {
    id: 99,
    slug: "inactive",
    active: false,
    acceptingOrders: true,
    hours: [],
  };

  const selectedStores = selectDeliveryCoverageStores(
    [closedByScheduleStore, inactiveStore],
    new Date("2026-06-01T12:00:00")
  );

  assert.deepEqual(
    selectedStores.map((item) => item.slug),
    ["centro"]
  );
});

test("delivery coverage ignores stores without delivery enabled", () => {
  const pickupOnlyStore = {
    ...store,
    active: true,
    pickupEnabled: true,
    deliveryEnabled: false,
  };
  const deliveryStore = {
    ...store,
    id: 13,
    slug: "delivery",
    active: true,
    pickupEnabled: false,
    deliveryEnabled: true,
  };

  const selectedStores = selectDeliveryCoverageStores(
    [pickupOnlyStore, deliveryStore],
    new Date("2026-06-01T12:00:00")
  );

  assert.deepEqual(
    selectedStores.map((item) => item.slug),
    ["delivery"]
  );
});

test('unscoped lookup never adds the first city when delivery spans several cities', async t => {
  const { geocodeCustomerAddress } = await import('../services/deliveryGeography.js');
  const lookup = t.mock.method(axios,'get',async()=>({data:{results:[]}}));
  const result = await geocodeCustomerAddress('Rua A 1',{country:'PT'},[{city:'Porto'},{city:'Braga'}],'test');
  assert.equal(result,null);
  assert.equal(lookup.mock.callCount(),1);
});
