// @ts-check
// A memória do site: favoritos, histórico e preferências. Fica só neste navegador, nunca sai do computador.

/** @typedef {import('../../pipeline/types.js').Article} Article */
/** @typedef {Pick<Article, 'id' | 'title' | 'url' | 'sourceId' | 'publishedAt' | 'excerpt' | 'image' | 'category' | 'subcategories' | 'companies' | 'technologies' | 'tags' | 'ai'>} Snapshot */
/** @typedef {Snapshot & { openedAt: string }} Opened */
/** @typedef {{ favorites: Snapshot[], history: Opened[], read: Record<string, string>, topics: string[], theme: 'dark' | 'light' }} State */

const KEY = 'techpulse';
const MAX_HISTORY = 300;
const MAX_READ = 5000;

/** Cópia dos dados essenciais: a notícia continua nos favoritos depois de sair do site (30 dias). @param {Article | Snapshot} a @returns {Snapshot} */
const snapshot = ({ id, title, url, sourceId, publishedAt, excerpt, image, category, subcategories, companies, technologies, tags, ai }) =>
  ({ id, title, url, sourceId, publishedAt, excerpt, image, category, subcategories, companies, technologies, tags, ai });

/** @param {Pick<Storage, 'getItem' | 'setItem'>} storage */
export function createStore(storage) {
  const state = load(storage);
  const save = () => {
    try {
      storage.setItem(KEY, JSON.stringify(state));
    } catch {
      // Memória cheia ou bloqueada (ex.: navegação privada): o site funciona, só não se lembra depois.
    }
  };

  return {
    favorites: () => state.favorites,
    isFavorite: (/** @type {string} */ id) => state.favorites.some((f) => f.id === id),
    /** Guarda ou tira dos favoritos. Devolve true se ficou guardada. @param {Article | Snapshot} article */
    toggleFavorite(article) {
      const had = state.favorites.some((f) => f.id === article.id);
      state.favorites = state.favorites.filter((f) => f.id !== article.id);
      if (!had) state.favorites.unshift(snapshot(article));
      save();
      return !had;
    },

    history: () => state.history,
    read: () => new Set(Object.keys(state.read)),
    /** A pessoa abriu esta notícia. @param {Article | Snapshot} article */
    open(article, at = new Date().toISOString()) {
      state.history = [{ ...snapshot(article), openedAt: at }, ...state.history.filter((h) => h.id !== article.id)].slice(0, MAX_HISTORY);
      state.read[article.id] = at;
      save();
    },
    markUnread(/** @type {string} */ id) {
      delete state.read[id];
      save();
    },
    markAllRead(/** @type {{ id: string }[]} */ articles) {
      const at = new Date().toISOString();
      for (const { id } of articles) state.read[id] ??= at;
      const entries = Object.entries(state.read).sort((a, b) => b[1].localeCompare(a[1]));
      state.read = Object.fromEntries(entries.slice(0, MAX_READ));
      save();
    },
    clearHistory() {
      state.history = [];
      state.read = {};
      save();
    },

    topics: () => state.topics,
    setTopics(/** @type {string[]} */ topics) {
      state.topics = topics;
      save();
    },
    theme: () => state.theme,
    setTheme(/** @type {'dark' | 'light'} */ theme) {
      state.theme = theme;
      save();
    },
  };
}

/** Lê o que está guardado. Se estiver estragado, começa de novo. @param {Pick<Storage, 'getItem'>} storage @returns {State} */
function load(storage) {
  /** @type {any} */
  let saved = null;
  try {
    saved = JSON.parse(storage.getItem(KEY) ?? 'null');
  } catch {
    // Dados estragados ou memória bloqueada.
  }
  const list = (/** @type {unknown} */ value) => (Array.isArray(value) ? value : []);
  const isRecord = saved?.read && typeof saved.read === 'object' && !Array.isArray(saved.read);
  return {
    favorites: list(saved?.favorites),
    history: list(saved?.history),
    read: isRecord ? saved.read : {},
    topics: list(saved?.topics),
    theme: saved?.theme === 'light' ? 'light' : 'dark',
  };
}

/** Alguns navegadores proíbem até perguntar pela memória. @returns {Pick<Storage, 'getItem' | 'setItem'>} */
function browserStorage() {
  try {
    if (globalThis.localStorage) return globalThis.localStorage;
  } catch {
    // Bloqueada.
  }
  return { getItem: () => null, setItem() {} };
}

export const store = createStore(browserStorage());
