// @ts-check
import { favoriteButton, picture, story, textOf, translateButton } from '../components.js';
import { getOptionalJson } from '../data.js';
import { el } from '../dom.js';
import { fullDate } from '../format.js';
import { TOPICS } from '../labels.js';
import { related } from '../recommend.js';
import { startPage } from '../shell.js';
import { store } from '../store.js';
import { translatedPageUrl } from '../translate.js';

/** @typedef {import('../../../pipeline/types.js').Article} Article */

/** @typedef {Omit<import('../../../pipeline/ai/article.js').Summary, 'title' | 'summary'> & { model: string, generatedAt: string }} Details */

const KINDS = { fact: 'Facto noticiado', claim: 'Declaração', prediction: 'Previsão' };

startPage('noticia.html', async (main, { articles, sources, meta }) => {
  const id = new URLSearchParams(location.search).get('id');
  /** Uma notícia junta a outra continua a abrir pelo link antigo. */
  const current = articles.find((a) => a.id === id) ?? articles.find((a) => a.alsoIn.some((o) => o.id === id));
  /** @type {Partial<Article> & import('../store.js').Snapshot | undefined} */
  const article = current ?? [...store.favorites(), ...store.history()].find((a) => a.id === id);

  if (!article) {
    main.append(el('div', { class: 'empty' }, el('h1', {}, 'Esta notícia já não está no site'), el('p', {}, 'As notícias ficam 30 dias. As que guardas nos favoritos ficam para sempre.'), el('a', { href: 'explorar.html', class: 'button' }, 'Explorar notícias')));
    return;
  }

  const hasSummary = Boolean(article.ai?.summary);
  const text = textOf(/** @type {Article} */ (article));
  document.title = `${text.title} | TechPulse`;
  store.open(article);
  /** O resto do que a IA escreveu. Se não chegar, a página funciona na mesma. @type {Details | null} */
  const details = current?.ai?.summary ? await getOptionalJson(`ai/${current.id}.json`).catch(() => null) : null;
  const name = (/** @type {string} */ sourceId) => sources[sourceId]?.name ?? sourceId;

  const title = el('h1', { lang: text.lang }, text.title);
  const excerpt = el('p', { class: 'sum', lang: 'en' }, article.excerpt);
  const status = el('p', { class: 'soft status', role: 'status' });
  const explanation = details?.explanation && el('section', { class: 'explain', id: 'explicacao', hidden: true }, el('h2', {}, 'Explica-me isto'), el('p', {}, details.explanation),
    el('p', { class: 'soft' }, 'Explicação simplificada por IA. Ao simplificar, pode errar em pormenores.'));

  main.append(
    el('article', { class: 'full' },
      el('div', { class: 'body' },
        title,
        article.ai && el('p', { class: 'soft' }, 'Título original: ', el('span', { lang: 'en' }, article.title)),
        hasSummary ? summary() : original(),
        el('div', { class: 'actions' },
          el('a', { href: article.url, target: '_blank', rel: 'noopener', class: 'button strong' }, 'Ler o artigo original'),
          explanation && explainButton(explanation),
          el('a', { href: translatedPageUrl(article.url), target: '_blank', rel: 'noopener', class: 'button' }, 'Ler o artigo em português'),
          !hasSummary && translateButton(article.ai ? 'Traduzir excerto' : 'Traduzir título e excerto', () => [title, excerpt].filter((n) => n.lang === 'en' && n.textContent), status, 'Usa "Ler o artigo em português".')),
        el('div', { class: 'actions' }, favoriteButton(article, { withText: true }), shareButton(), unreadButton()),
        status,
        explanation,
        details && analysis(details),
        hasSummary && [el('h2', { class: 'section' }, 'Excerto original'), original(),
          el('div', { class: 'actions' }, translateButton('Traduzir excerto', () => [excerpt], status, 'Usa "Ler o artigo em português".'))],
        picture(article.image, { eager: true })),
      facts()),
  );

  const similar = related(article, articles);
  if (similar.length > 0) {
    main.append(el('section', { class: 'recommended' }, el('h2', { class: 'section' }, 'Notícias relacionadas'), el('div', { class: 'grid' }, similar.map((a) => story(a, sources, { withPicture: true })))));
  }

  /** O que a fonte publicou. */
  function original() {
    const source = name(String(article?.sourceId));
    if (!article?.excerpt) return el('p', { class: 'soft' }, `${source} só partilha o título desta notícia${meta.ai ? ', por isso não há resumo por IA' : ''}.`);
    return [excerpt, el('p', { class: 'soft' }, `Excerto publicado por ${source}.`,
      meta.ai && !hasSummary && (article.subcategories?.includes('crime')
        ? ' Sem resumo por IA: em crime e justiça, um erro podia acusar alguém injustamente.'
        : ' Sem resumo por IA: só as notícias mais importantes e com texto suficiente o têm.'))];
  }

  /** O que a IA escreveu. */
  function summary() {
    return [
      el('p', { class: 'sum' }, text.summary),
      el('p', { class: 'soft' }, `Escrito por IA a partir do título e do excerto publicados por ${name(String(article?.sourceId))}. Pode ter erros: confirma no artigo original.`)];
  }

  /** @param {HTMLElement} panel */
  function explainButton(panel) {
    return el('button', { type: 'button', class: 'button', 'aria-expanded': 'false', 'aria-controls': panel.id, onclick: (/** @type {any} */ e) => {
      panel.hidden = !panel.hidden;
      e.currentTarget.setAttribute('aria-expanded', String(!panel.hidden));
      e.currentTarget.textContent = panel.hidden ? 'Explica-me isto' : 'Fechar explicação';
      if (!panel.hidden) panel.scrollIntoView({ block: 'nearest' });
    } }, 'Explica-me isto');
  }

  /** @param {Details} ai */
  function analysis({ keyPoints, context, impact }) {
    return el('div', { class: 'analysis' },
      el('h2', { class: 'section' }, 'Pontos-chave'),
      el('dl', { class: 'points' }, keyPoints.map((p) => el('div', {}, el('dt', {}, KINDS[p.kind]), el('dd', {}, p.text)))),
      context && [el('h2', { class: 'section' }, 'Contexto'), el('p', {}, context)],
      impact && [el('h2', { class: 'section' }, 'Impacto possível'), el('p', {}, impact)],
      (context || impact) && el('p', { class: 'soft' }, 'O contexto e o impacto vêm do conhecimento geral da IA, não da notícia.'));
  }

  function shareButton() {
    return el('button', { type: 'button', class: 'button', onclick: async () => {
      const data = { title: text.title, url: article?.url };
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
      ['Resumo por IA', details && [`${fullDate(details.generatedAt)}. `, el('span', { class: 'soft' }, `Modelo ${details.model}.`)]],
    ];
    return el('dl', { class: 'facts' }, rows.filter(([, value]) => value).map(([label, value]) => el('div', {}, el('dt', {}, label), el('dd', {}, value))));
  }
});
