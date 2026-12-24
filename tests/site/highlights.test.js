// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { hottest, newsOfTheDay } from '../../site/js/highlights.js';
import { canTranslateHere, translatedPageUrl, translateTexts } from '../../site/js/translate.js';

const now = new Date('2026-12-24T18:00:00Z');
/** @returns {any} */
const article = (/** @type {string} */ title, /** @type {number} */ hours, changes = {}) => ({
  id: title, title, publishedAt: new Date(now.getTime() - hours * 3_600_000).toISOString(), relevance: 50, coverage: 1, alsoIn: [], ...changes,
});

describe('notícia do dia', () => {
  test('é a mais relevante das últimas 24 horas', () => {
    const list = [article('ontem', 30, { relevance: 99 }), article('hoje', 5, { relevance: 70 }), article('agora', 1, { relevance: 60 })];
    assert.equal(newsOfTheDay(list, now)?.title, 'hoje');
  });
  test('sem notícias de hoje, usa a mais relevante que houver', () => {
    assert.equal(newsOfTheDay([article('a', 40), article('b', 50, { relevance: 60 })], now)?.title, 'b');
    assert.equal(newsOfTheDay([], now), undefined);
  });
});

test('mais quentes: pontos e fontes dos últimos 2 dias; sem sinais não entra', () => {
  const list = [
    article('fria', 1), article('velha', 60, { points: 900 }), article('pontos', 20, { points: 300 }),
    article('fontes', 10, { coverage: 5 }), article('duas', 10, { coverage: 2 }),
  ];
  assert.deepEqual(hottest(list, now).map((a) => a.title), ['fontes', 'pontos', 'duas']);
  assert.equal(hottest(list, now, 1).length, 1);
});

describe('tradução', () => {
  test('o artigo completo abre no Google Tradutor, em português de Portugal', () => {
    const url = new URL(translatedPageUrl('https://example.com/a?b=1&c=2'));
    assert.equal(url.hostname, 'translate.google.com');
    assert.equal(url.searchParams.get('tl'), 'pt-PT');
    assert.equal(url.searchParams.get('u'), 'https://example.com/a?b=1&c=2');
  });
  test('sabe se o navegador traduz sozinho', async () => {
    assert.equal(await canTranslateHere(undefined), false);
    assert.equal(await canTranslateHere({ availability: async () => 'unavailable' }), false);
    assert.equal(await canTranslateHere({ availability: async () => 'downloadable' }), true);
    assert.equal(await canTranslateHere({ availability: async () => { throw new Error('x'); } }), false);
  });
  test('traduz cada texto, avisa do progresso e liberta a memória no fim', async () => {
    let destroyed = false;
    /** @type {number[]} */
    const progress = [];
    const api = {
      availability: async () => 'downloadable',
      create: async (/** @type {any} */ options) => {
        assert.equal(options.sourceLanguage, 'en');
        assert.equal(options.targetLanguage, 'pt');
        options.monitor({ addEventListener: (/** @type {string} */ _, /** @type {Function} */ fn) => fn({ loaded: 0.5 }) });
        return { translate: async (/** @type {string} */ t) => `[pt] ${t}`, destroy: () => { destroyed = true; } };
      },
    };
    assert.deepEqual(await translateTexts(['a', '', 'b'], (p) => progress.push(p), api), ['[pt] a', '', '[pt] b']);
    assert.deepEqual(progress, [0.5]);
    assert.equal(destroyed, true);
  });
});
