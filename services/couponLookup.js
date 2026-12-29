export const normalizeCouponInputCode = (value = "") =>
  String(value || "").trim().toUpperCase().replace(/\s+/g, "");

const buildCouponLookupCodes = (code) => {
  const normalized = normalizeCouponInputCode(code);
  if (!normalized) return [];

  const candidates = [normalized];
  if (!normalized.startsWith("VOL-")) {
    candidates.push(`VOL-${normalized}`);
  }

  return [...new Set(candidates)];
};

export const findCouponByInputCode = async (prisma, code, select) => {
  const candidates = buildCouponLookupCodes(code);
  if (!candidates.length) return null;

  const rows = await prisma.coupon.findMany({
    where: { code: { in: candidates } },
    ...(select && { select: { ...select, code: true } }),
  });

  return rows.sort(
    (left, right) => candidates.indexOf(left.code) - candidates.indexOf(right.code)
  )[0] || null;
};
