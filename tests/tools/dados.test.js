// @ts-check
// Testa guardar e ir buscar as notícias ao ramo "dados", com um "GitHub" a fingir numa pasta temporária.
import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fetchData, saveData } from '../../tools/dados.js';

/** @type {string} */ let folder;
const at = (/** @type {string[]} */ ...parts) => join(folder, ...parts);
const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

/** Uma cópia nova do projeto, como a que o GitHub faz em cada recolha. @param {string} name */
async function newCopy(name) {
  git(folder, 'clone', '--quiet', at('github.git'), at(name));
  return at(name);
}
/** @param {string} copy @param {string} file @param {string} text */
async function write(copy, file, text) {
  await mkdir(join(copy, 'data', 'daily'), { recursive: true });
  await writeFile(join(copy, 'data', file), text);
}

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), 'techpulse-dados-'));
  git(folder, 'init', '--quiet', '--bare', '--initial-branch=main', at('github.git'));
  git(folder, 'init', '--quiet', '--initial-branch=main', at('autor'));
  await writeFile(at('autor', '.gitignore'), 'data/\n');
  git(at('autor'), 'add', '.');
  git(at('autor'), '-c', 'user.name=Autor', '-c', 'user.email=autor@example.com', 'commit', '--quiet', '-m', 'código');
  git(at('autor'), 'push', '--quiet', at('github.git'), 'main');
});
afterEach(() => rm(folder, { recursive: true, force: true }));

describe('ramo das notícias', () => {
  test('na primeira vez ainda não há nada para ir buscar', async () => {
    const copy = await newCopy('um');
    assert.equal(fetchData(copy), false);
    assert.equal(existsSync(join(copy, 'data')), false);
  });

  test('o que uma recolha guarda, a seguinte recebe igual', async () => {
    const first = await newCopy('um');
    await write(first, 'articles.json', '[\n "olá, ação"\n]\n');
    await write(first, 'daily/2026-12-24.json', '{}\n');
    saveData(first);

    const second = await newCopy('dois');
    assert.equal(fetchData(second), true);
    assert.equal(await readFile(join(second, 'data', 'articles.json'), 'utf8'), '[\n "olá, ação"\n]\n');
    assert.equal(await readFile(join(second, 'data', 'daily', '2026-12-24.json'), 'utf8'), '{}\n');
  });

  test('o ramo fica só com a última versão e o do código não muda', async () => {
    const before = git(at('github.git'), 'rev-parse', 'main');
    for (const [name, text] of [['um', 'primeira'], ['dois', 'segunda']]) {
      const copy = await newCopy(name);
      fetchData(copy);
      await write(copy, 'articles.json', text);
      saveData(copy);
      assert.equal(git(copy, 'status', '--porcelain'), ''); // não mexe na preparação de commits de quem está a trabalhar
    }
    assert.equal(git(at('github.git'), 'rev-list', '--count', 'dados'), '1');
    assert.equal(git(at('github.git'), 'show', 'dados:articles.json'), 'segunda');
    assert.equal(git(at('github.git'), 'ls-tree', '-r', '--name-only', 'dados'), 'articles.json');
    assert.equal(git(at('github.git'), 'rev-parse', 'main'), before);
  });

  test('sem ligação ao GitHub dá erro, em vez de fingir que não havia notícias', async () => {
    const copy = await newCopy('um');
    git(copy, 'remote', 'set-url', 'origin', at('nao-existe.git'));
    assert.throws(() => fetchData(copy));
  });

  test('não guarda uma pasta sem notícias', async () => {
    const copy = await newCopy('um');
    assert.throws(() => saveData(copy), /Não há notícias/);
  });
});
