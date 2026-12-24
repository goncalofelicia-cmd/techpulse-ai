// @ts-check
// Escolhe notícias parecidas com o que a pessoa gosta ou está a ler.

/** @typedef {import('../../pipeline/types.js').Article} Article */

/**
 * Notícias por ler sobre os temas escolhidos nas Preferências ou lidos com frequência.
 * @param {Article[]} articles
 * @param {{ topics: string[], history: { subcategories: string[], tags: string[] }[], read: Set<string> }} taste
 * @param {number} [count]
 */
export function recommend(articles, { topics, history, read }, count = 6) {
  /** @type {Map<string, number>} */
  const interest = new Map();
  const add = (/** @type {string} */ name, /** @type {number} */ amount) => interest.set(name, (interest.get(name) ?? 0) + amount);
  for (const item of history.slice(0, 50)) for (const name of [...item.subcategories, ...item.tags]) add(name, 1);
  // Muitas leituras do mesmo tema contam cada vez menos, para não ficar sempre igual.
  for (const [name, amount] of interest) interest.set(name, Math.min(10, 4 * Math.log2(1 + amount)));
  for (const topic of topics) add(topic, 25); // o que foi escolhido à mão pesa mais

  return articles
    .filter((a) => !read.has(a.id))
    .map((a) => ({ a, match: [...a.subcategories, ...a.tags].reduce((sum, name) => sum + (interest.get(name) ?? 0), 0) }))
    .filter(({ match }) => match > 0)
    .sort((x, y) => Math.min(60, y.match) + y.a.relevance - (Math.min(60, x.match) + x.a.relevance))
    .slice(0, count)
    .map(({ a }) => a);
}

/**
 * @param {{ id: string, companies?: string[], technologies?: string[], subcategories: string[] }} article
 * @param {Article[]} all
 * @param {number} [count]
 */
export function related(article, all, count = 4) {
  const shared = (/** @type {string[]} */ a = [], /** @type {string[]} */ b = []) => a.filter((x) => b.includes(x)).length;
  return all
    .filter((other) => other.id !== article.id)
    .map((other) => ({
      other,
      score: 3 * shared(article.companies, other.companies) + 3 * shared(article.technologies, other.technologies) + 2 * shared(article.subcategories, other.subcategories),
    }))
    .filter(({ score }) => score >= 3)
    .sort((x, y) => y.score - x.score || y.other.relevance - x.other.relevance)
    .slice(0, count)
    .map(({ other }) => other);
}
