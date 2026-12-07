// Duel-mode protocol check: two duel joiners share a 2-cap room, team prefs are
// honored/overflow correctly, third duelist gets a private room, team switch in lobby.
// node tools/dueltest.cjs
const WebSocket = require('ws');
const URL0 = process.env.DUELTEST_URL || 'ws://localhost:8787/ws';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const results = [];
  function client(name, join, onMsg) {
    const ws = new WebSocket(URL0);
    ws.on('open', () => ws.send(JSON.stringify(Object.assign({ t: 'join', name, map: 'yard' }, join))));
    ws.on('message', d => { try { onMsg(JSON.parse(d.toString()), ws); } catch (e) { console.log(name, 'parse err', e.message); } });
    ws.on('error', e => console.log(name, 'ERR', e.message));
    return ws;
  }

  const A = client('A', { mode: 'duel', team: 0 }, m => {
    if (m.t === 'welcome') {
      results.push(['A welcome', m.mode === 'duel' && m.team === 0 && m.players.length === 1]);
      // B joins same duel room, also asking team 0 — should be pushed to team 1
      client('B', { mode: 'duel', team: 0 }, (m2, ws) => {
        if (m2.t === 'welcome') {
          results.push(['B welcome duel+team1', m2.mode === 'duel' && m2.team === 1 && m2.players.length === 2]);
          ws.send(JSON.stringify({ t: 'team', team: 0 })); // A holds 0 → server should NOT move B
          setTimeout(() => {
            // C joins duel — room is full (cap 2) → gets private room
            client('C', { mode: 'duel' }, m3 => {
              if (m3.t === 'welcome') {
                results.push(['C own room', m3.mode === 'duel' && m3.players.length === 1]);
                // D joins tdm to confirm tdm still works + side cap
                client('D', { mode: 'tdm', team: 1 }, m4 => {
                  if (m4.t === 'welcome') {
                    results.push(['D tdm team1 honored', m4.mode === 'tdm' && m4.team === 1]);
                    results.forEach(r => console.log((r[1] ? 'PASS ' : 'FAIL ') + r[0]));
                    process.exit(results.every(r => r[1]) ? 0 : 1);
                  }
                });
              }
            });
          }, 400);
        }
        if (m2.t === 'team') results.push(['B team-switch rejected (no msg expected)', m2.id !== 'B']);
      });
    }
  });

  setTimeout(() => { console.log('TIMEOUT'); results.forEach(r => console.log((r[1] ? 'PASS ' : 'FAIL ') + r[0])); process.exit(1); }, 15000);
})().catch(e => { console.log('FATAL', e); process.exit(1); });
