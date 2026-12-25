// @ts-check
// Pesquisa, filtros e ordenação. Só contas: não mexe na página, por isso é fácil de testar.
import { dayKey } from './format.js';
import { TOPICS } from './labels.js';

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {'q' | 'categoria' | 'tema' | 'empresa' | 'tecnologia' | 'fonte' | 'de' | 'ate' | 'min' | 'estado' | 'ordem'} FilterName */
/** @typedef {Partial<Record<FilterName, string>>} Filters */

/** @type {FilterName[]} */
const NAMES = ['q', 'categoria', 'tema', 'empresa', 'tecnologia', 'fonte', 'de', 'ate', 'min', 'estado', 'ordem'];

/**
 * A cibersegurança tem secção própria, por isso não se repete em Tecnologia. Uma notícia de IA pode estar nas duas.
 * @param {{ category: string, subcategories: string[] }} article
 * @param {string} section 'ia', 'tecnologia' ou 'ciberseguranca'
 */
export function inSection({ category, subcategories }, section) {
  const isSecurity = subcategories.includes('ciberseguranca');
  if (section === 'ciberseguranca') return isSecurity;
  return category === section && !(section === 'tecnologia' && isSecurity);
}

/** Tira acentos e maiúsculas: "Robôs" e "robos" ficam iguais. @param {string} text */
const simplify = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/**
 * @param {Article[]} articles
 * @param {Filters} filters
 * @param {{ read?: Set<string>, sourceNames?: Record<string, string> }} [context]
 * @returns {Article[]}
 */
export function filterArticles(articles, filters, { read = new Set(), sourceNames = {} } = {}) {
  const words = simplify(filters.q ?? '').split(/\s+/).filter(Boolean);

  return articles.filter((a) => {
    const sources = [a.sourceId, ...a.alsoIn.map((other) => other.sourceId)];
    if (filters.categoria && !inSection(a, filters.categoria)) return false;
    if (filters.tema && !a.subcategories.includes(filters.tema)) return false;
    if (filters.empresa && !a.companies.includes(filters.empresa)) return false;
    if (filters.tecnologia && !a.technologies.includes(filters.tecnologia)) return false;
    if (filters.fonte && !sources.includes(filters.fonte)) return false;
    if (filters.min && a.relevance < Number(filters.min)) return false;
    if (filters.estado === 'lidas' && !read.has(a.id)) return false;
    if (filters.estado === 'por-ler' && read.has(a.id)) return false;

    const day = dayKey(String(a.publishedAt));
    if (filters.de && day < filters.de) return false;
    if (filters.ate && day > filters.ate) return false;

    if (words.length === 0) return true;
    const topics = a.subcategories.map((id) => TOPICS[id]?.label);
    const text = simplify([a.title, a.excerpt, a.ai?.title, a.ai?.summary, a.author, ...a.tags, ...topics, ...sources.map((id) => sourceNames[id])].join(' '));
    return words.every((word) => text.includes(word));
  });
}

/** Pontos do Hacker News, mais um bónus por cada fonte extra. @param {Article} a */
export const popularity = (a) => (a.points ?? 0) + (a.coverage - 1) * 100;

/**
 * @param {Article[]} articles
 * @param {string} [order] 'data', 'relevancia' ou 'populares'
 */
export function sortArticles(articles, order = 'data') {
  const byDate = (/** @type {Article} */ a, /** @type {Article} */ b) => String(b.publishedAt).localeCompare(String(a.publishedAt));
  if (order === 'relevancia') return articles.toSorted((a, b) => b.relevance - a.relevance || byDate(a, b));
  if (order === 'populares') return articles.toSorted((a, b) => popularity(b) - popularity(a) || byDate(a, b));
  return articles.toSorted(byDate);
}

/**
 * @param {Article[]} articles
 * @param {(a: Article) => string[]} getValues
 * @returns {[string, number][]}
 */
export function countBy(articles, getValues) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const value of articles.flatMap(getValues)) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** @param {string} search ex.: '?q=robos&tema=llm' */
export function filtersFromUrl(search) {
  const params = new URLSearchParams(search);
  /** @type {Filters} */
  const filters = {};
  for (const name of NAMES) {
    const value = params.get(name);
    if (value) filters[name] = value;
  }
  return filters;
}

/** @param {Filters} filters */
export function filtersToUrl(filters) {
  const params = new URLSearchParams();
  for (const name of NAMES) if (filters[name]) params.set(name, filters[name]);
  return params.toString();
}
