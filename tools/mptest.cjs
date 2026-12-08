// Two-window multiplayer test: both clients QUICKMATCH into the same room,
// then verify each sees the other as an interpolated np rig.
// node tools/mptest.cjs
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const ARGS = ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion'];
  // two separate browser instances — each page is the only tab, so neither gets occluded/throttled
  const browsers = [];
  const errs = [];
  async function mk(tag) {
    const br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ARGS, defaultViewport: { width: 1280, height: 720 } });
    browsers.push(br);
    const page = await br.newPage();
    page.on('console', m => { if (m.type() === 'error' && !/AudioContext|WebAudio|ERR_FAILED/.test(m.text())) errs.push(tag + ': ' + m.text().slice(0, 200)); }); // headless Chrome has no audio device — that noise isn't a game bug
    page.on('pageerror', e => errs.push(tag + ' pageerror: ' + String(e).slice(0, 300)));
    await page.goto((process.env.MPTEST_URL || 'http://localhost:8787') + '/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 120000 });
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) {
      if (await page.evaluate('!!window.__netJoin').catch(() => false)) return page;
      await sleep(1000);
    }
    throw new Error(tag + ' hooks never installed');
  }
  const A = await mk('A'), B = await mk('B');
  console.log('HOOKS READY');

  await A.evaluate('__netJoin()');
  await B.evaluate('__netJoin()');

  // both should land in the online room — roster fills live until deploy
  async function waitRoom(p) {
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      const n = await p.evaluate('__net()').catch(() => null);
      if (n && n.open && n.inRoom && (n.roster || []).length >= 2) return n;
      await sleep(800);
    }
    return null;
  }
  const ra = await waitRoom(A), rb = await waitRoom(B);
  console.log('A room', JSON.stringify(ra && ra.roster), '| visible:', ra && await A.evaluate('document.getElementById("mpRoom").style.display'));
  console.log('B room', JSON.stringify(rb && rb.roster), '| visible:', rb && await B.evaluate('document.getElementById("mpRoom").style.display'));
  if (!ra || !rb) { console.log('FAIL: room/roster never filled'); process.exit(1); }
  const roomOk = ra.roster.length === 2 && rb.roster.length === 2 &&
    ra.roster.some(r => r.team === 0) && ra.roster.some(r => r.team === 1);

  await A.evaluate('document.getElementById("mpDeploy").click()');
  await B.evaluate('document.getElementById("mpDeploy").click()');

  // both should land in the same live MP match
  async function waitMp(p, tag) {
    const t0 = Date.now();
    while (Date.now() - t0 < 40000) {
      const s = await p.evaluate('(function(){var n=__net?__net():{},i=__shotInfo?__shotInfo():{};return {open:n.open,mp:n.mp,id:n.id,team:n.team,nr:n.n,state:i.state,pm:i.prematch,cd:i.cd};})()').catch(() => null);
      if (s && s.open && s.mp && s.state === 'playing' && s.pm <= 0 && s.cd <= 0) return s;
      await sleep(800);
    }
    return null;
  }
  const sa = await waitMp(A, 'A'), sb = await waitMp(B, 'B');
  console.log('A', JSON.stringify(sa));
  console.log('B', JSON.stringify(sb));
  if (!sa || !sb) { console.log('FAIL: not in MP match'); await browser.close(); process.exit(1); }

  // fill bots can chain-frag the subjects mid-probe — freeze the sim AI on BOTH
  // clients (whichever is host this run) and protect both subjects
  await A.evaluate('__testBots(1)').catch(() => {});
  await B.evaluate('__testBots(1)').catch(() => {});
  await A.evaluate('__testProt(90)').catch(() => {});
  await B.evaluate('__testProt(90)').catch(() => {});

  // teleport A to a distinctive spot — B's remote rig must track it
  let okAB = false, okBA = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 60000 && !(okAB && okBA)) { // headless evals crawl — each iteration is ~4 slow round-trips
    await A.evaluate('__testTp(5,5,0.5)').catch(() => {});
    await B.evaluate('__testTp(-8,-6,-2.0)').catch(() => {}); // fill bots can frag mid-probe — re-land on respawn
    const na = await A.evaluate('__net()'), nb = await B.evaluate('__net()');
    // A's view of B: remote at (-8,-6); B's view of A: remote at (5,5)
    if (na.remotes && na.remotes.length) {
      const r = na.remotes[0];
      if (!r.dead) okAB = okAB || (Math.abs(r.p[0] - (-8)) < 2.5 && Math.abs(r.p[2] - (-6)) < 2.5); // a dead rig is frozen by design — wait for the revive; latch once tracked
    }
    if (nb.remotes && nb.remotes.length) {
      const r = nb.remotes[0];
      if (!r.dead) okBA = okBA || (Math.abs(r.p[0] - 5) < 2.5 && Math.abs(r.p[2] - 5) < 2.5);
    }
    await sleep(500);
  }
  const na = await A.evaluate('__net()'), nb = await B.evaluate('__net()');
  console.log('A sees', JSON.stringify(na.remotes));
  console.log('B sees', JSON.stringify(nb.remotes));
  console.log('A me', JSON.stringify(na.me), '| B me', JSON.stringify(nb.me));

  // ---- P2 combat: A shoots B's rig → B's own HP drops → death → revive ----
  const bIdOnA = (na.remotes || [])[0] && na.remotes[0].id;
  let hitOk = false, deadOk = false, reviveOk = false, feedOk = false, rigDeadOk = false;
  await B.evaluate('__testProt(0)'); // B must be killable for the shoot/death/revive phase
  await B.evaluate('__testGod(0)');
  await A.evaluate('__testStun(60)').catch(() => {}); // host's fill bots would frag B mid-check — hold their fire
  await B.evaluate('__testStun(60)').catch(() => {});
  await B.evaluate('__testTp(0,8,0)'); await sleep(1600); // open ground, let the snap land
  const hpB0 = await B.evaluate('__shotInfo().hp');
  const d0 = await A.evaluate('__net().deadSeen||0').catch(() => 0), rv0 = await A.evaluate('__net().revived||0').catch(() => 0); // baselines — a warmup frag already bumped the counters
  if (bIdOnA) {
    for (let i = 0; i < 8; i++) {
      const r = await A.evaluate('__mpShootAt(' + bIdOnA + ')');
      if (i === 0) console.log('shot result', JSON.stringify(r));
      const bHp = await B.evaluate('__shotInfo().hp').catch(() => null);
      if (bHp !== null && bHp < hpB0) hitOk = true;
      if (bHp !== null && bHp <= 0) { deadOk = true; break; }
      const dn = await A.evaluate('__net().deadSeen||0').catch(() => 0); // authoritative — eval round-trips routinely miss the hp=0 frame before respawn
      if (dn > d0) { hitOk = true; deadOk = true; break; }
      await sleep(350);
    }
    // dead broadcast must land on A — poll the deadSeen counter + NET.lastFeed (DOM feed items expire in 3.6s, evaluate round-trips are seconds under SwiftShader stalls)
    const t1 = Date.now();
    while (Date.now() - t1 < 16000) {
      const n2 = await A.evaluate('(__testStun(60),__net())'), _s2 = await B.evaluate('__testStun(60)').catch(() => null);
      if ((n2.deadSeen || 0) > d0) { rigDeadOk = true; feedOk = /You ▸ .+? ▸/.test(n2.lastFeed || ''); break; } // feed now names the real weapon — assert the killer▸weapon▸victim shape, not a fixed gun
      await sleep(400);
    }
    const n2 = await A.evaluate('__net()');
    console.log('B probe', JSON.stringify(await B.evaluate('__mpProbe()')));
    console.log('A msglog', JSON.stringify(n2.log));
    console.log('after kill — A remote', JSON.stringify(n2.remotes[0] || null), '| feed', JSON.stringify(n2.lastFeed));
    // B respawns (respawnT ~1.6s) → snap hp>0 → A's rig revives (revived counter is deterministic)
    const t2 = Date.now();
    while (Date.now() - t2 < 26000) {
      const n3 = await A.evaluate('(__testStun(60),__net())'), _s3 = await B.evaluate('__testStun(60)').catch(() => null);
      if ((n3.revived || 0) > rv0 || (n3.remotes[0] && !n3.remotes[0].dead)) { reviveOk = true; break; } // counter OR the rig standing — either proves the revive landed
      await sleep(400);
    }
    const n3 = await A.evaluate('__net()');
    const bHp2 = await B.evaluate('__shotInfo().hp').catch(() => null);
    console.log('after respawn — A remote dead?', n3.remotes[0] && n3.remotes[0].dead, '| revived', n3.revived, '| B hp', bHp2);
  }

  await A.screenshot({ path: 'mp_a.png' });
  await B.screenshot({ path: 'mp_b.png' });

  const issues = [];
  if (!roomOk) issues.push('room roster wrong — expected 2 players on opposite teams');
  if (!((na.remotes || []).length >= 1 && (nb.remotes || []).length >= 1)) issues.push('a client saw zero remotes');
  if (!okAB) issues.push('A did not track B\'s position');
  if (!okBA) issues.push('B did not track A\'s position');
  if (!hitOk) issues.push('hit relay failed — victim HP never dropped');
  if (!deadOk) issues.push('victim never died');
  else if (!rigDeadOk) issues.push('dead broadcast missed — rig still standing');
  if (!reviveOk) issues.push('respawn revive failed — rig stayed dead');
  if (!feedOk) issues.push('killfeed missing the player-vs-player line');
  if (errs.length) issues.push(errs.length + ' console errors: ' + errs.slice(0, 4).join(' | '));
  console.log('ISSUES', issues.length ? issues.join(' | ') : 'none');
  for (const br of browsers) await br.close();
  process.exit(issues.length ? 1 : 0);
})().catch(e => { console.log('FATAL', String(e).slice(0, 400)); process.exit(1); });
