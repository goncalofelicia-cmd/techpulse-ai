// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { SECURITY_KINDS, SUBCATEGORIES } from '../../pipeline/dictionaries.js';
import { metaText, textOf } from '../../site/js/components.js';
import { countBy, filterArticles, filtersFromUrl, filtersToUrl, sortArticles } from '../../site/js/filters.js';
import { clock, dayKey, dayLabel, shortTime, timeAgo } from '../../site/js/format.js';
import { TOPICS } from '../../site/js/labels.js';
import { recommend, related } from '../../site/js/recommend.js';
import { createStore } from '../../site/js/store.js';

const now = new Date('2026-12-24T18:00:00Z');
const hoursAgo = (/** @type {number} */ h) => new Date(now.getTime() - h * 3_600_000).toISOString();
let next = 0;
/** @returns {any} */
const article = (changes = {}) => ({
  id: `id${next++}`, title: 'Title', url: 'https://example.com/a', sourceId: 'verge', excerpt: '', author: null, image: null,
  publishedAt: hoursAgo(1), fetchedAt: hoursAgo(1), category: 'tecnologia', subcategories: [], companies: [], technologies: [], tags: [],
  relevance: 50, coverage: 1, alsoIn: [], ...changes,
});
const titles = (/** @type {any[]} */ list) => list.map((a) => a.title);

test('o site conhece exatamente os mesmos temas que o robô', () => {
  assert.deepEqual(
    Object.entries(TOPICS).map(([id, t]) => [id, t.category]),
    [...Object.entries(SUBCATEGORIES).map(([id, s]) => [id, s.category]), ...Object.keys(SECURITY_KINDS).map((id) => [id, 'ciberseguranca'])],
  );
});

describe('filterArticles', () => {
  const a = article({ title: 'OpenAI ships GPT-6', category: 'ia', subcategories: ['openai', 'llm'], companies: ['OpenAI'], tags: ['OpenAI'], relevance: 80 });
  const b = article({ title: 'Robôs em Lisboa', technologies: ['Robótica'], tags: ['Robótica'], sourceId: 'wired', publishedAt: '2026-12-22T10:00:00Z', alsoIn: [{ sourceId: 'verge', id: 'x', url: '' }] });
  const all = [a, b];
  const run = (/** @type {any} */ filters, read = new Set()) => titles(filterArticles(all, filters, { read, sourceNames: { verge: 'The Verge', wired: 'Wired' } }));

  test('sem filtros devolve tudo', () => assert.equal(run({}).length, 2));
  test('pesquisa sem ligar a acentos nem maiúsculas, com todas as palavras', () => {
    assert.deepEqual(run({ q: 'robos LISBOA' }), ['Robôs em Lisboa']);
    assert.deepEqual(run({ q: 'robos porto' }), []);
    assert.deepEqual(run({ q: 'wired' }), ['Robôs em Lisboa']);
  });
  test('também encontra pelas palavras em português que a IA escreveu', () => {
    const translated = article({ title: 'Court stops glasses', ai: { title: 'Tribunal trava óculos', summary: 'A decisão é dos Países Baixos.' } });
    assert.equal(filterArticles([translated], { q: 'oculos baixos' }).length, 1);
    assert.equal(filterArticles([translated], { q: 'court' }).length, 1);
  });
  test('cibersegurança é uma secção própria: sai de Tecnologia, mas pode estar também em IA', () => {
    const list = [article({ title: 'cyber', subcategories: ['ciberseguranca'] }), article({ title: 'ia+cyber', category: 'ia', subcategories: ['ciberseguranca'] }), article({ title: 'tec' })];
    const section = (/** @type {string} */ categoria) => titles(filterArticles(list, { categoria }));
    assert.deepEqual(section('ciberseguranca'), ['cyber', 'ia+cyber']);
    assert.deepEqual(section('ia'), ['ia+cyber']);
    assert.deepEqual(section('tecnologia'), ['tec']);
  });
  test('filtra por categoria, tema, empresa e tecnologia', () => {
    assert.deepEqual(run({ categoria: 'ia' }), ['OpenAI ships GPT-6']);
    assert.deepEqual(run({ tema: 'llm' }), ['OpenAI ships GPT-6']);
    assert.deepEqual(run({ empresa: 'OpenAI' }), ['OpenAI ships GPT-6']);
    assert.deepEqual(run({ tecnologia: 'Robótica' }), ['Robôs em Lisboa']);
  });
  test('a fonte inclui quem também noticiou', () => {
    assert.equal(run({ fonte: 'verge' }).length, 2);
    assert.deepEqual(run({ fonte: 'wired' }), ['Robôs em Lisboa']);
  });
  test('filtra por datas (inclui os dois dias) e relevância', () => {
    assert.deepEqual(run({ de: '2026-12-22', ate: '2026-12-22' }), ['Robôs em Lisboa']);
    assert.deepEqual(run({ de: '2026-12-23' }), ['OpenAI ships GPT-6']);
    assert.deepEqual(run({ min: '60' }), ['OpenAI ships GPT-6']);
  });
  test('filtra lidas e por ler', () => {
    assert.deepEqual(run({ estado: 'lidas' }, new Set([a.id])), ['OpenAI ships GPT-6']);
    assert.deepEqual(run({ estado: 'por-ler' }, new Set([a.id])), ['Robôs em Lisboa']);
  });
});

