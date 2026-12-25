// @ts-check
// Testa o robô inteiro, do feed ao ficheiro, com uma internet a fingir.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchSource } from '../pipeline/fetch.js';
import { run } from '../pipeline/run.js';

/** @typedef {import('../pipeline/types.js').Source} Source */

const now = new Date('2026-12-16T12:00:00Z');
/** @returns {Source} */
const source = (/** @type {string} */ id, changes = {}) => ({
  id, name: id, url: `https://${id}.example/feed`, type: 'rss', homepage: `https://${id}.example/`, tier: 1, defaultCategory: 'tecnologia', ...changes,
});
const rss = (/** @type {string[][]} */ ...items) =>
  `<rss><channel>${items.map(([title, link, date]) => `<item><title>${title}</title><link>${link}</link><pubDate>${date}</pubDate></item>`).join('')}</channel></rss>`;

const sources = [source('alfa'), source('beta'), source('partida'), source('embaixo')];
/** @type {Record<string, () => Response>} */
const web = {
  'https://alfa.example/feed': () => new Response(rss(
    ['OpenAI launches GPT-6 model', 'https://alfa.example/1', 'Wed, 16 Dec 2026 08:00:00 GMT'],
    ['Notícia velha', 'https://alfa.example/2', 'Tue, 01 Dec 2026 08:00:00 GMT'],
    ['Headphones are 25 percent off today', 'https://alfa.example/3', 'Wed, 16 Dec 2026 08:00:00 GMT'],
    ['Link perigoso', 'javascript:alert(1)', 'Wed, 16 Dec 2026 08:00:00 GMT'],
  )),
  'https://beta.example/feed': () => new Response(rss(
    ['OpenAI Launches the GPT-6 Model', 'https://beta.example/1', 'Wed, 16 Dec 2026 09:00:00 GMT'],
    ['Critical vulnerability found in OpenSSL', 'https://beta.example/2', 'Wed, 16 Dec 2026 11:00:00 GMT'],
  )),
  'https://partida.example/feed': () => new Response('<rss><channel><item></rss>'),
  'https://embaixo.example/feed': () => new Response('erro', { status: 503 }),
};
const fetchImpl = /** @type {typeof fetch} */ (async (url) => web[String(url)]());

/** @type {string} */ let dataDir;
beforeEach(async () => { dataDir = await mkdtemp(join(tmpdir(), 'techpulse-')); });
afterEach(() => rm(dataDir, { recursive: true, force: true }));
const saved = async (/** @type {string} */ name) => JSON.parse(await readFile(join(dataDir, name), 'utf8'));

