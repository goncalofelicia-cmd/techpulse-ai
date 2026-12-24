// @ts-check
// Decide o que é recente e junta a mesma notícia quando várias fontes a publicam.
import { createHash } from 'node:crypto';
import { companiesIn } from './classify.js';

/** @typedef {import('./types.js').RawItem} RawItem */
/** @typedef {RawItem & { id: string }} Identified */
/** @typedef {Identified & { coverage: number, alsoIn: { sourceId: string, id: string, url: string, title?: string }[] }} Grouped */
/** @typedef {{ sourceId: string, title: string, excerpt: string, publishedAt: string | null }} Comparable */
/** @typedef {{ item: Comparable, print: Fingerprint }} Member */
/** @typedef {{ weights: Map<string, number>, length: number }} Fingerprint */

const HOUR = 3_600_000;
const SIMILARITY = 0.35; // de 0 (nada em comum) a 1 (iguais); afinado com notícias reais
const MAX_GAP = 48 * HOUR;
// Quando falam da mesma empresa quase à mesma hora, basta serem um pouco parecidas.
const SIMILARITY_SAME_COMPANY = 0.24;
const SAME_MOMENT = 6 * HOUR;

// Palavras tão comuns em inglês que não ajudam a distinguir notícias.
const COMMON = new Set(
  ('the and for with that this from its his her their our your you are was were has have had not but can will would now how why ' +
   'what when who which into out over after about than then them they she him more most just says said say all one two new get ' +
   'gets also been being could should may might like inside here there where while because year years today week').split(' '),
);

// Parâmetros que só servem para medir de onde veio a visita.
const TRACKING = /^(utm_.*|ref|source|fbclid|gclid|mc_cid|mc_eid|cmpid|ncid|sref|guccounter)$/i;

/**
 * Põe um link na forma mais simples, para reconhecer a mesma página escrita de maneiras diferentes.
 * @param {string} link
 * @returns {string}
 */
export function normalizeUrl(link) {
  const url = new URL(link);
  url.protocol = 'https:';
  url.hostname = url.hostname.replace(/^www\./, '');
  url.hash = '';
  for (const name of [...url.searchParams.keys()]) {
    if (TRACKING.test(name)) url.searchParams.delete(name);
  }
  url.searchParams.sort();
  url.pathname = url.pathname.replace(/\/+$/, '');
  return url.href.replace(/\/(?=$|\?)/, '');
}

/**
 * Identificador curto e sempre igual para a mesma página.
 * @param {string} link
 * @returns {string}
 */
export function articleId(link) {
  return createHash('sha1').update(normalizeUrl(link)).digest('hex').slice(0, 12);
}

/**
 * Só é recente se tiver data e no máximo 72 horas. Tolera 1 hora no futuro (relógios desacertados).
 * @param {RawItem} item
 * @param {Date} now
 * @param {number} [maxAgeHours]
 * @returns {boolean}
 */
export function isFresh(item, now, maxAgeHours = 72) {
  if (!item.publishedAt) return false;
  const age = now.getTime() - Date.parse(item.publishedAt);
  return age >= -HOUR && age <= maxAgeHours * HOUR;
}

/**
 * Junta notícias repetidas. As já guardadas ganham sempre às novas, para o seu id (e os favoritos) não mudar.
 * As guardadas também se comparam entre si: quando esta regra melhora, vale para trás.
 * @param {Identified[]} items notícias novas
 * @param {Grouped[]} [saved] notícias já guardadas
 * @returns {Grouped[]}
 */
export function groupDuplicates(items, saved = []) {
  /** @type {Grouped[]} */
  const kept = [];
  /** Todas as versões de cada notícia em kept, para comparar com qualquer uma delas. @type {Member[][]} */
  const members = [];
  /** Id de cada página conhecida (também das repetidas) → posição em kept. @type {Map<string, number>} */
  const known = new Map();
  const fingerprint = fingerprinter([...saved, ...items]);

  // Primeiro as fontes originais e só depois o Hacker News, que apenas partilha links dos outros.
  const isShared = (/** @type {Identified} */ i) => Number(i.points !== undefined);
  const inOrder = (/** @type {Identified} */ a, /** @type {Identified} */ b) =>
    isShared(a) - isShared(b) || String(a.publishedAt).localeCompare(String(b.publishedAt));

  for (const item of [...saved.toSorted(inOrder), ...items.toSorted(inOrder)]) {
    const others = 'alsoIn' in item ? /** @type {Grouped} */ (item).alsoIn : [];
    const versions = [item, ...others.map((o) => ({ ...item, excerpt: '', title: o.title ?? '', sourceId: o.sourceId }))]
      .map((version) => ({ item: version, print: fingerprint(version) }));

    let index = known.get(item.id) ?? members.findIndex((group) => isSameStory(group, versions));
    if (index === -1) {
      index = kept.length;
      kept.push({ ...item, coverage: 1, alsoIn: [] });
      members.push(versions);
    } else {
      members[index].push(...versions); // mesmo que já seja conhecida: agora pode trazer o texto completo
      absorb(kept[index], item);
    }
    for (const other of others) remember(kept[index], other);
    for (const { id } of [item, ...others]) known.set(id, index);
  }
  return kept;
}

