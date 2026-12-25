// @ts-check
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addSummaries, removeOldSummaries } from '../../pipeline/ai/enrich.js';
import { AiError } from '../../pipeline/ai/groq.js';

const now = new Date('2026-12-25T07:15:00Z');
const answer = { title: 'Título', summary: 'Resumo.', keyPoints: [{ kind: 'fact', text: 'Ponto.' }], context: 'Contexto.', impact: '', explanation: 'Explicação.' };
/** @returns {any} */
const article = (/** @type {string} */ id, changes = {}) => ({
  id, title: `News ${id}`, excerpt: 'Enough words to understand what happened. '.repeat(3), publishedAt: '2026-12-25T01:00:00Z', relevance: 50, subcategories: [], ...changes,
});

/** @type {string} */ let dataDir;
beforeEach(async () => { dataDir = await mkdtemp(join(tmpdir(), 'techpulse-')); });
afterEach(() => rm(dataDir, { recursive: true, force: true }));
const details = async (/** @type {string} */ id) => JSON.parse(await readFile(join(dataDir, 'ai', `${id}.json`), 'utf8'));

/** Uma IA a fingir. @param {(title: string) => any} reply */
function fake(reply = () => answer) {
  /** @type {string[]} */ const asked = [];
  /** @type {string[][]} */ const titles = [];
  /** @type {number[]} */ const waits = [];
  const ai = { model: 'modelo-teste', ask: async (/** @type {any} */ { data }) => {
    if (Array.isArray(data)) {
      titles.push(data.map((a) => a.id));
      return { titles: data.map(({ id }) => ({ id, title: `PT ${id}` })) };
    }
    asked.push(data.title.replace('News ', ''));
    return reply(data.title);
  } };
  return { asked, titles, waits, options: { ai, now, dataDir, wait: async (/** @type {number} */ ms) => { waits.push(ms); } } };
}

describe('addSummaries', () => {
  test('na lista fica o essencial, e o resto num ficheiro da notícia', async () => {
    const list = [article('a')];
    const { options } = fake();
    assert.deepEqual(await addSummaries(list, options), { added: 1, titles: 0, error: null });
    assert.deepEqual(list[0].ai, { title: 'Título', summary: 'Resumo.' });
    assert.deepEqual(await details('a'), { keyPoints: answer.keyPoints, context: 'Contexto.', impact: '', explanation: 'Explicação.', model: 'modelo-teste', generatedAt: now.toISOString() });
  });

  test('primeiro as pedidas, depois as mais relevantes, no máximo 6', async () => {
    const list = Array.from({ length: 15 }, (_, i) => article(`n${i}`, { relevance: i }));
    const { asked, waits, options } = fake();
    assert.equal((await addSummaries(list, { ...options, first: ['n2', 'n0', 'desconhecida'] })).added, 6);
    assert.deepEqual(asked, ['n2', 'n0', 'n14', 'n13', 'n12', 'n11']);
    assert.equal(waits.length, 6); // uma pausa entre pedidos (6 resumos e 1 de títulos)
  });

  test('salta as que já têm resumo, as antigas e as que quase não têm texto', async () => {
    const { asked, options } = fake();
    await addSummaries([article('feita', { ai: { title: 'x', summary: 'y' } }), article('antiga', { publishedAt: '2026-12-22T01:00:00Z' }), article('curta', { excerpt: 'SpaceX says Air Force agreed with its restrictions on Ukrainian drone communications.' }), article('boa')], options);
    assert.deepEqual(asked, ['boa']);
  });

  test('crime e justiça só leva o título: um erro da IA podia acusar alguém injustamente', async () => {
    const list = [article('crime', { subcategories: ['malware', 'crime'], relevance: 99 }), article('boa')];
    const { asked, options } = fake();
    await addSummaries(list, { ...options, first: ['crime'] });
    assert.deepEqual(asked, ['boa']);
    assert.deepEqual(list[0].ai, { title: 'PT crime' });
  });

  test('uma resposta que não se aproveita não vai para o site, e só se tenta duas vezes', async () => {
    const list = [article('a')];
    const { asked, options } = fake(() => ({ ...answer, summary: 'Foram 99.' }));
    for (let i = 0; i < 4; i++) assert.equal((await addSummaries(list, options)).added, 0);
    assert.equal(list[0].ai.summary, undefined);
    assert.equal(asked.length, 2);
  });

  test('um erro não impede as seguintes nem conta como tentativa', async () => {
    const list = [article('a', { relevance: 90 }), article('b')];
    const { options } = fake((title) => { if (title === 'News a') throw new AiError('A IA respondeu com o erro 503'); return answer; });
    assert.deepEqual(await addSummaries(list, options), { added: 1, titles: 1, error: 'A IA respondeu com o erro 503' });
    assert.equal(list[0].aiFailed, undefined);
    assert.ok(list[1].ai);
  });

  test('pára quando o limite acaba, ou com 3 erros seguidos', async () => {
    const list = Array.from({ length: 9 }, (_, i) => article(`n${i}`));
    const spent = fake(() => { throw new AiError('limite', { stop: true }); });
    assert.deepEqual(await addSummaries(list, spent.options), { added: 0, titles: 0, error: 'limite' });
    assert.equal(spent.asked.length, 1);
    assert.equal(spent.titles.length, 0);

    const broken = fake(() => { throw new Error('avaria'); });
    await addSummaries(list, broken.options);
    assert.equal(broken.asked.length, 3);
  });

  test('não passa do tempo que tem, para a recolha acabar sempre', async () => {
    const list = Array.from({ length: 9 }, (_, i) => article(`n${i}`));
    let clock = 0;
    const { asked, options } = fake(() => { clock += 120_000; return answer; });
    await addSummaries(list, { ...options, elapsed: () => clock });
    assert.equal(asked.length, 3); // 6 minutos: ao passar dos 5, já não pede mais
  });
});

