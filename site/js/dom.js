// @ts-check
// Cria elementos da página. O texto entra sempre como texto, nunca como HTML: uma notícia não consegue meter código no site.

/** @typedef {Node | string | null | undefined | false | Child[]} Child */

/**
 * el('a', { href: '/x', class: 'link' }, 'texto')
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {...Child} children listas dentro de listas também servem
 * @returns {any}
 */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (name.startsWith('on')) node.addEventListener(name.slice(2), value);
    else if ((name === 'href' || name === 'src') && !isSafe(value)) continue;
    else node.setAttribute(name, value === true ? '' : String(value));
  }
  node.append(.../** @type {any[]} */ (children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false)));
  return node;
}

/** Só links da própria página, http ou https. @param {string} link */
const isSafe = (link) => !/^\s*[a-z][a-z0-9+.-]*:/i.test(link) || /^https?:/i.test(link);

const ICONS = {
  bookmark: 'M6 3h12v18l-6-4.5L6 21z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v3M12 20v3M1 12h3M20 12h3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
};

/** @param {keyof typeof ICONS} name */
export function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', ICONS[name]);
  svg.append(path);
  return svg;
}
