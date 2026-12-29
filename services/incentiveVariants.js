import { randomUUID } from 'node:crypto';
import { sellableSize } from './catalogPrices.js';

const codes = product => Array.isArray(product?.selectSize) ? product.selectSize : [];

// Existing clients edit fixed size codes. To rename a code, submit its existing
// ID under the new key. Retired IDs cannot be imported or brought back.
export function catalogVariantIds(sizes, previous, submitted) {
  const prior = previous?.variantIdsBySize || {};
  const owned = new Set(codes(previous).map(size => prior[size]).filter(Boolean));
  const used = new Set();
  const invalid = () => { throw Object.assign(new Error('invalid_variant_identity'), { status: 409 }); };
  if (submitted != null && (typeof submitted !== 'object' || Array.isArray(submitted))) invalid();
  return Object.fromEntries(sizes.map(size => {
    const supplied = submitted && Object.hasOwn(submitted, size) ? submitted[size] : null;
    const retained = codes(previous).includes(size) ? prior[size] : null;
    if (supplied != null && (!owned.has(supplied) || (retained && retained !== supplied))) invalid();
    const id = supplied ?? retained ?? randomUUID();
    if (used.has(id)) invalid();
    used.add(id);
    return [size, id];
  }));
}

export function rewardOptions(product) {
  if (!product || (product.status && product.status !== 'ACTIVE') ||
      (product.type && product.type !== 'SELLABLE') || product.directDiscount?.isClearance) return [];
  const ids = product.variantIdsBySize || {};
  const allIds = Object.values(ids);
  return codes(product).flatMap(size => {
    const id = ids[size];
    if (typeof id !== 'string' || !id || allIds.indexOf(id) !== allIds.lastIndexOf(id) ||
        !sellableSize(product, size)) return [];
    const detail = product.descriptionBySize?.[size];
    return [{ id, size, description: typeof detail === 'string' ? detail.trim() : '' }];
  });
}

export function resolveReward(offer, product = offer?.rewardPizza) {
  if (!product || product.id !== offer?.rewardPizzaId ||
      (product.partnerId != null && offer.partnerId !== product.partnerId)) return null;
  return rewardOptions(product).find(v => v.id === offer.rewardVariantId) ?? null;
}

// Only new selections of genuinely single-size products are implicit.
export function selectedRewardId(product, id) {
  const options = rewardOptions(product);
  if (id == null && codes(product).length === 1 && options.length === 1) return options[0].id;
  return options.find(v => v.id === id)?.id ?? null;
}

// Receipts describe what was saved, even if the catalog changes later.
export function savedRewardTitle(sale) {
  const item = Array.isArray(sale?.products) &&
    sale.products.find(line => line?.type === 'INCENTIVE_REWARD' || line?.source === 'incentive_reward');
  return item ? [item.name, item.sizeDescription || item.size].filter(Boolean).join(' — ') : '';
}
