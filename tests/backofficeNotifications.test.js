import test from "node:test";
import { storefrontStudyAnnouncementDraft } from '../data/backofficeAnnouncements.js';
import { storefrontCheckoutContextAnnouncementDraft } from '../data/backofficeAnnouncements.js';
import { storefrontNavigationAnnouncementDraft } from '../data/backofficeAnnouncements.js';
import assert from "node:assert/strict";
import { ingredientRemovalAnnouncement } from "../data/backofficeAnnouncements.js";
import { ingredientRestaurantTaxonomyAnnouncementDraft } from '../data/backofficeAnnouncements.js';
import { qrDeliveryClaimAnnouncementDraft } from '../data/backofficeAnnouncements.js';
import { qrCustomerMetricsAnnouncement } from '../data/backofficeAnnouncements.js';
import express from "express";
import { backofficeAnnouncements } from "../data/backofficeAnnouncements.js";
import { buildSmsBalanceNotification, buildBackofficeNotifications, validateAnnouncement } from "../services/backofficeNotifications.js";
import backofficeNotificationsRoutes, { couponSetup } from "../routes/backofficeNotifications.js";

const partner = { id: 7, smsCredits: 10, smsLowBalanceThreshold: 50 };
test('customer contact guidance is published once in all backoffice languages', () => {
  const entries = backofficeAnnouncements.filter(row => row.id === 'customer-contact-checks-2026-12');
  assert.equal(entries.length, 1);
  assert.ok(validateAnnouncement(entries[0]));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    const copy = entries[0].translations[locale];
    assert.ok(copy.title && copy.message);
  }
});
test('storefront navigation announcement is published with all translations after production verification', () => {
  const draft = storefrontNavigationAnnouncementDraft;
  const published = backofficeAnnouncements.find(row => row.id === draft.id);
  assert.ok(published);
  assert.ok(validateAnnouncement(published));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    for (const field of ['title', 'message', 'detail']) assert.ok(draft.translations[locale][field]);
  }
});
test('checkout context announcement is published with all translations after the coordinated release', () => {
  const draft = storefrontCheckoutContextAnnouncementDraft;
  const published = backofficeAnnouncements.find(row => row.id === draft.id);
  assert.ok(published);
  assert.ok(validateAnnouncement(published));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    for (const field of ['title', 'message', 'detail']) assert.ok(draft.translations[locale][field]);
  }
});
test('QR customer metrics announcement explains registration and distinguishes visits from customers', () => {
  assert.ok(backofficeAnnouncements.includes(qrCustomerMetricsAnnouncement));
  assert.ok(validateAnnouncement(qrCustomerMetricsAnnouncement));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    for (const field of ['title', 'message', 'detail']) assert.ok(qrCustomerMetricsAnnouncement.translations[locale][field]);
  }
});
test('QR delivery announcement stays unpublished until the coordinated release', () => {
  assert.ok(!backofficeAnnouncements.some(row => row.id === qrDeliveryClaimAnnouncementDraft.id));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    for (const field of ['title', 'message', 'detail']) assert.ok(qrDeliveryClaimAnnouncementDraft.translations[locale][field]);
  }
});

test('restaurant taxonomy announcement stays out of the feed until the coordinated release', () => {
  const draft = ingredientRestaurantTaxonomyAnnouncementDraft;
  assert.ok(!backofficeAnnouncements.some(row => row.id === draft.id));
  for (const locale of ['en', 'it', 'fr', 'pt']) {
    assert.ok(draft.translations[locale].title);
    assert.ok(draft.translations[locale].message);
    assert.ok(draft.translations[locale].detail);
  }
});
const note = {
  id: "test-improvement", revision: 1, category: "improvement", severity: "info",
  title: "Una mejora", message: "Así funciona ahora", publishedAt: "2026-09-10T00:00:00Z",
};

