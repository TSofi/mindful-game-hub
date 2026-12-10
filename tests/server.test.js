import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createApp } from '../server/app.js';
import { isLocalUrl, localDb } from '../server/local-db.js';
import { differentColors, weekStart } from '../server/friends.js';
import { FEELINGS, LOOKS, PARTS, THINGS, isNick, readNick, showNick } from '../public/js/nicknames.js';

const DAY = 86_400_000;
let db, app, clock, mails, mailWorks, person = 0;

// Every test empties the tables, so a DATABASE_URL must point to this machine.
const url = process.env.DATABASE_URL;
if (url && !isLocalUrl(url)) throw new Error('The tests empty the tables: DATABASE_URL must be a database on this machine');
before(async () => { db = await localDb(undefined, url); });
after(() => db.close());
beforeEach(async () => {
  await db.query('truncate accounts, limits restart identity cascade');
  clock = Date.UTC(2026, 11, 9, 12); // a Wednesday
  mails = [];
  mailWorks = true;
  app = createApp({ db, secret: 'test', now: () => clock, sendMail: async m => { if (!mailWorks) throw new Error(m.to); mails.push(m); } });
});

/** One browser with its own cookie and address. */
function browser(ip = `10.0.0.${++person}`) {
  const b = { cookie: '', nick: null, ip };
  b.call = async (path, body = {}) => {
    const r = await app({ method: 'POST', path, body: { as: b.nick, ...body }, cookie: b.cookie, ip: b.ip, type: 'application/json', host: 'x' });
    if (r.cookie) { b.cookie = r.cookie.split(';')[0]; b.setCookie = r.cookie; }
    return r.status === 200 ? r.body : r.body.error;
  };
  b.login = async (nick, password = 'long password') => { const r = await b.call('login', { nick, password }); if (r.nick) b.nick = nick; return r; };
  return b;
}
async function join(prefs) {
  const b = browser();
  const offer = await b.call('nickname');
  const r = await b.call('register', { ...offer, password: 'long password', prefs });
  assert.equal(r.nick, offer.nick);
  b.nick = r.nick;
  return b;
}
async function friends(...prefs) {
  const [a, b, ...rest] = await Promise.all((prefs.length ? prefs : [undefined, undefined]).map(p => join(p)));
  const all = [a, b, ...rest];
  for (const x of all) for (const y of all) if (x !== y) await x.call('friends/ask', { nick: y.nick });
  return all;
}
const finish = (at = clock, extra = {}) => ({ id: randomUUID(), game: 'buckwheat', level: 1, at, day: new Date(at).toISOString().slice(0, 10), ...extra });

test('nicknames: about 3.6 million or more, no repeated words, typos repaired', () => {
  assert.ok(LOOKS.length * FEELINGS.length * THINGS.length >= 3_600_000);
  for (const p of PARTS) assert.equal(new Set(p).size, p.length, p.filter((w, i) => p.indexOf(w) !== i).join());
  const nick = 'fluffy-cheerful-cucumber';
  assert.ok(isNick(nick));
  assert.equal(showNick(nick), 'Fluffy Cheerful Cucumber');
  for (const t of ['Fluffy Cheerful Cucumber', 'fluffycheerfulcucumber', ' FLUFFY  cheerful-cucumber', 'fluffy cheer ful cucumber']) assert.deepEqual(readNick(t), { nick, exact: true }, t);
  for (const t of ['flufy cheerful cucumber', 'fluffy cheerfull cucmuber', 'flufycheerfulcucumbr']) assert.deepEqual(readNick(t), { nick, exact: false }, t);
  for (const t of ['', 'hello', 'one two three', 'x'.repeat(500)]) assert.equal(readNick(t), null);
});

test('register needs an offered nickname and 9 characters; nicknames never repeat', async () => {
  const b = browser(), offer = await b.call('nickname');
  assert.equal(await b.call('register', { ...offer, password: '12345678' }), 'short_password');
  assert.equal(await b.call('register', { nick: 'fluffy-cheerful-cucumber', ticket: offer.ticket, password: 'long password' }), 'old_nickname');
  assert.equal((await b.call('register', { ...offer, password: '123456789' })).nick, offer.nick);
  assert.equal(await browser().call('register', { ...offer, password: '123456789' }), 'old_nickname');
});

