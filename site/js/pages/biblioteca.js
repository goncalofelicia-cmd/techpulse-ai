// @ts-check
import { storyList } from '../components.js';
import { el } from '../dom.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';

startPage('biblioteca.html', (main, { articles, sources }) => {
  // Se a notícia ainda está no site, usa a versão mais atual (com pontos e outras fontes).
  const latest = new Map(articles.map((a) => [a.id, a]));
  const views = {
    favoritos: { label: 'Favoritos', list: () => store.favorites(), empty: 'Ainda não guardaste nada. Carrega no marcador ao lado de uma notícia para a guardar aqui.' },
    historico: { label: 'Histórico', list: () => store.history(), empty: 'As notícias que abrires aparecem aqui.' },
  };
  let view = location.hash === '#historico' ? views.historico : views.favoritos;

  const results = el('div');
  const tabs = el('div', { class: 'chips', role: 'group', 'aria-label': 'Mostrar' },
    Object.values(views).map((v) => el('button', { type: 'button', class: 'chip', onclick: () => { view = v; update(); } }, v.label, el('span', {}, String(v.list().length)))));
  main.append(el('h1', { class: 'page-title' }, 'Biblioteca'), el('p', { class: 'soft intro' }, 'Fica guardada só neste navegador.'), tabs, results);

  function update() {
    Object.values(views).forEach((v, i) => tabs.children[i].setAttribute('aria-pressed', String(v === view)));
    results.replaceChildren(storyList(view.list().map((a) => latest.get(a.id) ?? a), sources, { empty: view.empty }));
    history.replaceState(null, '', view === views.historico ? '#historico' : location.pathname);
  }
  update();
});
