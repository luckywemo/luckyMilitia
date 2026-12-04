// Headless smoke test for LuckyMilitia — no browser needed.
// Stubs the DOM, fakes WebGLRenderer, serves the real files over a local
// server, then clicks into a match and pumps frames through the bot/anim code.
//
//   node tools/smoke.js            -> boot + TDM match (all three bot tiers via FALLBACK=1)
//   MODE=duel node tools/smoke.js  -> drives the duel to a win
//   MODE=royale node tools/smoke.js-> drives mini royale to a win
//   MODE=royale LOSS=1 node tools/smoke.js -> player-death -> endGame(false)
//   FALLBACK=1 node tools/smoke.js -> blocks /operator/ GLBs, tests Quaternius tier
//   SEED='{...}' node tools/smoke.js -> pre-seed localStorage lm_save_v1, tests restore
const fs = require('fs');
const path = require('path');
const http = require('http');
const ROOT = path.join(__dirname, '..');
const PORT = 8123;

/* ---------- tiny static server ---------- */
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'application/octet-stream', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.txt': 'text/plain' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]) === '/' ? 'index.html' : decodeURIComponent(req.url.split('?')[0]));
  fs.readFile(p, (e, data) => {
    if (e) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
    res.end(data);
  });
});

/* ---------- clock + raf ---------- */
let vt = 0;
const rafQ = [];
performance.now = () => vt;
globalThis.requestAnimationFrame = cb => { rafQ.push(cb); return rafQ.length; };
globalThis.cancelAnimationFrame = () => {};
function pump(frames, dtMs) {
  for (let i = 0; i < frames; i++) {
    vt += dtMs || 16.7;
    const q = rafQ.splice(0, rafQ.length);
    for (const cb of q) cb(vt);
  }
}

/* ---------- element stubs ---------- */
const listeners = new Map();
function fire(el, type, ev) {
  const ls = listeners.get(el);
  (ls && ls[type] || []).slice().forEach(f => f(ev || { type, target: el, preventDefault() {}, stopPropagation() {} }));
  if (el['on' + type]) el['on' + type](ev || { type, target: el });
}
function ctx2d() {
  return new Proxy({}, {
    get(t, p) {
      if (p === 'canvas') return null;
      if (p === 'measureText') return () => ({ width: 10 });
      if (p === 'createRadialGradient' || p === 'createLinearGradient' || p === 'createPattern')
        return () => ({ addColorStop() {} });
      if (p === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h });
      if (typeof t[p] !== 'undefined') return t[p];
      return () => {};
    },
    set(t, p, v) { t[p] = v; return true; }
  });
}
function makeEl(tag) {
  tag = (tag || 'div').toLowerCase();
  const el = {
    tagName: tag.toUpperCase(), nodeType: 1, children: [], childNodes: [],
    style: new Proxy({ setProperty() {}, removeProperty() {} }, { get(t, p) { return t[p]; }, set(t, p, v) { t[p] = v; return true; } }),
    dataset: {}, attributes: {},
    classList: {
      _s: new Set(),
      add(...c) { c.forEach(x => this._s.add(x)); },
      remove(...c) { c.forEach(x => this._s.delete(x)); },
      toggle(c, f) { if (f === undefined) f = !this._s.has(c); f ? this._s.add(c) : this._s.delete(c); return f; },
      contains(c) { return this._s.has(c); }
    },
    get className() { return [...this.classList._s].join(' '); },
    set className(v) { this.classList._s = new Set(String(v).split(/\s+/).filter(Boolean)); },
    textContent: '', innerHTML: '', id: '', value: '', checked: false,
    offsetWidth: 800, offsetHeight: 600, offsetParent: {}, clientWidth: 800, clientHeight: 600,
    isConnected: true, disabled: false,
    parentNode: null, firstChild: null,
    addEventListener(t, f) { const l = listeners.get(el) || listeners.set(el, {}).get(el); (l[t] = l[t] || []).push(f); },
    removeEventListener(t, f) { const l = listeners.get(el); if (l && l[t]) { const i = l[t].indexOf(f); if (i >= 0) l[t].splice(i, 1); } },
    appendChild(c) { el.children.push(c); el.childNodes.push(c); c.parentNode = el; el.firstChild = el.childNodes[0] || null; return c; },
    insertBefore(c, ref) { el.children.unshift(c); el.childNodes.unshift(c); c.parentNode = el; el.firstChild = el.childNodes[0] || null; return c; },
    removeChild(c) { const i = el.childNodes.indexOf(c); if (i >= 0) { el.childNodes.splice(i, 1); el.children.splice(el.children.indexOf(c), 1); } c.parentNode = null; el.firstChild = el.childNodes[0] || null; return c; },
    replaceChild(n, o) { el.removeChild(o); el.appendChild(n); return o; },
    contains() { return false; }, closest() { return null; }, matches() { return false; },
    querySelector() { return makeEl('div'); }, querySelectorAll() { return []; },
    getAttribute(k) { return el.attributes[k] !== undefined ? el.attributes[k] : null; },
    setAttribute(k, v) { el.attributes[k] = String(v); },
    removeAttribute(k) { delete el.attributes[k]; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 800, height: 600, right: 800, bottom: 600, x: 0, y: 0 }; },
    getContext(kind) { if (kind === '2d') return ctx2d(); return null; },
    requestPointerLock() {}, releasePointerCapture() {}, setPointerCapture() {},
    focus() {}, blur() {}, select() {}, click() { fire(el, 'click'); }, scrollIntoView() {},
    hasPointerCapture() { return false; },
    width: 800, height: 600,
  };
  if (tag === 'img' || tag === 'canvas') { el.width = 4; el.height = 4; }
  if (tag === 'img') {
    let _src = '';
    Object.defineProperty(el, 'src', {
      get() { return _src; },
      set(v) { _src = v; setTimeout(() => fire(el, 'load'), 0); }
    });
    el.decode = () => Promise.resolve();
  }
  return el;
}

