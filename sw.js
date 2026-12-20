// Offline cache for the app shell. Bump VERSION after changing any file below.
const VERSION = 'g1-v1';
const SHELL = ['./', './index.html', './styles.css', './manifest.webmanifest',
  './js/app.js', './js/calc.js', './js/store.js', './js/model.js', './js/ui.js',
  './js/views/home.js', './js/views/week.js', './js/views/log.js', './js/views/pens.js', './js/views/charts.js', './js/views/more.js', './js/views/injection.js',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Network first so updates arrive; the cache is the offline fallback.
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined)))
  );
});
