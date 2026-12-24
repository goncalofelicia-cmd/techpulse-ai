// @ts-check
// Vai buscar os ficheiros que o robô prepara.

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {{ name: string, homepage: string, ok: boolean, error: string | null, items: number, lastAttempt: string, lastSuccess: string | null }} SourceStatus */
/** @typedef {{ articles: Article[], sources: Record<string, SourceStatus>, meta: { lastUpdated: string | null } }} SiteData */

/** @param {string} name */
async function getJson(name) {
  const response = await fetch(`data/${name}`, { cache: 'no-cache' });
  if (response.status === 404) throw new Error('sem-dados');
  if (!response.ok) throw new Error(`Erro ${response.status}`);
  return response.json();
}

/** @returns {Promise<SiteData>} */
export async function loadData() {
  const [articles, sources, meta] = await Promise.all([getJson('articles.json'), getJson('sources.json'), getJson('meta.json')]);
  return { articles, sources, meta };
}
