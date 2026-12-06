// Local server: npm run dev, then open http://localhost:4173
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { buildServiceWorker, publicDir } from './sw.mjs';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2',
};
const port = Number(process.env.PORT) || 4173;

createServer(async (req, res) => {
  const send = (code, type, body) => res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body);
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/sw.js') return send(200, TYPES['.js'], buildServiceWorker());
    const file = normalize(join(publicDir, path === '/' ? 'index.html' : path));
    if (!file.startsWith(publicDir + sep)) return send(403, 'text/plain', 'Forbidden');
    send(200, TYPES[extname(file)] || 'application/octet-stream', await readFile(file));
  } catch {
    send(404, 'text/plain', 'Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Mindful Game Hub: http://localhost:${port}`));
