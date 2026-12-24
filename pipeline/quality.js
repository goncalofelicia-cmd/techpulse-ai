// @ts-check
// Afasta o que não é notícia: promoções, cupões, listas de compras, eventos para vender e conversas do Hacker News.

const NOT_NEWS = [
  /\b\d+ ?(%|percent) off\b/i,
  /[$£€]\d[\d,.]* off\b/i,
  /\b(coupon|promo code|discount code|gift guide)s?\b/i,
  /\bbest\b.{0,60}\bdeals\b/i,
  /\b(best|thoughtful|great|last-minute|perfect)\b.{0,30}\bgifts\b/i,
  /^(the )?(\d+ )?best\b.*(\(20\d\d\)|\bin 20\d\d\b)/i, // "6 Best Phone Plans (2026)"
  /^(ask|tell) hn\b/i, // perguntas e recados da comunidade
  /^\[(virtual event|webinar|sponsored)\]/i,
];

/**
 * @param {string} title
 * @returns {boolean}
 */
export function isNotNews(title) {
  return NOT_NEWS.some((pattern) => pattern.test(title));
}