/* ---------- document/window ---------- */
const ids = new Map();
const winLs = {};
const documentStub = {
  nodeType: 9, readyState: 'complete', hidden: false, visibilityState: 'visible',
  body: makeEl('body'), documentElement: makeEl('html'),
  activeElement: null, pointerLockElement: null,
  getElementById(id) { if (!ids.has(id)) { const e = makeEl('div'); e.id = id; ids.set(id, e); } return ids.get(id); },
  createElement(tag) { return makeEl(tag); },
  createElementNS(ns, tag) { return makeEl(tag); },
  createTextNode(t) { return { nodeType: 3, textContent: t }; },
  querySelector(sel) {
    // '#id button[data-v="x"]' -> a handle that clicks through the container's real listeners
    const m = sel.match(/^#([\w-]+) button\[data-v="([^"]+)"\]$/);
    if (m) {
      const box = ids.get(m[1]);
      if (box) return {
        click() {
          const btn = { classList: { add() {}, remove() {}, contains: () => false },
            getAttribute: k => (k === 'data-v' ? m[2] : null) };
          fire(box, 'click', { target: { closest: () => btn } });
        }
      };
    }
    return makeEl('div');
  },
  querySelectorAll(sel) { return [makeEl('div'), makeEl('div')]; },
  addEventListener(t, f) { (winLs['doc:' + t] = winLs['doc:' + t] || []).push(f); },
  removeEventListener() {},
  exitPointerLock() {},
};
documentStub.activeElement = documentStub.body;
globalThis.document = documentStub;
globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.addEventListener = (t, f) => { (winLs[t] = winLs[t] || []).push(f); };
globalThis.removeEventListener = () => {};
globalThis.dispatchEvent = () => true;
globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
globalThis.devicePixelRatio = 1;
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {}, removeEventListener() {}, media: '' });
globalThis.getComputedStyle = () => new Proxy({}, { get: () => '' });
globalThis.localStorage = { _m: {}, getItem(k) { return this._m[k] || null; }, setItem(k, v) { this._m[k] = String(v); }, removeItem(k) { delete this._m[k]; } };
if (process.env.SEED) globalThis.localStorage._m['lm_save_v1'] = process.env.SEED;
globalThis.location = { href: 'http://localhost:' + PORT + '/', origin: 'http://localhost:' + PORT, reload() {} };
globalThis.screen = { width: 1920, height: 1080, orientation: { type: 'landscape-primary' } };
globalThis.Image = class { constructor() { return makeEl('img'); } };
globalThis.ProgressEvent = class ProgressEvent extends Event { constructor(type, init = {}) { super(type); Object.assign(this, init); } };
delete globalThis.createImageBitmap;
try { Object.defineProperty(globalThis, 'navigator', { value: { maxTouchPoints: 0, userAgent: 'smoke', platform: 'Test' }, configurable: true }); } catch (e) {}

