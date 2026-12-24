// @ts-check
// Vai buscar uma fonte à internet. Nunca dá erro para fora: diz se correu bem ou mal.
import { parseArxiv, parseFeed, parseHackerNews } from './parse.js';

/** @typedef {import('./types.js').Source} Source */
/** @typedef {import('./types.js').RawItem} RawItem */

const USER_AGENT = 'TechPulseAI/1.0 (feed reader)';

/**
 * @param {Source} source
 * @param {typeof fetch} [fetchImpl]
 * @param {{ timeoutMs?: number, maxBytes?: number }} [limits]
 * @returns {Promise<{ ok: boolean, items: RawItem[], error: string | null, ms: number }>}
 */
export async function fetchSource(source, fetchImpl = fetch, { timeoutMs = 10_000, maxBytes = 2_000_000 } = {}) {
  const start = Date.now();
  try {
    const response = await fetchImpl(source.url, {
      headers: { 'user-agent': USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs), // desiste se demorar demais
    });
    if (!response.ok) throw new Error(`O site respondeu com o erro ${response.status}`);
    const text = await readLimited(response, maxBytes);
    return { ok: true, items: parse(text, source), error: null, ms: Date.now() - start };
  } catch (error) {
    return { ok: false, items: [], error: explain(error, timeoutMs), ms: Date.now() - start };
  }
}

/**
 * @param {string} text
 * @param {Source} source
 */
function parse(text, source) {
  if (source.type === 'hn') return parseHackerNews(JSON.parse(text), source);
  if (source.type === 'arxiv') return parseArxiv(text, source);
  return parseFeed(text, source);
}

/**
 * Lê a resposta aos poucos e pára se passar do tamanho máximo.
 * @param {Response} response
 * @param {number} maxBytes
 */
async function readLimited(response, maxBytes) {
  /** @type {Uint8Array[]} */
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body ?? []) {
    size += chunk.length;
    if (size > maxBytes) throw new Error(`Resposta demasiado grande (mais de ${maxBytes} bytes)`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * @param {unknown} error
 * @param {number} timeoutMs
 */
function explain(error, timeoutMs) {
  if (!(error instanceof Error)) return String(error).slice(0, 200);
  if (error.name === 'TimeoutError') return `O site não respondeu em ${timeoutMs / 1000} segundos`;
  if (error.message === 'fetch failed') return 'Não foi possível ligar ao site';
  return error.message.slice(0, 200);
}
