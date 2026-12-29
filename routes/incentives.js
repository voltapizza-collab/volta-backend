import { incentiveCalendar } from '../services/incentiveSchedule.js';
import { resolveReward, selectedRewardId } from '../services/incentiveVariants.js';
import { pricedProducts } from '../services/catalogPrices.js';
import express from "express";

const parsePositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const asNumberOrNull = (value) => {
  if (value === "" || value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const asDateOrNull = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const cleanDays = (value) => {
  if (!Array.isArray(value)) return null;
  const days = value
    .map(Number)
    .filter((day) => Number.isInteger(day) && day >= 0 && day <= 6);

  return days.length ? [...new Set(days)].sort() : null;
};

const asMinutesOrNull = (value) => {
  const parsed = asNumberOrNull(value);
  return Number.isInteger(parsed) && parsed >= 0 && parsed <= 1440 ? parsed : null;
};

const expandWindow = (start, end) => {
  if (start == null || end == null) return [[0, 1440]];
  if (start <= end) return [[start, end]];
  return [
    [start, 1440],
    [0, end],
  ];
};

const windowsOverlap = (aStart, aEnd, bStart, bEnd) => {
  const aParts = expandWindow(aStart, aEnd);
  const bParts = expandWindow(bStart, bEnd);

  return aParts.some(([aStartPart, aEndPart]) =>
    bParts.some(([bStartPart, bEndPart]) => aStartPart < bEndPart && bStartPart < aEndPart)
  );
};

const incentiveCollision = (newIncentive, existing) => {
  const begins = Math.max(Date.now(), +newIncentive.startsAt || 0, +existing.startsAt || 0);
  const ends = Math.min(newIncentive.endsAt?.getTime() ?? Infinity, existing.endsAt?.getTime() ?? Infinity);
  if (begins >= ends) return false;
  const newDays = Array.isArray(newIncentive.daysActive) ? newIncentive.daysActive : [];
  const existingDays = Array.isArray(existing.daysActive) ? existing.daysActive : [];
  const shareDay =
    !newDays.length ||
    !existingDays.length ||
    newDays.some((day) => existingDays.includes(day));

  if (!shareDay) return false;

  return windowsOverlap(
    newIncentive.windowStart,
    newIncentive.windowEnd,
    existing.windowStart,
    existing.windowEnd
  );
};

const invalidVariant = res => res.status(409).json({
  ok: false, error: 'reward_variant_unavailable',
  message: 'Selecciona una presentación disponible del producto y vuelve a guardar el incentivo.',
});

function availabilityWarning(product) {
  if (!product?.stocks) return null;
  if (product.availableUntil && product.availableUntil <= new Date()) return "Ha finalizado la disponibilidad del producto.";
  if (product.launchAt && product.launchAt > new Date()) return "El producto todavía no está disponible.";
  if (!product.stocks.length) return "Producto sin sucursales disponibles.";
  const disabled = product.stocks.filter(stock => !stock.active).map(stock => stock.store.storeName);
  return disabled.length ? "Producto desactivado en " + disabled.join(", ") : null;
}

const serializeIncentive = (incentive) => ({
  id: incentive.id,
  partnerId: incentive.partnerId,
  name: incentive.name,
  triggerMode: incentive.triggerMode,
  fixedAmount: incentive.fixedAmount,
  percentOverAvg: incentive.percentOverAvg,
  rewardPizzaId: incentive.rewardPizzaId,
  rewardVariantId: incentive.rewardVariantId,
  rewardVariant: resolveReward(incentive),
  availabilityWarning: availabilityWarning(incentive.rewardPizza),
  rewardPizza: incentive.rewardPizza
    ? {
        id: incentive.rewardPizza.id,
        name: incentive.rewardPizza.name,
        category: incentive.rewardPizza.category,
        image: incentive.rewardPizza.image,
        status: incentive.rewardPizza.status,
        selectSize: incentive.rewardPizza.selectSize,
        priceBySize: incentive.rewardPizza.priceBySize,
      }
    : null,
  active: incentive.active,
  startsAt: incentive.startsAt,
  endsAt: incentive.endsAt,
  daysActive: Array.isArray(incentive.daysActive) ? incentive.daysActive : [],
  windowStart: incentive.windowStart,
  windowEnd: incentive.windowEnd,
  createdAt: incentive.createdAt,
  updatedAt: incentive.updatedAt,
});

const getRewardPizza = async (prisma, partnerId, rewardPizzaId) => {
  const rewardId = parsePositiveInt(rewardPizzaId);
  if (!rewardId) return null;

  return prisma.menuPizza.findFirst({
    where: {
      id: rewardId,
      partnerId,
      status: "ACTIVE",
      type: "SELLABLE",
    },
  });
};

const assertNoActiveCollision = async (prisma, partnerId, candidate, excludeId = null) => {
  if (!candidate.active) return null;

  const existing = await prisma.incentive.findMany({
    where: {
      partnerId,
      active: true,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
  });

  return existing.find((incentive) => incentiveCollision(candidate, incentive)) || null;
};

const buildScheduleCandidate = (payload, current = {}) => ({
  active: payload.active ?? current.active ?? false,
  startsAt: payload.startsAt !== undefined ? asDateOrNull(payload.startsAt) : current.startsAt,
  endsAt: payload.endsAt !== undefined ? asDateOrNull(payload.endsAt) : current.endsAt,
  daysActive: payload.daysActive !== undefined ? cleanDays(payload.daysActive) : current.daysActive,
  windowStart:
    payload.windowStart !== undefined ? asMinutesOrNull(payload.windowStart) : current.windowStart,
  windowEnd: payload.windowEnd !== undefined ? asMinutesOrNull(payload.windowEnd) : current.windowEnd,
});

export default function incentivesRoutes(prisma) {
  const router = express.Router();

  router.get("/", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId_required" });
    }

    try {
      const incentives = await prisma.incentive.findMany({
        where: { partnerId },
        orderBy: [{ active: "desc" }, { windowStart: "asc" }, { createdAt: "desc" }],
        include: { rewardPizza: { include: { stocks: { select: { active: true, store: { select: { storeName: true } } } } } } },
      });

      return res.json({ ok: true, incentives: incentives.map(serializeIncentive) });
    } catch (error) {
      console.error("[incentives.get] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.get("/active/one", async (req, res) => {
    const partnerId = parsePositiveInt(req.query.partnerId);
    if (!partnerId) {
      return res.status(400).json({ ok: false, error: "partnerId_required" });
    }

    try {
      const timeZone = process.env.TIMEZONE || "Europe/Madrid";
      const storeId = parsePositiveInt(req.query.storeId);
      const stock = { some: { storeId, active: true } };
      const incentives = await prisma.incentive.findMany({
        where: {
          partnerId, active: true,
          ...(storeId && { rewardPizza: {
            stocks: stock,
            ingredients: { every: { ingredient: { status: "ACTIVE", storeStocks: stock } } },
          } }),
        },
        orderBy: [{ windowStart: "asc" }, { id: "asc" }],
        include: { rewardPizza: true },
      });

      const now = Date.now();
      const schedule = incentiveCalendar(now, timeZone);
      let active = null;
      let next = null;
      let earliest = Infinity;
      for (const candidate of incentives) {
        if (!resolveReward(candidate)) continue;
        const [rewardPizza] = pricedProducts([candidate.rewardPizza]);
        if (!rewardPizza) continue;
        const incentive = { ...candidate, rewardPizza };
        const { activeUntil, nextAt } = schedule(incentive);
        if (!active && activeUntil > now) {
          active = {
            ...serializeIncentive(incentive),
            endsInMs: Number.isFinite(activeUntil) ? activeUntil - now : null,
          };
        }
        if (nextAt < earliest) {
          earliest = nextAt;
          next = {
            ...serializeIncentive(incentive),
            scheduledAt: new Date(nextAt).toISOString(),
            timeZone,
            startsInMs: nextAt - now,
          };
        }
      }

      return res.json({ ok: true, active, next });
    } catch (error) {
      console.error("[incentives.active] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.post("/", async (req, res) => {
    const partnerId = parsePositiveInt(req.body.partnerId);
    const name = String(req.body.name || "").trim();
    const rewardPizzaId = parsePositiveInt(req.body.rewardPizzaId);
    const triggerMode = req.body.triggerMode;

    if (!partnerId || !name || !rewardPizzaId || !triggerMode) {
      return res.status(400).json({ ok: false, error: "missing_required_fields" });
    }

    if (!["FIXED", "SMART_AVG_TICKET"].includes(triggerMode)) {
      return res.status(400).json({ ok: false, error: "invalid_trigger_mode" });
    }

    if ((req.body.windowStart != null && req.body.windowEnd == null) || (req.body.windowStart == null && req.body.windowEnd != null)) {
      return res.status(400).json({ ok: false, error: "bad_time_window" });
    }

    try {
      const rewardPizza = await getRewardPizza(prisma, partnerId, rewardPizzaId);
      if (!rewardPizza) {
        return res.status(404).json({ ok: false, error: "reward_pizza_not_found" });
      }

      const rewardVariantId = selectedRewardId(rewardPizza, req.body.rewardVariantId);
      if (!rewardVariantId) return invalidVariant(res);
      const candidate = buildScheduleCandidate(req.body);
      const collision = await assertNoActiveCollision(prisma, partnerId, candidate);
      if (collision) {
        return res.status(409).json({
          ok: false,
          error: "schedule_conflict",
          message: `Horario en conflicto con incentivo "${collision.name}"`,
        });
      }

      const incentive = await prisma.incentive.create({
        data: {
          partnerId,
          name,
          triggerMode,
          fixedAmount: triggerMode === "FIXED" ? asNumberOrNull(req.body.fixedAmount) : null,
          percentOverAvg:
            triggerMode === "SMART_AVG_TICKET" ? asNumberOrNull(req.body.percentOverAvg) : null,
          rewardPizzaId,
          rewardVariantId,
          active: Boolean(req.body.active),
          startsAt: asDateOrNull(req.body.startsAt),
          endsAt: asDateOrNull(req.body.endsAt),
          daysActive: cleanDays(req.body.daysActive),
          windowStart: asMinutesOrNull(req.body.windowStart),
          windowEnd: asMinutesOrNull(req.body.windowEnd),
        },
        include: { rewardPizza: true },
      });

      return res.json({ ok: true, incentive: serializeIncentive(incentive) });
    } catch (error) {
      console.error("[incentives.post] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.patch("/:id/renew", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body?.partnerId);
    const { startsAt, endsAt, updatedAt } = req.body || {};
    const validInstant = value => typeof value === "string" && asDateOrNull(value)?.toISOString() === value;
    if (!id || !partnerId || !validInstant(updatedAt) || !validInstant(startsAt) || !validInstant(endsAt) ||
        Date.parse(endsAt) <= Math.max(Date.now(), Date.parse(startsAt))) {
      return res.status(400).json({ ok:false, error:"invalid_dates" });
    }
    const dates = { startsAt: new Date(startsAt), endsAt: new Date(endsAt) };
    try {
      const result = await prisma.$transaction(async tx => {
        const existing = await tx.incentive.findFirst({ where:{ id, partnerId }, include:{ rewardPizza:true } });
        if (!existing) return { error:"incentive_not_found" };
        if (!existing.endsAt || existing.endsAt > new Date() || existing.updatedAt.toISOString() !== updatedAt) {
          return { error:"incentive_changed" };
        }
        if (!resolveReward(existing)) return { error:"reward_variant_unavailable" };
        const proposal = { ...existing, ...dates, active:true };
        const { activeUntil, nextAt } = incentiveCalendar(Date.now(), process.env.TIMEZONE || "Europe/Madrid")(proposal);
        if (!activeUntil && !nextAt) return { error:"no_valid_window" };
        const collision = await assertNoActiveCollision(tx, partnerId, proposal, id);
        if (collision) return { error:"schedule_conflict", conflict:collision.name };
        const updated = await tx.incentive.updateMany({
          where: { id, partnerId, updatedAt:existing.updatedAt, endsAt:existing.endsAt },
          data: { ...dates, active:true },
        });
        return updated.count === 1 ? { ok:true } : { error:"incentive_changed" };
      }, { isolationLevel:"Serializable" });
      if (result.error) return res.status(result.error === "incentive_not_found" ? 404 : 409).json({ ok:false, ...result });
      return res.json(result);
    } catch (error) {
      if (error.code === "P2034") return res.status(409).json({ ok:false, error:"incentive_changed" });
      console.error("[incentives.renew]", error.code);
      return res.status(500).json({ ok:false, error:"server" });
    }
  });

  router.patch("/:id/activate", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);
    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const existing = await prisma.incentive.findFirst({
        where: { id, partnerId },
        include: { rewardPizza: true },
      });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "incentive_not_found" });
      }

      if (!resolveReward(existing)) return invalidVariant(res);
      const collision = await assertNoActiveCollision(
        prisma,
        partnerId,
        {
          active: true,
          startsAt: existing.startsAt,
          endsAt: existing.endsAt,
          daysActive: existing.daysActive,
          windowStart: existing.windowStart,
          windowEnd: existing.windowEnd,
        },
        id
      );

      if (collision) {
        return res.status(409).json({
          ok: false,
          error: "schedule_conflict",
          message: `Horario en conflicto con incentivo "${collision.name}"`,
        });
      }

      const incentive = await prisma.incentive.update({
        where: { id },
        data: { active: true },
        include: { rewardPizza: true },
      });

      return res.json({ ok: true, incentive: serializeIncentive(incentive) });
    } catch (error) {
      console.error("[incentives.activate] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.patch("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.body.partnerId || req.query.partnerId);
    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const existing = await prisma.incentive.findFirst({
        where: { id, partnerId },
      });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "incentive_not_found" });
      }

      const data = {};
      if (req.body.name != null) data.name = String(req.body.name).trim();
      if (req.body.triggerMode != null) {
        if (!["FIXED", "SMART_AVG_TICKET"].includes(req.body.triggerMode)) {
          return res.status(400).json({ ok: false, error: "invalid_trigger_mode" });
        }
        data.triggerMode = req.body.triggerMode;
      }
      if (req.body.active != null) data.active = Boolean(req.body.active);
      if (req.body.startsAt !== undefined) data.startsAt = asDateOrNull(req.body.startsAt);
      if (req.body.endsAt !== undefined) data.endsAt = asDateOrNull(req.body.endsAt);
      if (req.body.daysActive !== undefined) data.daysActive = cleanDays(req.body.daysActive);

      if ((req.body.windowStart != null && req.body.windowEnd == null) || (req.body.windowStart == null && req.body.windowEnd != null)) {
        return res.status(400).json({ ok: false, error: "bad_time_window" });
      }
      if (req.body.windowStart !== undefined) data.windowStart = asMinutesOrNull(req.body.windowStart);
      if (req.body.windowEnd !== undefined) data.windowEnd = asMinutesOrNull(req.body.windowEnd);

      const rewardPizzaId = parsePositiveInt(req.body.rewardPizzaId ?? existing.rewardPizzaId);
      const rewardPizza = await getRewardPizza(prisma, partnerId, rewardPizzaId);
      if (!rewardPizza) return res.status(404).json({ ok: false, error: "reward_pizza_not_found" });
      const sameProduct = rewardPizzaId === existing.rewardPizzaId;
      // A stale or missing binding on an existing reward requires explicit repair.
      const requested = req.body.rewardVariantId ?? (sameProduct ? existing.rewardVariantId : null);
      if (sameProduct && !requested) return invalidVariant(res);
      const rewardVariantId = selectedRewardId(rewardPizza, requested);
      if (!rewardVariantId) return invalidVariant(res);
      data.rewardPizzaId = rewardPizzaId;
      data.rewardVariantId = rewardVariantId;

      const nextTriggerMode = data.triggerMode || existing.triggerMode;
      if (nextTriggerMode === "FIXED") {
        data.fixedAmount = asNumberOrNull(req.body.fixedAmount ?? existing.fixedAmount);
        data.percentOverAvg = null;
      }

      if (nextTriggerMode === "SMART_AVG_TICKET") {
        data.percentOverAvg = asNumberOrNull(req.body.percentOverAvg ?? existing.percentOverAvg);
        data.fixedAmount = null;
      }

      const candidate = buildScheduleCandidate(req.body, existing);
      const collision = await assertNoActiveCollision(prisma, partnerId, candidate, id);
      if (collision) {
        return res.status(409).json({
          ok: false,
          error: "schedule_conflict",
          message: `Horario en conflicto con incentivo "${collision.name}"`,
        });
      }

      const incentive = await prisma.incentive.update({
        where: { id },
        data,
        include: { rewardPizza: true },
      });

      return res.json({ ok: true, incentive: serializeIncentive(incentive) });
    } catch (error) {
      console.error("[incentives.patch] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  router.delete("/:id", async (req, res) => {
    const id = parsePositiveInt(req.params.id);
    const partnerId = parsePositiveInt(req.query.partnerId);
    if (!id || !partnerId) {
      return res.status(400).json({ ok: false, error: "bad_payload" });
    }

    try {
      const existing = await prisma.incentive.findFirst({
        where: { id, partnerId },
        select: { id: true },
      });

      if (!existing) {
        return res.status(404).json({ ok: false, error: "incentive_not_found" });
      }

      await prisma.incentive.delete({ where: { id } });
      return res.json({ ok: true });
    } catch (error) {
      console.error("[incentives.delete] error:", error);
      return res.status(500).json({ ok: false, error: "server" });
    }
  });

  return router;
}
