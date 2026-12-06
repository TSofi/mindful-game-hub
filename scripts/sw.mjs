// Builds the service worker: the list of files to keep offline, and a version made from their contents.
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
export const publicDir = join(root, 'public');

export function buildServiceWorker() {
  const files = readdirSync(publicDir, { recursive: true, withFileTypes: true })
    .filter(f => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.txt'))
    .map(f => join(f.parentPath ?? f.path, f.name).slice(publicDir.length + 1).replaceAll('\\', '/'))
    .sort();
  const template = readFileSync(join(root, 'scripts', 'sw.template.js'), 'utf8');
  const hash = createHash('sha256').update(template);
  for (const f of files) hash.update(f).update(readFileSync(join(publicDir, f)));
  const urls = ['/', ...files.filter(f => f !== 'index.html').map(f => '/' + f)];
  return `const VERSION = '${hash.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(urls, null, 2)};\n\n${template}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(join(publicDir, 'sw.js'), buildServiceWorker());
  console.log('public/sw.js is ready');
}
