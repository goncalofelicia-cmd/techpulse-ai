// @ts-check
// Datas escritas em português.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const LOCALE = 'pt-PT';

/**
 * @param {number} count
 * @param {string} one
 * @param {string} many
 */
export const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`;

/**
 * @param {string} iso
 * @param {Date} [now]
 */
export function timeAgo(iso, now = new Date()) {
  const age = now.getTime() - Date.parse(iso);
  if (age < MINUTE) return 'agora mesmo';
  if (age < HOUR) return `há ${plural(Math.floor(age / MINUTE), 'minuto', 'minutos')}`;
  if (age < DAY) return `há ${plural(Math.floor(age / HOUR), 'hora', 'horas')}`;
  return `há ${plural(Math.floor(age / DAY), 'dia', 'dias')}`;
}

/** Dia no fuso horário de quem lê, ex.: 2026-12-24. @param {string | Date} date */
export function dayKey(date) {
  const d = new Date(date);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}

/**
 * @param {string} iso
 * @param {Date} [now]
 */
export function dayLabel(iso, now = new Date()) {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (dayKey(iso) === dayKey(now)) return 'Hoje';
  if (dayKey(iso) === dayKey(yesterday)) return 'Ontem';
  return capitalize(new Date(iso).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }));
}

/** Ex.: Quinta-feira, 24 de dezembro. @param {Date} date */
export const longDate = (date) => capitalize(date.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' }));

/** Ex.: 17:42. @param {string} iso */
export const clock = (iso) => new Date(iso).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });

/** Hoje mostra a hora (17:42); noutro dia, a data (23/12). @param {string} iso @param {Date} [now] */
export const shortTime = (iso, now = new Date()) =>
  dayKey(iso) === dayKey(now) ? clock(iso) : new Date(iso).toLocaleDateString(LOCALE, { day: '2-digit', month: '2-digit' });

/** Ex.: 24 de dezembro de 2026 às 17:42. @param {string} iso */
export const fullDate = (iso) =>
  `${new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long', year: 'numeric' })} às ${clock(iso)}`;

/** @param {string} text */
const capitalize = (text) => text.charAt(0).toUpperCase() + text.slice(1);
