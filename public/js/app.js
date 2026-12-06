import { codePage, joinPage, loginPage, passwordPage, recallPage, recoverPage } from './account.js';
import { el, fitCanvas } from './dom.js';
import { growField } from './field.js';
import { friendsPage, invitePage, refreshFriends } from './friends.js';
import { GAMES } from './games.js';
import { otherLang, setLang, showLang } from './i18n.js';
import { showNick } from './nicknames.js';
import { face } from './picture.js';
import { COLORS, PICTURES, SHOWS } from './prefs.js';
import { changeOwner, daysInRow, on, owner, progressOf, read, setSetting, settings, thisWeek, write } from './store.js';
import { checkConnection, isOnline, leaveAccount, onConnection, setHost, syncNow, unsent } from './sync.js';
import { t } from './text.js';
import { colorPicker, link, netButton, options, page, root, showConnection, toast } from './ui.js';

let leave = null;   // cleans up the page that is open
let running = null; // the open game: { id, unmount, playing, reload }
let visit = 0;

const go = hash => { if (location.hash === hash) render(); else location.hash = hash; };
const langButton = spec => el(spec, { onclick: () => { setLang(); render(); } }, otherLang());

// ── First page ────────────────────────────────────────────────────
function startPage() {
  const field = el('canvas.meadow', { 'aria-hidden': 'true' });
  root.replaceChildren(el('main.start', {}, field, langButton('button.quiet.lang'),
    el('div.start-text', {}, el('h1', {}, 'Mindful Game Hub'), el('p', {}, t('tagline')),
      el('div.buttons', {}, el('button.main', { onclick: () => { write('entered', true); go('#menu'); } }, t('guest')), link(t('join'), '#join'), link(t('login'), '#login')))));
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
  const saved = read(`save:${game.id}`), best = progressOf(game.id).bestScore;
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

const askCount = () => { const f = read('friends'); return f ? [...f.asksIn, ...f.pairIn].filter(a => !a.later).length : 0; };

function menuPage() {
  const asks = askCount();
  root.replaceChildren(el('div.page', {},
    el('header.top', {}, el('h1', {}, 'Mindful Game Hub'),
      el('nav', {}, link(asks ? `${t('friends')} (${asks})` : t('friends'), '#friends'), link(t('settings'), '#settings'), langButton('button.quiet'))),
    el('main', {},
      owner() ? el('div.me', {}, face(settings.picture), el('strong', { lang: 'en' }, showNick(owner()))) : el('div.me', {}, link(t('login'), '#login'), link(t('join'), '#join')),
      read('expired') && el('p.notice', {}, t('expired'), ' ', link(t('login'), '#login')),
      el('p.notice', { id: 'unsent', hidden: true }, t('unsent')),
      week(), ...GAMES.map(gameCard))));
  showUnsent();
}
function showUnsent() {
  const note = document.getElementById('unsent');
  if (note) note.hidden = isOnline() || !unsent();
}

// ── Settings ──────────────────────────────────────────────────────
function choice(label, value, list, set, help) {
  return el('div.choice', {}, el('h2', {}, label), options(label, value, list, v => { set(v); render(); }), help && el('p.small', {}, help));
}

function pictureChoice() {
  const p = settings.picture;
  const set = change => { setSetting('picture', { ...p, ...change }); render(); };
  const first = { picture: 'seed', letter: owner()[0].toUpperCase(), color: '' };
  const letter = p.type === 'letter' && el('input.letter', { value: p.value, maxLength: 2, 'aria-label': t('letter'), autocomplete: 'off', onchange: e => { const l = [...e.target.value.trim()][0]; if (/^\p{L}$/u.test(l)) set({ value: l.toUpperCase() }); } });
  return el('div.choice', {}, el('h2', {}, t('picture')), el('div', {},
    el('div.picture-now', {}, face(p), options(t('picture'), p.type, [['picture', t('picturePic')], ['letter', t('pictureLetter')], ['color', t('pictureColor')]], type => type !== p.type && set({ type, value: first[type] }))),
    letter,
    p.type === 'picture' && el('div.signs', { role: 'group', 'aria-label': t('picturePic') }, ...PICTURES.map(value => el('button', { 'aria-pressed': String(value === p.value), 'aria-label': t('pictures')[value], onclick: () => set({ value }) }, face({ ...p, value })))),
    colorPicker(p.color % COLORS.length, color => set({ color }))));
}

const showChoice = () => el('div.choice', {}, el('h2', {}, t('show')), el('div.checks', {}, ...SHOWS.map(k => el('label.check', {},
  el('input', { type: 'checkbox', checked: settings.show[k], onchange: e => setSetting('show', { ...settings.show, [k]: e.target.checked }) }), t('shows')[k]))), el('p.small', {}, t('showHelp')));

function accountChoice() {
  const inside = !owner() ? [el('p', {}, t('local')), el('div.links', {}, link(t('join'), '#join'), link(t('login'), '#login'))]
    : [el('strong.nick', { lang: 'en' }, showNick(owner())),
      ...(read('expired')
        ? [el('p', {}, t('expired')), el('div.links', {}, link(t('login'), '#login'), el('button.link', { onclick: () => { changeOwner(null, 'keep'); render(); } }, t('asGuest')))]
        : [el('div.links', {}, netButton('button.link', t('newCode'), async () => go('#code')), netButton('button.link', t('changePassword'), async () => go('#password')),
          netButton('button.link', t('logout'), async () => { await leaveAccount(); go('#menu'); }))])];
  return el('div.choice', {}, el('h2', {}, t('account')), el('div', {}, ...inside));
}

function settingsPage() {
  const onOff = [[true, t('on')], [false, t('off')]];
  const y = window.scrollY;
  page(t('settings'), [t('menu'), '#menu'],
    accountChoice(), owner() && pictureChoice(), owner() && showChoice(),
    choice(t('language'), settings.lang, [['ua', 'Українська'], ['en', 'English']], setLang),
    choice(t('sound'), settings.sound, onOff, v => setSetting('sound', v)),
    choice(t('timer'), settings.timer, onOff, v => setSetting('timer', v)),
    choice(t('days'), settings.days, [['row', t('daysRow')], ['all', t('daysAll')], ['off', t('daysOff')]], v => setSetting('days', v), t('daysHelp')),
    el('footer.foot.small', {}, el('p', {}, t('privacy')), el('p', { 'data-offline': '', hidden: true }, t('offlineSettings'))));
  showConnection();
  if (shown === 'settings') window.scrollTo(0, y);
}

// ── Game ──────────────────────────────────────────────────────────
async function gamePage(game) {
  const mine = visit;
  write('open', game.id);
  root.replaceChildren();
  try {
    const { mount } = await game.load();
    if (mine !== visit) return;
    running = { id: game.id, ...mount(root, { onMenu: () => go('#menu') }) };
    leave = () => { running.unmount(); running = null; syncNow(); };
  } catch (e) {
    if (mine !== visit) return;
    console.error(e);
    root.replaceChildren(el('div.page', {}, el('p', {}, t('failed')), el('button.main', { onclick: () => location.reload() }, t('retry'))));
  }
}

// ── Pages ─────────────────────────────────────────────────────────
const PAGES = {
  menu: menuPage, settings: settingsPage, friends: friendsPage, join: joinPage, login: loginPage, recover: recoverPage, recall: recallPage,
  invite: invitePage, code: first => (owner() ? codePage(!!first) : loginPage()), password: () => (owner() ? passwordPage() : loginPage()),
};
let shown = '';

function render() {
  visit++;
  leave?.();
  leave = null;
  const [name, id] = location.hash.slice(1).split('/');
  const game = name === 'play' && GAMES.find(g => g.id === id);
  if (game) { shown = name; return gamePage(game); }
  write('open', null);
  if (shown !== name) window.scrollTo(0, 0);
  (Object.hasOwn(PAGES, name) ? PAGES[name] : startPage)(id);
  shown = name;
  showConnection();
  if (name === 'menu' && owner() && !read('expired')) {
    const before = askCount(), mine = visit;
    refreshFriends().then(() => { if (mine === visit && askCount() !== before) render(); }).catch(() => {});
  }
}

showLang();
// Closed in the middle of a game: the same game opens, paused. Otherwise the menu, or the first page for a new person.
if (!location.hash) {
  const open = GAMES.find(g => g.id === read('open'));
  if (read('entered') || owner()) history.replaceState(null, '', '#menu');
  if (open) history.pushState(null, '', `#play/${open.id}`);
}
window.addEventListener('hashchange', render);

// ── Account and connection ────────────────────────────────────────
const offlineLabel = el('p.offline', { role: 'status', hidden: true });
document.body.append(offlineLabel);
onConnection(now => {
  offlineLabel.textContent = t('offline');
  offlineLabel.hidden = now;
  showConnection();
  showUnsent();
  if (now) syncNow();
});
setHost({
  mayReplace: id => !(running?.id === id && running.playing()),
  replaced: id => { if (running?.id === id) running.reload(); },
  done(changed) {
    if (changed) showLang();
    // Only quiet pages are drawn again; nobody loses what they are typing.
    if (shown === 'menu' || (changed && shown === 'settings')) render();
  },
});
let soon = 0;
on('progress', () => { clearTimeout(soon); soon = setTimeout(syncNow, 300); });
on('owner', () => location.reload());
window.addEventListener('online', checkConnection);
window.addEventListener('offline', checkConnection);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkConnection(); syncNow(); } });
// While playing nobody asks the server every 10 seconds, unless it is known to be away.
setInterval(() => { if (!document.hidden && (!running || !isOnline())) checkConnection(); }, 9000);

render();
checkConnection();
syncNow();

// ── Offline ───────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
  navigator.serviceWorker.ready.then(() => {
    if (read('offlineReady')) return;
    write('offlineReady', true);
    toast(t('offlineReady'));
  });
}
