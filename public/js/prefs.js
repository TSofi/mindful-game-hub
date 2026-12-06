// Settings that travel with an account. The server uses the same check.
export const COLORS = ['#a8322d', '#2f5d7c', '#b5791f', '#6b4a8a', '#2f7a78', '#8a4b2a', '#b04f79', '#4a5568', '#7a6a1f', '#3b3f8c'];
export const SIGNS = ['sun', 'moon', 'star', 'heart', 'drop', 'seed', 'wave', 'cup', 'key', 'mountain'];
export const PICTURES = ['seed', 'hen', 'ladybug', 'bowl', 'flower', 'cup', 'moon', 'sun', 'mountain', 'drop'];
export const SHOWS = ['week', 'level', 'score', 'row', 'days', 'pair'];

export const DEFAULT_PREFS = {
  lang: 'ua', sound: true, timer: false, days: 'row',
  picture: { type: 'picture', value: 'seed', color: 2 },
  show: { week: true, level: true, score: true, row: true, days: false, pair: true },
};

const oneOf = (list, v, other) => (list.includes(v) ? v : other);
const bool = (v, other) => (typeof v === 'boolean' ? v : other);

/** Keep only known settings with allowed values. */
export function cleanPrefs(p, base = DEFAULT_PREFS) {
  const pic = p?.picture ?? {};
  const type = oneOf(['picture', 'letter', 'color'], pic.type, null);
  const good = type && Number.isInteger(pic.color) && pic.color >= 0 && pic.color < COLORS.length
    && (type === 'color' || (type === 'picture' ? PICTURES.includes(pic.value) : /^\p{L}$/u.test(pic.value)));
  return {
    lang: oneOf(['ua', 'en'], p?.lang, base.lang),
    sound: bool(p?.sound, base.sound),
    timer: bool(p?.timer, base.timer),
    days: oneOf(['row', 'all', 'off'], p?.days, base.days),
    picture: good ? { type, value: type === 'color' ? '' : pic.value, color: pic.color } : base.picture,
    show: Object.fromEntries(SHOWS.map(k => [k, bool(p?.show?.[k], base.show[k])])),
  };
}
