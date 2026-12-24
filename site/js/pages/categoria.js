// @ts-check
// Páginas "IA" e "Tecnologia": a mesma página, com notícias diferentes.
import { select, storyList } from '../components.js';
import { el } from '../dom.js';
import { countBy, filterArticles, filtersFromUrl, filtersToUrl, sortArticles } from '../filters.js';
import { CATEGORIES, TOPICS } from '../labels.js';
import { startPage } from '../shell.js';

const category = document.body.dataset.categoria === 'ia' ? 'ia' : 'tecnologia';

startPage(`${category}.html`, (main, { articles, sources }) => {
  const url = filtersFromUrl(location.search);
  let topic = TOPICS[url.tema ?? '']?.category === category ? (url.tema ?? '') : '';
  let order = url.ordem ?? 'relevancia';

  // Um tema desta página pode aparecer em notícias da outra categoria (ex.: Nvidia): também contam.
  const isHere = (/** @type {string} */ id) => TOPICS[id]?.category === category;
  const inCategory = articles.filter((a) => a.category === category);
  const counts = new Map(countBy(articles, (a) => a.subcategories.filter(isHere)));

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
    const list = topic ? filterArticles(articles, { tema: topic }) : inCategory;
    results.replaceChildren(storyList(sortArticles(list, order), sources, { byDay: order === 'data', empty: 'Não há notícias sobre este tema nos últimos 30 dias. Experimenta outro.' }));
    const query = filtersToUrl({ tema: topic, ordem: order === 'relevancia' ? '' : order });
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  }
  update();
});
