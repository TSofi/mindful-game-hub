// All server logic behind one function: handle(request) -> { status, body, cookie }.
// The same code runs on Vercel, in the local server and in the tests.
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { isNick, makeNick } from '../public/js/nicknames.js';
import { DEFAULT_PREFS, cleanPrefs } from '../public/js/prefs.js';
import { friendRoutes } from './friends.js';
import { syncAccount } from './sync.js';

const MINUTE = 60_000, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
export const LOGIN_DAYS = 122; // 4 months after the last visit
export const MIN_PASSWORD = 9;
const CODE_LETTERS = '23456789ABCDEFGHJKMNPQRSTVWXYZ';

export class Refusal extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
export const refuse = (code, status) => { throw new Refusal(code, status); };
export const sha = text => createHash('sha256').update(text).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');

const derive = promisify(scrypt);
const SCRYPT = { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
async function hashPassword(password) {
  const salt = randomBytes(16).toString('base64url');
  return `${salt}.${(await derive(password.normalize('NFKC'), salt, 32, SCRYPT)).toString('base64url')}`;
}
async function samePassword(password, stored) {
  const [salt, hash] = stored.split('.');
  return timingSafeEqual(await derive(String(password).normalize('NFKC'), salt, 32, SCRYPT), Buffer.from(hash, 'base64url'));
}
const NOBODY = `${'x'.repeat(22)}.${Buffer.alloc(32).toString('base64url')}`; // unknown nicknames take as long as real ones

const cleanCode = code => String(code ?? '').toUpperCase().replace(/[^0-9A-Z]/g, '');
const newCode = () => Array.from({ length: 4 }, () => Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')).join('-');

function checkPassword(p) {
  if (typeof p !== 'string' || [...p].length < MIN_PASSWORD) refuse('short_password');
  if (p.length > 200) refuse('long_password');
}

export function createApp({ db, sendMail = null, secret, secure = true, now = () => Date.now() }) {
  const sign = text => createHmac('sha256', secret).update(text).digest('base64url');
  const date = (ms = now()) => new Date(ms);

  /** Count one try. Keys are scrambled with the server secret, so no IP address is ever stored. */
  async function limit(name, max, window) {
    const [row] = await db.query(
      `insert into limits as l (key, n, until) values ($1, 1, $2)
       on conflict (key) do update set
         n = case when l.until <= $3 then 1 else l.n + 1 end,
         until = case when l.until <= $3 or l.n = $4 then $2 else l.until end
       returning n`, [sign(name), date(now() + window), date(), max]);
    if (row.n > max) refuse('too_many', 429);
  }
  const forget = name => db.query('delete from limits where key = $1', [sign(name)]);

  async function guardLogin(nick, ip) {
    await limit(`login-ip:${ip}`, 40, 15 * MINUTE);
    await limit(`login-nick:${nick}`, 40, 15 * MINUTE);
    await limit(`login:${nick}:${ip}`, 8, 15 * MINUTE);
  }
  const loginWorked = async (nick, ip) => { for (const k of [`login:${nick}:${ip}`, `login-nick:${nick}`]) await forget(k); };

  const cookieFor = (token, age = LOGIN_DAYS * 86400) => `mgh=${token}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${age}${secure ? '; Secure' : ''}`;

  async function logIn(q, account) {
    const token = newToken();
    await q.query('insert into sessions (hash, account_id, seen) values ($1, $2, $3)', [sha(token), account, date()]);
    await q.query('delete from sessions where seen < $1', [date(now() - LOGIN_DAYS * DAY)]);
    await q.query('delete from limits where until < $1', [date()]);
    await q.query('delete from invites where until < $1', [date()]);
    return cookieFor(token);
  }

  async function whoIs(req) {
    const token = /(?:^|;\s*)mgh=([\w-]{20,})/.exec(req.cookie || '')?.[1];
    if (!token) return null;
    const [row] = await db.query(
      'select a.id, a.nick, s.hash, s.seen from sessions s join accounts a on a.id = s.account_id where s.hash = $1 and s.seen > $2',
      [sha(token), date(now() - LOGIN_DAYS * DAY)]);
    if (!row) return null;
    if (now() - new Date(row.seen).getTime() > DAY) {
      await db.query('update sessions set seen = $1 where hash = $2', [date(), row.hash]);
      req.setCookie = cookieFor(token);
    }
    return { id: row.id, nick: row.nick, session: row.hash };
  }

  async function makeCode(q, id) {
    const code = newCode();
    await q.query('update accounts set code_hash = $1, code_mail_until = $2 where id = $3', [sha(cleanCode(code)), date(now() + 15 * MINUTE), id]);
    return code;
  }

  // ── Open to everybody ───────────────────────────────────────────
  const open = {
    async ping() { return { ok: true }; },

    /** A free random nickname. The ticket proves that the server offered it. */
    async nickname({ ip }) {
      await limit(`offer:${ip}`, 200, HOUR);
      for (let i = 0; i < 20; i++) {
        const nick = makeNick(randomInt);
        const [taken] = await db.query('select 1 from accounts where nick = $1', [nick]);
        const until = now() + 2 * HOUR;
        if (!taken) return { nick, ticket: `${until}.${sign(`nick:${nick}:${until}`)}` };
      }
      refuse('server', 500);
    },

    async register({ body, ip }, req) {
      const [until, proof] = String(body.ticket).split('.');
      if (!isNick(body.nick) || proof !== sign(`nick:${body.nick}:${until}`) || Number(until) < now()) refuse('old_nickname');
      checkPassword(body.password);
      await limit(`register:${ip}`, 10, HOUR);
      const pass = await hashPassword(body.password);
      const prefs = cleanPrefs(body.prefs, DEFAULT_PREFS);
      await db.tx(async q => {
        const [a] = await q.query('insert into accounts (nick, pass, prefs) values ($1, $2, $3) on conflict (nick) do nothing returning id', [body.nick, pass, JSON.stringify(prefs)]);
        if (!a) refuse('old_nickname');
        req.setCookie = await logIn(q, a.id);
      });
      return { nick: body.nick };
    },

    async login({ body, ip }, req) {
      if (!isNick(body.nick) || typeof body.password !== 'string' || body.password.length > 200) refuse('wrong_login', 403);
      await guardLogin(body.nick, ip);
      const [a] = await db.query('select id, pass from accounts where nick = $1', [body.nick]);
      const right = await samePassword(body.password, a?.pass ?? NOBODY);
      if (!a || !right) refuse('wrong_login', 403);
      await loginWorked(body.nick, ip);
      req.setCookie = await logIn(db, a.id);
      return { nick: body.nick };
    },

    /** Nickname + recovery code: set a new password. The code stays valid until a new one is made. */
    async recover({ body, ip }, req) {
      checkPassword(body.password);
      if (!isNick(body.nick)) refuse('wrong_code', 403);
      await guardLogin(body.nick, ip);
      const pass = await hashPassword(body.password);
      await db.tx(async q => {
        const [a] = await q.query('select id from accounts where nick = $1 and code_hash = $2 for update', [body.nick, sha(cleanCode(body.code))]);
        if (!a) refuse('wrong_code', 403);
        await q.query('update accounts set pass = $1 where id = $2', [pass, a.id]);
        await q.query('delete from sessions where account_id = $1', [a.id]);
        req.setCookie = await logIn(q, a.id);
      });
      await loginWorked(body.nick, ip);
      return { nick: body.nick };
    },

    async logout({ cookie }, req) {
      const me = await whoIs({ cookie });
      if (me) await db.query('delete from sessions where hash = $1', [me.session]);
      req.setCookie = cookieFor('', 0);
      return { ok: true };
    },
  };

  // ── Only for a logged-in person ─────────────────────────────────
  const own = {
    sync: ({ me, body }) => syncAccount(db, me, body, now()),

    async code({ me }) {
      await limit(`code:${me.id}`, 20, HOUR);
      return { code: await makeCode(db, me.id), mail: !!sendMail };
    },

    /** Send the code that was just made. The address is used here once and is never stored or logged. */
    async 'code/send'({ me, body, ip }) {
      if (!sendMail) refuse('mail_failed', 503);
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]{2,}$/.test(email)) refuse('bad_email');
      const code = cleanCode(body.code);
      const [a] = await db.query('select 1 from accounts where id = $1 and code_hash = $2 and code_mail_until > $3', [me.id, sha(code), date()]);
      if (!a) refuse('old_code');
      await limit(`mail:${me.id}`, 3, HOUR);
      await limit(`mail-ip:${ip}`, 3, HOUR);
      const pretty = code.match(/.{4}/g).join('-');
      const label = body.lang === 'en' ? 'Your recovery code' : 'Твій код відновлення';
      try {
        await sendMail({ to: email, subject: 'Mindful Game Hub', text: `${label}: ${pretty}\n\nMindful Game Hub` });
      } catch {
        refuse('mail_failed', 502); // the error itself may contain the address, so it is dropped
      }
      return { ok: true };
    },

    async password({ me, body, ip }) {
      checkPassword(body.password);
      await guardLogin(me.nick, ip);
      const [a] = await db.query('select pass from accounts where id = $1', [me.id]);
      if (!(await samePassword(String(body.old ?? '').slice(0, 200), a.pass))) refuse('wrong_password', 403);
      await loginWorked(me.nick, ip);
      const pass = await hashPassword(body.password);
      await db.tx(async q => {
        await q.query('update accounts set pass = $1 where id = $2', [pass, me.id]);
        await q.query('delete from sessions where account_id = $1 and hash <> $2', [me.id, me.session]);
      });
      return { ok: true };
    },

    ...friendRoutes({ db, limit, now }),
  };

  return async function handle(request) {
    const req = { ...request, body: request.body ?? {}, setCookie: null };
    try {
      if (req.path === 'ping') return { status: 200, body: { ok: true } };
      if (req.method !== 'POST') refuse('not_found', 404);
      // Other websites cannot send JSON here with the person's cookie.
      if (!/^application\/json/i.test(req.type || '')) refuse('bad_request', 415);
      if (req.origin && new URL(req.origin).host !== req.host) refuse('bad_request', 403);
      if (typeof req.body !== 'object' || Array.isArray(req.body)) refuse('bad_request');
      let body;
      if (Object.hasOwn(open, req.path)) body = await open[req.path](req, req);
      else if (Object.hasOwn(own, req.path)) {
        req.me = await whoIs(req);
        if (!req.me) refuse('login', 401);
        // Another tab may have logged in as somebody else: never mix two people.
        if (req.body.as !== req.me.nick) refuse('other_account', 409);
        body = await own[req.path](req, req);
      } else refuse('not_found', 404);
      return { status: 200, body, cookie: req.setCookie };
    } catch (e) {
      if (e instanceof Refusal) return { status: e.status, body: { error: e.code }, cookie: req.setCookie };
      console.error('Server error in', String(req.path).slice(0, 40), e.code || e.name); // never the request itself
      return { status: 500, body: { error: 'server' } };
    }
  };
}
