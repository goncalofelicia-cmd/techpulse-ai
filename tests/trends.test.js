// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { findTrends } from '../pipeline/trends.js';

const now = new Date('2026-12-24T18:00:00Z');
let next = 0;
/** @returns {any} */
const article = (/** @type {number} */ hours, changes = {}) => ({
  id: `id${next++}`, title: 'T', sourceId: `fonte${next % 4}`, publishedAt: new Date(now.getTime() - hours * 3_600_000).toISOString(),
  subcategories: [], companies: [], technologies: [], relevance: 50, alsoIn: [], ...changes,
});
/** Notícias sem tema, para cada dia ter o mesmo movimento. */
const filler = (/** @type {number} */ days, perDay = 20) => Array.from({ length: days * perDay }, (_, i) => article(Math.floor(i / perDay) * 24 + 1 + (i % 22)));
const many = (/** @type {number} */ count, /** @type {number} */ hours, changes = {}) => Array.from({ length: count }, () => article(hours, changes));
const names = (/** @type {{ name: string }[]} */ list) => list.map((t) => t.name);

describe('findTrends', () => {
  test('um tema de que se fala muito mais do que o costume está em subida', () => {
    const list = [...filler(8), ...many(6, 5, { companies: ['Nvidia'] }), ...many(1, 30, { companies: ['Nvidia'] })];
    const { days, rising } = findTrends(list, now);
    assert.equal(days, 7);
    assert.deepEqual(names(rising), ['Nvidia']);
    assert.equal(rising[0].kind, 'empresa');
    assert.equal(rising[0].today, 6);
    assert.ok(rising[0].usual < 1);
    assert.ok(rising[0].sources >= 2);
    assert.equal(rising[0].articles.length, 4);
  });
  test('muita notícia todos os dias não é subida, mas está entre os mais falados', () => {
    const list = [...filler(4), ...[1, 25, 49, 73].flatMap((h) => many(5, h, { technologies: ['Linux'] }))];
    const { rising, top } = findTrends(list, now);
    assert.deepEqual(rising, []);
    assert.deepEqual(names(top), ['Linux']);
  });
  test('uma fonte sozinha não faz uma tendência', () => {
    const { rising, top } = findTrends([...filler(4), ...many(9, 3, { companies: ['Oracle'], sourceId: 'so-uma' })], now);
    assert.deepEqual([rising, top], [[], []]);
  });
  test('num dia com o dobro das notícias, o dobro de um tema é normal', () => {
    const list = [...filler(1, 40), ...filler(4).filter((a) => now.getTime() - Date.parse(a.publishedAt) > 24 * 3_600_000),
      ...many(6, 5, { companies: ['Apple'] }), ...[30, 54, 78].flatMap((h) => many(3, h, { companies: ['Apple'] }))];
    assert.deepEqual(findTrends(list, now).rising, []);
  });
  test('os artigos científicos do arXiv não contam: vêm sempre 30 de uma vez', () => {
    const list = [...filler(4), ...many(30, 3, { technologies: ['Modelos de linguagem'], sourceId: 'arxiv' }), ...many(1, 3, { technologies: ['Modelos de linguagem'] })];
    assert.deepEqual(findTrends(list, now).top, []);
  });
  test('sem histórico suficiente não inventa subidas', () => {
    const { days, rising, top } = findTrends([...filler(1), ...many(6, 5, { companies: ['Meta'] })], now);
    assert.equal(days, 0);
    assert.deepEqual(rising, []);
    assert.deepEqual(names(top), ['Meta']);
    assert.deepEqual(findTrends([], now), { days: 0, rising: [], top: [] });
  });
  test('conta subtemas de cibersegurança, mas não temas largos como "Software"', () => {
    const { top } = findTrends([...filler(4), ...many(5, 3, { subcategories: ['software', 'ciberseguranca', 'malware'] })], now);
    assert.deepEqual(top.map((t) => [t.kind, t.name]), [['tema', 'malware']]);
  });
});
