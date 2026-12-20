const fields = { id: true, active: true, acceptingOrders: true, operationsPaused: true };
const pageSize = 10;

// All writers, including checkout, take this store's lock before the effective change.
export function changeStorePause(db, storeId, paused) {
  return db.$transaction(async tx => {
    await tx.$queryRawUnsafe('SELECT id FROM Store WHERE id = ? FOR UPDATE', storeId);
    const store = await tx.store.findUnique({ where: { id: storeId }, select: fields });
    if (!store || store.operationsPaused === paused) return store;
    const open = await tx.storePause.findFirst({ where: { storeId, resumedAt: null, endKnown: true }, orderBy: { id: 'desc' } });
    if (paused) {
      // A stale open row can only come from an older writer during rollout.
      if (open) await tx.storePause.update({ where: { id: open.id }, data: { endKnown: false } });
      await tx.storePause.create({ data: { storeId } });
    } else {
      const [{ now }] = await tx.$queryRawUnsafe('SELECT CURRENT_TIMESTAMP(3) AS now');
      if (open) await tx.storePause.update({ where: { id: open.id }, data: { resumedAt: now } });
      else await tx.storePause.create({ data: { storeId, startKnown: false, startedAt: now, resumedAt: now } });
    }
    return tx.store.update({ where: { id: storeId }, data: { operationsPaused: paused }, select: fields });
  }, { isolationLevel: 'ReadCommitted' });
}

// Only orders accepted by Volta count. An unpaid Stripe attempt is not an order.
// Cash is accepted at creation, independently of when the customer pays on site.
// Never select the full customerData object or use the scheduled delivery time.
async function receivedDuring(tx, store, pause, until) {
  const sales = await tx.$queryRaw`
    SELECT code, createdAt, createdAt AS confirmedAt, 'cash' AS method
    FROM Sale
    WHERE storeId = ${store.id} AND partnerId = ${store.partnerId}
      AND channel = 'WEB' AND type = 'WEB_ORDER'
      AND createdAt >= ${pause.startedAt} AND createdAt < ${until}
      AND JSON_UNQUOTE(JSON_EXTRACT(customerData, '$.paymentMode')) = 'cash'
      AND status IN ('PAID','CANCELED')
    UNION ALL
    SELECT code, createdAt, stripeConfirmedAt AS confirmedAt, 'stripe' AS method
    FROM Sale
    WHERE storeId = ${store.id} AND partnerId = ${store.partnerId}
      AND channel = 'WEB' AND type = 'WEB_ORDER'
      AND stripeConfirmedAt >= ${pause.startedAt} AND stripeConfirmedAt < ${until}
    ORDER BY confirmedAt DESC, code
  `;
  const orders = sales.map(row => ({ ...row, prior: row.method === 'stripe' && row.createdAt < pause.startedAt }));
  const prior = orders.filter(order => order.prior).length;
  return { ...pause, orders, prior, newOrders: orders.length - prior };
}

export function storePauseHistory(db, storeId, before) {
  return db.$transaction(async tx => {
    const store = await tx.store.findUnique({ where: { id: storeId }, select: { id: true, storeName: true, partnerId: true, operationsPaused: true } });
    if (!store) return null;
    const [{ now }] = await tx.$queryRawUnsafe('SELECT CURRENT_TIMESTAMP(3) AS now');
    const rows = await tx.storePause.findMany({
      where: { storeId, ...(before ? { id: { lt: before } } : {}) },
      orderBy: { id: 'desc' }, take: pageSize + 1,
      select: { id: true, startedAt: true, resumedAt: true, startKnown: true, endKnown: true },
    });
    const pauses = [];
    for (const row of rows.slice(0, pageSize)) {
      // If an older server resumed without recording an end, no order can be
      // reliably attributed to that interval. Do not show a fabricated zero.
      const incomplete = row.endKnown === false || (!row.resumedAt && !store.operationsPaused) ||
        (!row.startKnown && row.resumedAt && +row.resumedAt === +row.startedAt);
      if (incomplete) pauses.push({ ...row, incomplete: true, orders: [], prior: null, newOrders: null });
      else pauses.push(await receivedDuring(tx, store, row, row.resumedAt || now));
    }
    return {
      storeId, storeName: store.storeName, timeZone: process.env.TIMEZONE || 'Europe/Madrid',
      asOf: now, pauses, next: rows.length > pageSize ? pauses.at(-1).id : null,
    };
  }, { isolationLevel: 'RepeatableRead' });
}
