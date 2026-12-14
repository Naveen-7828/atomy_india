export const FALLBACK_PRODUCT_IMAGE =
  'https://resources.atomy.com/20261001111257/common/images/no_img_square.jpg';

export const SVG_FALLBACK_IMAGE =
  "data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300' viewBox='0 0 300 300'%3E%3Crect width='300' height='300' fill='%23f5f6f8'/%3E%3Cpath d='M100 180 L130 140 L160 170 L200 120 L230 180 Z' fill='%23d0d5dd'/%3E%3Ccircle cx='125' cy='120' r='15' fill='%23d0d5dd'/%3E%3Ctext x='50%25' y='75%25' dominant-baseline='middle' text-anchor='middle' font-family='sans-serif' font-size='13' fill='%23888888'%3EAtomy Product%3C/text%3E%3C/svg%3E";

export function handleProductImageError(e) {
  const img = e?.currentTarget;
  if (!img) return;
  if (img.dataset.fallbackStage === 'svg') return;
  if (img.src !== FALLBACK_PRODUCT_IMAGE && img.dataset.fallbackStage !== 'official') {
    img.dataset.fallbackStage = 'official';
    img.src = FALLBACK_PRODUCT_IMAGE;
  } else {
    img.dataset.fallbackStage = 'svg';
    img.src = SVG_FALLBACK_IMAGE;
  }
}