test('login works, and is remembered for 4 months after the last visit', async () => {
  const a = await join(), b = browser();
  assert.equal(await b.login(a.nick, 'wrong password'), 'wrong_login');
  assert.equal(await b.login('fluffy-cheerful-cucumber'), 'wrong_login');
  assert.equal((await b.login(a.nick)).nick, a.nick);
  assert.match(b.setCookie, /HttpOnly.*SameSite=Lax.*Secure/);
  clock += 100 * DAY;
  assert.equal((await b.call('sync')).nick, a.nick);
  clock += 100 * DAY;
  assert.equal((await b.call('sync')).nick, a.nick);
  assert.equal(await a.call('sync'), 'login');
  clock += 123 * DAY;
  assert.equal(await b.call('sync'), 'login');
});

test('many wrong passwords are stopped for 15 minutes', async () => {
  const a = await join(), b = browser();
  for (let i = 0; i < 8; i++) assert.equal(await b.login(a.nick, 'wrong password'), 'wrong_login');
  assert.equal(await b.login(a.nick), 'too_many');
  assert.equal((await browser().login(a.nick)).nick, a.nick, 'the owner on another network can still log in');
  clock += 14 * 60_000;
  assert.equal(await b.login(a.nick), 'too_many');
  clock += 61_000;
  assert.equal((await b.login(a.nick)).nick, a.nick);
});

test('recovery code: reusable, a new one kills the old one, other devices are logged out', async () => {
  const a = await join(), { code } = await a.call('code');
  assert.match(code, /^(\w{4}-){3}\w{4}$/);
  const b = browser();
  assert.equal(await b.call('recover', { nick: a.nick, code: 'AAAA-AAAA-AAAA-AAAA', password: 'new password' }), 'wrong_code');
  for (const typed of [code, code.toLowerCase().replaceAll('-', ' ')]) assert.equal((await b.call('recover', { nick: a.nick, code: typed, password: 'new password' })).nick, a.nick);
  assert.equal(await a.call('code'), 'login');
  assert.equal(await a.login(a.nick), 'wrong_login');
  await a.login(a.nick, 'new password');
  const second = await a.call('code');
  assert.equal(await b.call('recover', { nick: a.nick, code, password: 'other password' }), 'wrong_code');
  assert.equal((await b.call('recover', { nick: a.nick, code: second.code, password: 'other password' })).nick, a.nick);
  const never = await join();
  assert.equal(await b.call('recover', { nick: never.nick, code: '', password: 'other password' }), 'wrong_code');
});

test('email: only a fresh code, only code and signature, 3 per hour, address kept nowhere', async () => {
  const a = await join(), { code } = await a.call('code');
  const email = 'somebody@example.com';
  assert.equal(await browser().call('code/send', { code, email }), 'login');
  assert.equal(await a.call('code/send', { code: 'AAAA-AAAA-AAAA-AAAA', email }), 'old_code');
  assert.equal(await a.call('code/send', { code, email: 'a@b.com,c@d.com' }), 'bad_email');
  await a.call('code/send', { code, email, lang: 'en' });
  await a.call('code/send', { code, email, lang: 'ua' });
  assert.deepEqual(mails.map(m => m.text), [`Your recovery code: ${code}\n\nMindful Game Hub`, `Твій код відновлення: ${code}\n\nMindful Game Hub`]);
  const said = [], log = console.error;
  console.error = (...x) => said.push(...x);
  mailWorks = false;
  assert.equal(await a.call('code/send', { code, email }), 'mail_failed');
  console.error = log;
  assert.deepEqual(said, []);
  assert.equal(await a.call('code/send', { code, email }), 'too_many');
  clock += 61 * 60_000;
  assert.equal(await a.call('code/send', { code, email }), 'old_code');
  const tables = await db.query("select table_name from information_schema.tables where table_schema = 'public'");
  let dump = '';
  for (const t of tables) dump += JSON.stringify(await db.query(`select * from ${t.table_name}`));
  for (const s of [email, code, code.replaceAll('-', ''), 'long password', a.ip, a.cookie.slice(4)]) assert.ok(!dump.includes(s), s);
});

test('without email keys the email field is hidden and nothing breaks', async () => {
  app = createApp({ db, secret: 'test', now: () => clock });
  const a = await join(), r = await a.call('code');
  assert.equal(r.mail, false);
  assert.equal(await a.call('code/send', { code: r.code, email: 'somebody@example.com' }), 'mail_failed');
  assert.equal((await a.call('code')).mail, false);
});

