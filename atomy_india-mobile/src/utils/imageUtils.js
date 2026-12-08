import { Image } from 'react-native';

const FALLBACK_PRODUCT_IMG = 'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

/**
 * Normalizes product image URLs for fast, reliable parallel loading on mobile.
 * Preserves or applies ?w=480&h=480 on image.atomy.com product thumbnails so cards
 * don't stall downloading multi-MB uncompressed files simultaneously.
 */
export function getHighResImageUrl(url, fullRes = false) {
  if (!url || typeof url !== 'string') return url;
  const trimmed = url.trim();
  if (!trimmed) return FALLBACK_PRODUCT_IMG;

  if (fullRes) {
    return trimmed
      .replace(/[?&]w=\d+&h=\d+/g, '')
      .replace(/[?&]w=\d+/g, '')
      .replace(/[?&]h=\d+/g, '')
      .replace(/\?$/, '');
  }

  if (trimmed.includes('image.atomy.com/IN/goods/') && !/[?&]w=\d+/.test(trimmed)) {
    return `${trimmed}${trimmed.includes('?') ? '&' : '?'}w=480&h=480`;
  }

  return trimmed;
}

const prefetchedUrls = new Set();

/**
 * Preloads product thumbnail URLs in the background so Home & Category grids
 * render all images together without stalling.
 */
export function prefetchProductImages(products = []) {
  if (!Array.isArray(products) || typeof Image?.prefetch !== 'function') return;
  const urls = [];
  for (const p of products) {
    const raw = p?.image || p?.img;
    if (!raw || typeof raw !== 'string') continue;
    const uri = getHighResImageUrl(raw);
    if (uri && !prefetchedUrls.has(uri)) {
      prefetchedUrls.add(uri);
      urls.push(uri);
    }
  }
  if (urls.length === 0) return;

  // Prefetch in small parallel waves to avoid saturating mobile OkHttp pool
  const BATCH_SIZE = 6;
  (async () => {
    for (let i = 0; i < urls.length; i += BATCH_SIZE) {
      const batch = urls.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(batch.map((u) => Image.prefetch(u).catch(() => false)));
    }
  })();
}

export { FALLBACK_PRODUCT_IMG };
export default getHighResImageUrl;
