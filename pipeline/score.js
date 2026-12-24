// @ts-check
// Dá a cada notícia uma nota de 0 a 100, para saber o que mostrar primeiro.

const SOURCE_POINTS = { 1: 30, 2: 20, 3: 10 };

/**
 * @param {{ publishedAt: string | null, coverage: number, points?: number, companies: string[], technologies: string[], subcategories: string[], category?: string }} article
 * @param {1 | 2 | 3} tier importância da fonte (1 = maior)
 * @param {Date} now
 * @returns {number}
 */
export function relevance(article, tier, now) {
  const hours = article.publishedAt ? (now.getTime() - Date.parse(article.publishedAt)) / 3_600_000 : Infinity;

  const source = SOURCE_POINTS[tier];
  const coverage = Math.min(30, (article.coverage - 1) * 15); // cada fonte extra: +15
  const community = Math.min(20, Math.round(Math.log10((article.points ?? 0) + 1) * 7)); // Hacker News
  const recency = Math.round(20 * Math.min(1, Math.max(0, 1 - hours / 48))); // chega a 0 ao fim de 2 dias
  const interest = Math.min(10, 5 * (article.companies.length + article.technologies.length));

  const isTech = article.category === 'ia' || interest > 0 || article.subcategories.length > 0;
  const offTopic = isTech ? 0 : -15; // ex.: cinema ou política num site de tecnologia

  return Math.max(0, Math.min(100, source + coverage + community + recency + interest + offTopic));
}
