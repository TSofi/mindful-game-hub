// Everything the browser remembers. The browser saves first; the account gets a copy later (sync.js).
import { DEFAULT_PREFS, cleanPrefs } from './prefs.js';

const PREFIX = 'mgh:';
const memory = new Map(); // used when the browser gives no storage
const storage = (() => {
  try {
    localStorage.setItem('mgh:test', '1');
    localStorage.removeItem('mgh:test');
    return localStorage;
  } catch { return null; }
})();

export function read(key, fallback = null) {
  try { return JSON.parse(storage ? storage.getItem(PREFIX + key) : memory.get(key) ?? null) ?? fallback; } catch { return fallback; }
}
export function write(key, value) {
  const text = JSON.stringify(value);
  try { if (storage) storage.setItem(PREFIX + key, text); else memory.set(key, text); } catch { /* storage is full */ }
}
export function erase(key) { if (storage) storage.removeItem(PREFIX + key); else memory.delete(key); }
const keys = () => (storage ? Object.keys(storage).filter(k => k.startsWith(PREFIX)).map(k => k.slice(PREFIX.length)) : [...memory.keys()]);
const newId = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));

// The first version kept the game under another name and had no list of finished levels.
if (read('buckwheat')) {
  write('save:buckwheat', read('buckwheat'));
  erase('buckwheat');
  write('finishes', read('days', []).map(day => ({ id: newId(), game: 'buckwheat', level: 1, day, at: new Date(`${day}T12:00`).getTime() })));
}

// ── Settings ──────────────────────────────────────────────────────
function firstLang() {
  const langs = (globalThis.navigator?.languages || ['uk']).map(l => l.toLowerCase());
  return langs[0]?.startsWith('en') && !langs.some(l => l.startsWith('uk')) ? 'en' : 'ua';
}
export const settings = cleanPrefs(read('settings'), { ...DEFAULT_PREFS, lang: firstLang() });

const told = new EventTarget();
/** 'progress': there is something to send. 'owner': another person logged in. */
export const on = (name, fn) => told.addEventListener(name, fn);
const tell = name => told.dispatchEvent(new Event(name));

export function setSetting(key, value) {
  settings[key] = value;
  write('settings', settings);
  write('prefsChange', newId());
  tell('progress');
}
/** Settings that came from the account. */
export function takeSettings(prefs) {
  const before = JSON.stringify(settings);
  Object.assign(settings, cleanPrefs(prefs, settings));
  write('settings', settings);
  return before !== JSON.stringify(settings);
}
globalThis.addEventListener?.('storage', e => {
  if (e.key === 'mgh:settings') Object.assign(settings, cleanPrefs(read('settings'), settings));
  if (e.key === 'mgh:owner') tell('owner');
});

// ── Whose progress is in this browser: null is a guest, otherwise a nickname ──
export const owner = () => read('owner');
const BUNDLE = k => ['progress', 'days', 'finishes', 'friends', 'prefsChange', 'progressChange', 'code'].includes(k) || k.startsWith('save:');

/**
 * Change the person. What belongs to the one who leaves is put aside (or thrown away),
 * and what the new one had here before comes back. mode 'bring': progress goes along to the new person.
 */
export function changeOwner(to, mode = 'keep') {
  const from = owner();
  if (from !== to && mode !== 'bring') {
    const mine = keys().filter(BUNDLE);
    if (mode === 'keep') write(`aside:${from ?? ''}`, Object.fromEntries(mine.map(k => [k, read(k)])));
    mine.forEach(erase);
    const back = read(`aside:${to ?? ''}`, {});
    for (const k in back) write(k, back[k]);
    erase(`aside:${to ?? ''}`);
  }
  write('owner', to);
  erase('expired');
}

// ── Progress ──────────────────────────────────────────────────────
const ZERO = { bestScore: 0, bestLevel: 0, bestRow: 0 };
export const progressOf = game => ({ ...ZERO, ...read('progress', {})[game] });
export const hasProgress = () => read('finishes', []).length > 0 || keys().some(k => k.startsWith('save:'));

export function keepBest(game, best) {
  const all = read('progress', {}), p = progressOf(game);
  for (const k in ZERO) p[k] = Math.max(p[k], best[k] || 0);
  write('progress', { ...all, [game]: p });
}
/** Something new to send to the account. */
export function progressChanged() {
  write('progressChange', newId());
  tell('progress');
}

/** Keep the best results. finished: true when a level was really finished; then the day counts too. */
export function recordProgress(game, { score = 0, level = 0, row = 0, finished = false }, now = new Date()) {
  keepBest(game, { bestScore: score, bestRow: row, bestLevel: finished ? level : 0 });
  if (finished) {
    const day = dayKey(now), days = read('days', []);
    write('finishes', [...read('finishes', []), { id: newId(), game, level, day, at: now.getTime() }]);
    if (!days.includes(day)) write('days', [...days, day]);
  }
  progressChanged();
}

// ── Days ──────────────────────────────────────────────────────────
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
