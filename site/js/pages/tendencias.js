// @ts-check
import { articleHref, textOf, trendHref } from '../components.js';
import { getOptionalJson } from '../data.js';
import { el } from '../dom.js';
import { plural } from '../format.js';
import { trendLabel } from '../labels.js';
import { startPage } from '../shell.js';

/** @typedef {import('../../../pipeline/trends.js').Trend} Trend */

startPage('tendencias.html', async (main, { articles }) => {
  /** @type {import('../../../pipeline/trends.js').Trends} */
  const { days, rising, top } = (await getOptionalJson('trends.json')) ?? { days: 0, rising: [], top: [] };
  const byId = new Map(articles.map((a) => [a.id, a]));

  main.append(
    el('h1', { class: 'page-title' }, 'Tendências'),
    el('p', { class: 'intro' }, days === 0
      ? 'Ainda não há dias suficientes para comparar. As subidas aparecem quando houver pelo menos 2 dias de notícias antes de hoje.'
      : `Temas de que se fala mais nas últimas 24 horas do que nos ${days} dias anteriores, em pelo menos 2 fontes.${days < 7 ? ' Ao fim de uma semana de recolhas a comparação fica mais certa.' : ''}`));

  if (days > 0) {
    main.append(el('section', {}, el('h2', { class: 'section' }, 'Em subida'),
      rising.length > 0 ? el('div', { class: 'trends' }, rising.map(trend)) : el('p', {}, 'Hoje nenhum tema está claramente acima do normal.')));
  }
  main.append(el('section', { class: 'latest' }, el('h2', {}, 'Mais falados nas últimas 24 horas'),
    top.length > 0
      ? el('ol', { class: 'ranking' }, top.map((t) => el('li', {}, el('a', { href: trendHref(t) }, trendLabel(t)), el('span', {}, `${plural(t.today, 'notícia', 'notícias')}, ${plural(t.sources, 'fonte', 'fontes')}`))))
      : el('p', {}, 'Ainda não há temas com 3 ou mais notícias.')));

  /** @param {Trend} t */
  function trend(t) {
    const usual = Math.round(t.usual);
    return el('article', {},
      el('h3', {}, el('a', { href: trendHref(t) }, trendLabel(t))),
      el('p', { class: 'soft' }, `${plural(t.today, 'notícia', 'notícias')} de ${plural(t.sources, 'fonte', 'fontes')}. ${usual === 0 ? 'Num dia normal quase não aparece.' : `Num dia normal ${usual === 1 ? 'seria' : 'seriam'} cerca de ${usual}.`}`),
      el('ul', {}, t.articles.map((id) => byId.get(id)).filter((a) => a !== undefined).map((a) => el('li', { 'data-article': a.id }, el('a', { href: articleHref(a.id), lang: textOf(a).lang }, textOf(a).title)))));
  }
});