/**
 * @param {Grouped} kept
 * @param {Identified} duplicate
 */
function absorb(kept, duplicate) {
  if (duplicate.points !== undefined) kept.points = Math.max(kept.points ?? 0, duplicate.points);
  if (duplicate.id === kept.id) {
    // É a mesma página: aproveitamos o que faltava.
    kept.excerpt ||= duplicate.excerpt;
    kept.image ??= duplicate.image;
    kept.author ??= duplicate.author;
  }
  remember(kept, duplicate);
}

/**
 * Regista quem mais deu a notícia.
 * @param {Grouped} kept
 * @param {Grouped['alsoIn'][number]} other
 */
function remember(kept, { sourceId, id, url, title }) {
  const isKept = kept.sourceId === sourceId && kept.id === id;
  const existing = kept.alsoIn.find((other) => other.sourceId === sourceId && other.id === id);
  if (existing) existing.title ??= title;
  else if (!isKept) kept.alsoIn.push({ sourceId, id, url, title });
  kept.coverage = new Set([kept.sourceId, ...kept.alsoIn.map((other) => other.sourceId)]).size;
}

/**
 * Basta uma versão de um lado ser parecida com uma do outro.
 * @param {Member[]} group
 * @param {Member[]} versions
 */
function isSameStory(group, versions) {
  const sources = new Set(group.map(({ item }) => item.sourceId));
  if (versions.some(({ item }) => sources.has(item.sourceId))) return false; // uma fonte não publica a mesma notícia duas vezes
  return group.some((a) => versions.some((b) => areAlike(a, b)));
}

/**
 * @param {Member} memberA
 * @param {Member} memberB
 */
function areAlike({ item: a, print: printA }, { item: b, print: printB }) {
  const gap = Math.abs(Date.parse(String(a.publishedAt)) - Date.parse(String(b.publishedAt)));
  if (gap > MAX_GAP) return false;

  const [wordsA, wordsB] = [significantWords(a.title), significantWords(b.title)];
  if (Math.min(wordsA.length, wordsB.length) < 3) return false; // títulos curtos demais para comparar

  // "GPT-5" e "GPT-6" são notícias diferentes, mesmo com o resto do título igual.
  const numbers = (/** @type {string[]} */ words) => words.filter((w) => /\d/.test(w)).sort().join(' ');
  const [numbersA, numbersB] = [numbers(wordsA), numbers(wordsB)];
  if (numbersA && numbersB && numbersA !== numbersB) return false;

  const score = similarity(printA, printB);
  if (score >= SIMILARITY) return true;
  if (score < SIMILARITY_SAME_COMPANY || gap > SAME_MOMENT) return false;
  const companiesB = companiesIn(b.title);
  return companiesIn(a.title).some((company) => companiesB.includes(company));
}

/**
 * Prepara a "impressão digital" de cada notícia: as suas palavras, em que as raras pesam mais.
 * "Cybercab" em duas notícias diz muito; "company" não diz quase nada. (Técnica: TF-IDF.)
 * @param {Identified[]} all
 * @returns {(item: Comparable) => Fingerprint}
 */
function fingerprinter(all) {
  /** @type {Map<string, number>} */
  const frequency = new Map();
  for (const item of all) {
    for (const word of new Set(significantWords(`${item.title} ${item.excerpt}`))) {
      frequency.set(word, (frequency.get(word) ?? 0) + 1);
    }
  }

  return (item) => {
    /** @type {Map<string, number>} */
    const weights = new Map();
    const add = (/** @type {string} */ word, /** @type {number} */ amount) => weights.set(word, (weights.get(word) ?? 0) + amount);
    for (const word of new Set(significantWords(item.title))) add(word, 1);
    for (const word of new Set(significantWords(item.excerpt))) add(word, 0.5); // o texto conta metade do título

    let sum = 0;
    for (const [word, amount] of weights) {
      const weight = amount * Math.log(1 + all.length / (frequency.get(word) ?? 1));
      weights.set(word, weight);
      sum += weight * weight;
    }
    return { weights, length: Math.sqrt(sum) };
  };
}

/**
 * @param {Fingerprint} a
 * @param {Fingerprint} b
 * @returns {number} de 0 a 1
 */
function similarity(a, b) {
  let common = 0;
  for (const [word, weight] of a.weights) common += weight * (b.weights.get(word) ?? 0);
  return common === 0 ? 0 : common / (a.length * b.length);
}

/**
 * Palavras que interessam, sem pontuação e sem terminações: "orders" e "ordered" contam como iguais.
 * @param {string} text
 * @returns {string[]}
 */
function significantWords(text) {
  return text
    .toLowerCase()
    .replace(/[’']s\b/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => (word.length > 2 || /\d/.test(word)) && !COMMON.has(word))
    .map((word) => word.replace(/(ing|ed|es|s|ly)$/, (ending) => (word.length - ending.length >= 4 ? '' : ending)));
}
