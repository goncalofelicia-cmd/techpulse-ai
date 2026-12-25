// @ts-check
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDaily, updateDaily } from '../pipeline/daily.js';

const now = new Date('2026-12-24T07:15:00Z'); // em dezembro, Lisboa tem a hora UTC
let next = 0;
/** @returns {any} */
const article = (/** @type {string} */ title, changes = {}) => ({
  id: `id${next++}`, title, url: 'https://example.com/a', sourceId: 'verge', publishedAt: '2026-12-24T01:00:00Z', fetchedAt: '2026-12-24T01:00:00Z', author: null,
  excerpt: 'Some words about it. '.repeat(19), image: null, category: 'tecnologia', subcategories: [], companies: [], technologies: [], tags: [], relevance: 50, coverage: 1, alsoIn: [], ...changes,
});
const cyber = { subcategories: ['ciberseguranca'] };
const noTrends = { days: 0, rising: [], top: [] };
const plenty = () => [
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((i) => article(`cyber ${i}`, { ...cyber, relevance: 90 - i })),
  ...[1, 2, 3, 4, 5, 6].map((i) => article(`ia ${i}`, { category: 'ia', relevance: 70 - i })),
  ...[1, 2, 3, 4].map((i) => article(`tec ${i}`, { subcategories: ['big-tech'], relevance: 60 - i })),
  article('OpenAI releases a new model', { category: 'ia', relevance: 30 }),
  article('Rust 1.101.0', { subcategories: ['programacao'], relevance: 30 }),
  article('SpaceX launches a rocket', { subcategories: ['ciencia'], relevance: 30 }),
  article('community favourite', { relevance: 5, points: 500 }),
  article('yesterday', { relevance: 100, publishedAt: '2026-12-22T20:00:00Z' }),
];
const titles = (/** @type {any} */ daily, /** @type {string} */ id) => daily.sections.find((/** @type {any} */ s) => s.id === id)?.articles.map((/** @type {any} */ a) => a.title);

describe('buildDaily', () => {
  test('as 5 mais importantes, no máximo 2 de cada secção', () => {
    assert.deepEqual(titles(buildDaily(plenty(), noTrends, now), 'top'), ['cyber 1', 'cyber 2', 'ia 1', 'ia 2', 'tec 1']);
  });
  test('cada notícia aparece uma só vez, na secção certa', () => {
    const daily = buildDaily(plenty(), noTrends, now);
    const all = daily?.sections.flatMap((s) => s.articles.map((a) => a.id)) ?? [];
    assert.equal(new Set(all).size, all.length);
    assert.deepEqual(titles(daily, 'ciberseguranca'), ['cyber 3', 'cyber 4', 'cyber 5', 'cyber 6', 'cyber 7']);
    assert.deepEqual(titles(daily, 'novidades'), ['OpenAI releases a new model', 'Rust 1.101.0']);
    assert.deepEqual(titles(daily, 'ciencia'), ['SpaceX launches a rocket']);
    assert.deepEqual(titles(daily, 'atencao'), ['community favourite']);
  });
  test('só entram notícias das últimas 24 horas e lê-se em cerca de 5 minutos', () => {
    const daily = buildDaily(plenty(), noTrends, now);
    assert.ok(!daily?.sections.some((s) => s.articles.some((a) => a.title === 'yesterday')));
    assert.ok(daily && daily.minutes >= 1 && daily.minutes <= 6, String(daily?.minutes));
    for (const a of daily.sections.flatMap((s) => s.articles)) assert.ok(a.excerpt.length <= 301);
  });
  test('com resumo em português, mostra esse e conta as suas palavras', () => {
    const ai = { title: 'Título', summary: 'Resumo curto.' };
    const [short, long] = [plenty().map((a) => ({ ...a, ai })), plenty()].map((list) => buildDaily(list, noTrends, now));
    assert.deepEqual(short?.sections[0].articles[0].ai, ai);
    assert.ok(Number(short?.minutes) < Number(long?.minutes));
  });
  test('secções vazias não aparecem, e com poucas notícias não há resumo', () => {
    const daily = buildDaily([1, 2, 3, 4, 5, 6, 7].map((i) => article(`ia ${i}`, { category: 'ia' })), noTrends, now);
    assert.deepEqual(daily?.sections.map((s) => s.id), ['top', 'ia']);
    assert.equal(buildDaily([article('só uma')], noTrends, now), null);
  });
  test('leva os temas em subida', () => {
    const rising = [{ kind: /** @type {const} */ ('empresa'), name: 'Nvidia', today: 6, usual: 1, sources: 3, articles: [] }];
    assert.deepEqual(buildDaily(plenty(), { days: 7, rising, top: [] }, now)?.trends, [{ kind: 'empresa', name: 'Nvidia', today: 6, usual: 1 }]);
  });
});

describe('updateDaily', () => {
  /** @type {string} */ let dataDir;
  beforeEach(async () => { dataDir = await mkdtemp(join(tmpdir(), 'techpulse-daily-')); });
  afterEach(() => rm(dataDir, { recursive: true, force: true }));
  const saved = async (/** @type {string} */ name) => JSON.parse(await readFile(join(dataDir, 'daily', name), 'utf8'));

  test('antes das 7h de Lisboa espera', async () => {
    assert.equal(await updateDaily(plenty(), noTrends, new Date('2026-12-24T06:59:00Z'), dataDir), null);
    // No verão Lisboa está uma hora à frente: 06:30 UTC já são 07:30.
    const summer = new Date('2026-07-01T06:30:00Z');
    const list = plenty().map((a) => ({ ...a, publishedAt: '2026-07-01T01:00:00Z' }));
    assert.equal(await updateDaily(list, noTrends, summer, dataDir), '2026-07-01');
  });
  test('faz um por dia, não o muda depois, e guarda os anteriores', async () => {
    assert.equal(await updateDaily(plenty(), noTrends, now, dataDir), '2026-12-24');
    const first = await saved('2026-12-24.json');
    assert.equal(await updateDaily(plenty().reverse(), noTrends, new Date('2026-12-24T13:00:00Z'), dataDir), null);
    assert.deepEqual(await saved('2026-12-24.json'), first);

    const tomorrow = plenty().map((a) => ({ ...a, publishedAt: '2026-12-25T01:00:00Z' }));
    await updateDaily(tomorrow, noTrends, new Date('2026-12-25T08:00:00Z'), dataDir);
    const index = await saved('index.json');
    assert.deepEqual(index.map((/** @type {any} */ d) => d.date), ['2026-12-25', '2026-12-24']);
    assert.equal(index[1].headline, 'cyber 1');
  });
});
