// @ts-check
// Traduz, num só pedido, os títulos das notícias que não têm resumo (muitas fontes só partilham o título).
import { HOUSE_RULES, object } from './article.js';
import { checkText } from './check.js';

const MAX_TITLE = 160;

const SYSTEM = `${HOUSE_RULES}

Recebes uma lista de títulos de notícias em inglês, cada um com o seu código (id). Traduz cada título para português, claro e fiel ao original, sem acrescentar nem explicar nada e sem ponto final. Traduz as expressões pelo sentido e não palavra a palavra. Um título que comece por um verbo em "-ing" fica com um nome ou com o infinitivo ("Building an app" é "Criar uma aplicação"). Cada título é uma notícia diferente: não mistures informação entre eles. Devolve cada tradução com o id do seu título.`;

const SCHEMA = object({
  titles: { type: 'array', items: object({ id: { type: 'string' }, title: { type: 'string' } }) },
});

/**
 * @param {{ id: string, title: string }[]} articles
 * @param {import('./groq.js').Ai['ask']} ask
 * @returns {Promise<Map<string, string>>} id da notícia → título em português (só os que se aproveitam)
 */
export async function translateTitles(articles, ask) {
  const originals = new Map(articles.map(({ id, title }) => [id, title]));
  const answer = /** @type {any} */ (await ask({ system: SYSTEM, data: articles.map(({ id, title }) => ({ id, title })), schema: SCHEMA }));
  /** @type {[string, string][]} */
  const translated = (Array.isArray(answer?.titles) ? answer.titles : [])
    .map((/** @type {any} */ t) => [t?.id, checkText(t?.title, MAX_TITLE, originals.get(t?.id) ?? '')]);
  return new Map(translated.filter(([id, title]) => title && originals.has(id)));
}
