// Friends, invite links and pairs. Every action answers with the whole fresh list.
import { isNick } from '../public/js/nicknames.js';
import { COLORS, SIGNS, cleanPrefs } from '../public/js/prefs.js';
import { newToken, refuse, sha } from './app.js';

const DAY = 86_400_000;
const INVITE_DAYS = 7;
const MAX_FRIENDS = 200;

/** A new week starts on Monday, UTC. */
export function weekStart(now) {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
}

/** Days in a row as other people see them; one spare day because time zones differ. */
function daysInRow(days, now) {
  const set = new Set(days);
  const key = ms => new Date(ms).toISOString().slice(0, 10);
  let t = now + DAY;
  for (let i = 0; i < 3 && !set.has(key(t)); i++) t -= DAY;
  let n = 0;
  for (; set.has(key(t)); t -= DAY) n++;
  return n;
}

/** No color repeats in one list, as long as there are enough colors. */
export function differentColors(pairs) {
  const used = new Set();
  return pairs.map(p => {
    let color = p.color;
    if (used.has(color)) {
      const free = COLORS.findIndex((_, i) => !used.has(i));
      if (free >= 0) color = free;
    }
    used.add(color);
    return { ...p, color };
  });
}

export function friendRoutes({ db, limit, now }) {
  const nickOf = async (q, nick) => (isNick(nick) ? (await q.query('select id from accounts where nick = $1', [nick]))[0]?.id : null) ?? null;
  // Always lock people in the same order, so two actions at the same moment wait for each other.
  const lock = (q, ...ids) => q.query('select id from accounts where id = any($1::int[]) order by id for update', [ids]);
  const areFriends = async (q, a, b) => (await q.query('select 1 from friends where account_id = $1 and friend_id = $2', [a, b])).length > 0;

  async function list(me) {
    const id = me.id;
    const people = await db.query('select a.id, a.nick, a.prefs from friends f join accounts a on a.id = f.friend_id where f.account_id = $1', [id]);
    const ids = people.map(p => p.id);
    const weeks = await db.query('select account_id, count(*)::int as n from finishes where account_id = any($1::int[]) and at >= $2 group by account_id', [[id, ...ids], new Date(weekStart(now()))]);
    const bests = await db.query('select account_id, max(best_score) as score, max(best_level) as level, max(best_row) as row from progress where account_id = any($1::int[]) group by account_id', [ids]);
    const prefs = new Map(people.map(p => [p.id, cleanPrefs(p.prefs)]));
    const counted = ids.filter(i => prefs.get(i).show.days && prefs.get(i).days !== 'off');
    const days = counted.length ? await db.query('select distinct account_id, day::text as day from finishes where account_id = any($1::int[])', [counted]) : [];

    // My own pair first, then pairs where I know both people and both want to show it.
    const rows = await db.query('select * from pairs where account_id = any($1::int[]) order by account_id', [[id, ...ids]]);
    const mine = rows.find(r => r.account_id === id);
    const seen = rows.filter(r => r.account_id !== id && r.partner_id !== id && r.account_id < r.partner_id
      && prefs.get(r.account_id)?.show.pair && prefs.get(r.partner_id)?.show.pair);
    const marks = new Map();
    for (const p of differentColors([...(mine ? [mine] : []), ...seen])) {
      marks.set(p.account_id, { color: p.color, sign: p.sign });
      marks.set(p.partner_id, { color: p.color, sign: p.sign });
    }

    const friends = people.map(p => {
      const { show, picture, days: mode } = prefs.get(p.id), best = bests.find(b => b.account_id === p.id);
      const f = { nick: p.nick, picture };
      if (show.week) f.week = weeks.find(w => w.account_id === p.id)?.n ?? 0;
      if (show.level) f.level = best?.level ?? 0;
      if (show.score) f.score = best?.score ?? 0;
      if (show.row) f.row = best?.row ?? 0;
      if (counted.includes(p.id)) {
        const own = days.filter(d => d.account_id === p.id).map(d => d.day);
        f.days = { mode, n: mode === 'row' ? daysInRow(own, now()) : own.length };
      }
      if (marks.has(p.id)) f.pair = marks.get(p.id);
      return f;
    }).sort((a, b) => (b.week ?? -1) - (a.week ?? -1) || a.nick.localeCompare(b.nick));

    const ask = r => ({ nick: r.nick, picture: cleanPrefs(r.prefs).picture, later: r.later, ...(r.color === undefined ? {} : { color: r.color, sign: r.sign }) });
    const waiting = (table, own, other) => db.query(`select a.nick, a.prefs, t.* from ${table} t join accounts a on a.id = t.${other} where t.${own} = $1 order by a.nick`, [id]);
    return {
      friends,
      myWeek: weeks.find(w => w.account_id === id)?.n ?? 0,
      pair: mine ? { nick: people.find(p => p.id === mine.partner_id)?.nick, color: mine.color, sign: mine.sign } : null,
      asksIn: (await waiting('asks', 'to_id', 'from_id')).map(ask),
      asksOut: (await waiting('asks', 'from_id', 'to_id')).map(ask),
      pairIn: (await waiting('pair_asks', 'to_id', 'from_id')).map(ask),
      pairOut: (await waiting('pair_asks', 'from_id', 'to_id')).map(ask),
    };
  }

  async function befriend(q, a, b) {
    for (const x of [a, b]) {
      const [{ n }] = await q.query('select count(*)::int as n from friends where account_id = $1', [x]);
      if (n >= MAX_FRIENDS) refuse('many_friends');
    }
    await q.query('insert into friends (account_id, friend_id) values ($1, $2), ($2, $1) on conflict do nothing', [a, b]);
    await q.query('delete from asks where (from_id = $1 and to_id = $2) or (from_id = $2 and to_id = $1)', [a, b]);
  }

  /** An action with another person, in one transaction with both locked. */
  const withPerson = action => async ({ me, body }) => {
    await db.tx(async q => {
      const other = await nickOf(q, body.nick);
      if (!other) refuse('no_person', 404);
      if (other === me.id) refuse('yourself');
      await lock(q, me.id, other);
      await action(q, me.id, other, body);
    });
    return list(me);
  };

  async function inviter(q, token) {
    const [i] = await q.query('select a.id, a.nick, a.prefs from invites i join accounts a on a.id = i.account_id where i.hash = $1 and i.until > $2', [sha(String(token)), new Date(now())]);
    return i ?? refuse('old_invite', 404);
  }

  const askFriend = withPerson(async (q, me, other) => {
    if (await areFriends(q, me, other)) refuse('already_friends');
    // They asked me before, even if I said "not now": now we both want it.
    const [theirs] = await q.query('select 1 from asks where from_id = $1 and to_id = $2', [other, me]);
    if (theirs) return befriend(q, me, other);
    // Asking again after "not now" changes nothing for the other person.
    await q.query('insert into asks (from_id, to_id) values ($1, $2) on conflict do nothing', [me, other]);
  });

  const endPair = (q, a, b) => q.query('delete from pairs where (account_id = $1 and partner_id = $2) or (account_id = $2 and partner_id = $1)', [a, b]);
  const dropPairAsks = (q, a, b) => q.query('delete from pair_asks where (from_id = $1 and to_id = $2) or (from_id = $2 and to_id = $1)', [a, b]);
  const partnerOf = async (q, id) => (await q.query('select partner_id from pairs where account_id = $1', [id]))[0]?.partner_id ?? null;

  async function makePair(q, a, b, color, sign) {
    for (const [x, y] of [[a, b], [b, a]]) {
      const partner = await partnerOf(q, x);
      if (partner && partner !== y) refuse(x === a ? 'have_pair' : 'they_have_pair');
    }
    await endPair(q, a, b);
    await q.query('insert into pairs (account_id, partner_id, color, sign) values ($1, $2, $3, $4), ($2, $1, $3, $4)', [a, b, color, sign]);
    await dropPairAsks(q, a, b);
    await q.query('update pair_asks set later = true where from_id = any($1::int[]) or to_id = any($1::int[])', [[a, b]]);
  }

  return {
    friends: ({ me }) => list(me),

    async 'friends/ask'(req) {
      await limit(`ask:${req.me.id}`, 30, DAY / 24);
      return askFriend(req);
    },
    'friends/accept': withPerson(async (q, me, other) => {
      const [ask] = await q.query('select 1 from asks where from_id = $1 and to_id = $2', [other, me]);
      if (!ask) refuse('old_ask');
      await befriend(q, me, other);
    }),
    'friends/later': withPerson((q, me, other) => q.query('update asks set later = true where from_id = $1 and to_id = $2', [other, me])),
    /** Take back a question that has no answer yet. */
    'friends/cancel': withPerson((q, me, other) => q.query('delete from asks where from_id = $1 and to_id = $2 and not later', [me, other])),
    'friends/remove': withPerson(async (q, me, other) => {
      await q.query('delete from friends where (account_id = $1 and friend_id = $2) or (account_id = $2 and friend_id = $1)', [me, other]);
      await endPair(q, me, other);
      await dropPairAsks(q, me, other);
    }),

    async 'invite/new'({ me }) {
      await limit(`invite:${me.id}`, 20, DAY);
      const token = newToken();
      await db.query('insert into invites (hash, account_id, until) values ($1, $2, $3)', [sha(token), me.id, new Date(now() + INVITE_DAYS * DAY)]);
      return { token };
    },
    async 'invite/look'({ me, body }) {
      const i = await inviter(db, body.token);
      if (i.id === me.id) refuse('own_invite');
      return { nick: i.nick, picture: cleanPrefs(i.prefs).picture, already: await areFriends(db, me.id, i.id) };
    },
    async 'invite/accept'({ me, body }) {
      await db.tx(async q => {
        const i = await inviter(q, body.token);
        if (i.id === me.id) refuse('own_invite');
        await lock(q, me.id, i.id);
        if (!(await areFriends(q, me.id, i.id))) await befriend(q, me.id, i.id);
      });
      return list(me);
    },

    /** Ask to be a pair, answer with another color or sign, or suggest a change in a pair that exists. */
    'pair/ask': withPerson(async (q, me, other, { color, sign }) => {
      if (!Number.isInteger(color) || !COLORS[color] || !Number.isInteger(sign) || !SIGNS[sign]) refuse('bad_request');
      if (!(await areFriends(q, me, other))) refuse('not_friends');
      const partner = await partnerOf(q, me);
      if (partner && partner !== other) refuse('have_pair');
      const [theirs] = await q.query('select color, sign from pair_asks where from_id = $1 and to_id = $2', [other, me]);
      if (theirs && theirs.color === color && theirs.sign === sign) return makePair(q, me, other, color, sign);
      if (theirs) await dropPairAsks(q, me, other);
      await q.query('insert into pair_asks (from_id, to_id, color, sign) values ($1, $2, $3, $4) on conflict (from_id, to_id) do update set color = excluded.color, sign = excluded.sign', [me, other, color, sign]);
    }),
    'pair/accept': withPerson(async (q, me, other, { color, sign }) => {
      // Accept exactly what was on the screen, not something changed a second ago.
      const [ask] = await q.query('select 1 from pair_asks where from_id = $1 and to_id = $2 and color = $3 and sign = $4', [other, me, Number(color) | 0, Number(sign) | 0]);
      if (!ask || !(await areFriends(q, me, other))) refuse('old_ask');
      await makePair(q, me, other, color, sign);
    }),
    'pair/later': withPerson((q, me, other) => q.query('update pair_asks set later = true where from_id = $1 and to_id = $2', [other, me])),
    'pair/cancel': withPerson((q, me, other) => q.query('delete from pair_asks where from_id = $1 and to_id = $2 and not later', [me, other])),
    'pair/end': withPerson(async (q, me, other) => { await endPair(q, me, other); await dropPairAsks(q, me, other); }),
  };
}
