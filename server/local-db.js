// The database for the local server and the tests.
// With DATABASE_URL: that PostgreSQL. Without it: PGlite, a real Postgres inside Node, kept in a folder.
import { readFile } from 'node:fs/promises';
import { onlineDb } from './online-db.js';

const schema = () => readFile(new URL('./schema.sql', import.meta.url), 'utf8');

export async function localDb(folder, url = process.env.DATABASE_URL) {
  if (url) {
    const db = onlineDb(url);
    await db.query(await schema());
    return db;
  }
  let PGlite;
  try {
    ({ PGlite } = await import('@electric-sql/pglite'));
  } catch {
    throw new Error('PGlite is not installed. Set DATABASE_URL to a PostgreSQL database instead (see "Run without internet" in README.md).');
  }
  const pg = new PGlite(folder);
  await pg.exec(await schema());
  const wrap = q => ({ query: async (text, params) => (await q.query(text, params)).rows });
  return { ...wrap(pg), tx: fn => pg.transaction(t => fn(wrap(t))), close: () => pg.close() };
}

/** Where the database is, for one line in the console. Never shows a password. */
export function whereDb(url = process.env.DATABASE_URL) {
  if (!url) return 'PGlite';
  try { return `PostgreSQL at ${new URL(url).hostname || 'a local socket'}`; } catch { return 'PostgreSQL'; }
}

/** True when the address is on this machine, so the tests may empty its tables. */
export function isLocalUrl(url) {
  try {
    const u = new URL(url), host = u.searchParams.get('host') || u.hostname;
    return !host || ['localhost', '127.0.0.1', '[::1]', '::1'].includes(host) || host.startsWith('/');
  } catch {
    return false;
  }
}
