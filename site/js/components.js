// @ts-check
// Peças que se repetem em várias páginas.
import { el, icon } from './dom.js';
import { dayLabel, plural, timeAgo } from './format.js';
import { store } from './store.js';
import { canTranslateHere, translateTexts } from './translate.js';

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {import('./store.js').Snapshot} Snapshot */
/** @typedef {Record<string, import('./data.js').SourceStatus>} Sources */

/** @param {string} id */
export const articleHref = (id) => `noticia.html?id=${encodeURIComponent(id)}`;

/** Título e resumo em português quando a IA já os escreveu; se não, os da fonte. @param {Pick<Article, 'title' | 'excerpt' | 'ai'>} article */
export const textOf = ({ title, excerpt, ai }) => (ai ? { title: ai.title, summary: ai.summary ?? '', lang: 'pt' } : { title, summary: excerpt, lang: 'en' });

/** Ex.: The Verge, há 5 horas, 309 pontos. Também noticiado por Hacker News. Resumo por IA. @param {Article | Snapshot} article @param {Sources} sources */
export function metaText(article, sources) {
  const { alsoIn = [], points } = /** @type {Partial<Article>} */ (article);
  const name = (/** @type {string} */ id) => sources[id]?.name ?? id;
  const others = [...new Set(alsoIn.map((o) => o.sourceId))].filter((id) => id !== article.sourceId).map(name);
  const parts = [name(article.sourceId), timeAgo(String(article.publishedAt))];
  if (points) parts.push(plural(points, 'ponto', 'pontos'));
  const notes = [
    others.length > 0 && `Também noticiado por ${new Intl.ListFormat('pt-PT').format(others)}.`,
    article.ai && (article.ai.summary ? 'Resumo por IA.' : 'Título traduzido por IA.'),
  ].filter(Boolean);
  return parts.join(', ') + (notes.length > 0 ? `. ${notes.join(' ')}` : '');
}

/** @param {Article | Snapshot} article @param {{ withText?: boolean }} [options] */
export function favoriteButton(article, { withText = false } = {}) {
  const label = () => (store.isFavorite(article.id) ? 'Tirar dos favoritos' : 'Guardar nos favoritos');
  const text = el('span', { class: withText ? null : 'hidden' }, label());
  const button = el('button', { type: 'button', class: withText ? 'button' : 'mark', 'aria-pressed': String(store.isFavorite(article.id)), title: withText ? null : label() }, icon('bookmark'), text);
  button.addEventListener('click', () => {
    button.setAttribute('aria-pressed', String(store.toggleFavorite(article)));
    text.textContent = label();
    if (!withText) button.title = label();
  });
  return button;
}

/** Imagem que desaparece se não carregar, em vez de mostrar um quadrado partido. @param {string | null} src @param {{ eager?: boolean }} [options] */
export function picture(src, { eager = false } = {}) {
  if (!src) return null;
  const figure = el('figure', {}, el('img', { src, alt: '', referrerpolicy: 'no-referrer', loading: eager ? 'eager' : 'lazy', decoding: 'async' }));
  figure.firstChild.addEventListener('error', () => {
    figure.closest('.story')?.classList.remove('pic');
    figure.remove();
  });
  return figure;
}

/**
 * Um resumo de notícia numa lista.
 * @param {Article | Snapshot} article
 * @param {Sources} sources
 * @param {{ size?: 'big' | 'normal' | 'small', withPicture?: boolean, withExcerpt?: boolean, isGone?: boolean }} [options] isGone: já saiu do site, liga ao original
 */
export function story(article, sources, { size = 'normal', withPicture = false, withExcerpt = false, isGone = false } = {}) {
  const link = isGone ? { href: article.url, target: '_blank', rel: 'noopener' } : { href: articleHref(article.id) };
  const figure = withPicture ? picture(article.image) : null;
  const { title, summary, lang } = textOf(article);
  return el('article', { class: ['story', size, figure && 'pic'].filter(Boolean).join(' '), 'data-article': article.id },
    el('div', {},
      el('h3', { lang }, el('a', link, title)),
      withExcerpt && summary && el('p', { class: 'sum', lang }, summary),
      el('div', { class: 'meta' }, el('span', {}, metaText(article, sources)), el('span', { class: 'read-note' }, 'Lida'), favoriteButton(article))),
    figure);
}

