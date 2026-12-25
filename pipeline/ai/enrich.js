// @ts-check
// Escolhe que notícias a IA resume em cada recolha, sem passar dos limites gratuitos.
import { readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeJson } from '../store.js';
import { canWriteAbout, summarize } from './article.js';
import { AiError } from './groq.js';
import { translateTitles } from './titles.js';

/** @typedef {import('../types.js').Article} Article */

// O Groq dá 100 pedidos e 200 mil tokens (pedaços de palavras) por dia. São 8 recolhas, cada uma com 6 resumos
// (perto de 3 mil tokens cada) e 1 pedido de títulos. Sobra para algumas recolhas à mão.
const PER_RUN = 6;
const TITLES_PER_RUN = 30; // mais do que isto e a resposta pode não caber
const PAUSE = 20_000; // o limite por minuto dá para cerca de 3 resumos
const MAX_TIME = 5 * 60_000;
const MAX_AGE_HOURS = 48;
const MAX_TRIES = 2;
const MAX_ERRORS = 3;

/**
 * Junta "ai" às notícias. Na lista fica só o título e o resumo (todas as páginas a carregam); o resto vai para
 * data/ai/<id>.json, que só a página da notícia lê. As que ficam sem resumo recebem pelo menos o título em português.
 * @param {Article[]} articles
 * @param {{ ai: import('./groq.js').Ai, now: Date, dataDir: string, first?: string[], wait?: (ms: number) => Promise<unknown>, elapsed?: () => number }} options first: notícias a resumir antes das outras
 * @returns {Promise<{ added: number, titles: number, error: string | null }>} resumos novos, títulos traduzidos e o último problema
 */
export async function addSummaries(articles, { ai, now, dataDir, first = [], wait = sleep, elapsed = stopwatch() }) {
  const result = { added: 0, titles: 0, error: /** @type {string | null} */ (null) };
  const recent = byPriority(articles, first, now);
  const toSummarize = recent.filter((a) => !a.ai?.summary && canWriteAbout(a) && (a.aiFailed ?? 0) < MAX_TRIES).slice(0, PER_RUN);

  let errorsInARow = 0;
  /** Regista o problema e diz se não vale a pena continuar. @param {unknown} problem */
  const mustStop = (problem) => {
    result.error = problem instanceof Error ? problem.message : String(problem);
    errorsInARow++;
    return (problem instanceof AiError && problem.stop) || errorsInARow === MAX_ERRORS;
  };

  for (const article of toSummarize) {
    if (elapsed() > MAX_TIME) return result;
    try {
      const written = await summarize(article, ai.ask);
      errorsInARow = 0;
      if (written) await save(article, written);
      else article.aiFailed = (article.aiFailed ?? 0) + 1;
    } catch (problem) {
      if (mustStop(problem)) return result;
    }
    await wait(PAUSE);
  }

  const untranslated = recent.filter((a) => !a.ai).slice(0, TITLES_PER_RUN);
  if (untranslated.length > 0) {
    try {
      const translated = await translateTitles(untranslated, ai.ask);
      for (const article of untranslated) {
        const title = translated.get(article.id);
        if (title) article.ai = { title };
      }
      result.titles = translated.size;
    } catch (problem) {
      mustStop(problem);
    }
  }
  return result;

  /** @param {Article} article @param {import('./article.js').Summary} written */
  async function save(article, { title, summary, ...details }) {
    await writeJson(join(dataDir, 'ai', `${article.id}.json`), { ...details, model: ai.model, generatedAt: now.toISOString() });
    article.ai = { title, summary };
    result.added++;
  }
}

/** As recentes: primeiro as pedidas, depois as mais relevantes. @param {Article[]} articles @param {string[]} first @param {Date} now */
function byPriority(articles, first, now) {
  const oldest = now.getTime() - MAX_AGE_HOURS * 3_600_000;
  const priority = (/** @type {Article} */ a) => (first.includes(a.id) ? first.length - first.indexOf(a.id) : 0);
  return articles
    .filter((a) => Date.parse(String(a.publishedAt)) >= oldest)
    .sort((a, b) => priority(b) - priority(a) || b.relevance - a.relevance);
}

function stopwatch() {
  const start = Date.now();
  return () => Date.now() - start;
}

/** Apaga os resumos das notícias que já saíram do site. @param {{ id: string }[]} articles @param {string} dataDir */
export async function removeOldSummaries(articles, dataDir) {
  const folder = join(dataDir, 'ai');
  const current = new Set(articles.map(({ id }) => `${id}.json`));
  const files = await readdir(folder).catch(() => []); // a pasta só existe depois do primeiro resumo
  await Promise.all(files.filter((name) => !current.has(name)).map((name) => rm(join(folder, name))));
}
