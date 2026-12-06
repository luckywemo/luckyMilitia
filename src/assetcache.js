/* LuckyMilitia persistent asset cache.
   /assets/models/* and /assets/audio/* are fetched once, stored as Blobs in
   IndexedDB, and served from there on every later visit — download-once
   behaviour on iOS/Android/desktop without the service worker touching the
   stream (SW caching of these big binaries was crashing iOS Safari).

   Store writes go through a one-at-a-time queue so at most one cloned blob
   lives in memory at a time. Bump ASSET_V to wipe and re-cache everything.
   Any IndexedDB failure degrades silently to normal network loading. */
(function () {
  'use strict';
  var ASSET_V = 2, DB_NAME = 'lm-assets', STORE = 'files';
  var MATCH = /^\/assets\/(models|audio)\//;
  var MIME = {
    '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.json': 'application/json'
  };

  var db = null, opening = null, broken = false;
  var putQ = [], putRunning = false;

  function runPut() {
    if (putRunning) return; putRunning = true;
    (function step() {
      var fn = putQ.shift();
      if (!fn) { putRunning = false; return; }
      Promise.resolve(fn()).catch(function () {}).then(step);
    })();
  }

  function open() {
    if (db) return Promise.resolve(db);
    if (opening) return opening;
    if (broken) return Promise.resolve(null);
    opening = new Promise(function (res) {
      try {
        var rq = indexedDB.open(DB_NAME, 1);
        rq.onupgradeneeded = function () {
          try { rq.result.createObjectStore(STORE); } catch (e) {}
        };
        rq.onsuccess = function () {
          db = rq.result;
          db.onversionchange = function () { try { db.close(); } catch (e) {} db = null; opening = null; };
          try {
            var st = db.transaction(STORE, 'readwrite').objectStore(STORE);
            var g = st.get('__v');
            g.onsuccess = function () {
              if (g.result !== ASSET_V) {
                try { st.clear(); st.put(ASSET_V, '__v'); } catch (e) {}
              }
            };
          } catch (e) {}
          res(db);
        };
        rq.onerror = function () { broken = true; res(null); };
        rq.onblocked = function () { res(db || null); };
      } catch (e) { broken = true; res(null); }
    });
    return opening;
  }

  function get(path) {
    return open().then(function (d) {
      if (!d) return null;
      return new Promise(function (res) {
        try {
          var r = d.transaction(STORE, 'readonly').objectStore(STORE).get(path);
          r.onsuccess = function () { res(r.result && r.result.blob ? r.result.blob : null); };
          r.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  }

  function put(path, blob) {
    // queue holds every fetched blob until its write lands — if downloads outrun
    // IndexedDB, blobs pile up in RAM and iOS jetsam-kills the tab. This is only
    // a cache warm: when the queue backs up, drop the warm rather than the page.
    if (putQ.length >= 6) return;
    putQ.push(function () {
      return open().then(function (d) {
        if (!d) return;
        try { d.transaction(STORE, 'readwrite').objectStore(STORE).put({ blob: blob, t: Date.now() }, path); } catch (e) {}
      });
    });
    runPut();
  }

  function pathOf(url) {
    try { return new URL(url, location.href).pathname; } catch (e) { return ''; }
  }
  function typeOf(path) {
    var ext = path.slice(path.lastIndexOf('.'));
    return MIME[ext] || 'application/octet-stream';
  }

  // durable-storage ask — best-effort, ignore refusal
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) {}

  // ---- fetch patch: page-level interception for every matching asset ----
  var live = {}; // path -> Promise<Blob|null> for in-flight downloads (dedup)
  function mkResp(b, path) { return new Response(b, { status: 200, headers: { 'content-type': typeOf(path), 'content-length': String(b.size) } }); }
  var realFetch = window.fetch;
  if (realFetch) {
    window.fetch = function (input, init) {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var method = (init && init.method) || (typeof input === 'object' && input && input.method) || 'GET';
      var path = pathOf(url);
      if (method !== 'GET' || !MATCH.test(path)) return realFetch.apply(this, arguments);
      // respect range requests (media seeking) and no-store/devtools bypass
      var hdrs = (init && init.headers) || (typeof input === 'object' && input && input.headers) || null;
      var cache = (init && init.cache) || (typeof input === 'object' && input && input.cache) || '';
      if (cache === 'no-store' || cache === 'reload') return realFetch.apply(this, arguments);
      if (hdrs) { try { var rg = (typeof hdrs.get === 'function' ? hdrs.get('range') : hdrs.range || hdrs.Range); if (rg) return realFetch.apply(this, arguments); } catch (e) {} }
      var self = this, args = arguments;
      return get(path).then(function (b) {
        if (b) return mkResp(b, path);
        if (!live[path]) {
          live[path] = realFetch.apply(self, args).then(function (res) {
            if (!(res && res.ok && res.status !== 206)) return null;
            return res.clone().blob();
          }).catch(function () { return null; }).then(function (bl) {
            if (bl) put(path, bl);
            setTimeout(function () { delete live[path]; }, 0);
            return bl;
          });
        }
        return live[path].then(function (bl) { return bl ? mkResp(bl, path) : realFetch.apply(self, args); });
      }).catch(function () { return realFetch.apply(self, args); });
    };
  }

  // ---- blob-URL resolver for media elements (Audio() bypasses window.fetch) ----
  // touch devices get the plain path: blob: media URLs are flaky on iOS Safari and
  // the created URLs are never revoked — audio still plays direct from network
  var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  window.__IDB = {
    url: function (src) {
      var path = pathOf(src);
      if (!MATCH.test(path)) return Promise.resolve(src);
      if (IS_TOUCH) {
        try {
          realFetch(src).then(function (res) {
            if (res && res.ok) res.blob().then(function (bl) { put(path, bl); }).catch(function () {});
          }).catch(function () {});
        } catch (e) {}
        return Promise.resolve(src);
      }
      return get(path).then(function (b) {
        if (b) return URL.createObjectURL(b);
        // not cached — kick off a background fetch+store for next time, return original now
        try {
          realFetch(src).then(function (res) {
            if (res && res.ok) res.blob().then(function (bl) { put(path, bl); }).catch(function () {});
          }).catch(function () {});
        } catch (e) {}
        return src;
      }).catch(function () { return src; });
    },
    has: function (src) { return get(pathOf(src)).then(function (b) { return !!b; }); },
    clear: function () {
      return open().then(function (d) {
        if (!d) return;
        try { d.transaction(STORE, 'readwrite').objectStore(STORE).clear(); } catch (e) {}
      });
    }
  };
})();