test('ordena por data, relevância e popularidade', () => {
  const list = [
    article({ title: 'velha', publishedAt: hoursAgo(9), relevance: 90 }),
    article({ title: 'nova', publishedAt: hoursAgo(1), relevance: 10 }),
    article({ title: 'popular', publishedAt: hoursAgo(5), relevance: 50, points: 400 }),
  ];
  assert.deepEqual(titles(sortArticles(list, 'data')), ['nova', 'popular', 'velha']);
  assert.deepEqual(titles(sortArticles(list, 'relevancia')), ['velha', 'popular', 'nova']);
  assert.equal(sortArticles(list, 'populares')[0].title, 'popular');
  assert.equal(list[0].title, 'velha'); // não mexe na lista original
});

test('os filtros passam para o endereço da página e voltam', () => {
  const filters = { q: 'a & b', tema: 'llm', min: '60' };
  assert.deepEqual(filtersFromUrl(`?${filtersToUrl(filters)}`), filters);
  assert.equal(filtersToUrl({ q: '', tema: undefined }), '');
  assert.deepEqual(filtersFromUrl('?intruso=1&q=x'), { q: 'x' });
});

test('conta quantas notícias há por valor, da maior para a menor', () => {
  const list = [article({ companies: ['Meta'] }), article({ companies: ['Meta', 'Apple'] })];
  assert.deepEqual(countBy(list, (a) => a.companies), [['Meta', 2], ['Apple', 1]]);
});

describe('recomendações e relacionadas', () => {
  const ia = article({ title: 'ia', subcategories: ['llm'], tags: ['OpenAI'], companies: ['OpenAI'], relevance: 40 });
  const cyber = article({ title: 'cyber', subcategories: ['ciberseguranca'], relevance: 90 });
  const other = article({ title: 'other', relevance: 99 });

  test('segue os temas escolhidos e ignora o que já foi lido', () => {
    assert.deepEqual(titles(recommend([ia, cyber, other], { topics: ['llm'], history: [], read: new Set() })), ['ia']);
    assert.deepEqual(recommend([ia], { topics: ['llm'], history: [], read: new Set([ia.id]) }), []);
  });
  test('aprende com o histórico de leitura', () => {
    const history = [{ subcategories: ['ciberseguranca'], tags: [] }];
    assert.deepEqual(titles(recommend([ia, cyber, other], { topics: [], history, read: new Set() })), ['cyber']);
  });
  test('sem gostos conhecidos não inventa recomendações', () => {
    assert.deepEqual(recommend([ia, cyber], { topics: [], history: [], read: new Set() }), []);
  });
  test('relacionadas partilham empresa, tecnologia ou vários temas', () => {
    const same = article({ title: 'same', companies: ['OpenAI'], subcategories: ['llm'] });
    assert.deepEqual(titles(related(ia, [ia, cyber, other, same])), ['same']);
  });
});

describe('datas em português', () => {
  test('há quanto tempo', () => {
    assert.equal(timeAgo(hoursAgo(0), now), 'agora mesmo');
    assert.equal(timeAgo(hoursAgo(0.5), now), 'há 30 minutos');
    assert.equal(timeAgo(hoursAgo(1), now), 'há 1 hora');
    assert.equal(timeAgo(hoursAgo(5.9), now), 'há 5 horas');
    assert.equal(timeAgo(hoursAgo(25), now), 'há 1 dia');
    assert.equal(timeAgo(hoursAgo(50), now), 'há 2 dias');
  });
  test('hora curta: hoje a hora, noutro dia a data', () => {
    assert.equal(shortTime(hoursAgo(1), now), clock(hoursAgo(1)));
    assert.match(shortTime(hoursAgo(72), now), /^21\/12$/);
  });
  test('nome do dia', () => {
    assert.equal(dayLabel(now.toISOString(), now), 'Hoje');
    assert.equal(dayLabel(hoursAgo(24), now), 'Ontem');
    assert.match(dayLabel(hoursAgo(72), now), /21 de dezembro/);
    assert.equal(dayKey('2026-12-22T10:00:00Z'), '2026-12-22');
  });
});

