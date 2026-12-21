// VerifyConstruct installed app: keeps the app and its (encrypted) files on the phone so it opens without signal.
const SHELL = 'vc-shell-v2', DATA = 'vc-data-v1', FILES = ['./', 'gps_station.js', 'field.js', 'pdfjs/pdf.min.mjs', 'pdfjs/pdf.worker.min.mjs', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => /^vc-shell-/.test(k) && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const fixed = /\/enc\/[0-9a-f]{20}\.bin$/.test(u.pathname);          // named by content: never changes
  if (fixed) { e.respondWith(caches.open(DATA).then(async c => (await c.match(e.request)) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))); return; }
  // everything else (the page, scripts, the file index): newest when there is signal, saved copy when there is not
  e.respondWith(caches.open(SHELL).then(async c => {
    const key = e.request.mode === 'navigate' ? './' : e.request;
    try { const r = await fetch(e.request, {cache: 'no-cache'}); if (r.ok) c.put(key, r.clone()); return r; }
    catch (err) { const m = await c.match(key, {ignoreSearch: true}); if (m) return m; throw err; }
  }));
});
