import { el, fitCanvas } from './dom.js';
import { growField } from './field.js';
import { GAMES } from './games.js';
import { otherLang, setLang } from './i18n.js';
import { daysInRow, progressOf, read, setSetting, settings, thisWeek, write } from './store.js';
import { t } from './text.js';

const root = document.getElementById('app');
let leave = null; // cleans up the page that is open
let visit = 0;

const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const langButton = spec => el(spec, { onclick: () => { setLang(); render(); } }, otherLang());

// ── First page ────────────────────────────────────────────────────
function startPage() {
  const field = el('canvas.field', { 'aria-hidden': 'true' });
  root.replaceChildren(el('main.start', {}, field, langButton('button.quiet.lang'),
    el('div.start-text', {}, el('h1', {}, 'Mindful Game Hub'), el('p', {}, t('tagline')),
      el('button.main', { onclick: () => { write('entered', true); go('#menu'); } }, t('enter')))));
  leave = growField(field);
}

// ── Menu ──────────────────────────────────────────────────────────
function week() {
  if (settings.days === 'off') return null;
  const days = read('days', []);
  const n = settings.days === 'row' ? daysInRow(days) : days.length;
  return el('section.week', { 'aria-label': t('week') },
    el('ol', {}, ...thisWeek(days).map((d, i) => {
      const name = t('weekdays')[i];
      return el(`li${d.today ? '.today' : ''}${d.played ? '.played' : ''}`, { 'aria-label': d.played ? `${name}, ${t('played')}` : name }, el('span', {}, name), el('i'));
    })),
    n > 0 && el('p', {}, t(settings.days === 'row' ? 'row' : 'all', n)));
}

function gameCard(game) {
  const saved = read(game.id), best = progressOf(game.id).bestScore;
  const cover = el('canvas', { 'aria-hidden': 'true' });
  game.cover().then(({ drawCover }) => {
    new ResizeObserver(() => {
      const w = cover.clientWidth, h = cover.clientHeight;
      if (w && h) drawCover(fitCanvas(cover, w, h), w, h);
    }).observe(cover);
  }).catch(() => {});
  return el('article.game', {}, cover,
    el('div.game-text', {}, el('h2', {}, game.title[settings.lang]), el('p', {}, game.about[settings.lang]),
      el('button.main', { onclick: () => go(`#play/${game.id}`) }, t(saved ? 'resume' : 'play')),
      saved && el('p.small', {}, t('at', saved.level, saved.score)), best > 0 && el('p.small', {}, t('best', best))));
}

function menuPage() {
  root.replaceChildren(el('div.page', {},
    el('header.top', {}, el('h1', {}, 'Mindful Game Hub'),
      el('nav', {}, el('button.quiet', { onclick: () => go('#settings') }, t('settings')), langButton('button.quiet'))),
    el('main', {}, week(), ...GAMES.map(gameCard))));
}

// ── Settings ──────────────────────────────────────────────────────
function choice(label, value, options, set, help) {
  return el('div.choice', {}, el('h2', {}, label),
    el('div.options', { role: 'group', 'aria-label': label }, ...options.map(([v, text]) =>
      el('button', { 'aria-pressed': String(v === value), onclick: () => { set(v); render(); } }, text))),
    help && el('p.small', {}, help));
}

function settingsPage() {
  const onOff = [[true, t('on')], [false, t('off')]];
  root.replaceChildren(el('div.page', {},
    el('header.top', {}, el('h1', {}, t('settings')), el('nav', {}, el('button.quiet', { onclick: () => go('#menu') }, t('menu')))),
    el('main', {},
      choice(t('language'), settings.lang, [['ua', 'Українська'], ['en', 'English']], setLang),
      choice(t('sound'), settings.sound, onOff, v => setSetting('sound', v)),
      choice(t('timer'), settings.timer, onOff, v => setSetting('timer', v)),
      choice(t('days'), settings.days, [['row', t('daysRow')], ['all', t('daysAll')], ['off', t('daysOff')]], v => setSetting('days', v), t('daysHelp')),
      el('p.small.foot', {}, t('local')))));
}

// ── Game ──────────────────────────────────────────────────────────
async function gamePage(game) {
  const mine = visit;
  write('open', game.id);
  root.replaceChildren();
  try {
    const { mount } = await game.load();
    if (mine !== visit) return;
    const running = mount(root, { onMenu: () => go('#menu') });
    leave = () => running.unmount();
  } catch (e) {
    if (mine !== visit) return;
    console.error(e);
    root.replaceChildren(el('div.page', {}, el('p', {}, t('failed')), el('button.main', { onclick: () => location.reload() }, t('retry'))));
  }
}

// ── Pages ─────────────────────────────────────────────────────────
function render() {
  visit++;
  leave?.();
  leave = null;
  const [page, id] = location.hash.slice(1).split('/');
  const game = page === 'play' && GAMES.find(g => g.id === id);
  if (game) return gamePage(game);
  write('open', null);
  if (page === 'settings') return settingsPage();
  if (page === 'menu') return menuPage();
  startPage();
}

setLang(settings.lang);
// Closed in the middle of a game: the same game opens, paused. Otherwise the menu, or the first page for a new person.
if (!location.hash) {
  const open = GAMES.find(g => g.id === read('open'));
  if (read('entered')) history.replaceState(null, '', '#menu');
  if (open) history.pushState(null, '', `#play/${open.id}`);
}
window.addEventListener('hashchange', render);
render();

// ── Offline ───────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.ready.then(() => {
    if (read('offlineReady')) return;
    write('offlineReady', true);
    const toast = el('p.toast', { role: 'status' }, t('offlineReady'));
    document.body.append(toast);
    setTimeout(() => toast.remove(), 5000);
  });
}
