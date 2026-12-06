// Real Postgres inside Node (PGlite), for tests and the local server. Not used online.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

export async function localDb(folder) {
  const pg = new PGlite(folder);
  await pg.exec(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
  const wrap = q => ({ query: async (text, params) => (await q.query(text, params)).rows });
  return { ...wrap(pg), tx: fn => pg.transaction(t => fn(wrap(t))), close: () => pg.close() };
}
