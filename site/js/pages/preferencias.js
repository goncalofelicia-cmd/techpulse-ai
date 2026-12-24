// @ts-check
import { el } from '../dom.js';
import { plural } from '../format.js';
import { CATEGORIES, TOPICS } from '../labels.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';

startPage('preferencias.html', (main, { articles }) => {
  const status = el('p', { class: 'soft status', role: 'status' });

  const topicBox = (/** @type {string} */ category) => el('fieldset', { class: 'topics' },
    el('legend', {}, CATEGORIES[/** @type {'ia'} */ (category)]),
    Object.entries(TOPICS).filter(([, t]) => t.category === category).map(([id, t]) =>
      el('label', { class: 'check' }, el('input', { type: 'checkbox', name: 'tema', value: id, checked: store.topics().includes(id) }), t.label)));
  const topics = el('form', { class: 'two' }, topicBox('ia'), topicBox('tecnologia'));
  topics.addEventListener('change', () => {
    const chosen = new FormData(topics).getAll('tema').map(String);
    store.setTopics(chosen);
    status.textContent = chosen.length > 0 ? `Guardado: ${plural(chosen.length, 'tema favorito', 'temas favoritos')}.` : 'Guardado: sem temas favoritos.';
  });

  const theme = el('fieldset', {}, el('legend', {}, 'Aspeto'), [['dark', 'Escuro'], ['light', 'Claro']].map(([value, label]) =>
    el('label', { class: 'check' }, el('input', { type: 'radio', name: 'aspeto', value }), label)));
  const syncTheme = () => { for (const input of theme.querySelectorAll('input')) input.checked = input.value === store.theme(); };
  theme.addEventListener('change', (/** @type {any} */ e) => {
    store.setTheme(e.target.value);
    document.dispatchEvent(new CustomEvent('themechange'));
  });
  document.addEventListener('themechange', syncTheme);
  syncTheme();

  main.append(
    el('h1', { class: 'page-title' }, 'Preferências'),
    el('p', { class: 'soft intro' }, 'Guardadas automaticamente, só neste navegador.'),
    status,
    el('section', { class: 'prefs' }, el('h2', {}, 'Os teus temas'), el('p', {}, 'Usados para escolher as notícias recomendadas na página inicial.'), topics),
    el('section', { class: 'prefs' }, theme),
    el('section', { class: 'prefs' }, el('h2', {}, 'Leitura'),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'button', onclick: () => {
          store.markAllRead(articles);
          status.textContent = `${plural(articles.length, 'notícia marcada como lida', 'notícias marcadas como lidas')}.`;
        } }, 'Marcar todas como lidas'),
        el('button', { type: 'button', class: 'button', onclick: () => {
          if (!confirm('Apagar o histórico e as marcas de lida? Os favoritos ficam. Não dá para desfazer.')) return;
          store.clearHistory();
          status.textContent = 'Histórico apagado.';
        } }, 'Apagar histórico'))));
});
