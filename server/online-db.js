import pg from 'pg';

export function onlineDb(url) {
  const pool = new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000, connectionTimeoutMillis: 10_000 });
  pool.on('error', () => {}); // a sleeping connection was closed by the database: the next query opens a new one
  const wrap = q => ({ query: async (text, params) => (await q.query(text, params)).rows });
  return {
    ...wrap(pool),
    async tx(fn) {
      const client = await pool.connect();
      let broken = false;
      try {
        await client.query('begin');
        const result = await fn(wrap(client));
        await client.query('commit');
        return result;
      } catch (e) {
        await client.query('rollback').catch(() => { broken = true; });
        throw e;
      } finally {
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}
