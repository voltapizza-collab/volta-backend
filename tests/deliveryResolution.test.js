import assert from "node:assert/strict";
import { test } from "node:test";
import express from 'express';
import router from '../routes/partners.js';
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

test('delivery resolution pins the requested store, respects closures and uses supplied coordinates without a Google key', async t => {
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
  assert.equal(unknownAddress.withinRange, false);
  assert.equal(unknownAddress.nearestStore, null);
  vigo.acceptingOrders = true; vigo.operationsPaused = true;
  const scheduled = await request({ storeSlug: 'vigo', coords });
  assert.equal(scheduled.withinRange, true);
  assert.equal(scheduled.nearestStore.slug, 'vigo');
  assert.equal(scheduled.deliveryFee, 2.5);
  assert.equal(scheduled.coverageDistanceAvailable, true);
  const outside = await request({ storeSlug: 'ourense', coords });
  assert.equal(outside.withinRange, false);
  assert.equal(outside.nearestStore.slug, 'ourense');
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
