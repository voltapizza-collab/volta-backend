import { localDay, midnight, zone } from './storefrontStudies.js';
import { getLineDirectDiscountId } from './directDiscountUsage.js';

export const offerSections = ['coupons', 'gallery', 'qr', 'promos', 'deals', 'incentives'];
const validSales = ['PENDING', 'PAID'];
const positiveId = value => Number.isSafeInteger(Number(value)) && Number(value) > 0;
const cents = value => Math.round((Number(value) || 0) * 100);
const shiftDay = (date, offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10);

// Read bounded pages so JSON order details never accumulate in memory.
async function eachPage(model, where, select, consume) {
  let after = 0;
  const take = 250;
  for (;;) {
    const rows = await model.findMany({
      where: { ...where, id: { gt: after } }, select: { id: true, ...select }, orderBy: { id: 'asc' }, take,
    });
    for (const row of rows) consume(row);
    if (rows.length < take) return;
    after = rows[rows.length - 1].id;
  }
}

function orderLines(value) {
  // Early orders used JSON strings in the products column.
  try {
    for (let depth = 0; depth < 2 && typeof value === 'string'; depth++) value = JSON.parse(value);
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}

function bucket(start) {
  const groups = new Map(), orders = new Set();
  let units = 0, amount = 0, issued = 0;
  return {
    add(event) {
      if (event.date < start) return;
      const group = groups.get(event.key) || { name: event.name, units: 0, amount: 0 };
      units += event.units;
      amount += event.amount;
      group.units += event.units;
      group.amount += event.amount;
      groups.set(event.key, group);
      orders.add(event.saleId);
    },
    start,
    token(key, name, views) {
      groups.set(key, { name, views, units: 0, amount: 0, issued: 0 });
    },
    issue(date, tokenId) {
      if (date < start) return;
      issued++;
      if (groups.has(tokenId)) groups.get(tokenId).issued++;
    },
    result() {
      const rows = Array.from(groups.values()).sort((a,b) => b.units - a.units || b.amount - a.amount);
      return { start, units, orders: orders.size, amount: amount / 100, issued, totalGroups: rows.length,
        rows: rows.slice(0, 50).map(row => ({ ...row, amount: row.amount / 100 })) };
    },
  };
}

function couponType(row) {
  if (row.campaign === 'DELIVERY_FREE') return 'Envío gratis';
  if (row.kind === 'PERCENT') return row.variant === 'RANGE' ? 'Porcentaje variable' : 'Porcentaje fijo';
  return row.campaign === 'SURPRISE_AMOUNT' ? 'Importe sorpresa' : 'Importe fijo';
}

export async function offerPerformance(db, partnerId, section, now = new Date()) {
  const today = localDay(now);
  const monday = shiftDay(today, -((new Date(today).getUTCDay() + 6) % 7));
  const first = shiftDay(today, -29);
  const range = { gte: midnight(first), lte: now };
  const periods = { today: bucket(today), week: bucket(monday), month: bucket(first) };
  const daily = new Map(Array.from({ length: 30 }, (_, index) => [shiftDay(first, index), 0]));
  const record = event => {
    if (!daily.has(event.date)) return;
    daily.set(event.date, daily.get(event.date) + event.units);
    for (const period of Object.values(periods)) period.add(event);
  };
  const partner = await db.partner.findUnique({ where: { id: partnerId }, select: { currency: true } });
  if (!partner) return null;
  let views = null;
  if (section === 'gallery') {
    const sessions = Object.fromEntries(Object.keys(periods).map(key => [key, new Set()]));
    await eachPage(db.storefrontEvent, { partnerId, step: 'gallery', createdAt: range },
      { createdAt: true, journey: true }, event => {
        const date = localDay(event.createdAt);
        for (const [key, period] of Object.entries(periods)) {
          if (date >= period.start) sessions[key].add(event.journey);
        }
      });
    await eachPage(db.coupon, { partnerId, sourceQrId: null, acquisition: { in: ['CLAIM', 'GAME'] },
      visibility: 'RESERVED' }, { meta: true, acquisition: true }, row => {
      const claimed = row.meta?.claimedAt || row.meta?.claimedFromGame?.claimedAt;
      if (!claimed || !Number.isFinite(Date.parse(claimed)) || Date.parse(claimed) > +now) return;
      const date = localDay(new Date(claimed));
      for (const period of Object.values(periods)) period.issue(date);
    });
    return { section, today, timeZone: zone, asOf: now.toISOString(),
      periods: Object.fromEntries(Object.entries(periods).map(([key, period]) => [key,
        { visitors: sessions[key].size, claims: period.result().issued }])) };
  }
  if (section === 'coupons' || section === 'qr') {
    const qr = section === 'qr';
    const tokens = new Map();
    if (qr) {
      views = 0;
      await eachPage(db.coupon, { partnerId, campaign: 'CHANNEL_SHIFT' }, { qrViewCount: true, meta: true }, row => {
        views += row.qrViewCount || 0;
        const name = String(row.meta?.campaignName || 'QR #' + row.id);
        tokens.set(row.id, name);
        for (const period of Object.values(periods)) period.token(row.id, name, row.qrViewCount || 0);
      });
    }
    const issuedWhere = qr ? { sourceQrId: { not: null } } : {
      OR: [{ campaign: null }, { campaign: { not: 'CHANNEL_SHIFT' } }],
    };
    await eachPage(db.coupon, { partnerId, createdAt: range, ...issuedWhere }, { createdAt: true, sourceQrId: true }, row => {
      const date = localDay(row.createdAt);
      for (const period of Object.values(periods)) period.issue(date, row.sourceQrId);
    });
    await eachPage(db.couponRedemption, {
      partnerId, redeemedAt: range, sale: { partnerId, status: { in: validSales } },
    }, {
      redeemedAt: true, saleId: true, couponId: true, campaign: true, acquisition: true, kind: true, variant: true,
      discountValue: true, coupon: { select: { sourceQrId: true, campaign: true } },
    }, row => {
      const direct = row.campaign === 'CHANNEL_SHIFT' || row.coupon?.campaign === 'CHANNEL_SHIFT';
      const source = row.coupon?.sourceQrId;
      if (qr && !direct && !source) return;
      const origin = direct ? 'Token QR' : source ? 'Cupón por QR' : row.acquisition === 'GAME' ? 'Juego' :
        row.acquisition === 'CLAIM' ? 'Galería' : row.acquisition === 'DIRECT' ? 'Directo' : 'Otros';
      const key = qr ? source || row.couponId : origin + ' · ' + couponType(row);
      const name = qr ? tokens.get(key) || 'QR sin nombre' : key;
      record({ date: localDay(row.redeemedAt), key, name, saleId: row.saleId, units: 1, amount: cents(row.discountValue) });
    });
  } else {
    await eachPage(db.sale, { partnerId, date: range, status: { in: validSales } }, {
      products: true, date: true, incentiveId: true, incentiveAmount: true,
    }, sale => {
      const date = localDay(sale.date);
      let hasReward = false;
      for (const item of orderLines(sale.products)) {
        if (!item || item.type === 'COUPON' || item.source === 'coupon') continue;
        const reward = item.type === 'INCENTIVE_REWARD' || item.source === 'incentive_reward';
        const promo = positiveId(item.promoId) || item.type === 'PROMO' || item.source === 'promo';
        const discount = getLineDirectDiscountId(item);
        const kind = reward ? 'incentives' : promo ? 'promos' : discount || item.directDiscount ? 'deals' : null;
        if (kind !== section) continue;
        const units = Math.max(1, Math.floor(Number(item.qty ?? item.quantity ?? item.cantidad) || 1));
        const name = String((discount && item.directDiscount?.title) || item.name || item.title || 'Sin nombre');
        const key = (reward ? item.incentiveId || sale.incentiveId : promo ? item.promoId : discount) || name;
        const amount = reward ? Math.abs(cents(item.price)) * units : cents(item.subtotal ?? Number(item.price) * units);
        record({ date, saleId: sale.id, key, name, units, amount });
        if (reward) hasReward = true;
      }
      // Older orders stored the reward only on the sale header.
      if (section === 'incentives' && !hasReward && (sale.incentiveId || Number(sale.incentiveAmount) > 0)) {
        record({ date, saleId: sale.id, key: sale.incentiveId || 'legacy',
          name: sale.incentiveId ? 'Incentivo #' + sale.incentiveId : 'Regalo', units: 1,
          amount: Math.abs(cents(sale.incentiveAmount)) });
      }
    });
  }
  return {
    section, today, timeZone: zone, currency: partner.currency, asOf: now.toISOString(), views,
    daily: Array.from(daily, ([date, units]) => ({ date, units })),
    periods: Object.fromEntries(Object.entries(periods).map(([key, value]) => [key, value.result()])),
  };
}
