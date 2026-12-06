// Everything the browser remembers. The browser saves first; the server (later) gets a copy.
const PREFIX = 'mgh:';
const memory = {};

export function read(key, fallback = null) {
  try {
    const v = JSON.parse(localStorage.getItem(PREFIX + key));
    return v ?? fallback;
  } catch {
    return memory[key] ?? fallback;
  }
}

export function write(key, value) {
  memory[key] = value;
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* private mode or full: memory is enough */ }
}

const DEFAULTS = { lang: null, sound: true, timer: false, days: 'row' };
export const settings = { ...DEFAULTS, ...read('settings', {}) };
if (!settings.lang) {
  const langs = (globalThis.navigator?.languages || ['uk']).map(l => l.toLowerCase());
  settings.lang = langs[0]?.startsWith('en') && !langs.some(l => l.startsWith('uk')) ? 'en' : 'ua';
}

export function setSetting(key, value) {
  settings[key] = value;
  write('settings', settings);
}

export const progressOf = game => read('progress', {})[game] || { bestScore: 0, bestLevel: 0, bestRow: 0, finished: 0 };

/** Keep the best results. finished: true when a level was really finished, then the day counts too. */
export function recordProgress(game, { score = 0, level = 0, row = 0, finished = false }, now = new Date()) {
  const all = read('progress', {});
  const p = progressOf(game);
  p.bestScore = Math.max(p.bestScore, score);
  p.bestRow = Math.max(p.bestRow, row);
  if (finished) {
    p.bestLevel = Math.max(p.bestLevel, level);
    p.finished++;
    const days = read('days', []);
    const today = dayKey(now);
    if (!days.includes(today)) write('days', [...days, today]);
  }
  all[game] = p;
  write('progress', all);
}

export const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const shift = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** This week from Monday to Sunday. */
export function thisWeek(days, now = new Date()) {
  const monday = shift(now, -((now.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const key = dayKey(shift(monday, i));
    return { key, played: days.includes(key), today: key === dayKey(now) };
  });
}

/** Days in a row. Today may still be empty; a missed day quietly starts again. */
export function daysInRow(days, now = new Date()) {
  let n = 0;
  let d = days.includes(dayKey(now)) ? now : shift(now, -1);
  while (days.includes(dayKey(d))) { n++; d = shift(d, -1); }
  return n;
}
