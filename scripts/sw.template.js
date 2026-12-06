const CACHE = 'mgh-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('mgh-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Progress that could not be sent before the app was closed.
const stored = (mode, act) => new Promise((ok, no) => {
  const open = indexedDB.open('mgh', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('out');
  open.onerror = () => no(open.error);
  open.onsuccess = () => {
    const r = act(open.result.transaction('out', mode).objectStore('out'));
    r.onsuccess = () => { ok(r.result); open.result.close(); };
    r.onerror = () => no(r.error);
  };
});
async function sendProgress() {
  const body = await stored('readonly', s => s.get('sync'));
  if (!body) return;
  const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (r.status >= 500) throw new Error('later'); // the browser tries again
  await stored('readwrite', s => s.delete('sync'));
}
self.addEventListener('sync', e => { if (e.tag === 'progress') e.waitUntil(sendProgress()); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const key = e.request.mode === 'navigate' ? '/' : url.pathname;
  e.respondWith(caches.open(CACHE).then(c => c.match(key)).then(hit => hit || fetch(e.request)));
});
