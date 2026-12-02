import { OFFICIAL_DISTRIBUTOR_PRICES } from '../data/officialDistributorPrices';

/**
 * Resolves official Atomy India retail, MRP, member DP price, and PV for any product/cart item.
 * Always preserves official DP prices instead of re-discounting them.
 */
export function resolveProductPricing(item, isMember = false) {
  if (!item) {
    return { rawPrice: 0, mrp: 0, dpPrice: 0, activePrice: 0, pv: 0 };
  }

  const prodId = item.id || item.productId;
  const official = prodId && OFFICIAL_DISTRIBUTOR_PRICES ? OFFICIAL_DISTRIBUTOR_PRICES[prodId] : null;
  const rawPrice = Number(item.price) || (official ? official.mrp || official.dpPrice : 1000);

  let mrp = Number(item.originalPrice || item.mrp || 0);
  if (!mrp || mrp < rawPrice) {
    if (official && official.mrp) {
      mrp = official.mrp;
    } else {
      mrp = Math.round(rawPrice * 1.18);
    }
  }

  const explicitDp = Number(official?.dpPrice || item.dpPrice || 0);
  const dpPrice = explicitDp > 0 ? explicitDp : Math.round(rawPrice * 0.85);
  const activePrice = isMember ? dpPrice : rawPrice;
  const pv = Number(official?.pv || item.pv || 0) || Math.round(rawPrice * 4.5);

  return { rawPrice, mrp, dpPrice, activePrice, pv };
}
