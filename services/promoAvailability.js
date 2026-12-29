const list = value => Array.isArray(value) ? value : [];
const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

// One matching rule for the storefront and the backoffice diagnosis.
export function promoRequirement(item, menu) {
  const choice = ['CHOICE', 'CATEGORY'].includes(String(item.type || '').trim().toUpperCase());
  const ids = list(item.optionProductIds).map(Number);
  const matches = product => {
    if (!choice) return Number(item.pizzaId) > 0 && Number(item.pizzaId) === Number(product.pizzaId);
    if (ids.length || item.choiceType === 'PRODUCTS') return ids.includes(Number(product.pizzaId));
    if (Number(item.categoryId) > 0) return Number(item.categoryId) === Number(product.categoryId);
    const category = normalize(item.categoryName || item.category || item.name);
    return Boolean(category) && category === normalize(product.category || product.categoryName);
  };
  const options = menu.filter(product => product.available !== false &&
    (!item.size || list(product.selectSize).includes(item.size)) && matches(product));
  const required = choice ? Number(item.quantity || item.qty || 1) : 1;
  const count = new Set(options.map(product => Number(product.pizzaId))).size;
  return { matches, choice, required, count, ok: Number.isInteger(required) && required > 0 && count >= required };
}

export function isPromoAvailable(promo, menu = []) {
  const items = list(promo?.items);
  return items.length > 0 && items.every(item => item && promoRequirement(item, menu).ok);
}
