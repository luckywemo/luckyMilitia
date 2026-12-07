const WebSocket = require('ws');
const a = new WebSocket('ws://localhost:8787/ws');
const b = new WebSocket('ws://localhost:8787/ws');
let out = [];
a.on('open', () => a.send(JSON.stringify({t:'join',name:'Alpha',map:'yard',mode:'coop',team:1})));
b.on('open', () => b.send(JSON.stringify({t:'join',name:'Bravo',map:'yard',mode:'coop',team:1})));
a.on('message', d => { const m = JSON.parse(d); if (m.t==='welcome') out.push('A welcome mode='+m.mode+' team='+m.team); });
b.on('message', d => { const m = JSON.parse(d); if (m.t==='welcome') out.push('B welcome mode='+m.mode+' team='+m.team); });
setTimeout(() => {
  // host (lowest id) fires a wave tick; guest should receive it; a guest-sent wave must NOT echo back
  a.send(JSON.stringify({t:'wave',n:3}));
  b.send(JSON.stringify({t:'wave',n:99})); // must be dropped — B is not host (B joined second)
  setTimeout(() => { console.log(out.join('\n')); process.exit(0); }, 800);
}, 800);
b.on('message', d => { const m = JSON.parse(d); if (m.t==='wave') out.push('B RX wave n='+m.n+' lost='+m.lost); });
a.on('message', d => { const m = JSON.parse(d); if (m.t==='wave') out.push('A RX wave n='+m.n+' (self-echo — should never happen)'); });
