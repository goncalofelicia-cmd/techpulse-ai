// @ts-check
// O que é igual em todas as páginas: cabeçalho, rodapé, carregar os dados e tratar erros.
import { markRead } from './components.js';
import { loadData } from './data.js';
import { el, icon } from './dom.js';
import { clock, dayKey, longDate, timeAgo } from './format.js';
import { store } from './store.js';

const PAGES = [
  ['index.html', 'Início'],
  ['daily.html', 'Daily'],
  ['ia.html', 'IA'],
  ['tecnologia.html', 'Tecnologia'],
  ['ciberseguranca.html', 'Cibersegurança'],
  ['tendencias.html', 'Tendências'],
  ['explorar.html', 'Explorar'],
  ['biblioteca.html', 'Biblioteca'],
  ['preferencias.html', 'Preferências'],
];
const STALE_HOURS = 12;

/**
 * @param {string} current ficheiro desta página, ex.: 'ia.html'
 * @param {(main: HTMLElement, data: import('./data.js').SiteData) => void | Promise<void>} render
 */
export async function startPage(current, render) {
  const main = /** @type {HTMLElement} */ (document.getElementById('conteudo'));
  const updated = el('a', { href: 'fontes.html', class: 'updated', title: 'Ver o estado das fontes' });
  document.getElementById('cabecalho')?.append(...header(current, updated));
  const credits = el('p', {}, 'O TechPulse mostra o título e um excerto, e liga sempre à publicação original. As notícias e imagens pertencem às respetivas fontes.');
  document.getElementById('rodape')?.append(footer(credits));

  // Ao voltar atrás, o navegador mostra a página guardada: atualiza as marcas de "lida".
  addEventListener('pageshow', (event) => event.persisted && markRead());

  try {
    const data = await loadData();
    showUpdated(updated, data.meta.lastUpdated);
    if (data.articles.some((a) => a.ai)) credits.append(' Os títulos e resumos em português são escritos por IA e podem ter erros.');
    main.replaceChildren();
    await render(main, data);
    markRead();
  } catch (error) {
    console.error(error);
    main.replaceChildren(problem(error));
  }
  main.removeAttribute('aria-busy');
}

/** @param {string} current @param {HTMLElement} updated */
function header(current, updated) {
  const themeButton = el('button', { type: 'button', class: 'mark theme' });
  const paint = () => {
    const isDark = store.theme() === 'dark';
    document.documentElement.dataset.theme = store.theme();
    themeButton.title = isDark ? 'Mudar para modo claro' : 'Mudar para modo escuro';
    themeButton.setAttribute('aria-label', themeButton.title);
    themeButton.replaceChildren(icon(isDark ? 'sun' : 'moon'));
  };
  themeButton.addEventListener('click', () => {
    store.setTheme(store.theme() === 'dark' ? 'light' : 'dark');
    paint();
    document.dispatchEvent(new CustomEvent('themechange'));
  });
  document.addEventListener('themechange', paint);
  paint();

  return [
    el('div', { class: 'top' }, el('a', { href: 'index.html', class: 'brand' }, 'TechPulse'), el('span', { class: 'date' }, longDate(new Date())), updated),
    el('div', { class: 'bar' },
      el('nav', { 'aria-label': 'Principal' }, PAGES.map(([href, label]) => el('a', { href, 'aria-current': href === current && 'page' }, label))),
      current !== 'explorar.html' && el('form', { action: 'explorar.html', role: 'search', class: 'search' },
        el('input', { type: 'search', name: 'q', placeholder: 'Pesquisar notícias', 'aria-label': 'Pesquisar notícias', required: true })),
      themeButton),
  ];
}

/** @param {HTMLElement} node @param {string | null} lastUpdated */
function showUpdated(node, lastUpdated) {
  if (!lastUpdated) return;
  const isToday = dayKey(lastUpdated) === dayKey(new Date());
  const isStale = Date.now() - Date.parse(lastUpdated) > STALE_HOURS * 3_600_000;
  node.textContent = isToday && !isStale ? `Atualizado às ${clock(lastUpdated)}` : `Atualizado ${timeAgo(lastUpdated)}`;
  node.classList.toggle('stale', isStale);
}

/** @param {HTMLElement} credits */
function footer(credits) {
  return el('div', { class: 'wrap' },
    credits,
    el('a', { href: 'fontes.html' }, 'Estado das fontes'));
}

/** @param {unknown} error */
function problem(error) {
  const noData = error instanceof Error && error.message === 'sem-dados';
  return el('div', { class: 'empty' },
    el('h1', {}, noData ? 'Ainda não há notícias' : 'Não foi possível carregar as notícias'),
    el('p', {}, noData ? 'O robô ainda não recolheu nada. Corre "npm run update" no terminal e recarrega a página.' : 'Verifica a tua ligação à internet e tenta outra vez.'),
    el('button', { type: 'button', class: 'button', onclick: () => location.reload() }, 'Tentar outra vez'));
}