describe('título e resumo a mostrar', () => {
  const ai = { title: 'Título', summary: 'Resumo.' };
  test('em português quando a IA já os escreveu; se não, os da fonte', () => {
    assert.deepEqual(textOf(article({ excerpt: 'Text', ai })), { title: 'Título', summary: 'Resumo.', lang: 'pt' });
    assert.deepEqual(textOf(article({ excerpt: 'Text' })), { title: 'Title', summary: 'Text', lang: 'en' });
    assert.deepEqual(textOf(article({ excerpt: 'Text', ai: { title: 'Título' } })), { title: 'Título', summary: '', lang: 'pt' });
  });
  test('diz sempre quando o texto é da IA', () => {
    const sources = /** @type {any} */ ({ verge: { name: 'The Verge' }, wired: { name: 'Wired' } });
    const now = new Date().toISOString();
    assert.equal(metaText(article({ publishedAt: now }), sources), 'The Verge, agora mesmo');
    assert.equal(metaText(article({ publishedAt: now, ai }), sources), 'The Verge, agora mesmo. Resumo por IA.');
    assert.equal(metaText(article({ publishedAt: now, ai: { title: 'Título' } }), sources), 'The Verge, agora mesmo. Título traduzido por IA.');
    assert.equal(metaText(article({ publishedAt: now, ai, alsoIn: [{ sourceId: 'wired', id: 'x', url: '' }] }), sources), 'The Verge, agora mesmo. Também noticiado por Wired. Resumo por IA.');
  });
});

describe('memória do navegador', () => {
  const fakeStorage = () => {
    /** @type {Map<string, string>} */
    const data = new Map();
    return { getItem: (/** @type {string} */ k) => data.get(k) ?? null, setItem: (/** @type {string} */ k, /** @type {string} */ v) => void data.set(k, v) };
  };

  test('guarda e tira favoritos, com uma cópia para quando a notícia sair do site', () => {
    const storage = fakeStorage();
    const a = article({ title: 'guardada' });
    assert.equal(createStore(storage).toggleFavorite(a), true);
    const again = createStore(storage);
    assert.equal(again.isFavorite(a.id), true);
    assert.equal(again.favorites()[0].title, 'guardada');
    assert.equal(again.toggleFavorite(a), false);
    assert.deepEqual(again.favorites(), []);
  });
  test('os favoritos guardam também o resumo por IA', () => {
    const store = createStore(fakeStorage());
    store.toggleFavorite(article({ ai: { title: 'Título', summary: 'Resumo.' } }));
    assert.deepEqual(store.favorites()[0].ai, { title: 'Título', summary: 'Resumo.' });
  });
  test('histórico sem repetidos, a mais recente primeiro', () => {
    const store = createStore(fakeStorage());
    const [a, b] = [article(), article()];
    store.open(a, hoursAgo(3)); store.open(b, hoursAgo(2)); store.open(a, hoursAgo(1));
    assert.deepEqual(store.history().map((h) => h.id), [a.id, b.id]);
    assert.ok(store.read().has(b.id));
  });
  test('marcar como não lida, marcar tudo e limpar', () => {
    const store = createStore(fakeStorage());
    const [a, b] = [article(), article()];
    store.open(a);
    store.markUnread(a.id);
    assert.equal(store.read().has(a.id), false);
    store.markAllRead([a, b]);
    assert.equal(store.read().size, 2);
    assert.equal(store.history().length, 1);
    store.clearHistory();
    assert.equal(store.read().size + store.history().length, 0);
  });
  test('temas e aspeto', () => {
    const store = createStore(fakeStorage());
    assert.equal(store.theme(), 'dark');
    store.setTheme('light'); store.setTopics(['llm']);
    assert.equal(store.theme(), 'light');
    assert.deepEqual(store.topics(), ['llm']);
  });
  test('dados estragados ou memória bloqueada não partem o site', () => {
    const broken = createStore({ getItem: () => '{estragado', setItem() {} });
    assert.deepEqual(broken.favorites(), []);
    const wrong = createStore({ getItem: () => '{"favorites":"x","topics":3}', setItem() {} });
    assert.deepEqual([wrong.favorites(), wrong.topics()], [[], []]);
    const blocked = createStore({ getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } });
    blocked.setTopics(['llm']);
    assert.deepEqual(blocked.topics(), ['llm']);
  });
});
