// @ts-check
// O TechPulse Daily: escolhe as notícias que contam o dia e guarda-as num ficheiro por dia.
import { join } from 'node:path';
import { readJson, writeJson } from './store.js';

/** @typedef {import('./types.js').Article} Article */
/** @typedef {import('./trends.js').Trends} Trends */
/** @typedef {{ id: string, articles: ReturnType<typeof snapshot>[] }} Section */
/** @typedef {{ date: string, generatedAt: string, minutes: number, sections: Section[], trends: { kind: string, name: string, today: number, usual: number }[] }} Daily */

const FROM_HOUR = 7; // hora de Lisboa
const MIN_ARTICLES = 5;
const EXCERPT = 300;
const WORDS_PER_MINUTE = 200;

const isSecurity = (/** @type {Article} */ a) => a.subcategories.includes('ciberseguranca');
const has = (/** @type {Article} */ a, /** @type {string[]} */ ...topics) => topics.some((id) => a.subcategories.includes(id));
const popularity = (/** @type {Article} */ a) => (a.points ?? 0) + (a.coverage - 1) * 100;

/** Títulos que anunciam algo novo, ou uma versão ("Rust 1.101"). */
const LAUNCH = /\b(launch(es|ed)?|releases?|released|introduc(es|ed|ing)|unveil(s|ed)?|debuts?|announc(es|ed|ing)|open-sourc(es|ed)|now (works|available)|roll(s|ing)? out)\b|\b\d+\.\d+/i;

// Pela ordem em que escolhem: as mais específicas primeiro, para não ficarem sem nada.
const PICKS = [
  { id: 'novidades', count: 3, fits: (/** @type {Article} */ a) => LAUNCH.test(a.title) && !isSecurity(a) && (a.category === 'ia' || has(a, 'software', 'programacao', 'hardware')) },
  { id: 'ciencia', count: 3, fits: (/** @type {Article} */ a) => has(a, 'ciencia') && !isSecurity(a) },
  { id: 'ciberseguranca', count: 5, fits: isSecurity },
  { id: 'ia', count: 5, fits: (/** @type {Article} */ a) => a.category === 'ia' },
  { id: 'big-tech', count: 4, fits: (/** @type {Article} */ a) => has(a, 'big-tech') },
];
const ORDER = ['top', 'ia', 'big-tech', 'ciberseguranca', 'novidades', 'ciencia', 'atencao'];

/**
 * @param {Article[]} articles
 * @param {Trends} trends
 * @param {Date} now
 * @returns {Daily | null} null se houver poucas notícias
 */
export function buildDaily(articles, trends, now) {
  const today = articles
    .filter((a) => now.getTime() - Date.parse(String(a.publishedAt)) <= 24 * 3_600_000)
    .sort((a, b) => b.relevance - a.relevance);
  if (today.length < MIN_ARTICLES) return null;

  /** @type {Set<string>} */
  const used = new Set();
  const pick = (/** @type {string} */ id, /** @type {Article[]} */ list, /** @type {number} */ count) => {
    const chosen = list.filter((a) => !used.has(a.id)).slice(0, count);
    for (const a of chosen) used.add(a.id);
    return { id, articles: chosen.map(snapshot) };
  };

  const sections = [
    pick('top', varied(today, 5), 5),
    ...PICKS.map(({ id, count, fits }) => pick(id, today.filter(fits), count)),
    pick('atencao', today.filter((a) => popularity(a) >= 100).sort((a, b) => popularity(b) - popularity(a)), 3),
  ].filter((section) => section.articles.length > 0).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  const words = sections.flatMap((s) => s.articles).map((a) => (a.ai ? `${a.ai.title} ${a.ai.summary ?? ''}` : `${a.title} ${a.excerpt}`)).join(' ').trim().split(/\s+/).length;
  return {
    date: lisbon(now).date,
    generatedAt: now.toISOString(),
    minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    sections,
    trends: trends.rising.slice(0, 5).map(({ kind, name, today: count, usual }) => ({ kind, name, today: count, usual })),
  };
}

/** As melhores, com no máximo 2 da mesma secção do site; se não chegarem, completa com as seguintes. @param {Article[]} sorted @param {number} count */
function varied(sorted, count) {
  /** @type {Record<string, number>} */
  const perSection = {};
  const chosen = sorted.filter((a) => {
    const section = isSecurity(a) ? 'ciberseguranca' : a.category;
    perSection[section] = (perSection[section] ?? 0) + 1;
    return perSection[section] <= 2;
  }).slice(0, count);
  return [...chosen, ...sorted.filter((a) => !chosen.includes(a))];
}

/** Só o que a página precisa: o resumo continua completo quando a notícia sair do site. @param {Article} a */
function snapshot({ id, title, url, sourceId, publishedAt, excerpt, image, category, subcategories, companies, technologies, tags, coverage, points, alsoIn, ai }) {
  return { id, title, url, sourceId, publishedAt, excerpt: shorten(excerpt), image, category, subcategories, companies, technologies, tags, coverage, points, alsoIn, ai };
}

/** Corta sem partir palavras. @param {string} text */
function shorten(text) {
  if (text.length <= EXCERPT) return text;
  return `${text.slice(0, EXCERPT).replace(/\s+\S*$/, '').replace(/[\s,;:.]+$/, '')}…`;
}

/** Dia e hora em Lisboa, onde quer que o robô esteja a correr. @param {Date} now */
function lisbon(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Lisbon', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map(({ type, value }) => [type, value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

/**
 * Faz o resumo do dia na primeira recolha depois das 7h. Depois de feito, já não muda.
 * @param {Article[]} articles
 * @param {Trends} trends
 * @param {Date} now
 * @param {string} dataDir
 * @returns {Promise<string | null>} o dia, se fez um resumo novo
 */
export async function updateDaily(articles, trends, now, dataDir) {
  const { date, hour } = lisbon(now);
  if (hour < FROM_HOUR) return null;

  const indexFile = join(dataDir, 'daily', 'index.json');
  /** @type {{ date: string, minutes: number, headline: string }[]} */
  const index = await readJson(indexFile, []);
  if (index.some((day) => day.date === date)) return null;

  const daily = buildDaily(articles, trends, now);
  if (!daily) return null;
  await writeJson(join(dataDir, 'daily', `${date}.json`), daily);
  const entry = { date, minutes: daily.minutes, headline: daily.sections[0].articles[0].ai?.title ?? daily.sections[0].articles[0].title };
  await writeJson(indexFile, [entry, ...index].sort((a, b) => b.date.localeCompare(a.date)));
  return date;
}
