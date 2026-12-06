// Bot-fill protocol check: host declares sim bots, remotes see +b rigs, bs -> snap,
// hit routing (human->bot reaches host, bot->human reaches victim), bdead broadcast,
// host disconnect drops its bots, end->lobby wipes bots.
// node tools/bottest.cjs
const WebSocket = require('ws');
const URL0 = process.env.BOTTEST_URL || 'ws://localhost:8790/ws';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (name, ok) => results.push([name, !!ok]);

function client(name, join) {
  const msgs = [];
  const ws = new WebSocket(URL0);
  ws.on('open', () => ws.send(JSON.stringify(Object.assign({ t: 'join', name, map: 'yard' }, join))));
  ws.on('message', d => { try { msgs.push(JSON.parse(d.toString())); } catch (e) {} });
  ws.on('error', e => console.log(name, 'ERR', e.message));
  return { ws, msgs, find: t => msgs.filter(m => m.t === t), last: t => { const f = msgs.filter(m => m.t === t); return f[f.length - 1]; } };
}

(async () => {
  const A = client('A', { mode: 'tdm', team: 0 }); // lower id => host
  await sleep(400);
  const B = client('B', { mode: 'tdm', team: 1 });
  await sleep(600);

  const wa = A.last('welcome'), wb = B.last('welcome');
  check('A welcome + empty bots list', wa && wa.id != null && Array.isArray(wa.bots));
  const hostId = wa.id;

  // host declares two fill bots, one per side
  A.ws.send(JSON.stringify({ t: 'botadd', b: { id: 'b' + hostId + 'x0', name: 'BOT Viper', team: 0, char: 'op', weap: 'm4' } }));
  A.ws.send(JSON.stringify({ t: 'botadd', b: { id: 'b' + hostId + 'x1', name: 'BOT Ghost', team: 1, char: 'op', weap: 'smg' } }));
  await sleep(400);
  const plusB = B.find('+b');
  check('B got 2 +b announces', plusB.length === 2 && plusB[0].b.team === 0 && plusB[1].b.team === 1);

  // host streams bot states; server must fold them into snap for B
  A.ws.send(JSON.stringify({ t: 'bs', s: { ['b' + hostId + 'x0']: { p: [3, 0, 4], yaw: 1.2, pitch: 0, hp: 100 } } }));
  await sleep(400);
  const snap = B.find('snap').filter(s => s.s && s.s['b' + hostId + 'x0']).pop();
  check('B snap carries bot state', snap && snap.s['b' + hostId + 'x0'].hp === 100);

  // B shoots the bot -> hit must route to the HOST with bot id + shooter attribution
  B.ws.send(JSON.stringify({ t: 'hit', id: 'b' + hostId + 'x0', dmg: 40, head: 1 }));
  await sleep(300);
  const hitA = A.last('hit');
  check('A received bot hit, by=B', hitA && hitA.bot === 'b' + hostId + 'x0' && hitA.by === wb.id && hitA.dmg === 40);

  // host's bot shoots B -> hit on B carrying the BOT id as killer
  A.ws.send(JSON.stringify({ t: 'hit', id: wb.id, bot: 'b' + hostId + 'x0', dmg: 25, head: 0 }));
  await sleep(300);
  const hitB = B.last('hit');
  check('B hit attributed to bot id', hitB && hitB.by === 'b' + hostId + 'x0' && hitB.byName === 'BOT Viper');

  // a non-host player must NOT be able to forge bot shots — bot field owned by host only
  B.ws.send(JSON.stringify({ t: 'hit', id: hostId, bot: 'b' + hostId + 'x0', dmg: 9, head: 0 }));
  await sleep(300);
  const hitForged = A.find('hit').filter(h => h.by === 'b' + hostId + 'x0' && h.dmg === 9).length;
  check('forged bot-attributed hit rejected', hitForged === 0);

  // host reports the bot's death -> everyone else gets dead with bot id
  A.ws.send(JSON.stringify({ t: 'bdead', id: 'b' + hostId + 'x1', by: wb.id }));
  await sleep(300);
  const deadB = B.find('dead');
  check('B sees bot death broadcast', deadB.length === 1 && deadB[0].id === 'b' + hostId + 'x1' && deadB[0].by === wb.id && deadB[0].bot === 1);

  // victim reports death BY a bot -> by survives the string id through the dead relay
  B.ws.send(JSON.stringify({ t: 'dead', by: 'b' + hostId + 'x0', head: 0 }));
  await sleep(300);
  const deadByBot = A.find('dead').filter(d => d.by === 'b' + hostId + 'x0');
  check('human death credited to bot id', deadByBot.length === 1);

  // host leaves -> its bots get -b'd on the remaining client
  A.ws.close();
  await sleep(600);
  const minusB = B.find('-b');
  check('host disconnect drops both bots', minusB.length === 2);

  results.forEach(r => console.log((r[1] ? 'PASS ' : 'FAIL ') + r[0]));
  process.exit(results.every(r => r[1]) ? 0 : 1);
})().catch(e => { console.log('FATAL', e); process.exit(1); });
setTimeout(() => { console.log('TIMEOUT'); results.forEach(r => console.log((r[1] ? 'PASS ' : 'FAIL ') + r[0])); process.exit(1); }, 20000);
