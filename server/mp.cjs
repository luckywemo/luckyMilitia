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
  const MODE_CAP = { tdm: MAXP, duel: 2 };   // duel is a 1v1 room — a third player gets their own
  const SIDE_CAP = { tdm: 6, duel: 1 };      // team-pick honor limit per side

  function pickRoom(map, mode) {
    const base = (mode || 'tdm') + '.' + map;
    const cap = MODE_CAP[mode] || MAXP;
    let key = base, n = 0, r;
    while ((r = rooms.get(key)) && r.players.size >= cap) key = base + '.' + (++n);
    if (!r) { r = { key, map, mode: mode || 'tdm', phase: 'lobby', players: new Map() }; rooms.set(key, r); }
    return r;
  }
  function send(ws, o) { try { if (ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} }
  function bcast(room, o, except) {
    const s = JSON.stringify(o);
    room.players.forEach(p => { try { if (p.ws !== except && p.ws.readyState === 1) p.ws.send(s); } catch (e) {} }); // socket can close between the readyState check and the send — never let it kill the process
  }
  function pub(p) { return { id: p.id, name: p.name, char: p.char, weap: p.weap, team: p.team, last: p.last, ready: !!p.ready }; }

  // everyone in the lobby ready (>=2) → one synced start so the whole room drops together
  function maybeStart(room) {
    if (!room || room.phase === 'live' || room.players.size < 2) return;
    let all = true;
    room.players.forEach(p => { if (!p.ready) all = false; });
    if (!all) return;
    room.phase = 'live';
    room.players.forEach(p => { p.ready = false; }); // clear for late joiners — they start on their own ready
    bcast(room, { t: 'start', d: 1500 });
    console.log('mp: ' + room.key + ' starting (' + room.players.size + ' players)');
  }

  wss.on('connection', ws => {
    let me = null, room = null;
    ws.on('message', raw => {
      try {
      let m; try { m = JSON.parse(raw); } catch (e) { return; }
      if (!m || typeof m !== 'object') return; // 'null'/42/'"x"' parse fine — m.t below would throw and kill the process
      if (!me) {
        if (m.t !== 'join') return;
        const mode = m.mode === 'duel' ? 'duel' : 'tdm';
        room = pickRoom(String(m.map || 'yard').slice(0, 24), mode);
        const sideCap = SIDE_CAP[room.mode] || MAXP;
        let t0 = 0; room.players.forEach(p => { if (p.team === 0) t0++; });
        const t1 = room.players.size - t0;
        const want = (m.team === 0 || m.team === 1) ? m.team : -1;
        // honor the player's team pick when there's room on that side, else auto-balance
        let team = want === 0 && t0 < sideCap ? 0 : want === 1 && t1 < sideCap ? 1 : (t0 <= t1 ? 0 : 1);
        me = {
          id: seq++, ws,
          // names render inside innerHTML killfeed/feed strings on every client — strip markup chars at the door
          name: String(m.name || 'Operator').replace(/[<>&"'`]/g, '').slice(0, 24) || 'Operator',
          char: String(m.char || 'op').slice(0, 24),
          weap: String(m.weap || 'm4').slice(0, 16),
          team,
          last: null,
          ready: false,
        };
        room.players.set(me.id, me);
        send(ws, { t: 'welcome', v: 2, id: me.id, team: me.team, map: room.map, mode: room.mode, phase: room.phase, players: [...room.players.values()].map(pub) });
        bcast(room, { t: '+p', p: pub(me) }, ws);
        console.log('mp: ' + me.name + ' joined ' + room.key + ' (' + room.players.size + ' players)');
        return;
      }
      if (m.t === 'ready') {
        me.ready = m.on !== false;
        bcast(room, { t: 'ready', id: me.id, on: me.ready });
        if (room.phase === 'live' && me.ready) send(ws, { t: 'start', d: 800 }); // match already going — drop straight in
        else maybeStart(room);
      } else if (m.t === 'team') {
        // lobby-phase team switching — honor it if the target side has a free slot
        const want = +m.team;
        if (room.phase !== 'live' && (want === 0 || want === 1)) {
          let c = 0; room.players.forEach(p => { if (p.id !== me.id && p.team === want) c++; });
          if (c < (SIDE_CAP[room.mode] || MAXP)) { me.team = want; bcast(room, { t: 'team', id: me.id, team: want }); }
        }
      } else if (m.t === 'end') {
        // a match just ended on this client — when everyone reports done, the room lobbies again
        me.ended = true;
        let all = room.players.size > 0;
        room.players.forEach(p => { if (!p.ended) all = false; });
        if (all) { room.phase = 'lobby'; room.players.forEach(p => { p.ended = false; p.ready = false; }); }
      } else if (m.t === 's' && Array.isArray(m.p) && m.p.length >= 3) {
        me.last = { p: m.p.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0), yaw: +m.yaw || 0, pitch: +m.pitch || 0, hp: +m.hp || 0 }; // NaN → null on the wire, corrupts every snap
      } else if (m.t === 'shoot' && Array.isArray(m.p)) {
        // muzzle pos + aim dir — everyone else renders the tracer + positional shot sound
        bcast(room, { t: 'shoot', id: me.id, p: m.p.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0),
          d: Array.isArray(m.d) ? m.d.slice(0, 3).map(v => Number.isFinite(+v) ? +v : 0) : [0, 0, -1],
          w: String(m.w || 'm4').slice(0, 16) }, ws);
      } else if (m.t === 'hit') {
        // hit claims go to the victim only — their client owns its own HP
        const v = room.players.get(+m.id);
        if (v) send(v.ws, { t: 'hit', by: me.id, byName: me.name,
          dmg: Math.max(0, Math.min(200, +m.dmg || 0)), head: !!m.head,
          pos: me.last ? me.last.p : null });
      } else if (m.t === 'dead') {
        // victim self-reports death — everyone marks the rig + killfeed
        console.log('mp: ' + me.name + ' died (by ' + (m.by || 0) + ') in ' + room.key);
        bcast(room, { t: 'dead', id: me.id, by: +m.by || 0, head: !!m.head }, ws);
      }
      } catch (e) { /* one bad frame must never kill the process */ }
    });
    ws.on('close', () => {
      if (room && me) {
        room.players.delete(me.id);
        bcast(room, { t: '-p', id: me.id });
        if (!room.players.size) rooms.delete(room.key);
        else maybeStart(room); // a holdout leaving can un-block everyone's start
      }
    });
    ws.on('error', () => {});
  });

  // state fan-out @ ~15Hz — one snapshot per room, everyone sees everyone
  setInterval(() => {
    try {
      rooms.forEach(room => {
        const s = {}; let any = false;
        room.players.forEach(p => { if (p.last) { s[p.id] = p.last; any = true; } });
        if (any) bcast(room, { t: 'snap', s });
      });
    } catch (e) { /* a bad tick must not take the relay down */ }
  }, 66);

  console.log('  MP: WebSocket rooms on /ws (P1 relay)');
  return wss;
};
