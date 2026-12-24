// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArxiv, parseFeed, parseHackerNews, toIsoDate } from '../pipeline/parse.js';

/** Lê um feed de exemplo da pasta fixtures. @param {string} name */
const fixture = (name) => readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/** @type {import('../pipeline/types.js').Source} */
const source = {
  id: 'teste',
  name: 'Fonte de teste',
  url: 'https://example.com/feed',
  type: 'rss',
  homepage: 'https://example.com/',
  tier: 2,
  defaultCategory: 'tecnologia',
};

describe('toIsoDate', () => {
  test('converte uma data de RSS para ISO', () => {
    assert.equal(toIsoDate('Wed, 16 Dec 2026 10:00:00 GMT'), '2026-12-16T10:00:00.000Z');
  });
  test('converte fusos horários para UTC', () => {
    assert.equal(toIsoDate('2026-12-16T09:00:00+01:00'), '2026-12-16T08:00:00.000Z');
  });
  test('devolve null quando a data não presta', () => {
    assert.equal(toIsoDate('lixo'), null);
  });
  test('devolve null quando não há data', () => {
    assert.equal(toIsoDate(undefined), null);
    assert.equal(toIsoDate(''), null);
  });
});

describe('feeds RSS', () => {
  test('lê todas as notícias do feed', () => {
    assert.equal(parseFeed(fixture('rss.xml'), source).length, 3);
  });
  test('preenche todos os campos', () => {
    assert.deepEqual(parseFeed(fixture('rss.xml'), source)[0], {
      sourceId: 'teste',
      title: 'Teste com imagem',
      url: 'https://example.com/com-imagem',
      publishedAt: '2026-12-16T10:00:00.000Z',
      author: null,
      excerpt: '<p>Descrição um</p>', // o HTML só é limpo na Tarefa 4
      image: 'https://example.com/foto.jpg',
    });
  });
  test('lê o autor de <dc:creator>; sem imagem fica null', () => {
    const item = parseFeed(fixture('rss.xml'), source)[1];
    assert.equal(item.author, 'Ana Exemplo');
    assert.equal(item.image, null);
  });
  test('uma notícia sem data fica com publishedAt null', () => {
    assert.equal(parseFeed(fixture('rss.xml'), source)[2].publishedAt, null);
  });
  test('sem campo de imagem, usa a primeira imagem do texto', () => {
    const html = '&lt;img src="https://s.w.org/images/core/emoji/1.png"&gt;&lt;img class="x" src="https://example.com/i.jpg?a=1&amp;amp;b=2"&gt;';
    const xml = `<rss><channel><item><title>x</title><content:encoded>${html}</content:encoded></item></channel></rss>`;
    assert.equal(parseFeed(xml, source)[0].image, 'https://example.com/i.jpg?a=1&b=2');
  });
  test('funciona com um feed de uma só notícia', () => {
    const xml = '<rss><channel><item><title>2026</title><link>https://example.com/u</link></item></channel></rss>';
    const items = parseFeed(xml, source);
    assert.equal(items.length, 1);
    assert.equal(items[0].title, '2026');
  });
});

describe('feeds Atom e erros', () => {
  test('lê as entradas de um feed Atom', () => {
    const items = parseFeed(fixture('atom.xml'), source);
    assert.equal(items.length, 2);
    assert.equal(items[0].title, 'Entrada com published');
    assert.equal(items[0].url, 'https://example.com/entrada-1');
    assert.equal(items[0].publishedAt, '2026-12-16T08:00:00.000Z');
    assert.equal(items[0].author, 'Rui Exemplo');
    assert.equal(items[1].url, 'https://example.com/entrada-2');
    assert.equal(items[1].publishedAt, '2026-12-15T08:00:00.000Z');
  });
  test('um feed vazio dá uma lista vazia', () => {
    assert.deepEqual(parseFeed('<rss><channel><title>x</title></channel></rss>', source), []);
  });
  test('XML partido dá erro', () => {
    assert.throws(() => parseFeed('<rss><channel><item></rss>', source), Error);
  });
  test('uma página que não é um feed dá erro', () => {
    assert.throws(() => parseFeed('<html><body>Olá</body></html>', source), /RSS nem Atom/);
  });
});

describe('Hacker News e arXiv', () => {
  test('lê o Hacker News, com pontos', () => {
    const items = parseHackerNews(JSON.parse(fixture('hn.json')), source);
    assert.equal(items.length, 2);
    assert.deepEqual(items[0], {
      sourceId: 'teste',
      title: 'Teste com link',
      url: 'https://example.com/hn',
      publishedAt: '2026-12-16T10:00:00.000Z',
      author: null, // quem partilha no Hacker News não é o autor do artigo
      excerpt: '',
      image: null,
      points: 123,
    });
  });
  test('uma publicação sem link aponta para a discussão', () => {
    const items = parseHackerNews(JSON.parse(fixture('hn.json')), source);
    assert.equal(items[1].url, 'https://news.ycombinator.com/item?id=222');
    assert.equal(items[1].author, 'exemplo');
  });
  test('ignora anúncios de emprego do Hacker News', () => {
    const hits = [{ objectID: '1', title: 'Empresa procura programador', created_at: '2026-12-16T10:00:00Z', _tags: ['job'] }];
    assert.deepEqual(parseHackerNews({ hits }, source), []);
  });
  test('uma resposta inesperada do Hacker News dá erro', () => {
    assert.throws(() => parseHackerNews({ erro: true }, source), /formato esperado/);
  });
  test('lê o arXiv, com todos os autores e link https', () => {
    const [item] = parseArxiv(fixture('arxiv.xml'), source);
    assert.equal(item.url, 'https://arxiv.org/abs/0000.00001v1');
    assert.equal(item.author, 'Ana Exemplo, Rui Exemplo');
    assert.equal(item.excerpt, 'Resumo científico de teste');
    assert.equal(item.publishedAt, '2026-12-16T18:00:00.000Z');
  });
});
