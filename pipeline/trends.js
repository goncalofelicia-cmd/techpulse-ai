// @ts-check
// Descobre de que se fala mais hoje do que nos últimos dias.
import { SECURITY_KINDS } from './dictionaries.js';

/** @typedef {import('./types.js').Article} Article */
/**
 * kind é também o nome do filtro na página Explorar. "usual" é quantas seriam de esperar num dia normal.
 * @typedef {{ kind: 'empresa' | 'tecnologia' | 'tema', name: string, today: number, usual: number, sources: number, articles: string[] }} Trend
 * @typedef {{ days: number, rising: Trend[], top: Trend[] }} Trends
 */

const DAY = 24 * 3_600_000;
const COMPARE_DAYS = 7;
const MIN_HISTORY = 2; // dias anteriores precisos para poder comparar
const MIN_ARTICLES = 3;
const MIN_SOURCES = 2;

// Temas largos ("Software", "Ciência") andam sempre cheios: não dizem nada sobre o dia.
const TOPICS = new Set(['startups', ...Object.keys(SECURITY_KINDS)]);

/** @param {Article} article @returns {[Trend['kind'], string][]} */
const subjects = (article) => [
  ...article.companies.map((name) => /** @type {[Trend['kind'], string]} */ (['empresa', name])),
  ...article.technologies.map((name) => /** @type {[Trend['kind'], string]} */ (['tecnologia', name])),
  ...article.subcategories.filter((id) => TOPICS.has(id)).map((id) => /** @type {[Trend['kind'], string]} */ (['tema', id])),
];

/**
 * @param {Article[]} articles
 * @param {Date} now
 * @returns {Trends}
 */
export function findTrends(articles, now) {
  const age = (/** @type {Article} */ a) => now.getTime() - Date.parse(String(a.publishedAt));
  // O arXiv entrega sempre os 30 artigos mais recentes, por isso a quantidade não quer dizer nada.
  const counted = articles.filter((a) => a.sourceId !== 'arxiv' && age(a) <= (COMPARE_DAYS + 1) * DAY);
  const today = counted.filter((a) => age(a) <= DAY);
  const before = counted.filter((a) => age(a) > DAY);

  const oldest = Math.max(0, ...counted.map(age));
  const history = Math.round(oldest / DAY) - 1;
  const days = history >= MIN_HISTORY ? Math.min(COMPARE_DAYS, history) : 0;

  /** @type {Map<string, number>} */
  const countBefore = new Map();
  for (const key of before.flatMap(subjects).map(String)) countBefore.set(key, (countBefore.get(key) ?? 0) + 1);

  /** @type {Map<string, { kind: Trend['kind'], name: string, list: Article[] }>} */
  const groups = new Map();
  for (const article of today) {
    for (const [kind, name] of subjects(article)) {
      const key = String([kind, name]);
      if (!groups.has(key)) groups.set(key, { kind, name, list: [] });
      groups.get(key)?.list.push(article);
    }
  }

  const found = [...groups].map(([key, { kind, name, list }]) => {
    // Compara fatias e não quantidades: num dia com o dobro das notícias, o dobro de um tema é normal.
    const expected = before.length > 0 ? ((countBefore.get(key) ?? 0) / before.length) * today.length : 0;
    return {
      kind,
      name,
      today: list.length,
      usual: Math.round(expected * 10) / 10,
      sources: new Set(list.flatMap((a) => [a.sourceId, ...a.alsoIn.map((o) => o.sourceId)])).size,
      articles: list.toSorted((a, b) => b.relevance - a.relevance).slice(0, 4).map((a) => a.id),
    };
  }).filter((t) => t.today >= MIN_ARTICLES && t.sources >= MIN_SOURCES);

  // Quanto acima do normal, dando menos peso a números pequenos, que variam por acaso.
  const surprise = (/** @type {Trend} */ t) => (t.today - t.usual) / Math.sqrt(t.usual + 1);
  return {
    days,
    rising: days === 0 ? [] : found.filter((t) => t.today >= 1.5 * t.usual && t.today - t.usual >= 1.5).sort((a, b) => surprise(b) - surprise(a)).slice(0, 8),
    top: found.toSorted((a, b) => b.today - a.today || b.sources - a.sources || a.name.localeCompare(b.name)).slice(0, 12),
  };
}
