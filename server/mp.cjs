// LuckyMilitia multiplayer — P1: WebSocket rooms, roster + state relay.
// No world simulation — clients own their movement; the server relays
// positions and keeps the roster. Server-authoritative bits (HP, score,
// zone) land in later phases.
const { WebSocketServer } = require('ws');

module.exports = function attachMP(server) {
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024 });
  const rooms = new Map(); // key -> { key, map, phase, players: Map<id, player> }
  let seq = 1;
  const MAXP = 10;
  const MODE_CAP = { tdm: MAXP, duel: 2, coop: 6 };   // duel is a 1v1 room — a third player gets their own
  const SIDE_CAP = { tdm: 6, duel: 1, coop: 6 };      // team-pick honor limit per side

  function pickRoom(map, mode, sr) {
    mode = mode || 'tdm';
    const cap = MODE_CAP[mode] || MAXP;
    const band = sr >= 1500 ? 2 : sr >= 600 ? 1 : 0; // RECRUIT / VETERAN+ELITE / MASTER+ — soft SR buckets
    // prefer an open room in your band; a fuller out-of-band room still beats an
    // empty in-band one — the pool stays together when it's thin.
    // 'priv.*' rooms are code-locked — quickmatch must never land strangers there
    let best = null, bestScore = -1e9;
    rooms.forEach(r => {
      if (r.key.slice(0, 5) === 'priv.') return;
      if (r.mode !== mode || r.map !== map || r.players.size >= cap) return;
      const score = r.players.size * 2 - Math.abs((r.band == null ? band : r.band) - band) * 5;
      if (score > bestScore) { bestScore = score; best = r; }
    });
    if (best) return best;
    let key = mode + '.' + map, n = 0;
    while (rooms.get(key)) key = mode + '.' + map + '.' + (++n);
    const r = { key, map, mode, band, phase: 'lobby', players: new Map(), bots: new Map() };
    rooms.set(key, r);
    return r;
  }
  // host-simmed fill bots: id -> { id, host, name, team, char, weap, last }. The room's
  // lowest player id owns the AI; everyone else sees them as remote rigs.
  function botPub(b) { return { id: b.id, name: b.name, char: b.char, weap: b.weap, team: b.team, last: b.last }; }
  function dropBot(room, b) { if (room.bots.delete(b.id)) bcast(room, { t: '-b', id: b.id }); }
  function send(ws, o) { try { if (ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }
  function bcast(room, o, except) {
    const s = JSON.stringify(o);
    room.players.forEach(p => { try { if (p.ws !== except && p.ws.readyState === 1) p.ws.send(s); } catch (e) {} }); // socket can close between the readyState check and the send — never let it kill the process
  }
  function pub(p) { return { id: p.id, name: p.name, char: p.char, weap: p.weap, team: p.team, lv: p.lv || 1, sr: p.sr || 0, last: p.last, ready: !!p.ready, ms: p.ms || 0 }; }

  const MAP_ROT = ['yard', 'frost', 'rust']; // room rotates through these each round — pinned 'yard' gets old fast

  // everyone in the lobby ready (>=2) → one synced start so the whole room drops together.
  // If all-but-laggards have been ready 20s, drop anyway — one AFK must not hold the room.
  function maybeStart(room) {
    if (!room || room.phase === 'live' || room.players.size < 2) return;
    let all = true, ready = 0;
    room.players.forEach(p => { if (p.ready) ready++; else all = false; });
    if (!all && !(ready >= 2 && room.rdySince && Date.now() - room.rdySince > 20000)) return;
    room.phase = 'live';
    room.rdySince = 0;
    if (room.rounds) room.map = MAP_ROT[(MAP_ROT.indexOf(room.map) + 1) % MAP_ROT.length]; // rotate after round 1 — the room's own map comes first
    room.rounds = (room.rounds || 0) + 1;
    room.players.forEach(p => { p.ready = false; }); // clear for late joiners — they start on their own ready
    bcast(room, { t: 'start', d: 1500, map: room.map });
    console.log('mp: ' + room.key + ' starting (' + room.players.size + ' players) on ' + room.map);
  }

  // private room by code — find-or-create keyed 'priv.CODE'; bypasses SR banding
  // and mode/map matching entirely. The code IS the room.
  function privRoom(code) {
    const key = 'priv.' + code;
    let r = rooms.get(key);
    if (!r) { r = { key, map: 'yard', mode: 'tdm', band: null, phase: 'lobby', players: new Map(), bots: new Map() }; rooms.set(key, r); }
    return r;
  }

  function checkAllEnded(room) {
    // when everyone reports done the room lobbies again — also called from 'close'
    // so a zombie leaving mid-'live' un-sticks the survivors who already sent end
    let all = room.phase === 'live' && room.players.size > 0;
    room.players.forEach(p => { if (!p.ended) all = false; });
    if (all) { room.phase = 'lobby'; room.rdySince = 0; room.players.forEach(p => { p.ended = false; p.ready = false; });
      if (room.ghosts) room.ghosts.clear(); // match ended — nothing left to resume into
      room.bots.forEach(b => dropBot(room, b)); // fill bots belong to the match — lobby wipes them
      bcast(room, { t: 'lobby' }); } // mid-match joiners waiting in the room learn the lobby just opened
  }

  wss.on('connection', ws => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    let me = null, room = null;
    ws.on('message', raw => {
      try {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return; // 'null'/42/'"x"' parse fine — m.t below would throw and kill the process
      if (!me) {
        if (m.t !== 'join') return;
        const mode = m.mode === 'duel' ? 'duel' : (m.mode === 'coop' ? 'coop' : 'tdm');
        // names render inside innerHTML killfeed/feed strings on every client — strip markup chars at the door
        const name = String(m.name || 'Operator').replace(/[<>&"'`]/g, '').slice(0, 24) || 'Operator';
        // resume — a dropped connection leaves a 60s ghost in its live room; matching
        // id+name reclaims the slot (same id, same team) instead of a fresh seat
        let ghost = null, ghostId = 0;
        if (m.resume != null) {
          ghostId = +m.resume | 0;
          rooms.forEach(r => { if (room) return; const g = r.ghosts && r.ghosts.get(ghostId);
            if (g && g.until > Date.now() && g.name === name && r.players.size < (MODE_CAP[r.mode] || MAXP)) { room = r; ghost = g; } }); // a filled room can't take the ghost back — fresh seat elsewhere
          if (ghost) room.ghosts.delete(ghostId);
        }
        // private code — 'priv.CODE' rooms bypass matchmaking entirely; the first
        // joiner's mode/map stick. Code is alnum+-, ≤16 — it's shown to humans.
        const rcode = (typeof m.key === 'string' && /^[A-Za-z0-9-]{2,16}$/.test(m.key)) ? m.key.toUpperCase() : null;
        if (!room && rcode) { room = privRoom(rcode); if (!room.players.size) { room.mode = mode; room.map = String(m.map || 'yard').slice(0, 24); } }
        if (!room) room = pickRoom(String(m.map || 'yard').slice(0, 24), mode, +m.sr | 0);
        const sideCap = SIDE_CAP[room.mode] || MAXP;
        let t0 = 0; room.players.forEach(p => { if (p.team === 0) t0++; });
        const t1 = room.players.size - t0;
        const want = (m.team === 0 || m.team === 1) ? m.team : -1;
        // honor the player's team pick when there's room on that side, else auto-balance
        let team = room.mode === 'coop' ? 0 : want === 0 && t0 < sideCap ? 0 : want === 1 && t1 < sideCap ? 1 : (t0 <= t1 ? 0 : 1); // coop: everyone on the squad side
        me = {
          id: ghost ? ghostId : seq++, ws,
          name,
          char: String(m.char || 'op').slice(0, 24),
          weap: String(m.weap || 'm4').slice(0, 16),
          team: ghost ? ghost.team : team,
          lv: Math.max(1, +m.lv | 0) || 1,
          sr: Math.max(0, +m.sr | 0) || 0,
          last: null,
          ready: false,
          // joining mid-match = already "done" for this round — otherwise a live-phase
          // joiner who never sends 'end' blocks the all-ended lobby reset forever.
          // 'live' (truthy) also marks them as NEVER having been in this match — the
          // ready handler only fast-drops those, not players who just finished a round.
          // A RESUMED player is back in the match — they send 'end' like everyone else.
          ended: room.phase === 'live' && !ghost ? 'live' : false,
        };
        room.players.set(me.id, me);
        send(ws, { t: 'welcome', v: 3, id: me.id, team: me.team, map: room.map, mode: room.mode, phase: room.phase, rs: ghost ? 1 : 0, key: room.key.slice(0, 5) === 'priv.' ? room.key.slice(5) : null, players: [...room.players.values()].map(pub), bots: [...room.bots.values()].map(botPub) });
        bcast(room, { t: '+p', p: pub(me) }, ws);
        console.log('mp: ' + me.name + (ghost ? ' RESUMED' : ' joined') + ' ' + room.key + ' (' + room.players.size + ' players)');
        return;
      }
      if (m.t === 'ready') {
        me.ready = m.on !== false;
        if (me.ready && !room.rdySince) room.rdySince = Date.now(); // first ready stamps the clock — 20s of laggards and we drop without them
        if (!me.ready) { let any = false; room.players.forEach(p => { if (p.ready) any = true; }); if (!any) room.rdySince = 0; } // everyone backed out — re-arm the clock
        bcast(room, { t: 'ready', id: me.id, on: me.ready });
        if (room.phase === 'live' && me.ready && me.ended === 'live') send(ws, { t: 'start', d: 800, map: room.map }); // only mid-match JOINERS fast-drop — a player who just ended gets re-dropped into a dead match otherwise
        else maybeStart(room);
      } else if (m.t === 'ping') {
        send(ws, { t: 'pong', t0: m.t0 }); // app-level RTT — browser ws can't time ping frames
      } else if (m.t === 'pi') {
        // self-reported RTT — same trust level as the name field, lobby-only info
        me.ms = Math.max(0, Math.min(9999, +m.ms | 0));
        bcast(room, { t: 'pi', id: me.id, ms: me.ms }, ws);
      } else if (m.t === 'chat') {
        // preset callouts — the wire carries an index only, never text, so there is
        // nothing to sanitize: the client's own constant table renders the words
        const k = +m.k | 0;
        if (k >= 0 && k < 12) bcast(room, { t: 'chat', id: me.id, k }, ws);
      } else if (m.t === 'team') {
        // lobby-phase team switching — honor it if the target side has a free slot
        const want = +m.team;
        if (room.phase !== 'live' && room.mode !== 'coop' && (want === 0 || want === 1)) {
          let c = 0; room.players.forEach(p => { if (p.id !== me.id && p.team === want) c++; });
          if (c < (SIDE_CAP[room.mode] || MAXP)) { me.team = want; bcast(room, { t: 'team', id: me.id, team: want }); }
        }
      } else if (m.t === 'end') {
        // a match just ended on this client — when everyone reports done, the room lobbies again
        me.ended = true;
        checkAllEnded(room);
      } else if (m.t === 'botadd' && m.b && typeof m.b.id === 'string') {
        // host declares a sim bot — capped, sanitized, announced to everyone else.
        // Host-only: the room's lowest id owns the AI — a guest declaring sims could
        // spawn fill of their own and farm kills on bots they control.
        let host = Infinity; room.players.forEach(p => { if (p.id < host) host = p.id; });
        if (me.id !== host) return;
        const id = m.b.id.slice(0, 24);
        if (room.bots.size < (room.mode === 'coop' ? 18 : 12) && m.b.id.length <= 24) {
          const ex = room.bots.get(id);
          if (ex && ex.host !== me.id) return; // don't let another player hijack a live bot id
          const team = m.b.team === 1 ? 1 : 0;
          room.bots.set(id, { id, host: me.id, name: String(m.b.name || 'BOT').replace(/[<>&"'`]/g, '').slice(0, 24) || 'BOT',
            char: String(m.b.char || 'op').slice(0, 24), weap: String(m.b.weap || 'm4').slice(0, 16), team, last: ex ? ex.last : null });
          if (!ex) bcast(room, { t: '+b', b: botPub(room.bots.get(id)) }, ws);
        }
      } else if (m.t === 'bdel' && typeof m.id === 'string') {
        const b = room.bots.get(m.id); if (b && b.host === me.id) dropBot(room, b);
      } else if (m.t === 'bdead' && typeof m.id === 'string') {
        // host reports a sim bot's death — everyone else marks the rig + scores it
        const b = room.bots.get(m.id);
        if (b && b.host === me.id) bcast(room, { t: 'dead', id: b.id, by: (typeof m.by === 'string' && room.bots.has(m.by)) ? m.by : (+m.by || 0), head: !!m.head, bot: 1, byS: (m.byS === 0 || m.byS === 1) ? m.byS : null, byN: typeof m.byN === 'string' ? m.byN.slice(0, 24) : null, p: Array.isArray(m.p) && m.p.length === 2 ? m.p.map(v => (Number.isFinite(+v) ? +v : 0)) : null, dk: !!m.dk,
          ld: (m.ld && typeof m.ld.w === 'string') ? { w: m.ld.w.slice(0, 16), x: +m.ld.x || 0, z: +m.ld.z || 0, ammo: +m.ld.ammo | 0, res: +m.ld.res | 0 } : null,
          as: Array.isArray(m.as) ? m.as.slice(0, 8).map(v => (typeof v === 'string' ? v.slice(0, 24) : (+v || 0))) : null }, ws);
      } else if (m.t === 'bs' && m.s && typeof m.s === 'object') {
        // host's per-frame bot states — same shape as 's' but keyed by bot id
        for (const bid in m.s) {
          const b = room.bots.get(bid); if (!b || b.host !== me.id) continue;
          const s = m.s[bid];
          if (s && Array.isArray(s.p) && s.p.length >= 3) b.last = { p: s.p.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0), yaw: +s.yaw || 0, pitch: +s.pitch || 0, hp: +s.hp || 0 };
        }
      } else if (m.t === 's' && Array.isArray(m.p) && m.p.length >= 3) {
        me.last = { p: m.p.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0), yaw: +m.yaw || 0, pitch: +m.pitch || 0, hp: +m.hp || 0, pp: m.pp ? 1 : 0, dn: m.dn ? 1 : 0 }; // NaN → null on the wire, corrupts every snap; pp/dn are the spawn-prot + DBNO flags remote rigs draw
      } else if (m.t === 'shoot' && Array.isArray(m.p)) {
        // muzzle pos + aim dir — everyone else renders the tracer + positional shot sound
        bcast(room, { t: 'shoot', id: me.id, p: m.p.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0),
          d: Array.isArray(m.d) ? m.d.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0) : [0, 0, -1],
          w: String(m.w || 'm4').slice(0, 16) }, ws);
      } else if (m.t === 'hit') {
        // hit claims go to the victim only — their client owns its own HP
        const b = (typeof m.id === 'string') ? room.bots.get(m.id) : null;
        if (b) { // a sim bot took fire — route it to the host who owns its HP
          const h = room.players.get(b.host);
          if (h) send(h.ws, { t: 'hit', by: me.id, byName: me.name, bot: b.id, byT: me.team,
            dmg: Math.max(0, Math.min(200, +m.dmg || 0)), head: !!m.head,
            pos: me.last ? me.last.p : null });
          return;
        }
        // a host bot can be the shooter — keep its id so kill credit lands on the bot
        const bt = (typeof m.bot === 'string') ? room.bots.get(m.bot) : null;
        const botSrc = bt && bt.host === me.id ? bt : null;
        const v = room.players.get(+m.id);
        if (v) send(v.ws, { t: 'hit', by: botSrc ? botSrc.id : me.id, byName: botSrc ? botSrc.name : me.name,
          dmg: Math.max(0, Math.min(200, +m.dmg || 0)), head: !!m.head,
          pos: botSrc && botSrc.last ? botSrc.last.p : (me.last ? me.last.p : null) });
      } else if (m.t === 'down') {
        // co-op DBNO — the victim is downed, not dead; squadmates can still pick them up
        if (room.mode !== 'coop') return;
        me.down = true;
        bcast(room, { t: 'down', id: me.id, p: Array.isArray(m.p) && m.p.length === 2 ? m.p.map(v => (Number.isFinite(+v) ? +v : 0)) : null }, ws);
      } else if (m.t === 'rev') {
        const v = room.players.get(+m.id);
        if (v && v.down && room.mode === 'coop') { v.down = false; bcast(room, { t: 'rev', id: v.id, by: me.id, byN: String(me.name || '').slice(0, 24) }, ws); }
      } else if (m.t === 'dead') {
        // victim self-reports death — everyone marks the rig + killfeed
        me.down = false;
        console.log('mp: ' + me.name + ' died (by ' + (m.by || 0) + ') in ' + room.key);
        bcast(room, { t: 'dead', id: me.id, by: (typeof m.by === 'string' && room.bots.has(m.by)) ? m.by : (+m.by || 0), head: !!m.head, byS: (m.byS === 0 || m.byS === 1) ? m.byS : null, byN: typeof m.byN === 'string' ? m.byN.slice(0, 24) : null, p: Array.isArray(m.p) && m.p.length === 2 ? m.p.map(v => (Number.isFinite(+v) ? +v : 0)) : null, dk: !!m.dk, am: !!m.am,
          ld: (m.ld && typeof m.ld.w === 'string') ? { w: m.ld.w.slice(0, 16), x: +m.ld.x || 0, z: +m.ld.z || 0, ammo: +m.ld.ammo | 0, res: +m.ld.res | 0 } : null,
          as: Array.isArray(m.as) ? m.as.slice(0, 8).map(v => (typeof v === 'string' ? v.slice(0, 24) : (+v || 0))) : null }, ws);
      } else if (m.t === 'care') {
        // host's supply-drop coords — everyone spawns the same crate. Only the room's
        // lowest player id (the same authority that owns sim bots) may fire it —
        // a tampered client can't rain crates
        let host = Infinity; room.players.forEach(p => { if (p.id < host) host = p.id; });
        if (me.id === host) bcast(room, { t: 'care', x: +m.x || 0, z: +m.z || 0 }, ws);
      } else if (m.t === 'wave') {
        // host's co-op wave tick + squad wipe — everyone else mirrors the state
        let host = Infinity; room.players.forEach(p => { if (p.id < host) host = p.id; });
        if (me.id === host) bcast(room, { t: 'wave', n: +m.n | 0, lost: !!m.lost }, ws);
      } else if (m.t === 'score') {
        // host's periodic scoreboard sync — absolute side kills + clock + overtime + kill ledger.
        // Guests adopt it, so every client hits the cap / horn on the same numbers.
        let host = Infinity; room.players.forEach(p => { if (p.id < host) host = p.id; });
        if (me.id === host) {
          const kb = {}; if (m.kb && typeof m.kb === 'object') for (const id in m.kb) { const v = +m.kb[id] | 0; if (v > 0 && v < 100) kb[id] = v; }
          bcast(room, { t: 'score', k: Array.isArray(m.k) ? m.k.slice(0, 2).map(v => Math.max(0, +v | 0)) : [0, 0], time: Math.max(0, +m.time || 0), ot: !!m.ot, kb }, ws);
        }
      } else if (m.t === 'over') {
        // host calls the match — everyone ends on the same verdict.
        // w = winning side (0/1), -1 = nobody wins (coop wipe); pid = duel winner's player id
        let host = Infinity; room.players.forEach(p => { if (p.id < host) host = p.id; });
        if (me.id === host) bcast(room, { t: 'over', w: (m.w === -1 || m.w === 0 || m.w === 1) ? m.w : null, pid: Number.isFinite(+m.pid) && +m.pid > 0 ? +m.pid : null }, ws);
      } else if (m.t === 'rank') {
        // post-match badge refresh — clients announce lv/sr after a game so remote
        // scoreboards and killcams don't show stale ranks all session
        me.lv = Math.max(1, +m.lv | 0) || 1; me.sr = Math.max(0, +m.sr | 0) || 0;
        bcast(room, { t: 'rank', id: me.id, lv: me.lv, sr: me.sr }, ws);
      } else if (m.t === 'stn' || m.t === 'smk' || m.t === 'boom' || m.t === 'emp') {
        // tactical fx — detonation is sender-authoritative; every client replays it locally
        // so the sim host's real bots get stunned / smoked / jammed, not just rigs
        if (m.t !== 'emp' && (!Number.isFinite(+m.x) || !Number.isFinite(+m.z))) return; // no phantom blast at map origin
        bcast(room, { t: m.t, x: +m.x || 0, y: +m.y || 0, z: +m.z || 0, r: +m.r || 0 }, ws);
      }
      } catch (e) { /* one bad frame must never kill the process */ }
    });
    ws.on('close', () => {
      if (room && me) {
        // a drop mid-match leaves a ghost slot — a reconnecting client can reclaim
        // it by id+name for 60s instead of sitting out the round
        if (room.phase === 'live') { room.ghosts = room.ghosts || new Map();
          room.ghosts.set(me.id, { name: me.name, char: me.char, weap: me.weap, team: me.team, lv: me.lv, sr: me.sr, until: Date.now() + 60000 }); }
        room.players.delete(me.id);
        bcast(room, { t: '-p', id: me.id });
        room.bots.forEach(b => { if (b.host === me.id) dropBot(room, b); }); // host's sim bots die with their owner
        if (!room.players.size) rooms.delete(room.key);
        else { maybeStart(room); checkAllEnded(room); } // leaving can un-block a start AND the all-ended lobby reset
      }
    });
    ws.on('error', () => {});
  });

  // heartbeat — a zombie socket (dead wifi, sleeping laptop) never fires 'close', so
  // it would sit in room.players forever: blocks the all-ended lobby reset and keeps
  // a gone player as the room host. Browsers answer ping frames natively.
  setInterval(() => {
    try {
      wss.clients.forEach(ws => {
        if (!ws.isAlive) return ws.terminate();
        ws.isAlive = false;
        try { ws.ping(); } catch (e) {}
      });
    } catch (e) { /* sweep must not take the relay down */ }
  }, 30000);

  // state fan-out @ ~15Hz — one snapshot per room, everyone sees everyone
  setInterval(() => {
    try {
      rooms.forEach(room => {
        maybeStart(room); // laggard timeout fires here — ready msgs alone can't trigger it
        const s = {}; let any = false;
        room.players.forEach(p => { if (p.last) { s[p.id] = p.last; any = true; } });
        room.bots.forEach(b => { if (b.last) { s[b.id] = b.last; any = true; } });
        if (any) bcast(room, { t: 'snap', s });
      });
    } catch (e) { /* a bad tick must not take the relay down */ }
  }, 66);

  // presence snapshot for /api/mpstats — names stay private, counts + room shape only
  wss.mpStats = function () {
    let online = 0; const list = [];
    rooms.forEach(r => { online += r.players.size; list.push({ mode: r.mode, map: r.map, players: r.players.size, live: r.phase === 'live', priv: r.key.slice(0, 5) === 'priv.' }); });
    return { online, rooms: list };
  };

  console.log('  MP: WebSocket rooms on /ws (P1 relay)');
  return wss;
};
