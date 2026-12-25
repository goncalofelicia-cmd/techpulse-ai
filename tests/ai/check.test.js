// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { checkText } from '../../pipeline/ai/check.js';

const source = 'Tesla sold 10,000 cars for $1.5 billion on Dec. 24, up 25 percent, says GPT-5 on Windows 11';
const check = (/** @type {unknown} */ text, max = 200) => checkText(text, max, source);

describe('checkText', () => {
  test('deixa passar texto normal, e tira HTML e espaços a mais', () => {
    assert.equal(check('  A Tesla <b>vendeu</b>  carros. '), 'A Tesla vendeu carros.');
  });
  test('troca os hífenes especiais da IA pelos normais, para a pesquisa encontrar as palavras', () => {
    assert.equal(check('Na terça\u2011feira a Tesla tornou\u2010se maior.'), 'Na terça-feira a Tesla tornou-se maior.');
  });
  test('aceita os números da notícia, mesmo escritos à portuguesa', () => {
    for (const text of ['Vendeu 10 000 carros.', 'Vendeu 10.000 carros.', 'Vendeu 10 mil carros.', 'São 1,5 mil milhões.', 'A 24 de dezembro.', 'Subiu 25%.', 'No Windows 11.', 'Há 3 razões.']) {
      assert.equal(check(text), text);
    }
  });
  test('recusa números que não estão na notícia', () => {
    for (const text of ['Vendeu 12 000 carros.', 'Subiu 52%.', 'Fundada em 2003.', 'São 1,6 mil milhões.', 'Vendeu 100 carros.']) {
      assert.equal(check(text), '', text);
    }
  });
  test('recusa Portugal quando a notícia não fala dele: a IA confunde o país do leitor com o da notícia', () => {
    for (const text of ['A Tesla vendeu carros em Portugal.', 'Os portugueses compraram carros.', 'O mercado português cresceu.', 'Uma decisão no nosso país.']) assert.equal(check(text), '', text);
    assert.equal(check('Vale em todo o território nacional dos EUA.'), 'Vale em todo o território nacional dos EUA.');
    assert.equal(checkText('A empresa vai abrir em Portugal.', 200, 'The company will open in Portugal.'), 'A empresa vai abrir em Portugal.');
    assert.equal(checkText('Os portugueses votaram.', 200, 'Portuguese voters decided.'), 'Os portugueses votaram.');
  });
  test('recusa links', () => {
    assert.equal(check('Ganha dinheiro em https://burla.example agora.'), '');
    assert.equal(check('Vai a www.burla.example agora.'), '');
  });
  test('texto comprido demais acaba na última frase inteira', () => {
    assert.equal(check('Primeira frase. Segunda frase. Terceira frase que já não cabe.', 35), 'Primeira frase. Segunda frase.');
    assert.equal(check('Uma frase única que nunca mais acaba e não cabe', 20), '');
  });
  test('o que não é texto não passa', () => {
    for (const value of [undefined, null, 5, {}, ['a'], '', '   ']) assert.equal(check(value), '');
  });
});
