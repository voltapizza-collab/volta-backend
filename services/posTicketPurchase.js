import { Prisma } from '@prisma/client';

// Called only at the first PAID transition, inside the existing ReadCommitted
// transaction. Serialize purchases across stores of the same customer's partner.
export async function ticketSnapshot(tx, partnerId, customerId) {
  if (!Number.isSafeInteger(customerId) || !Number.isSafeInteger(partnerId)) return {};
  const [customer] = await tx.$queryRaw`SELECT id FROM Customer
    WHERE id = ${customerId} AND partnerId = ${partnerId} FOR UPDATE`;
  if (!customer) return {};
  const prior = await tx.sale.findMany({
    where: { customerId, partnerId, status: 'PAID' }, select: { id: true }, take: 99,
  });
  // 100 is a sentinel for every purchase beyond 99, not a mutable profile counter.
  return { ticketPurchase: prior.length + 1 };
}

export function ticketPurchase(sale, data) {
  const number = data?.ticketPurchase ?? sale.historicalPurchase;
  return sale.status === 'PAID' && sale.customerId && Number.isSafeInteger(number) && number > 0
    ? Math.min(number, 100) : null;
}

// For earlier tickets only. Anchor by confirmation time (creation for cash)
// and then ID. Never backfill orders, and never query once per ticket.
export async function withHistoricalPurchases(db, rows) {
  const ids = rows.filter(s => s.status === 'PAID' && s.customerId && !ticketPurchase(s, s.customerData)).map(s => s.id);
  if (!ids.length) return rows;
  const counts = await db.$queryRaw`
    SELECT t.id, LEAST(100, COUNT(h.id)) AS ordinalNumber
    FROM Sale t JOIN Sale h ON h.partnerId = t.partnerId AND h.customerId = t.customerId
      AND h.status = 'PAID'
      AND (COALESCE(h.stripeConfirmedAt, h.createdAt), h.id) <= (COALESCE(t.stripeConfirmedAt, t.createdAt), t.id)
    WHERE t.id IN (${Prisma.join(ids)}) AND t.status = 'PAID'
    GROUP BY t.id`.catch(() => {
      // A legacy badge must never prevent the kitchen from seeing its queue.
      console.warn("[pos.ticket] historical_purchase_unavailable");
      return [];
    });
  const byId = new Map(counts.map(row => [row.id, Number(row.ordinalNumber)]));
  return rows.map(row => byId.has(row.id) ? { ...row, historicalPurchase: byId.get(row.id) } : row);
}