/* ---------- fetch: serve relative paths from the local server ---------- */
const BLOCK_OP = !!process.env.FALLBACK;
const _fetch = globalThis.fetch;
const abs = u => (typeof u === 'string' && !/^(https?:|data:|blob:|file:)/.test(u)) ? 'http://localhost:' + PORT + '/' + u.replace(/^\/+/, '') : u;
globalThis.fetch = (url, opts) => {
  const u = url instanceof Request ? url.url : url;
  if (BLOCK_OP && typeof u === 'string' && u.includes('/operator/'))
    return _fetch('http://localhost:' + PORT + '/__404__', opts);
  if (typeof u === 'string' && u.includes('.glb')) console.log('[fetch]', u);
  return _fetch(url instanceof Request ? url : abs(url), opts);
};
const _Request = globalThis.Request;
globalThis.Request = class extends _Request { constructor(url, opts) { super(abs(url), opts); } };

/* ---------- run ---------- */
server.listen(PORT, async () => {
  try {
    eval(fs.readFileSync(path.join(ROOT, 'vendor/three.min.js'), 'utf8'));
    const THREE = window.THREE;
    THREE.WebGLRenderer = class {
      constructor(o) {
        this.domElement = (o && o.canvas) || makeEl('canvas');
        this.shadowMap = { enabled: false, type: 0 };
        this.capabilities = { getMaxAnisotropy: () => 4, isWebGL2: true };
        this.outputColorSpace = ''; this.toneMapping = 0; this.toneMappingExposure = 1;
        this.info = { render: {}, memory: {} };
        this.xr = { enabled: false };
      }
      setPixelRatio() {} setSize() {} setClearColor() {} setViewport() {} setScissorTest() {}
      render() {} setAnimationLoop() {} dispose() {} compile() {} forceContextLoss() {}
    };
    eval(fs.readFileSync(path.join(ROOT, 'vendor/gltf-loader.min.js'), 'utf8'));

    const src = fs.readFileSync(path.join(ROOT, 'src/game.js'), 'utf8')
      .replace('LOBBY_OP.init(); window.LOBBY_OP=LOBBY_OP;',
        'LOBBY_OP.init(); window.LOBBY_OP=LOBBY_OP; window.__dbg={OPB:OPB,SOLDIER:SOLDIER,bots:bots,G:G,spawnBot:spawnBot,killBot:killBot,player:player,damagePlayer:damagePlayer,setMode:function(m){pickMode=m;},setMap:function(m){pickMap=m;},setDiff:function(x){pickDiff=x;},applyMap:applyMap,mapExtras:mapExtras,colliders:colliders,walls:arenaWalls,getBND:function(){return BND;},groundVis:function(){return ground.visible;},getSnow:function(){return !!(snowPts&&snowPts.visible);},getRain:function(){return !!(rainPts&&rainPts.visible);},getAmb:function(){return AMB.want;},validate:validateMap,MAPCFG:MAPCFG,floorAt:floorAt,getCAREER:function(){return CAREER;},getACCT:function(){return ACCT;},getPick:function(){return{mode:pickMode,map:pickMap,weap:pickWeap,diff:pickDiff,op:LO.op};},save:saveProgress,startGame:startGame,endGame:endGame,MODECFG:MODECFG,getCTF:function(){return CTF;},getMSN:function(){return MSN;},getPRACTICE:function(){return PRACTICE;},setOps:function(m){pickOps=m;},getLoot:function(){return royaleLoot;},getStations:function(){return buyStations;},getGulagOpp:function(){return G.gulagOpp;},applyPlate:applyPlate,openBuyMenu:openBuyMenu,buyItem:buyItem,gulagStart:gulagStart};');
    eval(src);
    console.log('[smoke] game.js evaluated OK');

    const d = window.__dbg;
    pump(30);
    for (let i = 0; i < 100; i++) { pump(1); await new Promise(r => setTimeout(r, 30)); }
    console.log('[dbg] OPB: gltf=', !!d.OPB.gltf, 'n=', d.OPB.n, '/', d.OPB.kinds.length, 'failed=', !!d.OPB.failed, 'ready=', d.OPB.ready(), 'clips=', d.OPB.clips ? Object.keys(d.OPB.clips).join(',') : '-');
    console.log('[dbg] career xp:', d.getCAREER().xp, 'acct:', JSON.stringify(d.getACCT()), 'picks:', JSON.stringify(d.getPick()));

    const MODE = process.env.MODE || 'tdm';
    if (MODE !== 'tdm') { d.setMode(MODE); d.setDiff('regular'); }
    console.log('[smoke] mode =', MODE);

    const ELEV = { yard:[16,-21,2.7], docks:[-20,0,4.88], dust:[-26,6,3.88], shipment:[0,-13,2.6], frost:[14,-14,2.6],
                   nuke:[-10,-8.5,2.7], rust:[0,0,6.45], raid:[-11,-16,3.78], dome:[16,8,2.5], valley:[38,-34,3.02], region:[68,-70,4.52] };
    if (process.env.MAPS) {
      const bad = [];
      for (const k of ['yard', 'docks', 'dust', 'shipment', 'frost', 'nuke', 'rust', 'raid', 'dome', 'valley', 'region']) {
        d.applyMap(k); pump(3);
        const vis = {}; for (const kk in d.mapExtras) vis[kk] = d.mapExtras[kk].group.visible;
        const stale = Object.keys(vis).filter(kk => kk !== k && vis[kk]);
        if (!vis[k]) bad.push(k + ': extras group not visible');
        if (stale.length) bad.push(k + ': stale groups ' + stale.join(','));
        if (!d.colliders.length) bad.push(k + ': zero colliders');
        const wallVis = d.walls[0].visible;
        if (wallVis !== (k === 'yard')) bad.push(k + ': square walls visible=' + wallVis);
        if ((k === 'shipment') === d.groundVis()) bad.push(k + ': ground visible=' + d.groundVis());
        const b = d.getBND();
        const elev = ELEV[k];
        if (elev) { const fy = d.floorAt(elev[0], elev[1], elev[2]); if (Math.abs(fy - elev[2]) > 0.15) bad.push(k + ': elevated surface ' + fy.toFixed(2) + ' != ' + elev[2]); }
        else bad.push(k + ': no elevation check defined');
        const verrs = d.validate(k);
        if (verrs.length) verrs.forEach(e => bad.push(k + ' validator: ' + e));
        if (d.getAmb() !== (d.MAPCFG[k] && d.MAPCFG[k].amb)) bad.push(k + ': ambience not set');
        if (!!d.MAPCFG[k].rain !== d.getRain()) bad.push(k + ': rain flag mismatch');
        console.log(`[maps] ${k}: bounds=[${b.x0},${b.z0}..${b.x1},${b.z1}] colliders=${d.colliders.length} squareWalls=${wallVis} ground=${d.groundVis()} snow=${d.getSnow()} rain=${d.getRain()} amb=${d.getAmb()} valid=${verrs.length ? verrs.join(';') : 'OK'}`);
      }
      // no shared square-wall colliders on themed-boundary maps
      for (const k of ['docks', 'dust', 'shipment', 'frost', 'nuke', 'rust', 'raid', 'dome', 'valley', 'region']) {
        d.applyMap(k);
        const leak = d.colliders.filter(c => (Math.abs(c.x) > 29 && c.hw >= 1 && c.hd >= 30) || (Math.abs(c.z) > 29 && c.hd >= 1 && c.hw >= 30)).length;
        if (leak) bad.push(k + ': ' + leak + ' square wall colliders still active');
      }
      if (bad.length) { bad.forEach(b => console.error('[maps] FAIL', b)); done(1); }
      console.log('[maps] all 11 maps OK — match will run on shipment');
      d.setMap('shipment');
    }
    if (process.env.PLAY_MAP) d.setMap(process.env.PLAY_MAP); // override which map the match runs on

    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const pumpN = n => { for (let i = 0; i < n; i++) pump(1); };

    if (process.env.MODECHECK) { // boot every mode ~150 frames — catches per-mode init crashes
      const modes = Object.keys(d.MODECFG), badM = [];
      for (const m of modes) {
        d.setMode(m); d.startGame(); pumpN(150); await sleep(5);
        const st = d.G.state, nb = d.bots.length;
        console.log(`[modecheck] ${m}: state=${st} bots=${nb}`);
        if (st !== 'playing') badM.push(m + ': state=' + st);
        if (m !== 'practice' && !nb) badM.push(m + ': zero bots');
      }
      if (badM.length) { badM.forEach(b => console.error('[modecheck] FAIL', b)); done(1); }
      console.log('[smoke] MODECHECK OK'); done(0);
    }

    if (process.env.FLOWCHECK) { // scripted end-to-end checks for the new modes
      const badF = [];
      const tp = (x, z) => { d.player.pos.set(x, 0, z); d.player.y = 0; };

      // --- CTF: pick up enemy flag, run home, capture scores ---
      d.setMode('ctf'); d.startGame(); pumpN(160);
      let ctf = d.getCTF();
      if (!ctf) badF.push('ctf: no CTF object');
      else {
        console.log('[flow] ctf flags at', ctf.r.hx + ',' + ctf.r.hz, 'and', ctf.b.hx + ',' + ctf.b.hz);
        tp(ctf.r.hx, ctf.r.hz); pumpN(30);
        if (ctf.r.carrier !== 'p') badF.push('ctf: flag pickup failed carrier=' + ctf.r.carrier);
        else {
          tp(ctf.b.hx, ctf.b.hz); pumpN(30);
          if (d.G.teamKills !== 1) badF.push('ctf: capture did not score, teamKills=' + d.G.teamKills);
          else console.log('[flow] ctf pickup + capture OK');
        }
      }

      // --- INFECTED: conversion chain ---
      d.setMode('infected'); d.startGame(); pumpN(160);
      const surv0 = d.bots.filter(b => !b.dead && b.team === 0).length;
      const survBot = d.bots.find(b => !b.dead && b.team === 0);
      if (survBot) { d.killBot(survBot, false); pumpN(5); await sleep(1900); pumpN(10); }
      const surv1 = d.bots.filter(b => !b.dead && b.team === 0).length;
      const inf1 = d.bots.filter(b => !b.dead && b.team === 1).length;
      console.log('[flow] infected survivors', surv0, '->', surv1, 'infected:', inf1);
      if (surv1 !== surv0 - 1) badF.push('infected: conversion failed surv ' + surv0 + '->' + surv1);

      // --- OPS holdline: stage -> wave progression ---
      d.setMode('ops'); d.setOps('holdline'); d.startGame(); pumpN(160);
      let msn = d.getMSN();
      if (!msn || msn.id !== 'holdline') badF.push('ops: holdline did not start');
      else {
        d.bots.filter(b => !b.dead).forEach(b => d.killBot(b, false));
        pumpN(60);
        msn = d.getMSN();
        console.log('[flow] holdline wave after clear:', msn && msn.wave, 'bots:', d.bots.filter(b => !b.dead).length);
        if (!msn || msn.wave !== 2) badF.push('ops: wave did not advance, wave=' + (msn && msn.wave));
      }

      // --- OPS intel: grab all 4 caches, exfil completes with a grade ---
      d.setMode('ops'); d.setOps('intel'); d.startGame(); pumpN(160);
      msn = d.getMSN();
      if (!msn || msn.id !== 'intel' || msn.props.length !== 4) badF.push('ops: intel did not start, props=' + (msn && msn.props.length));
      else {
        msn.props.forEach(p => { tp(p.x, p.z); pumpN(20); });
        msn = d.getMSN();
        if (!msn || msn.intel !== 4 || !msn.exfil) badF.push('ops: intel pickups failed intel=' + (msn && msn.intel));
        else {
          tp(msn.exfil.x, msn.exfil.z); pumpN(30);
          if (d.G.state !== 'over') badF.push('ops: intel exfil did not end mission, state=' + d.G.state);
          else console.log('[flow] intel sweep complete — grade', d.G.msnGrade);
        }
      }

      // --- OPS extract: take the knoll, hold, exfil south ---
      d.setMode('ops'); d.setOps('extract'); d.startGame(); pumpN(160);
      msn = d.getMSN();
      if (!msn || msn.id !== 'extract') badF.push('ops: extract did not start');
      else {
        d.player.pos.set(38, 0, -34); d.player.y = 4; pumpN(80); // drop onto the knoll (floor ~3)
        msn = d.getMSN();
        if (!msn || msn.stage < 1) badF.push('ops: knoll stage did not trigger, stage=' + (msn && msn.stage) + ' y=' + d.player.y.toFixed(2));
        else {
          d.bots.filter(b => !b.dead).forEach(b => d.killBot(b, false)); pumpN(40);
          msn = d.getMSN();
          if (!msn || msn.stage !== 2 || !msn.exfil) badF.push('ops: hold stage did not clear, stage=' + (msn && msn.stage));
          else {
            tp(msn.exfil.x, msn.exfil.z); pumpN(30);
            if (d.G.state !== 'over') badF.push('ops: extract exfil did not end mission, state=' + d.G.state);
            else console.log('[flow] extraction complete — grade', d.G.msnGrade);
          }
        }
      }

      // --- PRACTICE: targets registered, infinite ammo, no clock ---
      d.setMode('practice'); d.startGame(); pumpN(160);
      const pr = d.getPRACTICE();
      const t0 = d.G.time;
      pumpN(120);
      if (!pr || pr.length !== 8) badF.push('practice: expected 8 targets, got ' + (pr && pr.length));
      if (d.G.time < t0) badF.push('practice: clock should not tick');
      if (d.G.reserve < 9000) badF.push('practice: reserve should be ~infinite, got ' + d.G.reserve);
      else console.log('[flow] practice targets=' + (pr && pr.length) + ' reserve=' + d.G.reserve + ' time frozen OK');

      // --- ROYALE WZ-LITE: drop, loot, armor, zone stages, gulag, buy ---
      d.setMode('royale'); d.startGame(); pumpN(10);
      const dropY0 = d.player.y;
      pumpN(150);
      if (!d.G.dropping) badF.push('royale: infil drop did not start');
      if (dropY0 < 50) badF.push('royale: drop altitude wrong, y=' + dropY0.toFixed(1));
      if (d.G.weapon !== 'pistol') badF.push('royale: should start with pistol, got ' + d.G.weapon);
      if (d.player.armor !== 100 || d.player.plates !== 2) badF.push('royale: starting kit wrong armor=' + d.player.armor + ' plates=' + d.player.plates);
      const loot0 = d.getLoot(), stns = d.getStations();
      if (!loot0.length) badF.push('royale: no loot spawned');
      if (!stns.length) badF.push('royale: no buy stations');
      console.log('[flow] royale drop y=' + d.player.y.toFixed(0) + ' loot=' + loot0.length + ' stations=' + stns.length + ' weapon=' + d.G.weapon);
      pumpN(400); // ride the drop down
      if (d.G.dropping) badF.push('royale: never landed, y=' + d.player.y.toFixed(1));
      else console.log('[flow] landed at y=' + d.player.y.toFixed(2));
      // loot pickup — plate
      const plate = loot0.find(l => l.kind === 'plate');
      if (!plate) badF.push('royale: no plate loot');
      else { const p0 = d.player.plates; tp(plate.x, plate.z); pumpN(10);
        if (d.player.plates <= p0) badF.push('royale: plate pickup failed ' + p0 + '->' + d.player.plates); }
      // weapon crate pickup
      const wc = d.getLoot().find(l => l.kind === 'weap');
      if (!wc) badF.push('royale: no weapon loot left');
      else { tp(wc.x, wc.z); pumpN(10);
        if (d.G.weapon === 'pistol') badF.push('royale: weapon pickup failed, still pistol'); }
      // armor absorb
      d.player.hp = 100; d.player.armor = 50; d.damagePlayer(40, null); pumpN(5);
      if (d.player.hp !== 100 || d.player.armor !== 10) badF.push('royale: armor did not absorb, hp=' + d.player.hp + ' armor=' + d.player.armor);
      else console.log('[flow] armor absorb OK hp=100 armor=10');
      // health regen
      d.player.armor = 0; d.damagePlayer(30, null); d.G.lastHurtT -= 5000; pumpN(80);
      if (d.player.hp <= 70) badF.push('royale: no regen, hp=' + d.player.hp.toFixed(0));
      else console.log('[flow] regen OK hp=' + d.player.hp.toFixed(0));
      // zone staging — hold -> close -> next stage, centre may move
      const zr0 = d.G.zoneR, ph0 = d.G.zonePhase;
      d.G.zoneT = 0.05; pumpN(30);
      if (d.G.zonePhase !== 'close') badF.push('royale: zone did not enter close phase, phase=' + d.G.zonePhase);
      else { d.G.zoneT = 0.05; pumpN(30);
        if (!(d.G.zoneR < zr0 && d.G.zoneStage >= 1)) badF.push('royale: staged collapse failed r=' + d.G.zoneR.toFixed(0) + ' stage=' + d.G.zoneStage);
        else console.log('[flow] zone staged OK ' + zr0.toFixed(0) + '->' + d.G.zoneR.toFixed(0) + ' stage=' + d.G.zoneStage); }
      // gulag — first death sends player to 1v1, win redeploys
      d.player.hp = 100; d.G.lastHurtT -= 5000;
      d.damagePlayer(9999, null); pumpN(10);
      if (d.G.gulag !== 'fight') badF.push('royale: gulag did not trigger, gulag=' + d.G.gulag + ' spect=' + d.G.spect);
      else {
        const opp = d.getGulagOpp();
        if (!opp || opp.dead) badF.push('royale: no gulag opponent');
        if (Math.abs(d.player.y - 80) > 1) badF.push('royale: gulag altitude wrong y=' + d.player.y);
        console.log('[flow] gulag fight y=' + d.player.y + ' opp=' + (opp && opp.name) + ' oppY=' + (opp && opp.pos.y));
        d.killBot(opp, false); pumpN(10);
        if (d.G.gulag !== null) badF.push('royale: gulag win did not clear state');
        else if (!d.G.dropping && d.player.y < 2) badF.push('royale: redeploy did not drop');
        else console.log('[flow] gulag win -> redeploy OK dropping=' + d.G.dropping);
      }
      // buy station — open, buy plate + self-revive
      pumpN(400); // land from redeploy
      const st0 = stns[0];
      if (st0) {
        tp(st0.x, st0.z); pumpN(15); d.G.cash = 5000; d.openBuyMenu(); // set cash after the walk-in — stray loot pickups don't pollute the check
        if (!d.G.buyOpen) badF.push('royale: buy menu did not open');
        else {
          const pl0 = d.player.plates; d.buyItem(0); d.buyItem(4);
          if (d.G.selfRevive !== true) badF.push('royale: self-revive purchase failed');
          if (d.player.plates !== Math.min(5, pl0 + 1)) badF.push('royale: plate purchase failed ' + pl0 + '->' + d.player.plates);
          if (d.G.cash !== 5000 - 400 - 1500) badF.push('royale: cash wrong after buys, $' + d.G.cash);
          else console.log('[flow] buy station OK cash=$' + d.G.cash + ' plates=' + d.player.plates + ' revive=' + d.G.selfRevive);
        }
      }
      // self-revive on death
      d.G.gulagUsed = true; // isolate self-revive from gulag path
      d.damagePlayer(9999, null); pumpN(10);
      if (d.G.selfRevive || d.G.spect || d.player.hp !== 55) badF.push('royale: self-revive failed hp=' + d.player.hp + ' spect=' + d.G.spect + ' revive=' + d.G.selfRevive);
      else console.log('[flow] self-revive OK hp=55');

      if (badF.length) { badF.forEach(b => console.error('[flow] FAIL', b)); done(1); }
      console.log('[smoke] FLOWCHECK OK'); done(0);
    }

    const start = ids.get('startBtn');
    if (!start) { console.error('[smoke] no startBtn'); process.exit(1); }
    fire(start, 'click');
    console.log('[smoke] startBtn clicked');

    if (MODE === 'duel' || MODE === 'royale') {
      if (process.env.LOSS) {
        pumpN(120);
        d.damagePlayer(99999, new THREE.Vector3(1, 0, 0));
        pumpN(30);
        console.log('[dbg] after lethal hit — state:', d.G.state, 'spect:', d.G.spect, 'endTitle:', JSON.stringify(ids.get('endTitle') && ids.get('endTitle').innerHTML));
        if (MODE === 'royale') { // first death → gulag; dying there → spectator
          if (d.G.gulag === 'fight') {
            console.log('[dbg] gulag triggered — dying inside to test spectate');
            d.damagePlayer(99999, new THREE.Vector3(1, 0, 0)); pumpN(30);
          }
          if (d.G.state === 'playing' && d.G.spect === true) {
            d.endGame(false); pumpN(10);
            if (d.G.state === 'over') { console.log('[smoke] ROYALE LOSS+gulag+spectate path OK'); done(0); }
          }
          console.error('[smoke] ROYALE gulag/spectate path broken — gulag:', d.G.gulag, 'spect:', d.G.spect); done(1);
        }
        if (d.G.state === 'over') { console.log('[smoke]', MODE.toUpperCase(), 'LOSS path OK'); done(0); }
        console.error('[smoke]', MODE.toUpperCase(), 'loss path broken'); done(1);
      }
      const need = MODE === 'duel' ? 10 : 8;
      let won = false;
      for (let k = 0; k < need + 4 && d.G.state === 'playing'; k++) {
        d.player.hp = 1e9; d.player.pos.set(0, 0, 24);
        pumpN(30);
        await sleep(MODE === 'duel' ? 1000 : 120);
        const alive = d.bots.filter(b => !b.dead);
        if (!alive.length) break;
        d.killBot(alive[0], true);
        pumpN(10);
        if (d.G.state === 'over') { won = true; break; }
      }
      pumpN(60);
      console.log('[dbg] end state:', d.G.state, 'kills:', d.G.kills, 'enemyKills:', d.G.enemyKills,
        'bots alive:', d.bots.filter(b => !b.dead).length,
        'endTitle:', JSON.stringify(ids.get('endTitle') && ids.get('endTitle').innerHTML));
      if (won) {
        d.save();
        const saved = JSON.parse(localStorage._m['lm_save_v1'] || 'null');
        console.log('[dbg] saved career.xp:', saved && saved.career && saved.career.xp, 'pick:', JSON.stringify(saved && saved.pick));
        console.log('[smoke]', MODE.toUpperCase(), 'WIN path OK'); done(0);
      }
      console.error('[smoke]', MODE.toUpperCase(), 'did not reach a win'); done(1);
    }

    let err = null, frames = 0;
    try {
      for (let i = 0; i < 2100; i++) {
        pump(1); frames++;
        const dropPt = ELEV[d.getPick().map];
        if (i === 400 && dropPt) { // drop test — land on this map's elevated floor, not y=0
          d.player.pos.set(dropPt[0], 0, dropPt[1]); d.player.y = 8; d.player.vy = 0;
        }
        if (i === 500 && dropPt) {
          const emsg = Math.abs(d.player.y - dropPt[2]) > 0.2 ? 'BAD y=' + d.player.y.toFixed(2) : 'OK y=' + d.player.y.toFixed(2);
          console.log('[maps] drop-to-floor:', emsg);
          if (emsg.startsWith('BAD')) { console.error('[smoke] floor landing broken'); done(1); }
          d.player.pos.set(0, 0, 24); d.player.y = 0; d.player.vy = 0;
        }
        if (i % 300 === 0) {
          const b0 = d.bots.find(b => b.team === 1 && !b.dead) || d.bots[0];
          const t0 = d.bots.find(b => b.team === 0 && !b.dead);
          console.log('[dbg f' + i + '] t=' + d.G.time.toFixed(0), 'pos', b0.pos.x.toFixed(1) + ',' + b0.pos.z.toFixed(1),
            'canSee', b0.canSee, 'aimW', (b0.mesh.userData.aimW || 0).toFixed(2),
            'sprint', b0.sprinting, 'cover', !!b0.cover, 'burst', b0.burst,
            'allyDist', t0 ? Math.hypot(t0.pos.x - b0.pos.x, t0.pos.z - b0.pos.z).toFixed(1) : '-');
        }
        if (i % 50 === 0) await sleep(5);
      }
    } catch (e) { err = e; }
    if (err) { console.error('[smoke] MATCH CRASH at frame', frames, ':', err.stack || err); done(1); }
    console.log('[dbg] bots:', d.bots.length, 'op:', d.bots.filter(b => b.mesh.userData.op).length,
      'model:', d.bots.filter(b => b.mesh.userData.model && !b.mesh.userData.op).length,
      'procedural:', d.bots.filter(b => !b.mesh.userData.model).length,
      'score:', d.G.teamKills, '-', d.G.enemyKills, 'state:', d.G.state);
    console.log('[smoke] PASS');
    done(0);
  } catch (e) {
    console.error('[smoke] CRASH:', e.stack || e);
    done(1);
  }
});
function done(code) { try { server.close(); } catch (e) {} process.exit(code); }
