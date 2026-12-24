// @ts-check
// Servidor simples para ver o site neste computador (npm run dev). Só aceita ligações da própria máquina.
// Junta duas pastas, como no site publicado: site/ (as páginas) e data/ (as notícias).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';

const ROOT = join(import.meta.dirname, '..');
const PORT = Number(process.env.PORT) || 4173;
/** @type {Record<string, string>} */
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2',
};

createServer(async (request, response) => {
  try {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const file = decodeURIComponent(pathname.endsWith('/') ? `${pathname}index.html` : pathname);
    const folder = join(ROOT, file.startsWith('/data/') ? 'data' : 'site');
    const path = join(folder, file.replace(/^\/data\//, '/'));
    if (!path.startsWith(folder + sep)) throw new Error('fora da pasta'); // nunca mostrar outros ficheiros do computador
    const content = await readFile(path);
    response.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(content);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Página não encontrada');
  }
})
  .on('error', (error) => {
    const isBusy = /** @type {NodeJS.ErrnoException} */ (error).code === 'EADDRINUSE';
    console.log(isBusy ? `O site já está ligado. Abre http://localhost:${PORT} no navegador.` : error.message);
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Site ligado em http://localhost:${PORT} (para desligar: Ctrl+C)`));
