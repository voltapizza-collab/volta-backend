// Only configured sizes can be sold. Price fields for deselected sizes may
// remain in the editor and must never implicitly re-enable a size.
export function validPrice(value) {
  if (typeof value !== 'number' && !(typeof value === 'string' && /^\d*\.?\d+$/.test(value.trim()))) return false;
  const cents = Math.round(Number(value) * 100);
  return Number.isSafeInteger(cents) && cents > 0;
}

export function pricedSizes(product) {
  const sizes = Array.isArray(product?.selectSize) ? product.selectSize : [];
  return [...new Set(sizes)].filter(size =>
    typeof size === 'string' && size.trim() && validPrice(product.priceBySize?.[size]));
}

export function completePrices(selectSize, priceBySize) {
  return Array.isArray(selectSize) && selectSize.length > 0 &&
    pricedSizes({ selectSize, priceBySize }).length === selectSize.length;
}

// The original catalog price must be valid even when a server-calculated
// direct discount covers the full price. Never infer a gift from a blank.
export function sellableSize(product, size) {
  const price = product?.priceBySize?.[size];
  if (product?.directDiscount && product.originalPriceBySize) {
    return validPrice(product.originalPriceBySize[size]) && (price === 0 || validPrice(price));
  }
  return validPrice(price);
}

export function pricedProducts(products) {
  return products.flatMap(product => {
    const sizes = product.directDiscount
      ? pricedSizes({ ...product, priceBySize: product.originalPriceBySize }).filter(size => sellableSize(product, size))
      : pricedSizes(product);
    if (!sizes.length) return [];
    const select = prices => Object.fromEntries(sizes.map(size => [size, prices[size]]));
    return [{
      ...product, selectSize: sizes, priceBySize: select(product.priceBySize),
      ...(product.originalPriceBySize && { originalPriceBySize: select(product.originalPriceBySize) }),
    }];
  });
}
