// @ts-check
// Arruma cada notícia: categoria, subcategorias, empresas e tecnologias. Funciona por palavras-chave, sem IA.
import { AI_TERMS, COMPANIES, SECURITY_KINDS, SUBCATEGORIES, TECHNOLOGIES } from './dictionaries.js';

/** @typedef {import('./types.js').RawItem} RawItem */
/** @typedef {import('./types.js').Source} Source */
/** @typedef {import('./dictionaries.js').Term} Term */

/** Uma só expressão por lista de palavras, preparada uma vez para ser rápido. @type {Map<Term[], RegExp[]>} */
const compiled = new Map();

/**
 * O texto contém alguma destas palavras?
 * @param {string} text
 * @param {Term[]} terms
 */
function mentions(text, terms) {
  let patterns = compiled.get(terms);
  if (!patterns) {
    const words = terms.filter((t) => typeof t === 'string').map(escapeRegExp);
    patterns = terms.filter((t) => t instanceof RegExp);
    if (words.length) patterns.push(new RegExp(`(?<![\\p{L}\\p{N}])(?:${words.join('|')})s?(?![\\p{L}\\p{N}])`, 'iu'));
    compiled.set(terms, patterns);
  }
  return patterns.some((pattern) => pattern.test(text));
}

/** @param {string} text */
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @param {string} text
 * @param {Record<string, Term[]>} dictionary
 */
function namesIn(text, dictionary) {
  return Object.keys(dictionary).filter((name) => mentions(text, dictionary[name]));
}

/** Empresas mencionadas num texto. @param {string} text */
export const companiesIn = (text) => namesIn(text, COMPANIES);

/**
 * @param {string} text
 * @param {boolean} [aboutAi] se for sobre IA, "Microsoft" também quer dizer "Microsoft AI"
 * @returns {string[]}
 */
function subcategoriesIn(text, aboutAi = false) {
  return Object.keys(SUBCATEGORIES).filter((id) => {
    const { terms, needsAi } = SUBCATEGORIES[id];
    return mentions(text, terms) || (aboutAi && needsAi !== undefined && mentions(text, needsAi));
  });
}

/**
 * @param {RawItem} item
 * @param {Source} source
 * @returns {{ category: 'ia' | 'tecnologia', subcategories: string[], companies: string[], technologies: string[], tags: string[] }}
 */
export function classify(item, source) {
  const text = `${item.title}. ${item.excerpt}`;

  // A categoria decide-se pelo título: uma menção de passagem no texto não chega.
  const titleIsAi = mentions(item.title, AI_TERMS);
  const inTitle = subcategoriesIn(item.title, titleIsAi);
  // Nos sites de cibersegurança quase tudo menciona "AI": aí é preciso falar de uma empresa ou modelo de IA.
  const isSecuritySource = source.subcategories?.includes('ciberseguranca') ?? false;
  const isAi = (titleIsAi && !isSecuritySource) || inTitle.some((id) => SUBCATEGORIES[id].category === 'ia');
  const category = isAi ? 'ia' : inTitle.length > 0 && !source.subcategories ? 'tecnologia' : source.defaultCategory;

  // O texto pode acrescentar temas, mas só acrescenta temas de IA a notícias que são de IA.
  const inText = subcategoriesIn(item.excerpt).filter((id) => category === 'ia' || SUBCATEGORIES[id].category !== 'ia');

  const topics = new Set([...(source.subcategories ?? []), ...inTitle, ...inText]);
  const subcategories = [...topics, ...(topics.has('ciberseguranca') ? namesIn(text, SECURITY_KINDS) : [])];
  const companies = [...new Set([...(source.companies ?? []), ...companiesIn(text)])];
  const technologies = namesIn(text, TECHNOLOGIES);
  return { category, subcategories, companies, technologies, tags: [...companies, ...technologies] };
}