/** Mostra quais já foram lidas. */
export function markRead(root = document) {
  const read = store.read();
  for (const node of root.querySelectorAll('[data-article]')) node.classList.toggle('read', read.has(/** @type {HTMLElement} */ (node).dataset.article ?? ''));
}

/**
 * Lista comprida, 20 de cada vez, com os dias separados quando está por data.
 * @param {(Article | Snapshot)[]} articles
 * @param {Sources} sources
 * @param {{ byDay?: boolean, empty: Node | string }} options
 */
export function storyList(articles, sources, { byDay = false, empty }) {
  const box = el('div', { class: 'list' });
  if (articles.length === 0) {
    box.append(el('p', { class: 'empty' }, empty));
    return box;
  }
  const more = el('button', { type: 'button', class: 'button' });
  let shown = 0;
  let day = '';
  const showMore = () => {
    const nextOnes = articles.slice(shown, shown + 20);
    for (const article of nextOnes) {
      const label = byDay ? dayLabel(String(article.publishedAt)) : '';
      if (label !== day) more.before(el('h2', { class: 'day' }, label));
      day = label;
      more.before(story(article, sources, { withPicture: true, withExcerpt: true }));
    }
    const first = shown > 0 ? box.querySelectorAll('.story a')[shown] : null;
    shown += nextOnes.length;
    more.textContent = `Mostrar mais (faltam ${articles.length - shown})`;
    more.hidden = shown >= articles.length;
    markRead(box);
    /** @type {HTMLElement | null} */ (first)?.focus({ preventScroll: true });
  };
  box.append(more);
  more.addEventListener('click', showMore);
  showMore();
  return box;
}

/**
 * Traduz textos da página e volta ao original. Só aparece em navegadores com tradutor próprio (Chrome e Edge),
 * e se houver alguma coisa por traduzir.
 * @param {string} label
 * @param {() => HTMLElement[]} getNodes elementos a traduzir
 * @param {HTMLElement} status onde explicar o que está a acontecer
 * @param {string} advice o que fazer se falhar
 */
export function translateButton(label, getNodes, status, advice) {
  /** @type {{ node: HTMLElement, original: string, translated: string }[] | null} */
  let texts = null;
  let isTranslated = false;
  const button = el('button', { type: 'button', class: 'button', hidden: true }, label);
  canTranslateHere().then((can) => { button.hidden = !can || getNodes().length === 0; });

  button.addEventListener('click', async () => {
    button.disabled = true;
    try {
      if (!texts) {
        status.textContent = 'A traduzir…';
        const nodes = getNodes();
        const originals = nodes.map((node) => node.textContent ?? '');
        const translated = await translateTexts(originals, (p) => { status.textContent = `A preparar o tradutor pela primeira vez: ${Math.round(p * 100)}%`; });
        texts = nodes.map((node, i) => ({ node, original: originals[i], translated: translated[i] }));
      }
      isTranslated = !isTranslated;
      for (const { node, original, translated } of texts) {
        node.textContent = isTranslated ? translated : original;
        node.lang = isTranslated ? 'pt' : 'en';
      }
      button.textContent = isTranslated ? 'Ver original' : label;
      status.textContent = isTranslated ? 'Tradução automática, feita pelo teu navegador.' : '';
    } catch (error) {
      console.error(error);
      status.textContent = `O navegador não conseguiu traduzir. ${advice}`;
    }
    button.disabled = false;
  });
  return button;
}

/** Notícias sobre um tema em alta. @param {{ kind: string, name: string }} trend */
export const trendHref = ({ kind, name }) => `explorar.html?${new URLSearchParams({ [kind]: name })}`;

/** @param {string} label @param {[string, string][]} options @param {string} value @param {string} name */
export function select(label, name, options, value) {
  const field = el('select', { name }, options.map(([v, text]) => el('option', { value: v, selected: v === value }, text)));
  return el('label', { class: 'field' }, el('span', {}, label), field);
}