test("SMS alerts cover the warning boundary, urgency, exhaustion and recovery", () => {
  for (const [balance, severity] of [[51, null], [50, "warning"], [11, "warning"], [10, "urgent"], [1, "urgent"], [0, "critical"], [-1, "critical"], [100, null]]) {
    const notice = buildSmsBalanceNotification({ ...partner, smsCredits: balance });
    assert.equal(notice?.severity || null, severity);
    if (notice) {
      assert.equal(notice.requiresAction, true);
      assert.equal(notice.action.target, "sms-credits");
      assert.equal(notice.remaining, Math.max(0, balance));
    }
  }
  const empty = buildSmsBalanceNotification({ ...partner, smsCredits: 0 });
  assert.equal(empty.title, "¡Nos quedamos sin gasolina!");
  assert.match(empty.message, /no pueden enviar SMS/);
  assert.equal(empty.detail, null);
  assert.match(buildSmsBalanceNotification({ ...partner, smsCredits: 1 }).title, /queda 1 mensaje$/);
  assert.match(buildSmsBalanceNotification(partner).title, /quedan 10 mensajes$/);
});

test("custom warning thresholds never suppress the urgent 10 SMS alert; unknown balances are not zero", () => {
  assert.equal(buildSmsBalanceNotification({ ...partner, smsCredits: 60, smsLowBalanceThreshold: 75 }).severity, "warning");
  assert.equal(buildSmsBalanceNotification({ ...partner, smsLowBalanceThreshold: 0 }).severity, "urgent");
  for (const value of [null, undefined, NaN, "0"]) {
    assert.equal(buildSmsBalanceNotification({ ...partner, smsCredits: value }), null);
  }
});

test("release feed filters dates and audiences, orders urgent notices first and omits audience IDs", () => {
  const announcements = [
    note,
    { ...note, id: "future-release", publishedAt: "2026-10-01T00:00:00Z" },
    { ...note, id: "expired-release", expiresAt: "2026-09-11T00:00:00Z" },
    { ...note, id: "other-partner", partnerIds: [8] },
    { ...note, id: "this-partner", partnerIds: [7], publishedAt: "2026-09-11T00:00:00Z" },
    { ...note, id: "invalid-link", action: { label: "Abrir", target: "javascript:alert(1)" } },
  ];
  const result = buildBackofficeNotifications(partner, { now: "2026-09-12T00:00:00Z", announcements });
  assert.deepEqual(result.map((item) => item.id), ["sms-balance", "this-partner", "test-improvement"]);
  assert.equal(result[1].partnerIds, undefined);
  assert.equal(result[1].requiresAction, false);
});

test("ingredient removal announcement is published with the coordinated storefront and POS update", () => {
  assert.equal(backofficeAnnouncements.includes(ingredientRemovalAnnouncement), true);
  assert.equal(validateAnnouncement(ingredientRemovalAnnouncement), true);
  assert.match(ingredientRemovalAnnouncement.detail, /CAMBIOS/);
  assert.match(ingredientRemovalAnnouncement.detail, /0\.3\.8/);
});

test("every shipped announcement is valid and uniquely versioned", () => {
  assert.ok(backofficeAnnouncements.length > 0);
  for (const item of backofficeAnnouncements) {
    assert.ok(validateAnnouncement(item), item.id);
    for (const locale of ["en", "it", "fr", "pt"]) assert.ok(item.translations?.[locale]?.title, `${item.id}: ${locale}`);
  }
  assert.equal(new Set(backofficeAnnouncements.map((item) => item.id)).size, backofficeAnnouncements.length);
  for (const changes of [{ revision: 0 }, { severity: "unknown" }, { expiresAt: "invalid" }, { partnerIds: [] }, { partnerIds: ["7"] }, { title: "" }]) {
    assert.equal(validateAnnouncement({ ...note, ...changes }), false);
  }
});

test("translated release content is delivered and invalid translations are rejected", () => {
  const translated = { ...note, translations: { en: { title: "An improvement", message: "How it works" } } };
  assert.equal(validateAnnouncement(translated), true);
  const result = buildBackofficeNotifications({ ...partner, smsCredits: 100 }, { now: "2026-09-12T00:00:00Z", announcements: [translated] });
  assert.equal(result[0].translations.en.title, "An improvement");
  for (const translations of [[], "bad", { en: null }, { unknown: { title: "OK", message: "OK" } }, { en: { title: "", message: "OK" } }]) {
    assert.equal(validateAnnouncement({ ...note, translations }), false);
  }
  assert.equal(validateAnnouncement({ ...translated, action: { target: "settings", label: "Ajustes" } }), false);
});

