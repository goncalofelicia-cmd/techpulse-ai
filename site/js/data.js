// @ts-check
// Vai buscar os ficheiros que o robô prepara.

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {{ name: string, homepage: string, ok: boolean, error: string | null, items: number, lastAttempt: string, lastSuccess: string | null }} SourceStatus */
/** @typedef {{ articles: Article[], sources: Record<string, SourceStatus>, meta: { lastUpdated: string | null, ai?: { model: string, added: number, titles: number, error: string | null } | null } }} SiteData */

/** @param {string} name ex.: 'articles.json' */
export async function getJson(name) {
  const response = await fetch(`data/${name}`, { cache: 'no-cache' });
  if (response.status === 404) throw new Error('sem-dados');
  if (!response.ok) throw new Error(`Erro ${response.status}`);
  return response.json();
}

/** Ficheiros que podem ainda não existir (ex.: antes do primeiro Daily). @param {string} name */
export const getOptionalJson = (name) => getJson(name).catch((error) => {
  if (error.message === 'sem-dados') return null;
  throw error;
});

/** @returns {Promise<SiteData>} */
export async function loadData() {
  const [articles, sources, meta] = await Promise.all([getJson('articles.json'), getJson('sources.json'), getJson('meta.json')]);
  return { articles, sources, meta };
}
