import { setSetting, settings } from './store.js';

/** Ukrainian plural: plural(5, 'день', 'дні', 'днів'). */
export function plural(n, one, few, many) {
  const a = n % 10, b = n % 100;
  if (a === 1 && b !== 11) return one;
  return a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
}

/** Make a t() function from a dictionary { ua: {...}, en: {...} }. */
export const translator = dict => (key, ...args) => {
  const v = dict[settings.lang][key];
  return typeof v === 'function' ? v(...args) : v;
};

export const otherLang = () => (settings.lang === 'ua' ? 'English' : 'Українська');

export const showLang = () => { document.documentElement.lang = settings.lang === 'ua' ? 'uk' : 'en'; };

/** Without an argument: switch to the other language. */
export function setLang(lang = settings.lang === 'ua' ? 'en' : 'ua') {
  setSetting('lang', lang);
  showLang();
}
