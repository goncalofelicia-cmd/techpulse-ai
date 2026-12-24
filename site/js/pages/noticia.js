// @ts-check
import { favoriteButton, picture, story } from '../components.js';
import { el } from '../dom.js';
import { fullDate } from '../format.js';
import { TOPICS } from '../labels.js';
import { related } from '../recommend.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';
import { canTranslateHere, translatedPageUrl, translateTexts } from '../translate.js';

/** @typedef {import('../../../pipeline/types.js').Article} Article */

startPage('noticia.html', (main, { articles, sources }) => {
  const id = new URLSearchParams(location.search).get('id');
  /** Uma notícia junta a outra continua a abrir pelo link antigo. */
  const current = articles.find((a) => a.id === id) ?? articles.find((a) => a.alsoIn.some((o) => o.id === id));
  /** @type {Partial<Article> & import('../store.js').Snapshot | undefined} */
  const article = current ?? [...store.favorites(), ...store.history()].find((a) => a.id === id);

  if (!article) {
    main.append(el('div', { class: 'empty' }, el('h1', {}, 'Esta notícia já não está no site'), el('p', {}, 'As notícias ficam 30 dias. As que guardas nos favoritos ficam para sempre.'), el('a', { href: 'explorar.html', class: 'button' }, 'Explorar notícias')));
    return;
  }

  document.title = `${article.title} | TechPulse`;
  store.open(article);
  const name = (/** @type {string} */ sourceId) => sources[sourceId]?.name ?? sourceId;

  const title = el('h1', { lang: 'en' }, article.title);
  const excerpt = el('p', { class: 'sum', lang: 'en' }, article.excerpt);
  const status = el('p', { class: 'soft status', role: 'status' });

  main.append(
    el('article', { class: 'full' },
      el('div', { class: 'body' },
        title,
        article.excerpt
          ? [excerpt, el('p', { class: 'soft' }, `Excerto publicado por ${name(article.sourceId)}.`)]
          : el('p', { class: 'soft' }, `${name(article.sourceId)} só partilha o título desta notícia.`),
        el('div', { class: 'actions' },
          el('a', { href: article.url, target: '_blank', rel: 'noopener', class: 'button strong' }, 'Ler o artigo original'),
          el('a', { href: translatedPageUrl(article.url), target: '_blank', rel: 'noopener', class: 'button' }, 'Ler o artigo em português'),
          translateButton()),
        el('div', { class: 'actions' }, favoriteButton(article, { withText: true }), shareButton(), unreadButton()),
        status,
        picture(article.image, { eager: true })),
      facts()),
  );

  const similar = related(article, articles);
  if (similar.length > 0) {
    main.append(el('section', { class: 'recommended' }, el('h2', { class: 'section' }, 'Notícias relacionadas'), el('div', { class: 'grid' }, similar.map((a) => story(a, sources, { withPicture: true })))));
  }

  /** Só aparece em navegadores com tradutor próprio. Nos outros há sempre "Ler o artigo em português". */
  function translateButton() {
    const original = [article?.title ?? '', article?.excerpt ?? ''];
    /** @type {string[] | null} */
    let translated = null;
    let isTranslated = false;
    const button = el('button', { type: 'button', class: 'button', hidden: true }, 'Traduzir título e excerto');
    canTranslateHere().then((can) => { button.hidden = !can; });

    const show = (/** @type {string[]} */ [newTitle, newExcerpt], /** @type {string} */ lang) => {
      title.textContent = newTitle;
      excerpt.textContent = newExcerpt;
      title.lang = lang;
      excerpt.lang = lang;
    };
    button.addEventListener('click', async () => {
      if (isTranslated) {
        show(original, 'en');
        button.textContent = 'Traduzir título e excerto';
        status.textContent = '';
        isTranslated = false;
        return;
      }
      button.disabled = true;
      status.textContent = 'A traduzir…';
      try {
        translated ??= await translateTexts(original, (p) => { status.textContent = `A preparar o tradutor pela primeira vez: ${Math.round(p * 100)}%`; });
        show(translated, 'pt');
        button.textContent = 'Ver original';
        status.textContent = 'Tradução automática, feita pelo teu navegador.';
        isTranslated = true;
      } catch (error) {
        console.error(error);
        status.textContent = 'O navegador não conseguiu traduzir. Usa "Ler o artigo em português".';
      }
      button.disabled = false;
    });
    return button;
  }

  function shareButton() {
    return el('button', { type: 'button', class: 'button', onclick: async () => {
      const data = { title: article?.title, url: article?.url };
      try {
        if (navigator.share) return await navigator.share(data);
        await navigator.clipboard.writeText(String(data.url));
        status.textContent = 'Link copiado. Já o podes colar onde quiseres.';
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return; // a pessoa desistiu
        status.textContent = `Não foi possível partilhar. O link é ${data.url}`;
      }
    } }, 'Partilhar');
  }

  function unreadButton() {
    return el('button', { type: 'button', class: 'button', onclick: (/** @type {any} */ e) => {
      store.markUnread(String(article?.id));
      e.currentTarget.disabled = true;
      status.textContent = 'Marcada como não lida.';
    } }, 'Marcar como não lida');
  }

  function facts() {
    const a = /** @type {Article} */ (article);
    const links = (/** @type {string} */ filter, /** @type {string[]} */ values = [], label = (/** @type {string} */ v) => v) =>
      values.length > 0 && el('ul', { class: 'tags' }, values.map((v) => el('li', {}, el('a', { href: `explorar.html?${new URLSearchParams({ [filter]: v })}` }, label(v)))));
    const others = (a.alsoIn ?? []).filter((o) => o.sourceId !== a.sourceId);
    /** @type {[string, any][]} */
    const rows = [
      ['Fonte', el('a', { href: sources[a.sourceId]?.homepage, target: '_blank', rel: 'noopener', class: 'link' }, name(a.sourceId))],
      ['Autor', a.author],
      ['Publicada', fullDate(String(a.publishedAt))],
      ['Também noticiada por', others.length > 0 && el('ul', {}, others.map((o) => el('li', {}, el('a', { href: o.url, target: '_blank', rel: 'noopener', class: 'link' }, name(o.sourceId)))))],
      ['Hacker News', a.points && `${a.points} pontos`],
      ['Temas', links('tema', a.subcategories, (v) => TOPICS[v]?.label ?? v)],
      ['Empresas', links('empresa', a.companies)],
      ['Tecnologias', links('tecnologia', a.technologies)],
      ['Relevância', a.relevance !== undefined && [`${a.relevance} em 100. `, el('span', { class: 'soft' }, 'Conta a fonte, quantos sites deram a notícia, os pontos no Hacker News e há quanto tempo saiu.')]],
    ];
    return el('dl', { class: 'facts' }, rows.filter(([, value]) => value).map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value))));
  }
});
