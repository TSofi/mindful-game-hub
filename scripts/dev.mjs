// Local server: npm run dev, then open http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server/app.js';
import { answer } from '../server/http.js';
import { mailFrom } from '../server/mail.js';
import { localDb, whereDb } from '../server/local-db.js';
import { buildServiceWorker, publicDir } from './sw.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2',
};
const port = Number(process.argv[2] || process.env.PORT) || 4173;
const data = fileURLToPath(new URL(port === 4173 ? '../.data/' : `../.data-${port}/`, import.meta.url));
mkdirSync(data, { recursive: true });
// The database: DATABASE_URL if it is set, else PGlite in .data/. Emails are really sent only when .env has an email key.
const env = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(env)) process.loadEnvFile(env);
const app = createApp({
  db: await localDb(join(data, 'db')), secret: 'local', secure: false,
  sendMail: mailFrom(process.env),
});

createServer(async (req, res) => {
  const send = (code, type, body) => res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; base-uri 'none'" }).end(body);
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.startsWith('/api/')) return await answer(app, req, res, req.socket.remoteAddress);
    if (path === '/sw.js') return send(200, TYPES['.js'], buildServiceWorker());
    const file = normalize(join(publicDir, path === '/' ? 'index.html' : path));
    if (!file.startsWith(publicDir + sep)) return send(403, 'text/plain', 'Forbidden');
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch {
    send(404, 'text/plain', 'Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Mindful Game Hub: http://localhost:${port} (database: ${whereDb()}, email: ${mailFrom(process.env) ? 'on' : 'off'})`));
