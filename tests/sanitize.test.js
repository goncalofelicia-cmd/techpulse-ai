// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { cleanItem, safeUrl, stripHtml } from '../pipeline/sanitize.js';

/** @returns {import('../pipeline/types.js').RawItem} */
const raw = (changes = {}) => ({
  sourceId: 'teste', title: 'Título', url: 'https://example.com/a', publishedAt: '2026-12-16T10:00:00.000Z',
  author: null, excerpt: 'Texto', image: null, ...changes,
});

describe('stripHtml', () => {
  test('tira as etiquetas e o código', () => {
    assert.equal(stripHtml('<p>Olá <b>mundo</b><script>alert(1)</script></p>'), 'Olá mundo');
    assert.equal(stripHtml('Olá<script>alert(1)'), 'Olá');
  });
  test('separa parágrafos mas não parte palavras', () => {
    assert.equal(stripHtml('<p>Um</p><p>Dois</p>'), 'Um Dois');
    assert.equal(stripHtml('<b>Bom</b>, dia'), 'Bom, dia');
  });
  test('traduz os códigos HTML uma só vez', () => {
    assert.equal(stripHtml('AT&amp;T &#8217;s &#x2014; fim'), 'AT&T ’s — fim');
    assert.equal(stripHtml('&amp;lt;'), '&lt;');
    assert.equal(stripHtml('&#99999999; ok'), 'ok');
  });
  test('não estraga sinais de menor', () => {
    assert.equal(stripHtml('se a < b e c > d'), 'se a < b e c > d');
  });
  test('tira caracteres invisíveis que trocam a ordem do texto', () => {
    assert.equal(stripHtml('abc\u202Edef\u0007'), 'abcdef');
  });
  test('aguenta texto hostil sem bloquear', () => {
    const start = Date.now();
    stripHtml('<a'.repeat(1_000_000));
    assert.ok(Date.now() - start < 1000);
  });
});

describe('safeUrl', () => {
  test('aceita links normais', () => assert.equal(safeUrl('https://x.com/a'), 'https://x.com/a'));
  test('recusa links perigosos ou inválidos', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '/relativo', '', 'https://google.com@mau.example/']) {
      assert.equal(safeUrl(bad), null, bad);
    }
  });
  test('pode exigir https', () => assert.equal(safeUrl('http://x.com/i.png', { httpsOnly: true }), null));
});

describe('cleanItem', () => {
  test('recusa notícias sem título ou sem link válido', () => {
    assert.equal(cleanItem(raw({ title: ' <b></b> ' })), null);
    assert.equal(cleanItem(raw({ url: 'javascript:alert(1)' })), null);
  });
  test('corta textos compridos', () => {
    const item = cleanItem(raw({ excerpt: 'a'.repeat(1000), title: 'b'.repeat(1000) }));
    assert.equal(item?.excerpt.length, 400);
    assert.ok(item?.excerpt.endsWith('…'));
    assert.equal(item?.title.length, 300);
  });
  test('só aceita imagens https', () => {
    assert.equal(cleanItem(raw({ image: 'http://x.com/i.png' }))?.image, null);
    assert.equal(cleanItem(raw({ image: 'https://x.com/i.png' }))?.image, 'https://x.com/i.png');
  });
  test('tira a assinatura automática dos blogs', () => {
    assert.equal(cleanItem(raw({ excerpt: '<p>Texto.</p><p>The post X appeared first on Y.</p>' }))?.excerpt, 'Texto.');
  });
});
