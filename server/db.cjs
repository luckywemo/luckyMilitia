// LuckyMilitia storage layer.
//
// Everything the server persists goes through this module — index.cjs never
// touches storage directly. Two adapters behind one interface; which one is
// active depends on REDIS_URL in .env:
//
//   REDIS_URL set   -> redisStore (needs `npm install` once — "redis" package)
//   REDIS_URL empty -> fileStore (JSON files in DATA_DIR, zero deps)
//
// Interface (all methods async):
//   getPlayer(id)                 -> { save, updated } | undefined
//   putPlayer(id, {save,updated}) -> persist a save slot
//   migratePlayer(fromId, toId)   -> copy a save onto a new id (guest -> X link). bool
//   getToken(token)               -> { id, name, created } | undefined
//   issueToken(id, name)          -> new token string
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

module.exports = function createStore(DATA_DIR, redisUrl) {
  return redisUrl ? redisStore(redisUrl) : fileStore(DATA_DIR);
};

/* ---------- adapter: JSON files (default, zero deps) ---------- */
function fileStore(DATA_DIR) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const file = n => path.join(DATA_DIR, n + '.json');
  const read = n => { try { return JSON.parse(fs.readFileSync(file(n), 'utf8')); } catch (e) { return {}; } };
  const write = (n, obj) => { // tmp+rename — a crash mid-write must not truncate the store and wipe every save
    const tmp = file(n) + '.tmp';
    fs.writeFile(tmp, JSON.stringify(obj, null, 1), e => { if (!e) fs.rename(tmp, file(n), () => {}); });
  };
  // in-memory copy — read once, write-through. Sync re-parsing the whole store on
  // every request stalls the event loop as players.json grows → health-check timeouts
  const cache = {};
  const table = n => { if (!(n in cache)) cache[n] = read(n); return cache[n]; };

  return {
    async getPlayer(id) { return table('players')[id]; },
    async putPlayer(id, rec) { const all = table('players'); all[id] = rec; write('players', all); },
    async listPlayers() { return table('players'); },
    async migratePlayer(fromId, toId) {
      const all = table('players');
      if (!all[fromId] || all[toId]) return false;
      all[toId] = all[fromId]; write('players', all);
      return true;
    },
    async getToken(t) { return table('tokens')[t]; },
    async issueToken(id, name) {
      const t = crypto.randomBytes(24).toString('hex');
      const all = table('tokens'); all[t] = { id, name, created: Date.now() }; write('tokens', all);
      return t;
    },
  };
}

/* ---------- adapter: Redis (active when REDIS_URL is set) ---------- */
// Keys: player:<id> -> {save,updated}  ·  token:<t> -> {id,name,created}  (JSON strings)
function redisStore(url) {
  let createClient;
  try { ({ createClient } = require('redis')); }
  catch (e) {
    console.error('[db] REDIS_URL is set but the "redis" package is missing — run: npm install');
    process.exit(1);
  }
  const client = createClient({ url });
  client.on('error', e => console.error('[db] redis:', e.message));
  client.connect().catch(e => console.error('[db] redis connect failed:', e.message));
  const j = async k => { const s = await client.get(k); return s ? JSON.parse(s) : undefined; };

  return {
    async getPlayer(id) { return j('player:' + id); },
    async putPlayer(id, rec) { await client.set('player:' + id, JSON.stringify(rec)); },
    async listPlayers() {
      const out = {};
      for await (const k of client.scanIterator({ MATCH: 'player:*' })) {
        try { out[k.slice(7)] = JSON.parse(await client.get(k)); } catch (e) {}
      }
      return out;
    },
    async migratePlayer(fromId, toId) {
      const [src, dst] = await Promise.all([j('player:' + fromId), j('player:' + toId)]);
      if (!src || dst) return false;
      await client.set('player:' + toId, JSON.stringify(src));
      return true;
    },
    async getToken(t) { return j('token:' + t); },
    async issueToken(id, name) {
      const t = crypto.randomBytes(24).toString('hex');
      await client.set('token:' + t, JSON.stringify({ id, name, created: Date.now() }));
      return t;
    },
  };
}