describe('títulos em português', () => {
  test('as notícias que ficam sem resumo recebem pelo menos o título, num só pedido', async () => {
    const list = [article('boa'), article('curta', { excerpt: '' }), article('antiga', { publishedAt: '2026-12-22T01:00:00Z' })];
    const { titles, options } = fake();
    assert.deepEqual(await addSummaries(list, options), { added: 1, titles: 1, error: null });
    assert.deepEqual(titles, [['curta']]);
    assert.deepEqual(list[1].ai, { title: 'PT curta' });
    assert.equal(list[2].ai, undefined);

    await addSummaries(list, options); // já está tudo feito
    assert.equal(titles.length, 1);
  });

  test('no máximo 30 de cada vez, e o resumo pode vir mais tarde', async () => {
    const list = Array.from({ length: 60 }, (_, i) => article(`n${i}`, { relevance: 60 - i }));
    const { asked, titles, options } = fake();
    await addSummaries(list, options);
    assert.equal(titles[0].length, 30);
    await addSummaries(list, options);
    assert.equal(asked[6], 'n6'); // já tinha título, agora ganha resumo
    assert.equal(list[6].ai.summary, 'Resumo.');
  });

  test('se os títulos falharem, os resumos ficam', async () => {
    const list = [article('boa'), article('curta', { excerpt: '' })];
    const { options } = fake();
    const { ask } = options.ai;
    options.ai.ask = async (question) => { if (Array.isArray(question.data)) throw new AiError('sem títulos'); return ask(question); };
    assert.deepEqual(await addSummaries(list, options), { added: 1, titles: 0, error: 'sem títulos' });
    assert.ok(list[0].ai);
  });
});

describe('removeOldSummaries', () => {
  test('apaga os ficheiros das notícias que já saíram do site', async () => {
    await mkdir(join(dataDir, 'ai'));
    for (const id of ['a', 'b']) await writeFile(join(dataDir, 'ai', `${id}.json`), '{}');
    await removeOldSummaries([{ id: 'a' }], dataDir);
    assert.deepEqual(await readdir(join(dataDir, 'ai')), ['a.json']);
  });
  test('sem pasta de resumos, não faz nada', async () => {
    await removeOldSummaries([], dataDir);
  });
});
