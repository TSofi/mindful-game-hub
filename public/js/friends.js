// Friends, invite links and pairs.
import { el } from './dom.js';
import { readNick, showNick } from './nicknames.js';
import { face, pairMark } from './picture.js';
import { erase, owner, read, settings, write } from './store.js';
import { ApiError, api } from './sync.js';
import { errorText, t } from './text.js';
import { colorPicker, copy, field, link, netButton, netForm, page, showConnection, signPicker, sureButton, toast } from './ui.js';

const here = () => location.hash === '#friends';

export async function refreshFriends() {
  const person = owner(), data = await api('friends');
  if (owner() === person) write('friends', data);
  return data;
}

export function friendsPage() {
  if (!owner()) return page(t('friends'), [t('menu'), '#menu'], el('p', {}, t('needAccount')), el('div.links', {}, link(t('join'), '#join'), link(t('login'), '#login')));
  const list = el('div');
  let opened = null;

  /** Do something on the server; the answer is the whole new list. */
  const act = (path, nick, more = {}) => async () => {
    try { write('friends', await api(path, { nick, ...more })); } catch (e) {
      if (e.code === 'old_ask') refreshFriends().then(draw).catch(() => {});
      throw e;
    }
    opened = null;
    draw();
  };
  const name = n => el('strong', { lang: 'en' }, showNick(n));

  function pairChooser(nick, start) {
    const box = el('div.chooser');
    let { color, sign } = start;
    const show = () => {
      box.replaceChildren(el('p', {}, t('pairPick')), colorPicker(color, c => { color = c; show(); }), signPicker(sign, color, s => { sign = s; show(); }),
        netButton('button.main', t('suggest'), () => act('pair/ask', nick, { color, sign })()));
      showConnection();
    };
    show();
    return box;
  }

  function person(p, line, ...actions) {
    return el('li.person', {}, face(p.picture), el('div.person-text', {}, el('div', {}, name(p.nick), p.pair && pairMark(p.pair, t('pair'))), line && el('p.small', {}, line)), el('div.person-actions', {}, ...actions));
  }

  function stats(f) {
    return [f.week === undefined ? '' : f.week ? t('weekN', f.week) : t('resting'), f.level && t('levelN', f.level), f.score && t('scoreN', f.score), f.row && t('rowN', f.row), f.days?.n && t(f.days.mode === 'row' ? 'row' : 'all', f.days.n)].filter(Boolean).join(', ');
  }

  function askRow(a, isPair, paired) {
    const kind = isPair ? 'pair' : 'friends';
    const row = person(a, t(isPair ? (paired ? 'wantsChange' : 'wantsPair') : 'wantsFriend'),
      isPair && pairMark(a, t('signs')[a.sign]),
      netButton('button.link', t('accept'), act(`${kind}/accept`, a.nick, isPair ? { color: a.color, sign: a.sign } : {})),
      !a.later && netButton('button.link', t('notNow'), act(`${kind}/later`, a.nick)),
      isPair && el('button.link', { onclick: e => { e.target.remove(); row.append(pairChooser(a.nick, a)); } }, t('pairOther')));
    return row;
  }

  function friendRow(f, data) {
    const mine = data.pair?.nick === f.nick, waiting = data.pairOut.find(a => a.nick === f.nick);
    const row = person(f, stats(f), el('button.link', { 'aria-expanded': String(opened === f.nick), onclick: () => { opened = opened === f.nick ? null : f.nick; draw(); } }, t('more')));
    if (opened === f.nick) {
      const more = el('div.more', {}, sureButton(t('removeFriend'), t('sureRemove'), act('friends/remove', f.nick)));
      if (!data.pair || mine) more.prepend(el('button.link', { onclick: e => { e.target.remove(); more.append(pairChooser(f.nick, data.pair ?? { color: 0, sign: 0 })); } }, t(mine ? 'pairChange' : 'pairAsk')));
      if (mine) more.append(sureButton(t('pairEnd'), t('sureEnd'), act('pair/end', f.nick)));
      row.append(more);
    }
    if (waiting) {
      row.append(el('div.more', {}, pairMark(waiting, t('signs')[waiting.sign]), el('span.small', {}, `${t('pair')}: ${waiting.later ? t('notNow').toLowerCase() : t('waiting')}`),
        !waiting.later && netButton('button.link', t('cancel'), act('pair/cancel', f.nick))));
    }
    return row;
  }

  function draw() {
    const d = read('friends');
    if (!d || !here()) return;
    const open = [...d.asksIn.filter(a => !a.later).map(a => askRow(a, false)), ...d.pairIn.filter(a => !a.later).map(a => askRow(a, true, d.pair?.nick === a.nick))];
    const later = [...d.asksIn.filter(a => a.later).map(a => askRow(a, false)), ...d.pairIn.filter(a => a.later).map(a => askRow(a, true, d.pair?.nick === a.nick))];
    list.replaceChildren(...[
      open.length && el('ul.people.open', {}, ...open),
      d.friends.length ? el('ul.people', {}, ...d.friends.map(f => friendRow(f, d))) : el('p.empty', {}, t('noFriends')),
      d.asksOut.length && el('ul.people', {}, ...d.asksOut.map(a => person(a, t(a.later ? 'saidLater' : 'waiting'), !a.later && netButton('button.link', t('cancel'), act('friends/cancel', a.nick))))),
      later.length && el('details', {}, el('summary', {}, t('laterList')), el('ul.people', {}, ...later)),
    ].filter(Boolean));
    showConnection();
  }

  const nick = field(t('nickname'), { autocomplete: 'off', spellcheck: false, maxLength: 80, lang: 'en' });
  const made = el('p.invite', { role: 'status' });
  page(t('friends'), [t('menu'), '#menu'],
    el('p.small', { 'data-offline': '', hidden: true }, t('offline')),
    el('div.me', {}, face(settings.picture), el('span', {}, `${t('me')}: `, name(owner()))),
    list,
    el('section.add', {}, el('h2', {}, t('addFriend')),
      netForm(t('ask'), async () => {
        const found = readNick(nick.input.value);
        if (!found) throw new ApiError('bad_nick');
        if (!found.exact) { nick.input.value = showNick(found.nick); return toast(`${t('didYouMean')} ${showNick(found.nick)}?`); }
        await act('friends/ask', found.nick)();
        nick.input.value = '';
        toast(t('asked'));
      }, nick.box),
      el('div', {}, netButton('button.link', t('inviteNew'), async () => {
        const url = `${location.origin}/#invite/${(await api('invite/new')).token}`;
        made.textContent = url;
        if (await copy(url)) toast(t('inviteCopied'));
      }), made, el('p.small', {}, t('inviteHelp')))));
  draw();
  refreshFriends().then(draw).catch(e => { if (e.code !== 'offline' && here()) list.prepend(el('p.error', {}, errorText(e))); });
}

export async function invitePage(token) {
  write('entered', true);
  write('invite', token);
  const leave = () => { erase('invite'); location.hash = '#friends'; };
  if (!owner() || read('expired')) {
    return page(t('inviteGuest'), [t('menu'), '#menu'], el('p', {}, t('inviteGuestHelp')), el('div.links', {}, link(t('join'), '#join'), link(t('login'), '#login')));
  }
  page(t('friends'), [t('menu'), '#menu']);
  const hash = location.hash;
  try {
    const who = await api('invite/look', { token });
    if (location.hash !== hash) return;
    page(t('inviteTitle', showNick(who.nick)), [t('menu'), '#menu'], face(who.picture), who.already && el('p', {}, t('inviteAlready')),
      el('div.buttons', {}, who.already ? el('button.main', { onclick: leave }, t('friends'))
        : netButton('button.main', t('accept'), async () => { write('friends', await api('invite/accept', { token })); leave(); }),
      !who.already && el('button.link', { onclick: leave }, t('notNow'))));
  } catch (e) {
    if (e.code !== 'offline') erase('invite');
    if (location.hash === hash) page(t('friends'), [t('menu'), '#menu'], el('p', {}, errorText(e)));
  }
}
