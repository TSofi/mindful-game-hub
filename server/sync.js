// Progress of one account from many devices: best records win, finished levels are added, the latest unfinished game continues.
import { cleanPrefs } from '../public/js/prefs.js';

const DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GAME = /^[a-z]{1,30}$/;
const num = (v, max = 10_000_000) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const entries = o => (o && typeof o === 'object' && !Array.isArray(o) ? Object.entries(o).filter(([k]) => GAME.test(k)).slice(0, 50) : []);

/** The local day the browser names is believed only if it is close to the real time of the level. */
function dayOf(f, at) {
  const t = /^\d{4}-\d\d-\d\d$/.test(f.day) ? Date.parse(f.day) : NaN;
  return new Date(Math.abs(t + DAY / 2 - at) <= 1.2 * DAY ? t : at).toISOString().slice(0, 10);
}

export function syncAccount(db, me, body, now) {
  return db.tx(async q => {
    const [account] = await q.query('select prefs, prefs_ids from accounts where id = $1 for update', [me.id]);

    for (const f of Array.isArray(body.finishes) ? body.finishes.slice(0, 300) : []) {
      if (!f || !UUID.test(f.id) || !GAME.test(f.game) || !Number.isFinite(f.at)) continue;
      const at = Math.max(Date.UTC(2026, 0, 1), Math.min(now, f.at));
      await q.query('insert into finishes (account_id, id, game, level, day, at) values ($1, $2, $3, $4, $5, $6) on conflict do nothing',
        [me.id, f.id, f.game, num(f.level, 10_000), dayOf(f, at), new Date(at)]);
    }

    for (const [game, b] of entries(body.best)) {
      await q.query(
        `insert into progress as p (account_id, game, best_score, best_level, best_row) values ($1, $2, $3, $4, $5)
         on conflict (account_id, game) do update set best_score = greatest(p.best_score, excluded.best_score),
           best_level = greatest(p.best_level, excluded.best_level), best_row = greatest(p.best_row, excluded.best_row)`,
        [me.id, game, num(b?.bestScore), num(b?.bestLevel, 10_000), num(b?.bestRow)]);
    }

    for (const [game, r] of entries(body.resumes)) {
      if (!r?.start || !Number.isFinite(r.at) || r.at <= 0) continue;
      const start = { level: Math.max(1, num(r.start.level, 10_000)), score: num(r.start.score), row: num(r.start.row), bestRow: num(r.start.bestRow) };
      await q.query(
        `insert into progress as p (account_id, game, resume, resume_at) values ($1, $2, $3, $4)
         on conflict (account_id, game) do update set resume = excluded.resume, resume_at = excluded.resume_at where p.resume_at < excluded.resume_at`,
        [me.id, game, JSON.stringify(start), Math.min(now, r.at)]);
    }

    // Settings: the last ones that were sent win. A repeated sending of the same change is ignored.
    let prefs = cleanPrefs(account.prefs);
    const change = body.prefs;
    if (change && UUID.test(change.id) && !account.prefs_ids.includes(change.id)) {
      prefs = cleanPrefs(change.value, prefs);
      await q.query('update accounts set prefs = $1, prefs_ids = $2 where id = $3', [JSON.stringify(prefs), JSON.stringify([...account.prefs_ids, change.id].slice(-30)), me.id]);
    }

    const days = await q.query('select distinct day::text as day from finishes where account_id = $1 order by day', [me.id]);
    const rows = await q.query('select * from progress where account_id = $1', [me.id]);
    return {
      nick: me.nick, prefs, days: days.map(d => d.day),
      best: Object.fromEntries(rows.map(r => [r.game, { bestScore: r.best_score, bestLevel: r.best_level, bestRow: r.best_row }])),
      resumes: Object.fromEntries(rows.filter(r => r.resume).map(r => [r.game, { start: r.resume, at: r.resume_at }])),
    };
  });
}
