// @ts-check
import { select, storyList } from '../components.js';
import { el } from '../dom.js';
import { countBy, filterArticles, filtersFromUrl, filtersToUrl, sortArticles } from '../filters.js';
import { plural } from '../format.js';
import { CATEGORIES, TOPICS } from '../labels.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';

startPage('explorar.html', (main, { articles, sources }) => {
  const initial = filtersFromUrl(location.search);
  const sourceNames = Object.fromEntries(Object.entries(sources).map(([id, s]) => [id, s.name]));

  /** @param {string} all @param {[string, number][]} counts @param {(v: string) => string} [label] @returns {[string, string][]} */
  const options = (all, counts, label = (v) => v) => [['', all], ...counts.map(([v, n]) => /** @type {[string, string]} */ ([v, `${label(v)} (${n})`]))];
  const date = (/** @type {string} */ label, /** @type {'de' | 'ate'} */ name) =>
    el('label', { class: 'field' }, el('span', {}, label), el('input', { type: 'date', name, value: initial[name] }));

  const form = el('form', { class: 'filters' },
    el('label', { class: 'field wide' }, el('span', {}, 'Pesquisar'), el('input', { type: 'search', name: 'q', value: initial.q, placeholder: 'Ex.: robots, Nvidia, segurança' })),
    select('Categoria', 'categoria', [['', 'Todas'], ...Object.entries(CATEGORIES)], initial.categoria ?? ''),
    select('Tema', 'tema', options('Todos', countBy(articles, (a) => a.subcategories), (id) => TOPICS[id]?.label ?? id), initial.tema ?? ''),
    select('Empresa', 'empresa', options('Todas', countBy(articles, (a) => a.companies)), initial.empresa ?? ''),
    select('Tecnologia', 'tecnologia', options('Todas', countBy(articles, (a) => a.technologies)), initial.tecnologia ?? ''),
    select('Fonte', 'fonte', options('Todas', countBy(articles, (a) => [...new Set([a.sourceId, ...a.alsoIn.map((o) => o.sourceId)])]), (id) => sourceNames[id] ?? id), initial.fonte ?? ''),
    date('Desde', 'de'),
    date('Até', 'ate'),
    select('Relevância', 'min', [['', 'Qualquer'], ['30', '30 ou mais'], ['50', '50 ou mais'], ['70', '70 ou mais']], initial.min ?? ''),
    select('Leitura', 'estado', [['', 'Lidas e por ler'], ['por-ler', 'Por ler'], ['lidas', 'Já lidas']], initial.estado ?? ''),
    select('Ordenar por', 'ordem', [['', 'Mais recentes'], ['relevancia', 'Mais relevantes'], ['populares', 'Mais quentes']], initial.ordem ?? ''),
    el('button', { type: 'reset', class: 'button' }, 'Limpar filtros'));

  const count = el('p', { class: 'count', role: 'status' });
  const results = el('div');
  main.append(el('h1', { class: 'page-title' }, 'Explorar'), form, count, results);

  function update() {
    /** @type {any} */
    const filters = Object.fromEntries(new FormData(form));
    const list = sortArticles(filterArticles(articles, filters, { read: store.read(), sourceNames }), filters.ordem || 'data');
    count.textContent = plural(list.length, 'notícia', 'notícias');
    results.replaceChildren(storyList(list, sources, { byDay: !filters.ordem, empty: 'Nenhuma notícia corresponde a estes filtros. Tira um filtro ou pesquisa outra palavra.' }));
    const query = filtersToUrl(filters);
    history.replaceState(null, '', query ? `?${query}` : location.pathname);
  }
  form.addEventListener('input', update);
  form.addEventListener('submit', (/** @type {Event} */ e) => { e.preventDefault(); update(); });
  form.addEventListener('reset', (/** @type {Event} */ e) => {
    e.preventDefault(); // o "reset" normal voltaria aos filtros do endereço, não a vazio
    for (const field of form.querySelectorAll('input, select')) field.value = '';
    update();
  });
  update();
});
