// @ts-check
// O robô: junta todas as peças pela ordem certa. Corre com "npm run update".
import { join } from 'node:path';
import { addSummaries, removeOldSummaries } from './ai/enrich.js';
import { createGroq } from './ai/groq.js';
import { classify } from './classify.js';
import { buildDaily, updateDaily } from './daily.js';
import { articleId, groupDuplicates, isFresh } from './dedupe.js';
import { fetchSource } from './fetch.js';
import { isNotNews } from './quality.js';
import { cleanItem } from './sanitize.js';
import { relevance } from './score.js';
import { SOURCES } from './sources.js';
import { readJson, writeJson } from './store.js';
import { findTrends } from './trends.js';

/** @typedef {import('./types.js').Article} Article */
/** @typedef {import('./types.js').Source} Source */

const KEEP_DAYS = 30;
const DATA_DIR = join(import.meta.dirname, '..', 'data');

/**
 * @param {{ now?: Date, fetchImpl?: typeof fetch, dataDir?: string, sources?: Source[], ai?: import('./ai/groq.js').Ai | null, wait?: (ms: number) => Promise<unknown> }} [options] ai: sem ela, tudo o resto funciona na mesma
 * @returns {Promise<{ added: number, total: number, sourcesOk: number, sourcesFailed: number }>}
 */
export async function run({ now = new Date(), fetchImpl = fetch, dataDir = DATA_DIR, sources = SOURCES, ai = null, wait } = {}) {
  const file = (/** @type {string} */ name) => join(dataDir, name);
  const timestamp = now.toISOString();

  // 1. Ler o que já temos guardado.
  /** @type {Article[]} */
  const saved = (await readJson(file('articles.json'), [])).filter((/** @type {Article} */ a) => !isNotNews(a.title)); // se as regras melhorarem, valem também para trás
  const oldStatus = await readJson(file('sources.json'), {});
  const oldMeta = await readJson(file('meta.json'), {});

  // 2. Ir buscar todas as fontes ao mesmo tempo.
  const results = await Promise.all(sources.map((source) => fetchSource(source, fetchImpl)));

  // 3. Limpar e ficar só com notícias recentes, sem promoções nem conversas.
  const fresh = results
    .flatMap((result) => result.items)
    .map(cleanItem)
    .filter((item) => item !== null)
    .filter((item) => isFresh(item, now) && !isNotNews(item.title))
    .map((item) => ({ ...item, id: articleId(item.url) }));

  // 4. Juntar às guardadas, sem repetir, e deitar fora as que têm mais de 30 dias.
  const oldest = now.getTime() - KEEP_DAYS * 24 * 3_600_000;
  const grouped = groupDuplicates(fresh, saved).filter((a) => Date.parse(String(a.publishedAt)) >= oldest);

  // 5. Classificar e pontuar todas (a nota desce com o tempo, por isso volta a fazer-se sempre).
  const sourceById = new Map(sources.map((source) => [source.id, source]));
  const fetchedAt = new Map(saved.map((article) => [article.id, article.fetchedAt]));
  const articles = grouped
    .map((item) => {
      const source = sourceById.get(item.sourceId);
      const labels = source ? classify(item, source) : /** @type {Article} */ (item); // fonte entretanto removida
      const article = { ...item, ...labels, fetchedAt: fetchedAt.get(item.id) ?? timestamp };
      return { ...article, relevance: relevance(article, source?.tier ?? 3, now) };
    })
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));

  // 6. Registar como correu cada fonte.
  const status = Object.fromEntries(sources.map((source, i) => {
    const { ok, items, error, ms } = results[i];
    return [source.id, {
      name: source.name,
      homepage: source.homepage,
      ok,
      error,
      ms,
      items: items.length,
      lastAttempt: timestamp,
      lastSuccess: ok ? timestamp : (oldStatus[source.id]?.lastSuccess ?? null),
    }];
  }));

  const sourcesOk = results.filter((result) => result.ok).length;
  const summary = {
    added: articles.filter((article) => !fetchedAt.has(article.id)).length,
    total: articles.length,
    sourcesOk,
    sourcesFailed: sources.length - sourcesOk,
  };

  // 7. Pedir à IA que resuma as mais importantes, a começar pelas que entrariam agora no Daily.
  const trends = findTrends(articles, now);
  const inDaily = buildDaily(articles, trends, now)?.sections.flatMap((section) => section.articles.map((a) => a.id));
  const aiResult = ai && { model: ai.model, ...(await addSummaries(articles, { ai, now, dataDir, first: inDaily, wait })) };

  // 8. Gravar as notícias.
  await writeJson(file('articles.json'), articles);
  await writeJson(file('sources.json'), status);
  await removeOldSummaries(articles, dataDir);

  // 9. Tendências e resumo do dia. Sem notícias frescas, ficam os que já existiam.
  if (sourcesOk > 0) {
    await writeJson(file('trends.json'), trends);
    await updateDaily(articles, trends, now, dataDir);
  }

  // 10. Registar a recolha. Se nenhuma fonte respondeu, a hora da última atualização não muda.
  await writeJson(file('meta.json'), {
    lastUpdated: sourcesOk > 0 ? timestamp : (oldMeta.lastUpdated ?? null),
    lastAttempt: timestamp,
    ...summary,
    ai: aiResult,
  });
  return summary;
}

/** Mostra no terminal um resumo do que aconteceu. */
async function main() {
  const key = process.env.GROQ_API_KEY?.trim(); // a chave vem de fora (segredo do GitHub ou ficheiro .env), nunca do código
  console.log(`A recolher notícias${key ? ' e a fazer resumos por IA (demora uns 3 minutos)' : ''}...\n`);
  const summary = await run({ ai: key ? createGroq({ key }) : null });

  const status = await readJson(join(DATA_DIR, 'sources.json'), {});
  for (const source of Object.values(status)) {
    console.log(source.ok ? `  ✔ ${source.name}: ${source.items} no feed` : `  ✖ ${source.name}: ${source.error}`);
  }

  /** @type {Article[]} */
  const articles = await readJson(join(DATA_DIR, 'articles.json'), []);
  const top = articles.toSorted((a, b) => b.relevance - a.relevance).slice(0, 10);
  console.log('\nAs 10 mais relevantes agora:');
  for (const article of top) {
    console.log(`  [${String(article.relevance).padStart(3)}] ${article.title} (${status[article.sourceId]?.name ?? article.sourceId})`);
  }

  console.log(`\n${summary.added} notícias novas, ${summary.total} guardadas. Fontes: ${summary.sourcesOk} a funcionar, ${summary.sourcesFailed} com erro.`);
  const { ai } = await readJson(join(DATA_DIR, 'meta.json'), {});
  console.log(ai ? `Resumos por IA: ${ai.added} novos, e mais ${ai.titles} títulos traduzidos.${ai.error ? ` Problema: ${ai.error}.` : ''}` : 'Resumos por IA: desligados (falta a chave GROQ_API_KEY).');
  if (summary.sourcesOk === 0) process.exitCode = 1;
}

if (import.meta.main) await main();
