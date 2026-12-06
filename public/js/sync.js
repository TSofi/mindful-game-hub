// Talking to the server, and sending progress to the account.
import { GAMES } from './games.js';
import { changeOwner, erase, keepBest, owner, read, settings, takeSettings, write } from './store.js';

// ── Connection ────────────────────────────────────────────────────
let online = true;
const listeners = new Set();
export const isOnline = () => online;
export const onConnection = fn => listeners.add(fn);
function setOnline(now) {
  if (online === now) return;
  online = now;
  for (const fn of listeners) fn(now);
}

export class ApiError extends Error { constructor(code) { super(code); this.code = code; } }

/** Ask the server. Throws ApiError with a short code. */
export async function api(path, body = {}, options = {}) {
  let r, data;
  try {
    r = await fetch(`/api/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ as: owner(), ...body }),
      signal: AbortSignal.timeout(20_000), ...options,
    });
    data = await r.json();
  } catch {
    setOnline(false);
    throw new ApiError('offline');
  }
  if (r.status >= 500 && data.error !== 'mail_failed') { setOnline(false); throw new ApiError('offline'); }
  setOnline(true);
  if (r.ok) return data;
  if (data.error === 'login' || data.error === 'other_account') write('expired', true);
  throw new ApiError(data.error || 'server');
}

export async function checkConnection() {
  try {
    const r = await fetch('/api/ping', { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    setOnline(r.ok);
  } catch { setOnline(false); }
}

// ── Sending ───────────────────────────────────────────────────────
async function outgoing() {
  const resumes = {};
  for (const g of GAMES) {
    const save = read(`save:${g.id}`);
    if (save) resumes[g.id] = (await g.sync()).toResume(save);
  }
  const change = read('prefsChange');
  return {
    as: owner(), finishes: read('finishes', []).slice(0, 300), best: read('progress', {}), resumes,
    prefs: change ? { id: change, value: settings } : null,
  };
}

async function incoming(sent, mark, data, host) {
  const ids = new Set(sent.finishes.map(f => f.id)), left = read('finishes', []).filter(f => !ids.has(f.id));
  write('finishes', left);
  write('days', [...new Set([...data.days, ...left.map(f => f.day)])].sort());
  for (const game in data.best) keepBest(game, data.best[game]);
  if (read('progressChange') === mark) erase('progressChange');
  let changed = false;
  if (read('prefsChange') === (sent.prefs?.id ?? null)) {
    erase('prefsChange');
    changed = takeSettings(data.prefs);
  }
  for (const g of GAMES) {
    const theirs = data.resumes[g.id];
    if (!theirs) continue;
    const { fromResume, toResume } = await g.sync();
    const mine = read(`save:${g.id}`);
    // A later game from another device continues here, from the beginning of its level.
    if ((!mine || toResume(mine).at < theirs.at) && host.mayReplace(g.id)) {
      write(`save:${g.id}`, fromResume(theirs));
      host.replaced(g.id);
    }
  }
  return changed;
}

/** New progress that the account doesn't have yet. */
export const unsent = () => !!owner() && (read('finishes', []).length > 0 || !!read('progressChange'));

let host = { mayReplace: () => true, replaced() {}, done() {} };
export const setHost = h => { host = h; };
let running = null, again = false;

export function syncNow() {
  if (!owner() || read('expired')) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      const person = owner(), mark = read('progressChange');
      const sent = await outgoing();
      try {
        const data = await api('sync', sent, { keepalive: JSON.stringify(sent).length < 55_000 });
        if (owner() !== person || data.nick !== person) return;
        const changed = await incoming(sent, mark, data, host);
        if (!read('finishes', []).length) await leaveForWorker(null);
        else if (sent.finishes.length) again = true;
        host.done(changed);
      } catch (e) {
        if (e.code === 'offline') await leaveForWorker(sent);
        else host.done(false);
        if (!(e instanceof ApiError)) console.error(e);
        return;
      }
    } while (again && owner());
  })().finally(() => { running = null; });
  return running;
}

// ── Sending without the app (Chrome and Edge): the service worker takes it from IndexedDB ──
export async function leaveForWorker(payload) {
  try {
    const db = await new Promise((ok, no) => {
      const r = indexedDB.open('mgh', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('out');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    await new Promise((ok, no) => {
      const t = db.transaction('out', 'readwrite');
      if (payload) t.objectStore('out').put(payload, 'sync'); else t.objectStore('out').clear();
      t.oncomplete = ok;
      t.onerror = no;
    });
    db.close();
    if (payload) await (await navigator.serviceWorker?.getRegistration())?.sync?.register('progress');
  } catch { /* this browser cannot do it: progress is sent when the app opens again */ }
}

// ── Coming and going ──────────────────────────────────────────────
export async function enterAccount(nick, mode) {
  if (mode === 'bring') erase('prefsChange'); // the account's own settings win
  await leaveForWorker(null);
  changeOwner(nick, mode);
  await syncNow();
}
export async function leaveAccount() {
  await syncNow();
  if (!isOnline()) throw new ApiError('offline');
  await api('logout');
  await leaveForWorker(null);
  changeOwner(null, unsent() ? 'keep' : 'drop');
}