test("notification endpoint reads only the requested partner, prevents caching and handles failures", async (t) => {
  const calls = [];
  const prisma = { coupon: { findFirst: async () => null }, partner: { findUnique: async (args) => {
    calls.push(args);
    if (args.where.id === 9) throw new Error("Unavailable");
    return args.where.id === 7 ? partner : null;
  } } };
  const app = express();
  app.use(backofficeNotificationsRoutes(prisma));
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const invalid of ["0", "-1", "abc", "7foo", "1.5", "9007199254740992"]) {
    assert.equal((await fetch(`${base}/${invalid}`)).status, 400);
  }
  assert.equal(calls.length, 0);
  const response = await fetch(`${base}/7`);
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.ok(Number.isFinite(Date.parse(body.checkedAt)));
  assert.equal(body.notifications[0].remaining, 10);
  assert.deepEqual(calls[0], { where: { id: 7 }, select: { id: true, smsCredits: true, smsLowBalanceThreshold: true, _count: { select: { incentives: true, promos: true, directDiscounts: true } } } });
  assert.equal((await fetch(`${base}/8`)).status, 404);
  assert.equal((await fetch(`${base}/9`)).status, 503);
});

test('MET-02 publishes one translated notice without claiming that a study is running', () => {
  const rows = backofficeAnnouncements.filter(row => row.id === storefrontStudyAnnouncementDraft.id);
  assert.equal(rows.length, 1);
  assert.ok(validateAnnouncement(rows[0]));
  assert.deepEqual(Object.keys(rows[0].translations).sort(), ['en', 'fr', 'it', 'pt']);
  assert.match(rows[0].message, /Durante un estudio/);
});

test("gift countdown and empty SMS guidance are available in all backoffice languages", () => {
  for (const id of ["incentive-countdown-2026-12", "empty-sms-alert-2026-12"]) {
    const note = backofficeAnnouncements.find(row => row.id === id);
    assert.ok(validateAnnouncement(note));
    for (const locale of ["en", "it", "fr", "pt"]) {
      assert.ok(note.translations[locale].title);
      assert.ok(note.translations[locale].message);
    }
  }
});

test('first gift is optional, follows SMS and is only for a confirmed empty incentive list', () => {
  const options = { now: '2027-01-02T10:00:00Z' };
  const notices = buildBackofficeNotifications({ ...partner, smsCredits: 0, _count: { incentives: 0 } }, options);
  assert.equal(notices[0].id, 'sms-balance');
  const first = notices.find(item => item.severity === 'info');
  assert.equal(first.id, 'first-gift');
  assert.equal(first.requiresAction, false);
  assert.equal(first.action.target, 'first-gift');
  assert.ok(validateAnnouncement(first));
  assert.deepEqual(Object.keys(first.translations).sort(), ['en', 'fr', 'it', 'pt']);
  for (const _count of [undefined, {}, { incentives: 1 }, { incentives: 15 }]) {
    assert.ok(!buildBackofficeNotifications({ ...partner, _count }, options).some(item => item.id === first.id));
  }
});

test('coupon, QR and public gallery prompts are independent and actionable', async () => {
  const setup = flags => buildBackofficeNotifications({id: 4, ...flags},
    {now:'2027-01-01T12:00Z', announcements:[]});
  assert.deepEqual(setup({}), []);
  const fresh = setup({hasCoupons:false,hasQrTokens:false,hasPublicPool:false});
  assert.deepEqual(fresh.map(row => row.id), ['first-coupon','first-qr']);
  const privateOnly = setup({hasCoupons:true,hasQrTokens:true,hasPublicPool:false});
  assert.deepEqual(privateOnly.map(row => row.id), ['public-gallery']);
  assert.deepEqual(setup({hasCoupons:true,hasQrTokens:true,hasPublicPool:true}), []);
  for (const row of [...fresh,...privateOnly]) {
    assert.ok(validateAnnouncement(row));
    assert.equal(row.action.target,row.id);
    assert.deepEqual(Object.keys(row.translations).sort(), ['en','fr','it','pt']);
  }
  const queries = [];
  const coupon = { fields: {usageLimit:'column'}, findFirst: async q => {
    queries.push(q);
    return q.where.visibility || q.where.campaign ? null : {id: 2};
  }};
  const flags = await couponSetup(coupon, 4, new Date());
  assert.deepEqual(flags, {hasCoupons:true,hasQrTokens:false,hasPublicPool:false});
  assert.ok(queries.every(q => q.where.partnerId === 4 && Object.keys(q.select).join() === 'id'));
  assert.equal(queries[0].where.sourceQrId, null);
  assert.equal(queries[1].where.campaign, 'CHANNEL_SHIFT');
  assert.equal(queries[2].where.visibility, 'PUBLIC');
  assert.equal(queries[2].where.status, 'ACTIVE');
  assert.equal(queries[2].where.assignedToId, null);
});

