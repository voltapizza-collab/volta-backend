// Public, single-line copy. Only keep keys for the product's enabled sizes.
export function parseSizeDescriptions(value, sizes) {
  function invalid() {
    throw Object.assign(new Error('invalid_size_description'), { status: 400 });
  }
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { invalid(); }
  }
  if (value == null) return {};
  if (typeof value !== 'object' || Array.isArray(value)) invalid();
  const entries = [];
  for (const size of sizes) {
    if (!Object.hasOwn(value, size)) continue;
    if (typeof value[size] !== 'string') invalid();
    const text = value[size].replace(/[\p{Cc}\s]+/gu, ' ').trim();
    if (text.length > 40) invalid();
    if (text) entries.push([size, text]);
  }
  return Object.fromEntries(entries);
}

function detail(product, size) {
  const text = product?.descriptionBySize?.[size];
  return typeof text === 'string' ? text.trim() : '';
}

// Use the validated partner menu even when the line came from a previous order.
export function withSizeDescription(line, byId, { half = false } = {}) {
  const result = { ...line };
  delete result.sizeDescription;
  delete result.descriptionBySize;
  let description;
  if (half) {
    const a = detail(byId.get(Number(line.leftPizzaId)), line.size);
    const b = detail(byId.get(Number(line.rightPizzaId)), line.size);
    description = a === b ? a : [a && 'A · ' + a, b && 'B · ' + b].filter(Boolean).join(' / ');
  } else {
    description = detail(byId.get(Number(line.pizzaId)), line.size);
  }
  if (description) result.sizeDescription = description;
  return result;
}
