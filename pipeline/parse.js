// @ts-check
// Transforma o texto XML de um feed numa lista de notícias com o nosso formato (RawItem).
import { XMLParser } from 'fast-xml-parser';

/** @typedef {import('./types.js').Source} Source */
/** @typedef {import('./types.js').RawItem} RawItem */

const parser = new XMLParser({
  ignoreAttributes: false, // queremos os atributos, ex.: <media:content url="...">
  attributeNamePrefix: '@_', // o atributo url fica acessível como ['@_url']
  parseTagValue: false, // um título "2026" continua a ser texto, não um número
});

/**
 * Converte uma data em texto para o formato ISO em UTC, ou null se não for uma data válida.
 * Ex.: 'Wed, 16 Dec 2026 10:00:00 GMT' → '2026-12-16T10:00:00.000Z'
 * @param {string | undefined} text
 * @returns {string | null}
 */
export function toIsoDate(text) {
  if (!text) return null;
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return null; // o texto não era uma data
  return date.toISOString();
}

/**
 * Transforma um <item> de RSS numa notícia.
 * @param {any} item
 * @param {Source} source
 * @returns {RawItem}
 */
function rssItemToRaw(item, source) {
  return {
    sourceId: source.id,
    title: textOf(item.title),
    url: textOf(item.link),
    publishedAt: toIsoDate(textOf(item.pubDate) || textOf(item['dc:date'])),
    author: textOf(item['dc:creator']) || null,
    excerpt: textOf(item.description),
    image: findImage(item),
  };
}

/**
 * Transforma uma <entry> de Atom numa notícia.
 * @param {any} entry
 * @param {Source} source
 * @returns {RawItem}
 */
function atomEntryToRaw(entry, source) {
  const links = asArray(entry.link);
  // O link para a página é o "alternate"; quando não há "rel", o Atom assume que é esse.
  const link = links.find((l) => (l['@_rel'] ?? 'alternate') === 'alternate') ?? links[0];

  return {
    sourceId: source.id,
    title: textOf(entry.title),
    url: link?.['@_href'] ?? '',
    publishedAt: toIsoDate(textOf(entry.published) || textOf(entry.updated)),
    author: textOf(asArray(entry.author)[0]?.name) || null,
    excerpt: textOf(entry.summary) || textOf(entry.content),
    image: findImage(entry),
  };
}

/**
 * Lê um feed RSS ou Atom.
 * @param {string} xml
 * @param {Source} source
 * @returns {RawItem[]}
 */
export function parseFeed(xml, source) {
  const doc = parser.parse(xml, true); // true = dá erro se o XML estiver partido

  if (doc.rss) {
    return asArray(doc.rss.channel?.item).map((item) => rssItemToRaw(item, source));
  }
  if (doc.feed) {
    return asArray(doc.feed.entry).map((entry) => atomEntryToRaw(entry, source));
  }
  throw new Error(`O conteúdo de "${source.name}" não é RSS nem Atom`);
}

/**
 * Lê a resposta da API pública de pesquisa do Hacker News.
 * @param {any} json
 * @param {Source} source
 * @returns {RawItem[]}
 */
export function parseHackerNews(json, source) {
  if (!Array.isArray(json?.hits)) {
    throw new Error(`A resposta de "${source.name}" não tem o formato esperado`);
  }
  const stories = json.hits.filter((/** @type {any} */ hit) => !hit._tags?.includes('job')); // sem anúncios de emprego
  return stories.map((/** @type {any} */ hit) => ({
    sourceId: source.id,
    title: textOf(hit.title),
    // As perguntas ("Ask HN") não têm link externo: usamos a página da discussão.
    url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
    publishedAt: toIsoDate(hit.created_at),
    // Quem partilha um link não é o autor do artigo: só conta quando o texto é da própria pessoa.
    author: hit.url ? null : textOf(hit.author) || null,
    excerpt: textOf(hit.story_text),
    image: null,
    points: Number(hit.points) || 0,
  }));
}

/**
 * Lê a resposta da API do arXiv. É Atom, mas cada artigo pode ter vários autores.
 * @param {string} xml
 * @param {Source} source
 * @returns {RawItem[]}
 */
export function parseArxiv(xml, source) {
  const doc = parser.parse(xml, true);
  if (!doc.feed) throw new Error(`A resposta de "${source.name}" não tem o formato esperado`);

  return asArray(doc.feed.entry).map((entry) => ({
    ...atomEntryToRaw(entry, source),
    url: textOf(entry.id).replace(/^http:/, 'https:'),
    author: asArray(entry.author).map((a) => textOf(a?.name)).filter(Boolean).join(', ') || null,
  }));
}

// ---------- Pequenas ajudas ----------

/**
 * Garante uma lista: com uma só notícia, o parser devolve um objeto em vez de uma lista.
 * @param {any} value
 * @returns {any[]}
 */
function asArray(value) {
  if (value === undefined || value === null) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Texto de um elemento, ou '' se não existir. Um elemento com atributos vem como { '#text': '...' }.
 * @param {any} value
 * @returns {string}
 */
function textOf(value) {
  const text = typeof value === 'object' && value !== null ? value['#text'] : value;
  return String(text ?? '').trim();
}

/**
 * Procura uma imagem nos sítios habituais de um feed, ou null se não houver.
 * @param {any} item
 * @returns {string | null}
 */
function findImage(item) {
  const isImage = (/** @type {any} */ el) =>
    el['@_medium'] === 'image' || String(el['@_type'] ?? '').startsWith('image/');
  const media = asArray(item['media:content']);

  const found =
    media.find(isImage) ??
    asArray(item['media:thumbnail'])[0] ??
    asArray(item.enclosure).find(isImage);
  return found?.['@_url'] ?? imageInHtml(textOf(item['content:encoded']) || textOf(item.content) || textOf(item.description));
}

/**
 * A primeira imagem dentro do texto da notícia, sem contar com emojis.
 * @param {string} html
 * @returns {string | null}
 */
function imageInHtml(html) {
  const images = html.slice(0, 20_000).matchAll(/<img\b[^>]{0,1000}?\ssrc=["']([^"']+)["']/gi);
  for (const [, src] of images) {
    if (!src.includes('/emoji/')) return src.replace(/&(amp|#0?38);/g, '&');
  }
  return null;
}
