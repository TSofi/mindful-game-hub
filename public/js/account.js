// Create an account, log in, recovery code, forgotten nickname, password.
import { el } from './dom.js';
import { PARTS, readNick, showNick } from './nicknames.js';
import { COLORS, PICTURES } from './prefs.js';
import { hasProgress, owner, read, settings } from './store.js';
import { ApiError, api, enterAccount } from './sync.js';
import { t } from './text.js';
import { copy, field, link, netButton, netForm, page, root, toast } from './ui.js';

const go = hash => { location.hash = hash; };
const home = () => [t('back'), owner() || read('entered') ? '#menu' : '#'];
const afterLogin = () => go(read('invite') ? `#invite/${read('invite')}` : '#menu');
const passwordField = (label, autocomplete, help) => field(label, { type: 'password', autocomplete, name: autocomplete, maxLength: 200 }, help);
const random = list => list[Math.floor(Math.random() * list.length)];
let typedNick = ''; // carries a nickname from the recall game to the login page

/** Nickname field. value() gives a clean nickname, or asks "Did you mean..." and stops. */
function nickField(start = typedNick) {
  const { box, input } = field(t('nickname'), { autocomplete: 'username', name: 'username', value: start, autocapitalize: 'words', spellcheck: false, maxLength: 80, lang: 'en' });
  const guess = el('div.guess', { hidden: true, role: 'status' });
  box.append(guess);
  input.oninput = () => { guess.hidden = true; };
  return {
    box, input,
    value() {
      const found = readNick(input.value);
      if (!found) throw new ApiError('bad_nick');
      if (found.exact) return found.nick;
      guess.replaceChildren(el('span', {}, `${t('didYouMean')} `, el('strong', { lang: 'en' }, showNick(found.nick)), '?'),
        el('button.link', { type: 'button', onclick: () => { input.value = showNick(found.nick); guess.hidden = true; box.closest('form').requestSubmit(); } }, t('yes')));
      guess.hidden = false;
      return null;
    },
  };
}

export function joinPage() {
  let offer = null;
  const name = el('output.nick', { lang: 'en' }, '…');
  const hidden = el('input.away', { autocomplete: 'username', name: 'username', readOnly: true, tabIndex: -1, 'aria-hidden': 'true' });
  const next = async () => { offer = await api('nickname'); name.textContent = hidden.value = showNick(offer.nick); };
  const pass = passwordField(t('password'), 'new-password', t('passwordHelp'));
  const another = netButton('button.link', t('anotherNick'), next);
  page(t('join'), home(), el('p', {}, t('joinHelp')),
    netForm(t('join'), async () => {
      if (!offer) await next();
      settings.picture = { type: 'picture', value: random(PICTURES), color: Math.floor(Math.random() * COLORS.length) };
      try {
        const { nick } = await api('register', { ...offer, password: pass.input.value, prefs: settings });
        await enterAccount(nick, owner() ? 'keep' : 'bring');
      } catch (e) {
        if (e.code === 'old_nickname') await next();
        throw e;
      }
      go('#code/first');
    }, el('div.nick-line', {}, name, another), hidden, pass.box),
    el('p', {}, link(t('haveAccount'), '#login')));
  another.click();
}

/** Guest progress is never mixed into an old account without asking. */
async function welcome(nick) {
  if (owner() !== null || !hasProgress()) { await enterAccount(nick, 'keep'); return afterLogin(); }
  const choose = mode => async () => { await enterAccount(nick, mode); afterLogin(); };
  root.replaceChildren(el('div.page', {}, el('main.ask', {}, el('h1', {}, t('bringTitle')), el('p', {}, t('bringBody')),
    el('div.buttons', {}, netButton('button.main', t('bring'), choose('bring')), netButton('button.link', t('leaveIt'), choose('keep'))), el('p.small', {}, t('leaveHelp')))));
}

export function loginPage() {
  const nick = nickField(), pass = passwordField(t('password'), 'current-password');
  typedNick = '';
  page(t('login'), home(),
    netForm(t('login'), async () => {
      const n = nick.value();
      if (n) await welcome((await api('login', { nick: n, password: pass.input.value })).nick);
    }, nick.box, pass.box),
    el('div.links', {}, link(t('forgotPassword'), '#recover'), link(t('forgotNick'), '#recall'), link(t('join'), '#join')));
}

export function recoverPage() {
  const nick = nickField(), code = field(t('code'), { autocomplete: 'off', spellcheck: false, maxLength: 40 });
  const pass = passwordField(t('newPassword'), 'new-password', t('passwordHelp'));
  page(t('recoverTitle'), [t('back'), '#login'], el('p', {}, t('recoverHelp')),
    netForm(t('recover'), async () => {
      const n = nick.value();
      if (n) await welcome((await api('recover', { nick: n, code: code.input.value, password: pass.input.value })).nick);
    }, nick.box, code.box, pass.box), el('div.links', {}, link(t('forgotNick'), '#recall')));
}

