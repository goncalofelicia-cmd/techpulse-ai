// @ts-check
// Páginas IA, Tecnologia e Cibersegurança: a mesma página, com notícias diferentes.
import { select, storyList } from '../components.js';
import { el } from '../dom.js';
import { countBy, filterArticles, filtersFromUrl, filtersToUrl, inSection, sortArticles } from '../filters.js';
import { CATEGORIES, TOPICS } from '../labels.js';
import { startPage } from '../shell.js';

const category = /** @type {import('../labels.js').Section} */ (document.body.dataset.categoria);

startPage(`${category}.html`, (main, { articles, sources }) => {
  const url = filtersFromUrl(location.search);
  let topic = TOPICS[url.tema ?? '']?.category === category ? (url.tema ?? '') : '';
  let order = url.ordem ?? 'relevancia';

  const isHere = (/** @type {string} */ id) => TOPICS[id]?.category === category && id !== category; // "Cibersegurança" já é o mesmo que "Todas"
  const inCategory = articles.filter((a) => inSection(a, category));
  // Um tema desta página pode aparecer em notícias de outra secção (ex.: Nvidia): também contam.
  // Exceção: a cibersegurança não entra em Tecnologia, porque tem página própria.
  const pool = category === 'tecnologia' ? articles.filter((a) => !inSection(a, 'ciberseguranca')) : articles;
  const counts = new Map(countBy(pool, (a) => a.subcategories.filter(isHere)));

  const results = el('div', { 'aria-live': 'polite' });
  const chip = (/** @type {string} */ id, /** @type {string} */ label, /** @type {number} */ count) =>
    el('button', { type: 'button', class: 'chip', 'data-topic': id, onclick: () => { topic = id; update(); } }, label, el('span', {}, String(count)));
  const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Temas' },
    chip('', 'Todas', inCategory.length),
    Object.keys(TOPICS).filter(isHere).map((id) => chip(id, TOPICS[id].label, counts.get(id) ?? 0)));
  const orderField = select('Ordenar por', 'ordem', [['relevancia', 'Mais relevantes'], ['data', 'Mais recentes'], ['populares', 'Mais quentes']], order);
  orderField.addEventListener('change', (/** @type {any} */ e) => { order = e.target.value; update(); });

  main.append(el('h1', { class: 'page-title' }, CATEGORIES[category]), chips, orderField, results);

  function update() {
    for (const button of chips.children) button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    const list = topic ? filterArticles(pool, { tema: topic }) : inCategory;
    results.replaceChildren(storyList(sortArticles(list, order), sources, { byDay: order === 'data', empty: 'Não há notícias sobre este tema nos últimos 30 dias. Experimenta outro.' }));
    const query = filtersToUrl({ tema: topic, ordem: order === 'relevancia' ? '' : order });
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  }
  update();
});
