// Keeps a copy of the shared website on the phone, so it opens without internet. The newest version is used whenever there is a connection.
// FILES is filled in by web/build.sh. The recipes themselves are kept by the page, so /api/ is left alone.
const FILES = [/*files*/], CACHE = 'site-1';
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), key = e.request.mode === 'navigate' ? '/' : e.request, stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000);
    try { const r = await fetch(e.request.url, {signal: stop.signal, cache: 'no-cache'}); if (r.ok) c.put(key, r.clone()); return r; } catch (err) { const had = await c.match(key, {ignoreSearch: true}); if (had) return had; throw err; } finally { clearTimeout(t); }
  })());
});