describe('run', () => {
  test('recolhe, limpa, junta, classifica e grava', async () => {
    const result = await run({ now, fetchImpl, dataDir, sources });
    assert.deepEqual(result, { added: 2, total: 2, sourcesOk: 2, sourcesFailed: 2 });

    const articles = await saved('articles.json');
    assert.deepEqual(articles.map((/** @type {any} */ a) => a.title), ['Critical vulnerability found in OpenSSL', 'OpenAI launches GPT-6 model']);
    const [, openai] = articles;
    assert.equal(openai.coverage, 2);
    assert.deepEqual(openai.alsoIn.map((/** @type {any} */ other) => other.sourceId), ['beta']);
    assert.equal(openai.category, 'ia');
    assert.equal(openai.fetchedAt, now.toISOString());
    assert.equal(openai.relevance, 30 + 15 + 18 + 5);
  });

  test('grava as tendências', async () => {
    await run({ now, fetchImpl, dataDir, sources });
    assert.deepEqual(await saved('trends.json'), { days: 0, rising: [], top: [] });
  });

  test('uma fonte avariada fica registada e não pára as outras', async () => {
    await run({ now, fetchImpl, dataDir, sources });
    const status = await saved('sources.json');
    assert.equal(status.alfa.ok, true);
    assert.equal(status.alfa.lastSuccess, now.toISOString());
    assert.equal(status.partida.ok, false);
    assert.ok(status.partida.error);
    assert.match(status.embaixo.error, /503/);
    assert.equal(status.embaixo.lastSuccess, null);
  });

  test('correr outra vez não repete notícias', async () => {
    await run({ now, fetchImpl, dataDir, sources });
    const later = new Date(now.getTime() + 3_600_000);
    const result = await run({ now: later, fetchImpl, dataDir, sources });
    assert.equal(result.added, 0);
    assert.equal(result.total, 2);
    assert.equal((await saved('articles.json'))[0].fetchedAt, now.toISOString());
  });

  test('ao fim de 30 dias as notícias saem', async () => {
    await run({ now, fetchImpl, dataDir, sources });
    const result = await run({ now: new Date('2027-02-01T00:00:00Z'), fetchImpl, dataDir, sources });
    assert.equal(result.total, 0);
  });

  test('sem nenhuma fonte, mantém tudo e não finge que atualizou', async () => {
    await run({ now, fetchImpl, dataDir, sources });
    const offline = /** @type {typeof fetch} */ (async () => { throw new TypeError('fetch failed'); });
    const later = new Date(now.getTime() + 3_600_000);
    const result = await run({ now: later, fetchImpl: offline, dataDir, sources });
    assert.equal(result.total, 2);
    assert.equal(result.sourcesOk, 0);
    const meta = await saved('meta.json');
    assert.equal(meta.lastUpdated, now.toISOString());
    assert.equal(meta.lastAttempt, later.toISOString());
    assert.equal((await saved('sources.json')).alfa.lastSuccess, now.toISOString());
  });

  describe('com IA', () => {
    const text = 'Enough words here to understand what happened to them this week, and why. ';
    const feed = ['alfa', 'beta', 'gama', 'delta', 'epsilon', 'zeta'].map((word) =>
      `<item><title>${word} ${word}corp ${word}phone ${word}land</title><link>https://alfa.example/${word}</link><pubDate>Wed, 16 Dec 2026 08:00:00 GMT</pubDate><description>${word} ${text.repeat(2)}</description></item>`);
    const internet = /** @type {typeof fetch} */ (async () => new Response(`<rss><channel>${feed.join('')}</channel></rss>`));
    const wait = async () => {};
    const answer = (/** @type {any} */ { data }) => (Array.isArray(data)
      ? { titles: [] }
      : { title: `PT ${data.title}`, summary: 'Resumo.', keyPoints: [{ kind: 'fact', text: 'Ponto.' }], context: '', impact: '', explanation: 'Simples.' });
    const options = (/** @type {any} */ ask, changes = {}) => ({ now, fetchImpl: internet, dataDir, sources: [source('alfa')], ai: { model: 'teste', ask }, wait, ...changes });

    test('as notícias e o Daily ficam com os resumos', async () => {
      await run(options(async (/** @type {any} */ q) => answer(q)));
      const articles = await saved('articles.json');
      assert.equal(articles.filter((/** @type {any} */ a) => a.ai.summary === 'Resumo.').length, 6);
      assert.equal((await saved(`ai/${articles[0].id}.json`)).explanation, 'Simples.');
      assert.deepEqual((await saved('meta.json')).ai, { model: 'teste', added: 6, titles: 0, error: null });

      const daily = await saved('daily/2026-12-16.json');
      assert.match(daily.sections[0].articles[0].ai.title, /^PT /);
    });

    test('na recolha seguinte os resumos continuam lá e não se pedem outra vez', async () => {
      let asked = 0;
      const ask = async (/** @type {any} */ q) => { asked++; return answer(q); };
      await run(options(ask));
      const before = asked;
      await run(options(ask, { now: new Date(now.getTime() + 3_600_000) }));
      assert.equal(asked, before);
      assert.equal((await saved('articles.json')).filter((/** @type {any} */ a) => a.ai).length, 6);
    });

    test('os resumos saem com as notícias, ao fim de 30 dias', async () => {
      await run(options(async (/** @type {any} */ q) => answer(q)));
      await run(options(async (/** @type {any} */ q) => answer(q), { now: new Date('2027-02-01T00:00:00Z') }));
      assert.deepEqual(await readdir(join(dataDir, 'ai')), []);
    });

    test('se a IA falhar, a recolha e o Daily fazem-se na mesma', async () => {
      const result = await run(options(async () => { throw new Error('avaria'); }));
      assert.equal(result.total, 6);
      assert.deepEqual((await saved('meta.json')).ai, { model: 'teste', added: 0, titles: 0, error: 'avaria' });
      const daily = await saved('daily/2026-12-16.json');
      assert.equal(daily.sections[0].articles.length, 5);
    });

    test('sem IA configurada, fica registado que está desligada', async () => {
      await run(options(null, { ai: null }));
      assert.equal((await saved('meta.json')).ai, null);
      assert.ok((await saved('articles.json')).every((/** @type {any} */ a) => !a.ai));
    });
  });

  test('um ficheiro de dados estragado dá erro em vez de apagar tudo', async () => {
    await writeFile(join(dataDir, 'articles.json'), '{estragado');
    await assert.rejects(run({ now, fetchImpl, dataDir, sources }), /articles\.json/);
    assert.equal(await readFile(join(dataDir, 'articles.json'), 'utf8'), '{estragado');
  });
});

describe('fetchSource', () => {
  test('desiste de uma fonte que não responde', async () => {
    const hangs = /** @type {typeof fetch} */ ((_url, options) => new Promise((_ok, fail) => {
      // Mantém o teste vivo até o limite de tempo cancelar o pedido.
      const timer = setTimeout(() => {}, 5000);
      options?.signal?.addEventListener('abort', () => { clearTimeout(timer); fail(options.signal?.reason); });
    }));
    const result = await fetchSource(source('lenta'), hangs, { timeoutMs: 20 });
    assert.equal(result.ok, false);
    assert.match(String(result.error), /não respondeu/);
  });
  test('recusa respostas demasiado grandes', async () => {
    const big = /** @type {typeof fetch} */ (async () => new Response('a'.repeat(5000)));
    const result = await fetchSource(source('grande'), big, { maxBytes: 1000 });
    assert.equal(result.ok, false);
    assert.match(String(result.error), /grande/);
  });
});