export function passwordPage() {
  const old = passwordField(t('oldPassword'), 'current-password'), pass = passwordField(t('newPassword'), 'new-password', t('passwordHelp'));
  page(t('changePassword'), [t('settings'), '#settings'], netForm(t('changePassword'), async () => {
    await api('password', { old: old.input.value, password: pass.input.value });
    toast(t('passwordChanged'));
    go('#settings');
  }, old.box, pass.box), el('div.links', {}, link(t('forgotPassword'), '#code')));
}

// ── Recovery code: made only after a click, shown once, kept nowhere ──
export function codePage(first) {
  const out = () => (first ? afterLogin() : go('#settings'));
  const back = first ? [t('menu'), '#menu'] : [t('settings'), '#settings'];
  page(t('codeAsk'), back, el('p', {}, t('codeWhy')), !first && el('p', {}, t('codeReplaces')),
    el('div.buttons', {}, netButton('button.main', t('codeYes'), async () => showCode(await api('code'), back, out)),
      el('button.link', { onclick: () => { if (first) toast(t('codeLater')); out(); } }, t('codeNo'))));
}

function showCode({ code, mail }, back, out) {
  const email = field(t('email'), { type: 'email', autocomplete: 'email' }), again = field(t('emailAgain'), { type: 'email', autocomplete: 'off' });
  const state = el('p', { role: 'status' });
  const form = mail && netForm(t('send'), async () => {
    state.textContent = '';
    const address = email.input.value.trim();
    if (address.toLowerCase() !== again.input.value.trim().toLowerCase()) throw new ApiError('emails_differ');
    await api('code/send', { code, email: address, lang: settings.lang });
    email.input.value = again.input.value = '';
    state.textContent = t('sent');
  }, email.box, again.box);
  const save = () => {
    const url = URL.createObjectURL(new Blob([`Mindful Game Hub\n${showNick(owner())}\n${code}\n`], { type: 'text/plain' }));
    el('a', { href: url, download: 'mindful-game-hub-code.txt' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  page(t('codeTitle'), back, el('output.code', {}, code), el('p', {}, t('codeHelp')),
    el('div.buttons', {}, el('button.link', { onclick: async () => { if (await copy(code)) toast(t('copied')); } }, t('copy')), el('button.link', { onclick: save }, t('saveFile'))),
    mail && el('section.mail', {}, el('h2', {}, t('mailTitle')), el('p.small', {}, t('mailTag')), form, state, el('p.small', {}, t('privacy'))),
    el('button.main', { onclick: out }, t('done')));
}

// ── Forgotten nickname: works only with the word lists, so it can't tell strangers anything ──
export function recallPage() {
  const words = [null, null, null];
  const step = i => {
    if (i === 3) {
      const whole = words.every(Boolean);
      return page(t('recallTitle'), [t('back'), '#login'], el('h2', {}, whole ? t('recallDone') : ''), el('output.nick', { lang: 'en' }, words.map(w => (w ? showNick(`${w}-x-x`).split(' ')[0] : '…')).join(' ')),
        !whole && el('p', {}, t('recallPart')),
        el('div.buttons', {}, whole && el('button.main', { onclick: () => { typedNick = showNick(words.join('-')); go('#login'); } }, t('tryLogin')),
          el('button.link', { onclick: () => { words.fill(null); step(0); } }, t('startAgain'))));
    }
    const grid = el('div.words', { lang: 'en' });
    const show = letter => {
      for (const b of letters.children) b.setAttribute('aria-pressed', String(b.value === letter));
      grid.replaceChildren(...PARTS[i].filter(w => w.startsWith(letter)).map(w => el('button', { onclick: () => { words[i] = w; step(i + 1); } }, w)));
    };
    const letters = el('div.letters', { role: 'group', 'aria-label': t('firstLetter') }, ...['', ...new Set([...PARTS[i]].map(w => w[0]).sort())].map(l => el('button', { value: l, onclick: () => show(l) }, l.toUpperCase() || t('allLetters'))));
    page(t('recallTitle'), [t('back'), '#login'], i === 0 && el('p', {}, t('recallHelp')), el('h2', {}, t('recall')[i]), el('p', {}, t('recallHints')[i]),
      el('p.small', {}, t('firstLetter')), letters, grid, el('button.link', { onclick: () => { words[i] = null; step(i + 1); } }, t('skip')));
    show('');
    window.scrollTo(0, 0);
  };
  step(0);
}

