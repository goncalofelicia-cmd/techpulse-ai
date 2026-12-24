// @ts-check
// Tradução gratuita e sem chaves, de duas formas:
//  1. O título e o excerto, aqui na página, com o tradutor que já vem no navegador (Chrome e Edge recentes).
//     A tradução é feita no próprio computador.
//  2. O artigo completo, no Google Tradutor, que funciona em qualquer navegador.

/** O tradutor do navegador ainda é novo e nem todos o têm. */
const browserApi = () => /** @type {any} */ (globalThis).Translator;
const LANGUAGES = { sourceLanguage: 'en', targetLanguage: 'pt' };

export async function canTranslateHere(api = browserApi()) {
  try {
    return api !== undefined && (await api.availability(LANGUAGES)) !== 'unavailable';
  } catch {
    return false;
  }
}

/**
 * Traduz vários textos. Na primeira vez o navegador descarrega o dicionário, por isso pode demorar.
 * @param {string[]} texts
 * @param {(progress: number) => void} onDownload de 0 a 1
 * @returns {Promise<string[]>}
 */
export async function translateTexts(texts, onDownload, api = browserApi()) {
  const translator = await api.create({
    ...LANGUAGES,
    monitor: (/** @type {EventTarget} */ m) => m.addEventListener('downloadprogress', (e) => onDownload(/** @type {any} */ (e).loaded)),
  });
  try {
    const translated = [];
    for (const text of texts) translated.push(text ? await translator.translate(text) : '');
    return translated;
  } finally {
    translator.destroy();
  }
}

/** @param {string} url */
export const translatedPageUrl = (url) => `https://translate.google.com/translate?${new URLSearchParams({ sl: 'auto', tl: 'pt-PT', u: url })}`;
