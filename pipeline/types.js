// @ts-check
// Este ficheiro não executa nada: só descreve a "forma" dos dados.
// O editor usa estas descrições (JSDoc) para te avisar de erros enquanto escreves.

/**
 * Uma fonte de notícias (ex.: TechCrunch).
 * @typedef {{
 *   id: string,
 *   name: string,
 *   url: string,
 *   type: 'rss' | 'atom' | 'hn' | 'arxiv',
 *   homepage: string,
 *   tier: 1 | 2 | 3,
 *   defaultCategory: 'ia' | 'tecnologia',
 *   subcategories?: string[],
 *   companies?: string[]
 * }} Source
 */

/**
 * Uma notícia acabada de ler de um feed, ainda por tratar.
 * @typedef {{
 *   sourceId: string,
 *   title: string,
 *   url: string,
 *   publishedAt: string | null,
 *   author: string | null,
 *   excerpt: string,
 *   image: string | null,
 *   points?: number
 * }} RawItem
 */

/**
 * Uma notícia pronta a mostrar no site. "ai" é o que a IA escreveu em português, quando existe: só o título, ou
 * também o resumo (e então há mais em data/ai/<id>.json); "aiFailed" conta as respostas da IA que não se aproveitaram.
 * @typedef {RawItem & {
 *   id: string,
 *   fetchedAt: string,
 *   category: 'ia' | 'tecnologia',
 *   subcategories: string[],
 *   companies: string[],
 *   technologies: string[],
 *   tags: string[],
 *   relevance: number,
 *   coverage: number,
 *   alsoIn: { sourceId: string, id: string, url: string, title?: string }[],
 *   ai?: { title: string, summary?: string },
 *   aiFailed?: number
 * }} Article
 */

export {};
