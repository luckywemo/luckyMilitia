/* LuckyMilitia service worker — app-shell PWA caching.
   - /api/*          : network only (progress sync must never go stale)
   - /assets/models/, /assets/audio/ : NEVER intercepted — cloning hundred-MB
     GLB/audio streams through respondWith was crashing iOS Safari mid-load
   - /src/, index    : network-first, cache fallback (fresh code when online)
   - other /assets/, /vendor/ : cache-first (small immutable files)
   Bump CACHE on every deploy that changes cached paths. */
var CACHE = 'lm-v4';
var SHELL = ['/', '/index.html', '/src/game.js', '/src/style.css',
  '/vendor/three.min.js', '/vendor/gltf-loader.min.js',
  '/assets/logo.webp', '/manifest.webmanifest'];

self.addEventListener('install', function (e) {
  // per-item install — one missing path (e.g. /src/style.css, which the prod build
  // bundles into a hashed file) must not kill the whole service worker install
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(SHELL.map(function (u) { return c.add(u).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url;
  try { url = new URL(e.request.url); } catch (err) { return; }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.indexOf('/api/') === 0) return;
  // big binaries bypass the SW entirely — no clone, no cache write, no memory spike
  if (url.pathname.indexOf('/assets/models/') === 0 || url.pathname.indexOf('/assets/audio/') === 0) return;

  if (url.pathname === '/' || url.pathname === '/index.html' || url.pathname.indexOf('/src/') === 0) {
    e.respondWith(fetch(e.request).then(function (res) {
      if (res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
      return res;
    }).catch(function () { return caches.match(e.request).then(function (m) { return m || caches.match('/index.html'); }); }));
    return;
  }
  if (url.pathname.indexOf('/assets/') === 0 || url.pathname.indexOf('/vendor/') === 0 || url.pathname === '/manifest.webmanifest') {
    e.respondWith(caches.match(e.request).then(function (m) {
      return m || fetch(e.request).then(function (res) {
        if (res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, cp); }); }
        return res;
      });
    }));
  }
});
