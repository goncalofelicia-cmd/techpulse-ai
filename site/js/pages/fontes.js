// @ts-check
import { el } from '../dom.js';
import { countBy } from '../filters.js';
import { fullDate, plural, timeAgo } from '../format.js';
import { startPage } from '../shell.js';

startPage('fontes.html', (main, { articles, sources, meta }) => {
  const saved = new Map(countBy(articles, (a) => [a.sourceId]));
  const list = Object.entries(sources).sort(([, a], [, b]) => Number(a.ok) - Number(b.ok) || a.name.localeCompare(b.name));
  const working = list.filter(([, s]) => s.ok).length;

  main.append(
    el('h1', { class: 'page-title' }, 'Fontes'),
    el('p', { class: 'intro' }, `${working} de ${list.length} fontes responderam na última recolha.`, meta.lastUpdated && ` Última atualização: ${fullDate(meta.lastUpdated)}.`),
    el('div', { class: 'table' }, el('table', {},
      el('thead', {}, el('tr', {}, ['Fonte', 'Estado', 'Última resposta', 'Notícias no site'].map((t) => el('th', { scope: 'col' }, t)))),
      el('tbody', {}, list.map(([id, s]) => el('tr', {},
        el('th', { scope: 'row' }, el('a', { href: `explorar.html?${new URLSearchParams({ fonte: id })}` }, s.name)),
        el('td', { class: s.ok ? 'ok' : 'bad' }, s.ok ? 'A funcionar' : s.error),
        el('td', {}, s.lastSuccess ? timeAgo(s.lastSuccess) : 'Nunca'),
        el('td', {}, String(saved.get(id) ?? 0))))))),
    el('p', { class: 'soft intro' }, 'Algumas fontes publicam pouco: 0 notícias não quer dizer que haja um problema.'),
    meta.ai && el('p', { class: 'intro' }, `Resumos por IA: ${plural(meta.ai.added, 'novo', 'novos')} na última recolha, e mais ${plural(meta.ai.titles, 'título traduzido', 'títulos traduzidos')}. Modelo: ${meta.ai.model}.`, meta.ai.error && ` Houve um problema: ${meta.ai.error}.`));
});
