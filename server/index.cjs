// LuckyMilitia server — zero-dependency Node backend scaffold.
//
//   node server/index.cjs        -> serves the game + API on http://localhost:8787
//
// Endpoints
//   GET  /api/health              -> { ok, uptime }
//   GET  /api/config              -> { xOAuth } — tells the client if real X login is live
//   POST /api/auth/session        -> upsert account { id, name, provider, guest, prev } -> { token, id, migrated }
//   GET  /api/progress            -> Bearer auth -> { save, updated } | { save: null }
//   PUT  /api/progress            -> Bearer auth, body = save JSON -> { ok, updated }
//   GET  /api/auth/x/start        -> 302 to x.com OAuth (needs X_CLIENT_ID/SECRET in .env)
//   GET  /api/auth/x/callback     -> OAuth redirect target -> 302 back to /#xt=..&xh=..
//
// Storage is server/db.cjs — flat JSON files today, real DB via the same interface later.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// a game relay should stay up and log, never die silently — Render restarts
// the whole service (every room + every socket) on any uncaught throw
process.on('uncaughtException', e => console.error('[fatal-caught]', e && e.stack || e));
process.on('unhandledRejection', e => console.error('[unhandled]', e && e.stack || e));

/* ---------- .env loader (no deps) ---------- */
const ENV = {};
try {
  fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split('\n').forEach(line => {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m) ENV[m[1]] = m[2].replace(/^["']|["']$/g, '');
  });
} catch (e) {}
const cfg = k => process.env[k] || ENV[k] || '';
const PORT = +(cfg('PORT') || 8787);
const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.resolve(ROOT, cfg('DATA_DIR') || './data');
const X_CLIENT_ID = cfg('X_CLIENT_ID'), X_CLIENT_SECRET = cfg('X_CLIENT_SECRET');
const PUBLIC_URL = cfg('PUBLIC_URL') || `http://localhost:${PORT}`;
const X_CALLBACK = cfg('X_CALLBACK') || `${PUBLIC_URL}/api/auth/x/callback`;
const CORS_ORIGIN = cfg('CORS_ORIGIN') || '*';
const TOKEN_TTL = +(cfg('TOKEN_TTL_DAYS') || 0) * 864e5;
const REDIS_URL = cfg('REDIS_URL');

/* ---------- storage layer (server/db.cjs — Redis when REDIS_URL set, else JSON files) ---------- */
const db = require('./db.cjs')(DATA_DIR, REDIS_URL);
async function auth(req) {
  const m = (req.headers.authorization || '').match(/^Bearer\s+(\w+)$/i);
  if (!m) return null;
  const t = await db.getToken(m[1]);
  if (!t || (TOKEN_TTL && Date.now() - t.created > TOKEN_TTL)) return null;
  return t;
}

/* ---------- helpers ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.cjs': 'text/plain', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.ico': 'image/x-icon', '.mp4': 'video/mp4', '.webm': 'video/webm' };
function send(res, code, body, headers) {
  const data = typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(code, Object.assign({ 'content-type': typeof body === 'object' && !Buffer.isBuffer(body) ? 'application/json' : 'text/plain', 'access-control-allow-origin': CORS_ORIGIN }, headers || {}));
  res.end(data);
}
function readBody(req) {
  return new Promise(res => {
    let d = '', n = 0;
    req.on('data', c => { n += c.length; if (n > 512 * 1024) { req.destroy(); res({}); } else d += c; }); // cap bodies — unbounded reads are a memory/store DoS
    req.on('end', () => { try { res(JSON.parse(d || '{}')); } catch (e) { res({}); } });
    req.on('error', () => res({}));
  });
}
const b64u = b => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const pkceStore = new Map(); // state -> { verifier, t } (in-memory is fine for the scaffold)

/* ---------- router ---------- */
const routes = [];
const route = (m, p, fn) => routes.push({ m, re: new RegExp('^' + p + '$'), fn });

route('GET', '/api/health', (req, res) => send(res, 200, { ok: true, uptime: process.uptime() }));
route('GET', '/api/config', (req, res) => send(res, 200, { xOAuth: !!(X_CLIENT_ID && X_CLIENT_SECRET) }));

route('POST', '/api/auth/session', async (req, res) => {
  const b = await readBody(req), id = String(b.id || '').slice(0, 80), prev = String(b.prev || '').slice(0, 80);
  if (!id) return send(res, 400, { error: 'id required' });
  if (!/^[\w:.-]+$/.test(id) || /__proto__|constructor|prototype/i.test(id)) return send(res, 400, { error: 'bad id' });
  if (id.startsWith('x:') || prev.startsWith('x:')) return send(res, 403, { error: 'x accounts are issued by OAuth only' }); // self-minted x: tokens = account takeover
  let migrated = false;
  if (prev && prev !== id && /^[\w:.-]+$/.test(prev)) migrated = await db.migratePlayer(prev, id); // guest -> X link carries progress over
  send(res, 200, { token: await db.issueToken(id, String(b.name || id).slice(0, 80)), id, migrated });
});

route('GET', '/api/progress', async (req, res) => {
  const a = await auth(req); if (!a) return send(res, 401, { error: 'unauthorized' });
  const p = await db.getPlayer(a.id);
  send(res, 200, p ? { save: p.save, updated: p.updated } : { save: null });
});

route('PUT', '/api/progress', async (req, res) => {
  const a = await auth(req); if (!a) return send(res, 401, { error: 'unauthorized' });
  const save = await readBody(req), updated = Date.now();
  await db.putPlayer(a.id, { save, updated });
  send(res, 200, { ok: true, updated });
});

// Local leaderboard — real synced players only, ranked by career XP. No fabricated rows.
route('GET', '/api/leaderboard', async (req, res) => {
  const all = (await db.listPlayers && await db.listPlayers()) || {};
  const rows = Object.keys(all).map(id => {
    const p = all[id] || {}, s = p.save || {}, c = s.career || {};
    return {
      id, name: (s.acct && s.acct.name) || id.replace(/^[gx]:/, ''),
      xp: c.xp | 0, kills: c.kills | 0, wins: c.wins | 0, matches: c.matches | 0,
      updated: p.updated || 0,
    };
  }).filter(r => r.xp > 0 || r.matches > 0)
    .sort((a, b) => b.xp - a.xp || b.kills - a.kills).slice(0, 50);
  send(res, 200, { rows, updated: Date.now() });
});

let mpWss = null; // set below when the ws relay mounts — the stats route reads it lazily
// presence snapshot — who's actually online before you hit QUICKMATCH
route('GET', '/api/mpstats', (req, res) => {
  send(res, 200, (mpWss && mpWss.mpStats) ? mpWss.mpStats() : { online: 0, rooms: [] });
});

/* ----- X OAuth 2.0 (PKCE) — active when X_CLIENT_ID/SECRET are set ----- */
route('GET', '/api/auth/x/start', (req, res) => {
  if (!(X_CLIENT_ID && X_CLIENT_SECRET))
    return send(res, 501, { error: 'X OAuth not configured', need: ['X_CLIENT_ID', 'X_CLIENT_SECRET', 'X_CALLBACK'] });
  const verifier = b64u(crypto.randomBytes(32));
  const state = b64u(crypto.randomBytes(16));
  const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
  pkceStore.forEach((v, k) => { if (Date.now() - v.t > 10 * 60 * 1000) pkceStore.delete(k); }); // abandoned flows leak forever otherwise
  pkceStore.set(state, { verifier, t: Date.now() });
  const url = 'https://twitter.com/i/oauth2/authorize?' + new URLSearchParams({
    response_type: 'code', client_id: X_CLIENT_ID, redirect_uri: X_CALLBACK,
    scope: 'users.read offline.access', state, code_challenge: challenge, code_challenge_method: 'S256'
  });
  send(res, 302, '', { location: url });
});

route('GET', '/api/auth/x/callback', async (req, res, u) => {
  const code = u.searchParams.get('code'), state = u.searchParams.get('state');
  const st = pkceStore.get(state); pkceStore.delete(state);
  if (!code || !st || Date.now() - st.t > 10 * 60 * 1000) return send(res, 400, { error: 'bad oauth state' });
  try {
    const tr = await fetch('https://api.twitter.com/2/oauth2/token', {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        authorization: 'Basic ' + Buffer.from(X_CLIENT_ID + ':' + X_CLIENT_SECRET).toString('base64')
      },
      body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: X_CALLBACK, code_verifier: st.verifier, client_id: X_CLIENT_ID })
    }).then(r => r.json());
    if (!tr.access_token) return send(res, 502, { error: 'token exchange failed', detail: tr });
    const me = await fetch('https://api.twitter.com/2/users/me', { headers: { authorization: 'Bearer ' + tr.access_token } }).then(r => r.json());
    const handle = (me.data && me.data.username) || 'xuser';
    const token = await db.issueToken('x:' + handle, handle);
    send(res, 302, '', { location: '/#xt=' + token + '&xh=' + encodeURIComponent(handle) });
  } catch (e) { send(res, 502, { error: 'oauth failed', detail: String(e) }); }
});

