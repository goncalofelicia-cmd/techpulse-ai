// @ts-check
import { articleHref, favoriteButton, metaText, picture, story } from '../components.js';
import { el } from '../dom.js';
import { sortArticles } from '../filters.js';
import { plural, shortTime } from '../format.js';
import { hottest, newsOfTheDay } from '../highlights.js';
import { recommend } from '../recommend.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';
import { translatedPageUrl } from '../translate.js';

/** @typedef {import('../../../pipeline/types.js').Article} Article */

startPage('index.html', (main, { articles, sources, meta }) => {
  // "Hoje" conta a partir da última recolha: se o robô parar, a página não fica vazia (e o cabeçalho avisa).
  const now = new Date(meta.lastUpdated ?? Date.now());
  /** Notícias já mostradas mais acima, para não repetir. @type {Set<string>} */
  const used = new Set();
  const take = (/** @type {Article[]} */ list, /** @type {number} */ count) => {
    const chosen = list.filter((a) => !used.has(a.id)).slice(0, count);
    for (const a of chosen) used.add(a.id);
    return chosen;
  };

  const top = newsOfTheDay(articles, now);
  if (!top) {
    main.append(el('p', { class: 'empty' }, 'Não houve notícias novas nos últimos 30 dias.'));
    return;
  }
  used.add(top.id);
  const byRelevance = sortArticles(articles, 'relevancia');

  main.append(
    el('div', { class: 'lead' }, lead(top), hotBox(hottest(articles, now))),
    el('div', { class: 'cols' },
      column('Inteligência Artificial', 'ia.html', take(byRelevance.filter((a) => a.category === 'ia'), 5)),
      column('Tecnologia', 'tecnologia.html', take(byRelevance.filter((a) => a.category === 'tecnologia'), 5))),
  );

  const recent = sortArticles(articles).filter((a) => a.relevance >= 40 && now.getTime() - Date.parse(String(a.publishedAt)) <= 3 * 3_600_000);
  const breaking = take(recent, 6);
  if (breaking.length > 0) main.append(timeline('Última hora', breaking));

  main.append(recommended());

  const added = articles.toSorted((a, b) => b.fetchedAt.localeCompare(a.fetchedAt) || String(b.publishedAt).localeCompare(String(a.publishedAt)));
  main.append(timeline('Últimas adicionadas', take(added, 8), el('a', { href: 'explorar.html', class: 'button' }, 'Ver todas as notícias')));

  /** @param {Article} article */
  function lead(article) {
    return el('article', { class: 'main-story', 'data-article': article.id },
      el('p', { class: 'kicker' }, 'Notícia do dia'),
      el('h1', { lang: 'en' }, el('a', { href: articleHref(article.id) }, article.title)),
      article.excerpt && el('p', { class: 'sum', lang: 'en' }, article.excerpt),
      el('div', { class: 'meta' }, el('span', {}, metaText(article, sources)), el('span', { class: 'read-note' }, 'Lida'), favoriteButton(article)),
      el('p', { class: 'actions' },
        el('a', { href: articleHref(article.id), class: 'button strong' }, 'Abrir notícia'),
        el('a', { href: translatedPageUrl(article.url), target: '_blank', rel: 'noopener', class: 'button' }, 'Ler em português')),
      picture(article.image, { eager: true }));
  }

  /** @param {Article[]} list */
  function hotBox(list) {
    const reason = (/** @type {Article} */ a) =>
      [a.points && plural(a.points, 'ponto no Hacker News', 'pontos no Hacker News'), a.coverage > 1 && plural(a.coverage, 'fonte', 'fontes')].filter(Boolean).join(', ');
    return el('aside', { class: 'hot' },
      el('h2', {}, 'As mais quentes'),
      el('p', { class: 'soft' }, 'O que está a dar mais que falar nos últimos 2 dias'),
      list.length > 0
        ? el('ol', {}, list.map((a) => el('li', { 'data-article': a.id }, el('div', {}, el('a', { href: articleHref(a.id), lang: 'en' }, a.title), el('span', { class: 'soft' }, reason(a))))))
        : el('p', {}, 'Ainda não há notícias com destaque na comunidade.'),
      el('a', { href: 'explorar.html?ordem=populares', class: 'button strong' }, 'Ver mais quentes'));
  }

  /** @param {string} title @param {string} href @param {Article[]} list */
  function column(title, href, list) {
    return el('section', {},
      el('h2', { class: 'section' }, el('a', { href }, title)),
      list.map((a, i) => story(a, sources, { size: i === 0 ? 'big' : i > 2 ? 'small' : 'normal', withExcerpt: i === 0, withPicture: i === 1 || i === 2 })));
  }

  /** @param {string} title @param {Article[]} list @param {Node} [after] */
  function timeline(title, list, after) {
    return el('section', { class: 'latest' }, el('h2', {}, title),
      el('ul', {}, list.map((a) => el('li', { 'data-article': a.id },
        el('time', { datetime: a.publishedAt }, shortTime(String(a.publishedAt))),
        el('a', { href: articleHref(a.id), lang: 'en' }, a.title),
        el('span', {}, sources[a.sourceId]?.name)))),
      after);
  }

  function recommended() {
    const hasTaste = store.topics().length > 0 || store.history().length > 0;
    const list = take(recommend(articles, { topics: store.topics(), history: store.history(), read: store.read() }, 20), 4);
    return el('section', { class: 'recommended' },
      el('h2', { class: 'section' }, 'Recomendadas para ti'),
      list.length > 0
        ? el('div', { class: 'grid' }, list.map((a) => story(a, sources, { withPicture: true })))
        : el('p', {}, hasTaste ? 'Já leste tudo o que havia sobre os teus temas. ' : 'Escolhe os temas de que gostas e aparecem aqui notícias à tua medida. ', el('a', { href: 'preferencias.html', class: 'link' }, 'Escolher temas')));
  }
});
