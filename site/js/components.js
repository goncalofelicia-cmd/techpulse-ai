// @ts-check
// Peças que se repetem em várias páginas.
import { el, icon } from './dom.js';
import { dayLabel, plural, timeAgo } from './format.js';
import { store } from './store.js';

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {import('./store.js').Snapshot} Snapshot */
/** @typedef {Record<string, import('./data.js').SourceStatus>} Sources */

/** @param {string} id */
export const articleHref = (id) => `noticia.html?id=${encodeURIComponent(id)}`;

/** Ex.: The Verge, há 5 horas, 309 pontos. Também noticiado por Hacker News. @param {Article | Snapshot} article @param {Sources} sources */
export function metaText(article, sources) {
  const { alsoIn = [], points } = /** @type {Partial<Article>} */ (article);
  const name = (/** @type {string} */ id) => sources[id]?.name ?? id;
  const others = [...new Set(alsoIn.map((o) => o.sourceId))].filter((id) => id !== article.sourceId).map(name);
  const parts = [name(article.sourceId), timeAgo(String(article.publishedAt))];
  if (points) parts.push(plural(points, 'ponto', 'pontos'));
  const also = others.length > 0 ? `. Também noticiado por ${new Intl.ListFormat('pt-PT').format(others)}.` : '';
  return parts.join(', ') + also;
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
 * @param {{ size?: 'big' | 'normal' | 'small', withPicture?: boolean, withExcerpt?: boolean }} [options]
 */
export function story(article, sources, { size = 'normal', withPicture = false, withExcerpt = false } = {}) {
  const figure = withPicture ? picture(article.image) : null;
  return el('article', { class: ['story', size, figure && 'pic'].filter(Boolean).join(' '), 'data-article': article.id },
    el('div', {},
      el('h3', { lang: 'en' }, el('a', { href: articleHref(article.id) }, article.title)),
      withExcerpt && article.excerpt && el('p', { class: 'sum', lang: 'en' }, article.excerpt),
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

/** @param {string} label @param {[string, string][]} options @param {string} value @param {string} name */
export function select(label, name, options, value) {
  const field = el('select', { name }, options.map(([v, text]) => el('option', { value: v, selected: v === value }, text)));
  return el('label', { class: 'field' }, el('span', {}, label), field);
}
