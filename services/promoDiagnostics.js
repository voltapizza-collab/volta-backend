import { promoRequirement } from './promoAvailability.js';
import { pricedSizes } from './catalogPrices.js';
import { loadStoreMenuProducts } from './storeMenuProducts.js';

function reasonFor(product, now) {
  if (!product) return 'catalog';
  if (!product.stocks[0]?.active) return 'disabled';
  if (product.launchAt && product.launchAt > now) return 'future';
  if (product.availableUntil && product.availableUntil <= now) return 'expired';
  if (product.ingredients.some(({ingredient}) =>
    ingredient.status !== 'ACTIVE' || !ingredient.storeStocks[0]?.active)) return 'ingredients';
  return null;
}

function diagnose(item, products, menu) {
  if (!item) return { reason:'missing', products:[] };
  const { matches, ok, required, count, choice } = promoRequirement(item, menu);
  if (ok) return null;
  const candidates = products.filter(matches);
  // A category with several sizes should only cite products for the requested size.
  const relevant = choice && item.choiceType !== 'PRODUCTS' && !item.optionProductIds?.length && item.size
    ? candidates.filter(p => p.configured.includes(item.size)) : candidates;
  const unavailable = relevant.filter(p => p.reason || !p.selectSize.length ||
    (item.size && !p.selectSize.includes(item.size))).map(p => ({
      name:p.name, reason:p.reason || 'size',
    }));
  return {
    name: (!choice && candidates[0]?.name) || (choice && (item.categoryName || item.category)) || item.name,
    size:item.size, choice, required, count, products:unavailable,
  };
}

// Read the store's actual sellable catalog once per location, even for many promos.
// Return only the names and reasons needed by this partner's backoffice.
export async function promoDiagnostics(db, partnerId, promos, now = new Date()) {
  const stores = await db.store.findMany({where:{partnerId,active:true},
    select:{id:true,storeName:true},orderBy:{id:'asc'}});
  const reports = promos.map(({id}) => ({ id, blocked:[] }));
  if (!stores.length || !promos.length) return {storeCount:stores.length, reports};
  const catalog = await db.menuPizza.findMany({where:{partnerId,type:'SELLABLE'},
    select:{id:true,name:true,category:true,categoryId:true,selectSize:true}});
  for (const store of stores) {
    const rows = await loadStoreMenuProducts(db, partnerId, store.id);
    const byId = new Map(rows.map(p => [p.id,p]));
    const products = catalog.map(p => {
      const row = byId.get(p.id);
      return {pizzaId:p.id, name:p.name, category:p.category, categoryId:p.categoryId,
        configured:Array.isArray(p.selectSize) ? p.selectSize : [], selectSize:pricedSizes(row), reason:reasonFor(row,now)};
    });
    const menu = products.filter(p => !p.reason && p.selectSize.length);
    promos.forEach((promo,index) => {
      const items = Array.isArray(promo.items) && promo.items.length ? promo.items : [null];
      const issues = items.map(item => diagnose(item,products,menu)).filter(Boolean);
      if (issues.length) reports[index].blocked.push({storeId:store.id,storeName:store.storeName,issues});
    });
  }
  return {storeCount:stores.length,reports};
}