test('promos and direct discounts each have their own notice and do not depend on other features', () => {
  const notices = _count => buildBackofficeNotifications({id: 4, _count},
    {now:'2027-01-01T10:00Z', announcements:[]});
  assert.deepEqual(notices({promos:1, directDiscounts:1}), []);
  assert.deepEqual(notices({promos:0, directDiscounts:1}).map(row => row.id), ['first-promo']);
  assert.deepEqual(notices({promos:2, directDiscounts:0}).map(row => row.id), ['first-deal']);
  for (const row of notices({promos:0, directDiscounts:0})) {
    assert.ok(validateAnnouncement(row));
    assert.equal(row.action.target,row.id);
    assert.deepEqual(Object.keys(row.translations).sort(), ['en','fr','it','pt']);
  }
});

test('expired gifts are targeted, translated and change identity on a later expiry',()=>{
  const endsAt = new Date('2026-12-22T18:22:00Z');
  const gift={id:2,name:'Panzerotti Free',endsAt};
  const feed=(date,items)=>buildBackofficeNotifications({...partner,smsCredits:0,expiredGifts:items},{now:date,announcements:[]});
  assert.equal(feed(+endsAt-1,[gift]).length,1);
  const [sms,note]=feed(endsAt,[gift]);
  assert.equal(sms.id,'sms-balance');
  assert.equal(note.id,'renew-gift');
  assert.equal(note.action.incentiveId,2);
  assert.match(note.message,/Panzerotti Free/);
  assert.match(note.message,/22 dic/);
  assert.equal(Object.keys(note.translations).length,4);
  const later=new Date(+endsAt+60000);
  assert.notEqual(feed(later,[{...gift,endsAt:later}])[1].revision,note.revision);
  assert.equal(feed(later,[]).length,1);
});

test('the expiry feed only selects published gifts whose end time has passed for this business',async t=>{
  let filter;
  const db={
    coupon:{findFirst:async()=>null},
    partner:{findUnique:async()=>({id:7,_count:{incentives:2},smsCredits:150})},
    incentive:{findMany:async args=>{
      filter=args;
      return [{id:2,name:'Panzerotti Free',endsAt:new Date('2026-01-03T11:00:00Z')}];
    }},
  };
  const app=express(); app.use(backofficeNotificationsRoutes(db));
  const server=await new Promise(resolve=>{const srv=app.listen(0,'127.0.0.1',()=>resolve(srv));});
  t.after(()=>server.close());
  const response=await fetch('http://127.0.0.1:'+server.address().port+'/7').then(r=>r.json());
  assert.deepEqual(filter.where,{partnerId:7,active:true,endsAt:{lte:new Date(response.checkedAt)}});
  assert.deepEqual(filter.select,{id:true,name:true,endsAt:true});
  assert.equal(response.notifications[0].action.incentiveId,2);
});

test('one expiry card per section, no codes, renewed campaigns drop out and zero SMS stays first',()=>{
  const latest=new Date('2026-10-10T12:00Z');
  const expiredOffers=['coupons','qr','promos','deals'].map((section,i)=>({section,count:i?1:500,latest}));
  const feed=buildBackofficeNotifications({id:9,smsCredits:0,expiredOffers},{now:latest,announcements:[]});
  assert.equal(feed[0].id,'sms-balance');
  assert.equal(feed.length,5);
  assert.match(feed[1].message,/500/);
  for(const [i,row] of feed.slice(1).entries()){
    assert.equal(row.action.target,'renew-'+expiredOffers[i].section);
    assert.ok(validateAnnouncement(row));
    assert.deepEqual(Object.keys(row.translations).sort(),['en','fr','it','pt']);
  }
  assert.equal(buildBackofficeNotifications({id:9,expiredOffers:[]},{announcements:[]}).length,0);
});
