// @ts-check
// As notícias vivem no GitHub num ramo à parte, chamado "dados", para não se misturarem com o código.
//   node tools/dados.js buscar    traz as notícias que estão online para a pasta data/ ("npm run dados")
//   node tools/dados.js guardar   guarda a pasta data/ nesse ramo (só a automação o faz)
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const BRANCH = 'dados';
const ROBOT = { name: 'github-actions[bot]', email: '41898282+github-actions[bot]@users.noreply.github.com' };

/**
 * Prepara os comandos git com uma lista de ficheiros própria, para não mexer na do teu trabalho (a do "git add").
 * @param {string} repo pasta do projeto
 */
function gitFor(repo) {
  const run = (/** @type {string[]} */ args, env = {}) =>
    execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd: repo, encoding: 'utf8', env: { ...process.env, ...env } }).trim();
  const index = join(run(['rev-parse', '--absolute-git-dir']), 'lista-dados');
  return { run, index, withOwnIndex: { GIT_INDEX_FILE: index } };
}

/**
 * @param {string} repo
 * @returns {boolean} false se o ramo ainda não existir (primeira vez). Se não houver ligação, dá erro:
 * de outra forma, o robô julgava que não havia nada guardado e apagava o arquivo.
 */
export function fetchData(repo) {
  const { run, index, withOwnIndex } = gitFor(repo);
  if (run(['ls-remote', '--heads', 'origin', BRANCH]) === '') return false;
  run(['fetch', '--quiet', '--depth=1', 'origin', BRANCH]);
  run(['read-tree', 'FETCH_HEAD'], withOwnIndex);
  run(['checkout-index', '--all', '--force', '--prefix=data/'], withOwnIndex);
  rmSync(index, { force: true });
  return true;
}

/** Substitui o ramo por um único commit com a pasta data/ de agora: assim o repositório não cresce sem parar. @param {string} repo */
export function saveData(repo) {
  if (!existsSync(join(repo, 'data', 'articles.json'))) throw new Error('Não há notícias para guardar em data/');
  const { run, index, withOwnIndex } = gitFor(repo);
  rmSync(index, { force: true });
  run(['--work-tree=data', 'add', '--all', '--force'], withOwnIndex);
  const files = run(['write-tree'], withOwnIndex);
  const commit = run(['commit-tree', files, '-m', `Notícias de ${new Date().toISOString().slice(0, 16)} (UTC)`], {
    GIT_AUTHOR_NAME: ROBOT.name, GIT_AUTHOR_EMAIL: ROBOT.email, GIT_COMMITTER_NAME: ROBOT.name, GIT_COMMITTER_EMAIL: ROBOT.email,
  });
  run(['push', '--quiet', '--force', 'origin', `${commit}:refs/heads/${BRANCH}`]);
  rmSync(index, { force: true });
}

if (import.meta.main) {
  const repo = join(import.meta.dirname, '..');
  const action = process.argv[2];
  if (action === 'buscar') {
    console.log(fetchData(repo) ? 'Notícias guardadas recebidas.' : 'Ainda não há notícias guardadas: começa do zero.');
  } else if (action === 'guardar' && process.env.GITHUB_ACTIONS) {
    saveData(repo);
    console.log('Notícias guardadas no ramo "dados".');
  } else {
    console.error('Usa "npm run dados" para trazer as notícias que estão online. Guardar é só com a automação do GitHub.');
    process.exitCode = 1;
  }
}
