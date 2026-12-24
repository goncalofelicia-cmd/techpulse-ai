// @ts-check
// Afasta o que não é notícia: promoções, cupões e listas de compras.

const PROMOTIONAL = [
  /\b\d+ ?(%|percent) off\b/i,
  /[$£€]\d[\d,.]* off\b/i,
  /\b(coupon|promo code|discount code|gift guide)s?\b/i,
  /\bbest\b.{0,60}\bdeals\b/i,
  /\b(best|thoughtful|great|last-minute|perfect)\b.{0,30}\bgifts\b/i,
  /^(the )?(\d+ )?best\b.*(\(20\d\d\)|\bin 20\d\d\b)/i, // "6 Best Phone Plans (2026)"
];

/**
 * @param {string} title
 * @returns {boolean}
 */
export function isPromotional(title) {
  return PROMOTIONAL.some((pattern) => pattern.test(title));
}
