// @ts-check
// Lê e grava os ficheiros de dados (a nossa "base de dados").
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

/**
 * Lê um ficheiro JSON. Se ainda não existir, devolve o valor de reserva.
 * Se existir mas estiver estragado, dá erro: assim nunca apagamos dados sem querer.
 * @param {string} path
 * @param {any} fallback
 */
export async function readJson(path, fallback) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'ENOENT') return fallback;
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`O ficheiro ${path} está estragado`, { cause: error });
  }
}

/**
 * Grava primeiro num ficheiro temporário e só depois troca, para nunca ficar um ficheiro a meio.
 * @param {string} path
 * @param {any} data
 */
export async function writeJson(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(`${path}.tmp`, `${JSON.stringify(data, null, 1)}\n`);
  await rename(`${path}.tmp`, path);
}
