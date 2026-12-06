// Makes the tables in the online database. Safe to run many times; runs by itself in every Vercel build.
import { readFile } from 'node:fs/promises';
import { onlineDb } from '../server/online-db.js';

if (!process.env.DATABASE_URL) console.log('No DATABASE_URL: tables skipped');
else {
  const db = onlineDb(process.env.DATABASE_URL);
  await db.query(await readFile(new URL('../server/schema.sql', import.meta.url), 'utf8'));
  await db.close();
  console.log('Tables are ready');
}