test('change of password needs the old one', async () => {
  const a = await join(), b = browser();
  await b.login(a.nick);
  assert.equal(await a.call('password', { old: 'wrong password', password: 'new password' }), 'wrong_password');
  assert.deepEqual(await a.call('password', { old: 'long password', password: 'new password' }), { ok: true });
  assert.equal(await b.call('sync'), 'login');
  assert.equal((await a.call('sync')).nick, a.nick);
});

test('other websites, other accounts and strange requests are refused', async () => {
  const a = await join();
  const base = { method: 'POST', path: 'sync', body: { as: a.nick }, cookie: a.cookie, ip: '1', type: 'application/json', host: 'x' };
  assert.equal((await app(base)).status, 200);
  assert.equal((await app({ ...base, origin: 'https://evil.example' })).status, 403);
  assert.equal((await app({ ...base, type: 'text/plain' })).status, 415);
  assert.equal((await app({ ...base, method: 'GET' })).status, 404);
  assert.equal((await app({ ...base, path: 'constructor' })).status, 404);
  assert.equal(await a.call('sync', { as: 'fluffy-cheerful-cucumber' }), 'other_account');
});

test('sync: best wins, finished levels add up once, latest game continues', async () => {
  const a = await join(), b = browser();
  await b.login(a.nick);
  const one = finish(clock - DAY), two = finish();
  const start = level => ({ level, score: level * 100, row: 3, bestRow: 5 });
  await a.call('sync', { finishes: [one], best: { buckwheat: { bestScore: 500, bestLevel: 2, bestRow: 9 } }, resumes: { buckwheat: { at: clock - 1000, start: start(3) } } });
  await a.call('sync', { finishes: [one] });
  const r = await b.call('sync', { finishes: [two], best: { buckwheat: { bestScore: 300, bestLevel: 4, bestRow: 1 } }, resumes: { buckwheat: { at: clock - 5000, start: start(1) } } });
  assert.deepEqual(r.days, ['2026-12-08', '2026-12-09']);
  assert.deepEqual(r.best.buckwheat, { bestScore: 500, bestLevel: 4, bestRow: 9 });
  assert.deepEqual(r.resumes.buckwheat, { at: clock - 1000, start: start(3) });
  assert.equal((await b.call('friends')).myWeek, 2);
  const later = await b.call('sync', { resumes: { buckwheat: { at: clock + 9 * DAY, start: start(1) } } });
  assert.equal(later.resumes.buckwheat.at, clock, 'a clock from the future is not believed');
  const bad = await b.call('sync', { finishes: [null, { id: 'x' }, finish(clock, { day: '2020-01-01' })], best: { 'x;drop': {} }, resumes: { buckwheat: null } });
  assert.deepEqual(bad.days, ['2026-12-08', '2026-12-09']);
});

test('settings: the last sent wins, a repeated sending changes nothing', async () => {
  const a = await join({ lang: 'en' }), b = browser();
  await b.login(a.nick);
  assert.equal((await b.call('sync')).prefs.lang, 'en');
  const first = { id: randomUUID(), value: { timer: true, days: 'evil' } };
  const r = await a.call('sync', { prefs: first });
  assert.equal(r.prefs.timer, true);
  assert.equal(r.prefs.days, 'row');
  await b.call('sync', { prefs: { id: randomUUID(), value: { timer: false } } });
  assert.equal((await a.call('sync', { prefs: first })).prefs.timer, false);
});

test('friends: ask, not now, ask again quietly, change of mind', async () => {
  const a = await join(), b = await join();
  assert.equal(await a.call('friends/ask', { nick: a.nick }), 'yourself');
  await a.call('friends/ask', { nick: b.nick });
  assert.equal((await b.call('friends')).asksIn[0].later, false);
  await b.call('friends/later', { nick: a.nick });
  const again = await a.call('friends/ask', { nick: b.nick });
  assert.equal(again.asksOut[0].later, true);
  await a.call('friends/cancel', { nick: b.nick });
  assert.equal((await b.call('friends')).asksIn[0].later, true);
  assert.equal(await a.call('friends/accept', { nick: b.nick }), 'old_ask');
  assert.equal((await b.call('friends/accept', { nick: a.nick })).friends[0].nick, a.nick);
  const list = await a.call('friends');
  assert.equal(list.friends[0].nick, b.nick);
  assert.deepEqual(list.asksOut, []);
  assert.deepEqual((await a.call('friends/remove', { nick: b.nick })).friends, []);
  assert.deepEqual((await b.call('friends')).friends, []);
});

