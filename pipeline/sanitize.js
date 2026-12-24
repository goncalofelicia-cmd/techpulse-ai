// @ts-check
// Limpa o que vem da internet. Regra: nunca confiar em texto, links ou imagens de fora.

/** @typedef {import('./types.js').RawItem} RawItem */

const MAX_INPUT = 20_000; // só olhamos para o início: um texto gigante não pode bloquear o programa
const MAX_TITLE = 300;
const MAX_EXCERPT = 400;
const MAX_AUTHOR = 120;

/** @type {Record<string, string>} */
const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®', trade: '™', euro: '€',
};

/**
 * Tira o HTML de um texto e devolve só o que uma pessoa leria.
 * @param {string} html
 * @returns {string}
 */
export function stripHtml(html) {
  return html
    .slice(0, MAX_INPUT)
    .replace(/<(script|style)\b[\s\S]*?(<\/\1\s*>|$)/gi, ' ')
    .replace(/<!--[\s\S]*?(-->|$)/g, ' ')
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|figure|figcaption|blockquote)\b[^>]*>/gi, ' ')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    // Caracteres de controlo e os que invertem a ordem do texto (usados para enganar quem lê).
    .replace(/[\u0000-\u0008\u000E-\u001F\u007F-\u009F\u200B\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * @param {string} whole ex.: '&#8217;'
 * @param {string} code ex.: '#8217'
 */
function decodeEntity(whole, code) {
  if (!code.startsWith('#')) return NAMED_ENTITIES[code.toLowerCase()] ?? whole;
  const isHex = code[1].toLowerCase() === 'x';
  const number = parseInt(code.slice(isHex ? 2 : 1), isHex ? 16 : 10);
  return number <= 0x10ffff ? String.fromCodePoint(number) : '';
}

/**
 * Devolve o link se for seguro, ou null. Só passam http e https.
 * @param {string} text
 * @param {{ httpsOnly?: boolean }} [options]
 * @returns {string | null}
 */
export function safeUrl(text, { httpsOnly = false } = {}) {
  if (!URL.canParse(text)) return null;
  const url = new URL(text);
  const allowed = httpsOnly ? ['https:'] : ['https:', 'http:'];
  if (!allowed.includes(url.protocol)) return null;
  if (url.username || url.password) return null; // truque para disfarçar o verdadeiro site
  return url.href;
}

/**
 * Limpa uma notícia inteira. Devolve null se não tiver título ou link que se aproveite.
 * @param {RawItem} raw
 * @returns {RawItem | null}
 */
export function cleanItem(raw) {
  const title = shorten(stripHtml(raw.title), MAX_TITLE);
  const url = safeUrl(raw.url);
  if (!title || !url) return null;

  const excerpt = stripHtml(raw.excerpt).replace(/\s*The post .{1,300} appeared first on .{1,100}$/, '');
  return {
    ...raw,
    title,
    url,
    author: shorten(stripHtml(raw.author ?? ''), MAX_AUTHOR) || null,
    excerpt: shorten(excerpt, MAX_EXCERPT),
    image: raw.image ? safeUrl(raw.image, { httpsOnly: true }) : null,
  };
}

/**
 * @param {string} text
 * @param {number} max
 */
function shorten(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}
