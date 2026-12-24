// @ts-check
// Escolhe a notícia do dia e as mais quentes.
import { popularity } from './filters.js';

/** @typedef {import('../../pipeline/types.js').Article} Article */

/**
 * @param {Article[]} articles
 * @param {Date} now
 * @param {number} hours
 */
const lastHours = (articles, now, hours) => articles.filter((a) => now.getTime() - Date.parse(String(a.publishedAt)) <= hours * 3_600_000);

/**
 * A mais relevante das últimas 24 horas.
 * @param {Article[]} articles
 * @param {Date} [now]
 * @returns {Article | undefined}
 */
export function newsOfTheDay(articles, now = new Date()) {
  const today = lastHours(articles, now, 24);
  return (today.length > 0 ? today : articles).toSorted((a, b) => b.relevance - a.relevance)[0];
}

/**
 * As que estão a dar mais que falar: pontos no Hacker News e número de fontes, nos últimos 2 dias.
 * @param {Article[]} articles
 * @param {Date} [now]
 * @param {number} [count]
 */
export function hottest(articles, now = new Date(), count = 5) {
  return lastHours(articles, now, 48)
    .filter((a) => popularity(a) > 0)
    .toSorted((a, b) => popularity(b) - popularity(a))
    .slice(0, count);
}