test('invite link: several people, 7 days, works after "not now"', async () => {
  const [a, b, c, d] = [await join(), await join(), await join(), await join()];
  await b.call('friends/ask', { nick: a.nick });
  await a.call('friends/later', { nick: b.nick });
  const { token } = await a.call('invite/new');
  assert.equal(await a.call('invite/look', { token }), 'own_invite');
  assert.equal((await b.call('invite/look', { token })).nick, a.nick);
  for (const x of [b, c]) assert.equal((await x.call('invite/accept', { token })).friends[0].nick, a.nick);
  assert.deepEqual((await b.call('friends')).asksOut, []);
  clock += 7 * DAY + 1;
  assert.equal(await d.call('invite/accept', { token }), 'old_invite');
});

test('list: most levels this week first, hidden at the end, hidden things never leave the server', async () => {
  const hide = { show: { week: false, level: false, score: false, row: false, days: false, pair: false } };
  const [me, resting, busy, hidden] = await friends(undefined, { show: { days: true }, days: 'all' }, undefined, hide);
  assert.equal(weekStart(clock), Date.UTC(2026, 11, 7));
  await busy.call('sync', { finishes: [finish(), finish()] });
  await hidden.call('sync', { finishes: [finish(), finish(), finish()], best: { buckwheat: { bestScore: 9 } } });
  await resting.call('sync', { finishes: [finish(Date.UTC(2026, 11, 6, 23))] });
  const { friends: list } = await me.call('friends');
  assert.deepEqual(list.map(f => f.nick), [busy.nick, resting.nick, hidden.nick]);
  assert.deepEqual(list.map(f => f.week), [2, 0, undefined]);
  assert.deepEqual(list[1].days, { mode: 'all', n: 1 });
  assert.equal(list[0].days, undefined);
  assert.deepEqual(Object.keys(list[2]).sort(), ['nick', 'picture']);
});

test('pair: only friends, only one, agreed color and sign, seen only by friends of both', async () => {
  const [a, b, c] = await friends(undefined, undefined, undefined);
  const stranger = await join();
  const look = { color: 1, sign: 2 };
  assert.equal(await stranger.call('pair/ask', { nick: a.nick, ...look }), 'not_friends');
  await c.call('pair/ask', { nick: a.nick, ...look });
  await a.call('pair/ask', { nick: b.nick, ...look });
  const other = await b.call('pair/ask', { nick: a.nick, color: 3, sign: 4 });
  assert.equal(other.pairIn.length, 0);
  assert.equal(await a.call('pair/accept', { nick: b.nick, ...look }), 'old_ask');
  const mine = await a.call('pair/accept', { nick: b.nick, color: 3, sign: 4 });
  assert.deepEqual(mine.pair, { nick: b.nick, color: 3, sign: 4 });
  assert.equal(mine.pairIn[0].later, true, 'the open question of the third person gets "not now"');
  assert.equal(await a.call('pair/accept', { nick: c.nick, ...look }), 'have_pair');
  assert.equal(await a.call('pair/ask', { nick: c.nick, ...look }), 'have_pair');
  assert.equal((await c.call('friends')).friends.filter(f => f.pair?.color === 3).length, 2);
  await stranger.call('friends/ask', { nick: a.nick });
  await a.call('friends/accept', { nick: stranger.nick });
  assert.equal((await stranger.call('friends')).friends[0].pair, undefined, 'knows only one of them');
  await b.call('sync', { prefs: { id: randomUUID(), value: { show: { pair: false } } } });
  assert.equal((await c.call('friends')).friends.filter(f => f.pair).length, 0);
  assert.ok((await a.call('friends')).pair);
  await a.call('friends/remove', { nick: b.nick });
  assert.equal((await b.call('friends')).pair, null);
});

test('no pair color repeats in one list until colors run out', () => {
  assert.deepEqual(differentColors([{ color: 1 }, { color: 1 }, { color: 0 }]).map(p => p.color), [1, 0, 2]);
  const many = differentColors(Array.from({ length: 14 }, () => ({ color: 5 })));
  assert.equal(new Set(many.map(p => p.color)).size, 10);
});
