// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relevance } from '../pipeline/score.js';

const now = new Date('2026-12-16T12:00:00Z');
const hoursAgo = (/** @type {number} */ h) => new Date(now.getTime() - h * 3_600_000).toISOString();
const base = { publishedAt: hoursAgo(0), coverage: 1, companies: [], technologies: [], subcategories: ['software'] };

test('soma fonte, cobertura, recência e interesse', () => {
  assert.equal(relevance({ ...base, coverage: 3, companies: ['OpenAI'] }, 1, now), 85); // 30+30+0+20+5
});
test('uma notícia antiga de uma fonte menor vale pouco', () => {
  assert.equal(relevance({ ...base, publishedAt: hoursAgo(60) }, 3, now), 10);
});
test('a recência desce com o tempo', () => {
  assert.equal(relevance({ ...base, publishedAt: hoursAgo(24) }, 2, now), 30); // 20+10
});
test('os pontos do Hacker News contam, com limite', () => {
  assert.equal(relevance({ ...base, points: 99 }, 3, now), 44); // 10+14+20
});
test('uma notícia que não fala de tecnologia perde pontos', () => {
  assert.equal(relevance({ ...base, subcategories: [] }, 1, now), 35); // 30+20-15
  assert.equal(relevance({ ...base, subcategories: [], category: 'ia' }, 1, now), 50);
});
test('nunca passa de 100', () => {
  const huge = { ...base, coverage: 50, points: 1e9, companies: ['A', 'B', 'C'], technologies: ['D'] };
  assert.equal(relevance(huge, 1, now), 100);
});
