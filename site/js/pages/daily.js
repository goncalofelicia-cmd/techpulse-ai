// @ts-check
import { story, translateButton, trendHref } from '../components.js';
import { getJson, getOptionalJson } from '../data.js';
import { el } from '../dom.js';
import { clock, longDate, plural } from '../format.js';
import { trendLabel } from '../labels.js';
import { startPage } from '../shell.js';

/** @type {Record<string, string>} */
const TITLES = {
  top: 'As mais importantes',
  ia: 'Inteligência Artificial',
  'big-tech': 'Big Tech',
  ciberseguranca: 'Cibersegurança',
  novidades: 'Novos modelos e ferramentas',
  ciencia: 'Ciência e inovação',
  atencao: 'Também merece a tua atenção',
};

/** @param {string} date */
const dayName = (date) => longDate(new Date(`${date}T12:00`));
/** @param {string} date */
const dayHref = (date) => `daily.html?dia=${date}`;

startPage('daily.html', async (main, { articles, sources }) => {
  /** @type {{ date: string, minutes: number, headline: string }[]} */
  const days = (await getOptionalJson('daily/index.json')) ?? [];
  if (days.length === 0) {
    main.append(el('h1', { class: 'page-title' }, 'TechPulse Daily'), el('p', { class: 'intro' }, 'O primeiro resumo aparece depois das 7h da manhã, quando houver notícias suficientes.'));
    return;
  }

  const wanted = new URLSearchParams(location.search).get('dia');
  const position = wanted ? days.findIndex((d) => d.date === wanted) : 0;
  if (position === -1) {
    main.append(el('h1', { class: 'page-title' }, 'Não há resumo desse dia'), el('a', { href: 'daily.html', class: 'button strong' }, 'Ler o último resumo'));
    return;
  }

  /** @type {import('../../../pipeline/daily.js').Daily} */
  const daily = await getJson(`daily/${days[position].date}.json`);
  const [newer, older] = [days[position - 1], days[position + 1]];
  const onSite = new Set(articles.map((a) => a.id));
  const status = el('p', { class: 'soft status', role: 'status' });
  document.title = `${dayName(daily.date)} | TechPulse Daily`;

  const sections = daily.sections.map(({ id, articles: list }) => el('section', {},
    el('h2', { class: 'section' }, TITLES[id] ?? id),
    list.map((a, i) => story(a, sources, { size: id === 'top' && i === 0 ? 'big' : 'normal', withExcerpt: true, withPicture: id === 'top', isGone: !onSite.has(a.id) }))));

  main.append(
    el('h1', { class: 'page-title' }, 'TechPulse Daily'),
    el('p', { class: 'intro' }, `${dayName(daily.date)}. Lê-se em ${plural(daily.minutes, 'minuto', 'minutos')}. Feito às ${clock(daily.generatedAt)} com as notícias das 24 horas anteriores.`),
    el('div', { class: 'actions' },
      translateButton('Traduzir o resumo', () => [...main.querySelectorAll('.daily h3[lang="en"] a, .daily .sum[lang="en"]')].map((n) => /** @type {HTMLElement} */ (n)), status, 'Abre uma notícia e usa "Ler o artigo em português".'),
      older && el('a', { href: dayHref(older.date), class: 'button' }, 'Dia anterior'),
      newer && el('a', { href: dayHref(newer.date), class: 'button' }, 'Dia seguinte')),
    status,
    el('div', { class: 'daily' }, el('div', {}, sections), aside()));

  function aside() {
    const others = days.filter((d) => d.date !== daily.date).slice(0, 14);
    return (daily.trends.length > 0 || others.length > 0) && el('aside', { class: 'side' },
      daily.trends.length > 0 && el('div', { class: 'hot' }, el('h2', {}, 'Em subida'),
        el('ul', { class: 'tags' }, daily.trends.map((t) => el('li', {}, el('a', { href: trendHref(t) }, trendLabel(t))))),
        el('a', { href: 'tendencias.html', class: 'button' }, 'Ver tendências')),
      others.length > 0 && el('div', { class: 'hot' }, el('h2', {}, 'Outros dias'),
        el('ul', { class: 'days' }, others.map((d) => el('li', {}, el('a', { href: dayHref(d.date) }, dayName(d.date)))))));
  }
});
