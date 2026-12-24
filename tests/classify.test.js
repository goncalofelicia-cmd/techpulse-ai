// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from '../pipeline/classify.js';

/** @returns {import('../pipeline/types.js').Source} */
const source = (changes = {}) => ({
  id: 'teste', name: 'Teste', url: 'https://example.com/feed', type: 'rss', homepage: 'https://example.com/',
  tier: 2, defaultCategory: 'tecnologia', ...changes,
});
const run = (/** @type {string} */ title, excerpt = '', src = source()) =>
  classify({ sourceId: src.id, title, excerpt, url: 'https://example.com/a', publishedAt: null, author: null, image: null }, src);

describe('classify', () => {
  test('reconhece empresa, modelo e subcategorias de IA', () => {
    const result = run('Anthropic releases new Claude model');
    assert.equal(result.category, 'ia');
    assert.ok(result.subcategories.includes('anthropic'));
    assert.ok(result.subcategories.includes('llm'));
    assert.ok(result.companies.includes('Anthropic'));
    assert.ok(result.tags.includes('Anthropic'));
  });
  test('reconhece cibersegurança', () => {
    const result = run('Critical vulnerability found in OpenSSL');
    assert.equal(result.category, 'tecnologia');
    assert.ok(result.subcategories.includes('ciberseguranca'));
  });
  test('divide a cibersegurança em subtemas', () => {
    assert.deepEqual(run('Critical vulnerability found in OpenSSL').subcategories, ['ciberseguranca', 'falhas']);
    const breach = run('Hackers breach retailer and demand ransom', 'Police say the ransomware gang stole customer data.').subcategories;
    for (const id of ['ciberseguranca', 'fugas-dados', 'malware']) assert.ok(breach.includes(id), id);
  });
  test('os subtemas de cibersegurança só contam em notícias de cibersegurança', () => {
    assert.deepEqual(run('Company sued for breach of contract, founder arrested').subcategories, []);
  });
  test('uma fonte de cibersegurança fala sempre do tema, e "AI" no título não chega para ir para IA', () => {
    const security = source({ subcategories: ['ciberseguranca'] });
    const attack = run('PaperCut warns of AI-generated attacks', '', security);
    assert.equal(attack.category, 'tecnologia');
    assert.ok(attack.subcategories.includes('ciberseguranca'));
    assert.equal(run('Anthropic AI scanner finds 21,000 flaws', '', security).category, 'ia');
  });
  test('só conta palavras inteiras', () => {
    const result = run("Claudette's bakery said it will rain in Metaville");
    assert.deepEqual(result.subcategories, []);
    assert.deepEqual(result.companies, []);
  });
  test('não confunde palavras comuns com empresas', () => {
    assert.deepEqual(run('A meta-analysis of amazon rainforest intel and apple orchards').companies, []);
    assert.deepEqual(run('Apple, Meta and Intel report results').companies.sort(), ['Apple', 'Intel', 'Meta']);
  });
  test('sem palavras conhecidas usa a categoria da fonte', () => {
    assert.equal(run('Paris weather').category, 'tecnologia');
    assert.equal(run('Paris weather', '', source({ defaultCategory: 'ia' })).category, 'ia');
    assert.deepEqual(run('Paris weather').subcategories, []);
  });
  test('algumas fontes têm sempre a mesma subcategoria', () => {
    const arxiv = source({ defaultCategory: 'ia', subcategories: ['investigacao'] });
    assert.deepEqual(run('On some bounds', '', arxiv).subcategories, ['investigacao']);
  });
  test('uma empresa grande só conta como IA quando se fala de IA', () => {
    assert.ok(run('Microsoft adds AI agents to Windows').subcategories.includes('microsoft-ai'));
    const windows = run('Microsoft fixes a Windows printing bug');
    assert.equal(windows.category, 'tecnologia');
    assert.ok(!windows.subcategories.includes('microsoft-ai'));
  });
  test('numa notícia que não é de IA, o texto não acrescenta temas de IA', () => {
    const result = run('Italy probes Google and Microsoft over subscriptions', 'The bundle includes AI features such as Gemini and Copilot.');
    assert.equal(result.category, 'tecnologia');
    assert.deepEqual(result.subcategories, ['big-tech']);
  });
  test('falar de IA só de passagem não faz uma notícia de IA', () => {
    assert.equal(run('New laptop has a better keyboard', 'It also ships with an AI button.').category, 'tecnologia');
    assert.equal(run('AI startup raises funding').category, 'ia');
  });
});
