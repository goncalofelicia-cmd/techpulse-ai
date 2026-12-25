// @ts-check
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { summarize } from '../../pipeline/ai/article.js';

const article = { title: 'Meta ordered to stop selling glasses', excerpt: 'A Dutch court ruled on Tuesday that 25 models must go.', sourceId: 'verge' };
const good = {
  title: 'Meta obrigada a parar de vender óculos',
  summary: 'Um tribunal neerlandês mandou a Meta deixar de vender 25 modelos de óculos.',
  keyPoints: [{ kind: 'fact', text: 'O tribunal decidiu na terça-feira.' }, { kind: 'claim', text: 'A Meta diz que vai recorrer.' }, { kind: 'prediction', text: 'Outros países podem seguir o exemplo.' }],
  context: 'A Meta é a dona do Facebook.',
  impact: 'Pode obrigar as marcas a mudar os óculos.',
  explanation: 'São óculos com câmara. O tribunal acha que filmam pessoas sem avisar.',
};
const reply = (/** @type {any} */ value) => async () => value;

describe('summarize', () => {
  test('a IA recebe só o título e o excerto, e à parte das regras', async () => {
    /** @type {any} */ let asked;
    await summarize({ ...article, author: 'Alguém', url: 'https://x.example' }, async (question) => { asked = question; return good; });
    assert.deepEqual(asked.data, { title: article.title, excerpt: article.excerpt });
    assert.ok(!asked.system.includes(article.title));
    assert.equal(asked.schema.additionalProperties, false);
  });

  test('uma resposta boa passa inteira', async () => {
    assert.deepEqual(await summarize(article, reply(good)), good);
  });

  test('sem título, resumo ou pontos que se aproveitem, não há resumo', async () => {
    for (const bad of [null, 'texto', [], {}, { ...good, title: '' }, { ...good, summary: 'Foram 99 modelos.' }, { ...good, keyPoints: [] }, { ...good, keyPoints: 'x' }, { ...good, keyPoints: [{ kind: 'fact', text: 'Em 2019.' }, null] }]) {
      assert.equal(await summarize(article, reply(bad)), null, JSON.stringify(bad));
    }
  });

  test('uma parte má desaparece sem estragar o resto', async () => {
    const result = await summarize(article, reply({
      ...good, context: 'Fundada em 2004.', explanation: 'Vê em https://burla.example', extra: 'x',
      keyPoints: [...good.keyPoints, { kind: 'inventado', text: 'Tipo que não existe.' }, { kind: 'fact', text: 'Foram 80 lojas.' }],
    }));
    assert.deepEqual(result, { ...good, context: '', explanation: '' });
  });

  test('no máximo 4 pontos', async () => {
    const result = await summarize(article, reply({ ...good, keyPoints: Array(9).fill(good.keyPoints[0]) }));
    assert.equal(result?.keyPoints.length, 4);
  });
});