/* ---------- static files + boot ---------- */
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, '', { 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS', 'access-control-allow-headers': 'content-type,authorization' });
  for (const r of routes) if (r.m === req.method) { const m = u.pathname.match(r.re); if (m) return r.fn(req, res, u, ...m.slice(1)).catch(() => send(res, 500, { error: 'internal' })); }
  if (u.pathname.startsWith('/api/')) return send(res, 404, { error: 'unknown endpoint' });
  let p;
  try { p = path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname)); }
  catch (e) { return send(res, 400, 'bad request'); } // malformed % escapes throw URIError — must not take the process down
  const file = path.join(ROOT, p);
  const rel = path.relative(ROOT, file);
  if (rel.startsWith('..') || path.isAbsolute(rel) || file.startsWith(DATA_DIR) || path.basename(file) === '.env') return send(res, 403, 'forbidden');
  fs.stat(file, (se, st) => {
    if (se || !st.isFile()) return send(res, 404, 'not found');
    const etag = 'W/"' + st.size.toString(16) + '-' + (+st.mtimeMs).toString(16) + '"';
    if (req.headers['if-none-match'] === etag) return send(res, 304, '', { etag, 'cache-control': 'no-cache' });
    const ctype = MIME[path.extname(file)] || 'application/octet-stream';
    /* byte ranges — iOS Safari refuses <video> without them (it probes bytes=0-1 first) */
    const rng = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (rng && ctype.startsWith('video/')) {
      const start = rng[1] === '' ? 0 : +rng[1];
      const end = rng[2] === '' ? st.size - 1 : Math.min(+rng[2], st.size - 1);
      if (start >= st.size || end < start) return send(res, 416, '', { 'content-range': 'bytes */' + st.size });
      const s = fs.createReadStream(file, { start, end });
      res.writeHead(206, { 'content-type': ctype, 'content-length': end - start + 1, 'content-range': 'bytes ' + start + '-' + end + '/' + st.size, 'accept-ranges': 'bytes', 'cache-control': 'no-cache', etag, 'access-control-allow-origin': CORS_ORIGIN });
      return s.pipe(res);
    }
    fs.readFile(file, (e, data) => {
      if (e) return send(res, 404, 'not found');
      const h = { 'content-type': ctype, 'cache-control': 'no-cache', etag };
      if (ctype.startsWith('video/')) h['accept-ranges'] = 'bytes';
      send(res, 200, data, h);
    });
  });
});
/* ---------- multiplayer rooms (server/mp.cjs — needs `ws` package) ---------- */
try { mpWss = require('./mp.cjs')(server); } catch (e) { console.log('  MP: disabled (' + e.message + ')'); }

server.listen(PORT, () => {
  console.log('LuckyMilitia — http://localhost:' + PORT);
  console.log('  API: /api/health /api/config /api/auth/session /api/progress');
  console.log('  Store: ' + (REDIS_URL ? 'redis (' + REDIS_URL + ')' : 'json files (' + DATA_DIR + ')'));
  console.log('  X OAuth: ' + (X_CLIENT_ID ? 'configured (' + X_CALLBACK + ')' : 'not configured — set X_CLIENT_ID/SECRET in .env'));
});
