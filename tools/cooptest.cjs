// Co-op waves end-to-end: both clients quickmatch into a 'coop' room, deploy together,
// then verify: horde rigs sync to guests, guests can damage host sims, wave progression
// rolls on the host and mirrors over the wire, horde sims target remote players, dead
// players spectate, and a full squad wipe ends the room.
// node tools/cooptest.cjs
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const ARGS = ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    '--disable-features=CalculateNativeWinOcclusion'];
  const browsers = [];
  const errs = [];
  async function mk(tag) {
    const br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ARGS, defaultViewport: { width: 1280, height: 720 } });
    browsers.push(br);
    const page = await br.newPage();
    page.on('console', m => { if (m.type() === 'error' && !/AudioContext|WebAudio|ERR_FAILED/.test(m.text())) errs.push(tag + ': ' + m.text().slice(0, 200)); });
    page.on('pageerror', e => errs.push(tag + ' pageerror: ' + String(e).slice(0, 300)));
    await page.evaluateOnNewDocument(() => { try { localStorage.setItem('lm_mpMode', 'coop'); } catch (e) {} }); // picked before the game boots — prefMode is read once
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
  console.log('A room', JSON.stringify(ra && ra.roster));
  console.log('B room', JSON.stringify(rb && rb.roster));
  if (!ra || !rb) { console.log('FAIL: room never filled'); process.exit(1); }
  const allSquad = ra.roster.every(r => r.team === 0) && rb.roster.every(r => r.team === 0);

  await A.evaluate('document.getElementById("mpDeploy").click()');
  await B.evaluate('document.getElementById("mpDeploy").click()');

  async function waitMp(p) {
    const t0 = Date.now();
    while (Date.now() - t0 < 45000) {
      const s = await p.evaluate('(function(){var n=__net?__net():{},i=__shotInfo?__shotInfo():{};return {open:n.open,mp:n.mp,id:n.id,mode:i.mode,state:i.state,pm:i.prematch,cd:i.cd,wave:i.wave,alive:i.alive,botsN:i.botsN,t:i.t};})()').catch(() => null);
      if (s && s.open && s.mp && s.mode === 'waves' && s.state === 'playing' && s.pm <= 0 && s.cd <= 0) return s;
      await sleep(800);
    }
    return null;
  }
  const sa = await waitMp(A), sb = await waitMp(B);
  console.log('A', JSON.stringify(sa));
  console.log('B', JSON.stringify(sb));
  if (!sa || !sb) { console.log('FAIL: not in a co-op waves match'); process.exit(1); }

  const HOST = sa.id < sb.id ? A : B, GUEST = sa.id < sb.id ? B : A; // lowest id owns the sim
  const htag = sa.id < sb.id ? 'A' : 'B', gtag = sa.id < sb.id ? 'B' : 'A';
  console.log('host is', htag, '| guest is', gtag);

  const hSims = ((await HOST.evaluate('__net()')).remotes || []).filter(r => typeof r.id === 'string');
  const gRigs = ((await GUEST.evaluate('__net()')).remotes || []).filter(r => r.team === 1);
  console.log('host sims', JSON.stringify(hSims.map(r => r.id + ':' + r.hp)));
  console.log('guest sees', JSON.stringify((await GUEST.evaluate('__net()')).remotes.map(r => r.id + ':' + r.team)));

  // horde AI stays live the whole probe — targeting + hunting are under test.
  // both fighters are unkillable so stray fire can't end phases early.
  await HOST.evaluate('__testGod(1); __testProt(90)').catch(() => {});
  await GUEST.evaluate('__testGod(1); __testProt(90)').catch(() => {});

  // P1 — horde sims must pick a remote squadmate as prey (pickTarget + botsFight fix)
  // park the guest dead-center near a sim, then watch __botTgt flip to a rig id
  let huntOk = false;
  if (gRigs.length) {
    const rp = (await HOST.evaluate('__net()')).remotes.find(r => r.id === gRigs[0].id);
    await GUEST.evaluate('__testTp(' + ((rp ? rp.p[0] : 0) + 5) + ',' + (rp ? rp.p[2] : 0) + ',0)');
    const t1 = Date.now();
    while (Date.now() - t1 < 15000) {
      const tg = await HOST.evaluate('__botTgt()');
      const hunters = tg.filter(b => b.tgt && b.tgt !== 'player' && b.tgt !== 'bot');
      if (hunters.length) { huntOk = true; console.log('hunt: sims targeting rigs —', JSON.stringify(hunters.map(h => h.id + '>' + h.tgt))); break; }
      await sleep(600);
    }
    if (!huntOk) console.log('hunt: targets stayed', JSON.stringify((await HOST.evaluate('__botTgt()')).map(b => b.id + '>' + b.tgt)));
  }

  // P2 — guest shoots a horde rig → the host's sim takes the damage (server-side team check)
  let hurtOk = false, killOk = false;
  if (gRigs.length) {
    const rig0 = gRigs[0];
    const hp0 = ((await HOST.evaluate('__net()')).remotes.find(r => r.id === rig0.id) || {}).hp;
    const d0 = await GUEST.evaluate('__net().deadSeen||0');
    for (let i = 0; i < 12; i++) {
      await GUEST.evaluate('__mpShootAt(' + JSON.stringify(rig0.id) + ')');
      const now = ((await HOST.evaluate('__net()')).remotes.find(r => r.id === rig0.id) || {});
      if (!hurtOk && now.hp < (hp0 || 100)) hurtOk = true;
      if ((await GUEST.evaluate('__net().deadSeen||0')) > d0) { killOk = true; hurtOk = true; break; } // the kill is itself proof the hit claims landed
      await sleep(300);
    }
    console.log('guest->horde:', rig0.id, 'hp', hp0, '→', JSON.stringify(((await HOST.evaluate('__net()')).remotes.find(r => r.id === rig0.id) || {})), '| deadSeen', await GUEST.evaluate('__net().deadSeen||0'));
  }

  // P3 — clear the rest of wave 1 → wave 2 rolls on host, mirrors to guest
  await HOST.evaluate('__testTime(150)'); await GUEST.evaluate('__testTime(150)'); // headless evals crawl — the 3:00 clock can expire mid-probe before the P4 reset
  let hostWave2 = false, guestWave2 = false;
  {
    for (let pass = 0; pass < 6; pass++) { // spawnQ drains 1 sim/frame — a queued sim can land after the first sweep; re-sweep until none alive
      await HOST.evaluate('__testTime(150)'); // each eval costs ~15s wall-clock — top up the match clock every pass or it expires mid-clear
      const sims1 = ((await HOST.evaluate('__net()')).remotes || []).filter(r => typeof r.id === 'string' && !r.dead);
      if (!sims1.length && pass > 0) break;
      for (const s of sims1) {
        for (let i = 0; i < 10; i++) {
          await HOST.evaluate('__testTime(150)'); // one shot-cycle ≈ two evals — keep the clock alive inside the inner loop too
          await HOST.evaluate('__mpShootAt(' + JSON.stringify(s.id) + ')');
          const cur = ((await HOST.evaluate('__net()')).remotes.find(r => r.id === s.id) || {});
          if (cur.dead) break;
          await sleep(250);
        }
      }
      await sleep(1200); // let the drain catch up before re-snapshotting
    }
    console.log('after clear — host remotes', JSON.stringify((await HOST.evaluate('__net()')).remotes.map(r => r.id + ':' + (r.dead ? 'D' : 'A') + ':' + r.hp)), '| alive', await HOST.evaluate('__shotInfo().alive'));
    const t2 = Date.now();
    while (Date.now() - t2 < 15000 && !(hostWave2 && guestWave2)) {
      await HOST.evaluate('__testTime(150)'); // wave-wait polls for up to 15s — clock must outlive it
      const hw = await HOST.evaluate('__shotInfo()'), gw = await GUEST.evaluate('__shotInfo()');
      if (hw.wave >= 2) hostWave2 = true;
      if (gw.wave >= 2) guestWave2 = true;
      await sleep(600);
    }
    console.log('waves — host:', await HOST.evaluate('__shotInfo().wave'), '| guest:', await GUEST.evaluate('__shotInfo().wave'), '| t:', await HOST.evaluate('__shotInfo().t'));
  }

  // P4 — guest goes DOWN (DBNO, not dead) → host crawls over and revives → guest dies again → bleeds out → spectates
  await HOST.evaluate('__testTime(120)'); // headless evals crawl under SwiftShader — reset the match clock so a 3:00 timeout can't end the game mid-probe
  await GUEST.evaluate('__testGod(0); __testHurt(999)');
  await sleep(1500);
  const gDown = await GUEST.evaluate('JSON.stringify(__wipeProbe())');
  const downOk = /"downed":true/.test(gDown) && /"spect":false/.test(gDown);
  console.log('guest after hurt:', gDown);
  await sleep(1200);
  console.log('host sees:', await HOST.evaluate('JSON.stringify(__wipeProbe().rdead)'));
  // host walks to the guest and holds F — revive takes 2.2s
  await HOST.evaluate('(function(){var w=__wipeProbe(); if(w.dpos) __testTp(w.dpos[0]+0.3, w.dpos[1]); })()'); // stand on the downed rig — inside arm's reach
  await HOST.evaluate('__testKey("KeyF",true)');
  const tr = Date.now(); let revOk = false;
  while (Date.now() - tr < 12000) {
    await HOST.evaluate('__testTime(150)'); // revive polls ~15s — keep the clock alive through it
    const gd = await GUEST.evaluate('JSON.stringify(__wipeProbe())').catch(() => null);
    if (gd && /"downed":false/.test(gd) && /"hp":55/.test(gd)) { revOk = true; break; }
    await sleep(800);
  }
  await HOST.evaluate('__testKey("KeyF",false)');
  console.log('revive — guest:', await GUEST.evaluate('JSON.stringify({hp:__wipeProbe().hp,dn:__wipeProbe().downed})'));
  await HOST.evaluate('__testTp(-20,-20)'); // pull the host clear before the next drop
  // guest drops again → second hit bleeds the clock out instantly → real death → spectate
  await GUEST.evaluate('__testHurt(999)');
  await sleep(400);
  await GUEST.evaluate('__testHurt(999)'); // bleeding + under fire → bleed-out
  await sleep(2500);
  const gSpec = await GUEST.evaluate('__shotInfo()');
  const spectOk = gSpec.spect === true && gSpec.state === 'playing';
  console.log('guest after bleed-out:', JSON.stringify({ state: gSpec.state, spect: gSpec.spect, t: gSpec.t }));
  await sleep(1500); // let the 'dead' broadcast reach the host's roster check
  const hostStill = await HOST.evaluate('__shotInfo()');
  console.log('host while guest dead:', JSON.stringify({ state: hostStill.state, t: hostStill.t }));

  // P5 — host dies too → squad wipe → 'wave lost' broadcast ends the guest's spectate too
  console.log('host pre-death probe:', await HOST.evaluate('JSON.stringify(__wipeProbe())').catch(() => 'n/a'));
  await HOST.evaluate('__testGod(0); __testHurt(999)');
  const t4 = Date.now(); let wipeOk = false, hostEnd = 'playing';
  while (Date.now() - t4 < 12000) {
    const gs = await GUEST.evaluate('__shotInfo()').catch(() => null);
    const hs = await HOST.evaluate('__shotInfo()').catch(() => null);
    if (hs) hostEnd = hs.state;
    if (gs && gs.state !== 'playing' && hs && hs.state !== 'playing') { wipeOk = true; break; }
    await sleep(700);
  }
  if (!wipeOk) console.log('host post-death probe:', await HOST.evaluate('JSON.stringify(__wipeProbe())').catch(() => 'n/a'));
  const hEnd = await HOST.evaluate('__shotInfo()'), gEnd = await GUEST.evaluate('__shotInfo()');
  console.log('end states — host:', hEnd.state, '| guest:', gEnd.state);
  if (hEnd.state !== 'playing' && gEnd.state !== 'playing') wipeOk = true; // evals crawl under SwiftShader — the terminal states are the verdict, not the poll cadence

  const issues = [];
  if (!allSquad) issues.push('roster not all team 0 — co-op squadding failed');
  if (!gRigs.length) issues.push('guest saw zero horde rigs — +b never landed');
  if (!hSims.length) issues.push('host spawned zero wave sims');
  if (!huntOk) issues.push('horde never targeted the guest rig — botsFight/pickTarget still host-only');
  if (!hurtOk) issues.push('guest could not damage a horde sim — friendly-gate still swallowing hits');
  if (!killOk) issues.push('guest kill never broadcast — bdead path broken');
  if (!hostWave2) issues.push('wave 2 never rolled on the host');
  if (!guestWave2) issues.push('wave 2 never mirrored to the guest — wave wire msg broken');
  if (!downOk) issues.push('guest never entered DBNO — downed path broken (got ' + gDown + ')');
  if (!revOk) issues.push('squadmate revive never landed — rev wire/interaction broken');
  if (!spectOk) issues.push('dead guest did not spectate — co-op permadeath path broken (got ' + gSpec.state + ')');
  if (hostStill.state !== 'playing') issues.push('host match ended when only the guest died — wipe check too eager (got ' + hostStill.state + ')');
  if (!wipeOk) issues.push('squad wipe never ended both clients — wave lost broadcast broken');
  if (hEnd.state === 'playing') issues.push('host never ended after the wipe');
  if (errs.length) issues.push(errs.length + ' console errors: ' + errs.slice(0, 4).join(' | '));
  console.log('ISSUES', issues.length ? issues.join(' | ') : 'none');
  for (const br of browsers) await br.close();
  process.exit(issues.length ? 1 : 0);
})().catch(e => { console.log('FATAL', String(e).slice(0, 400)); process.exit(1); });
