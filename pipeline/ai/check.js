// @ts-check
// Confirma o que a IA escreveu antes de ir para o site. Na dúvida, deita fora.
import { stripHtml } from '../sanitize.js';

const NUMBERS = /\d{1,3}(?:[.,\s]\d{3})+(?!\d)|\d+(?:[.,]\d+)*/g;

/**
 * @param {unknown} value o que a IA respondeu
 * @param {number} max tamanho máximo
 * @param {string} source o texto da notícia
 * @returns {string} o texto limpo, ou '' se não se aproveitar
 */
export function checkText(value, max, source) {
  if (typeof value !== 'string') return '';
  const text = fit(stripHtml(value).replace(/[\u2010\u2011]/g, '-'), max); // a IA usa hífenes que a pesquisa não encontraria
  if (/https?:|www\./i.test(text) || hasInventedNumbers(text, source)) return '';
  // Como escreve para portugueses, a IA às vezes troca o país da notícia por Portugal.
  if (/portugal|portugu[eê]s|nosso país/i.test(text) && !/portug/i.test(source)) return '';
  return text;
}

/** Corta na última frase que cabe. @param {string} text @param {number} max */
function fit(text, max) {
  if (text.length <= max) return text;
  return text.slice(0, max + 1).match(/^.*[.!?](?=\s)/)?.[0] ?? '';
}

/**
 * Um número que não está na notícia é quase sempre invenção. Só conta a partir de 2 algarismos ("três" pode virar "3").
 * @param {string} text
 * @param {string} source
 */
function hasInventedNumbers(text, source) {
  const known = numbersIn(source);
  return numbersIn(text).some((n) => n.length > 1 && !known.some((k) => k === n || isThousands(k, n) || isThousands(n, k)));
}

/** "10,000", "10 000" e "10.000" ficam iguais: só os algarismos. @param {string} text */
const numbersIn = (text) => (text.match(NUMBERS) ?? []).map((n) => n.replace(/\D/g, ''));

/** 10000 e "10 mil" são o mesmo. @param {string} long @param {string} short */
const isThousands = (long, short) => long.startsWith(short) && /^(000)+$/.test(long.slice(short.length));
