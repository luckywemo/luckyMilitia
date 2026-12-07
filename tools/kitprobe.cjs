// Probe: do +b announces reach the second client, do stations spawn, do kits drop?
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const ARGS = ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required',
    '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  const errs = [];
  async function mk(tag) {
    const br = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ARGS, defaultViewport: { width: 1280, height: 720 } });
    const page = await br.newPage();
    page.on('console', m => { if (m.type() === 'error' && !/AudioContext|WebAudio/.test(m.text())) errs.push(tag + ': ' + m.text().slice(0, 200)); });
    page.on('pageerror', e => errs.push(tag + ' pageerror: ' + String(e).slice(0, 300)));
    await page.goto((process.env.MPTEST_URL || 'http://localhost:8787') + '/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 120000 });
    const t0 = Date.now();
    while (Date.now() - t0 < 90000) { if (await page.evaluate('!!window.__netJoin').catch(() => false)) return page; await sleep(1000); }
    throw new Error(tag + ' hooks never installed');
  }
  const A = await mk('A'), B = await mk('B');
  await A.evaluate('__netJoin()'); await B.evaluate('__netJoin()');
  await sleep(3000);
  await A.evaluate('document.getElementById("mpDeploy").click()');
  await B.evaluate('document.getElementById("mpDeploy").click()');
  await sleep(9000); // let bots drain + fight a bit
  const probe = `(function(){var n=__net();return {log:n.log,n:n.n,deadSeen:n.deadSeen||0,remotes:n.remotes.map(function(r){return r.id+':'+r.name+':'+r.team+':'+(r.dead?'dead':'');}),state:__shotInfo().state,drops:__shotInfo().drops};})()`;
  const ra = await A.evaluate(probe), rb = await B.evaluate(probe);
  console.log('A', JSON.stringify(ra));
  console.log('B', JSON.stringify(rb));
  // kit check: does the medkit path exist — count medkit/medstn items in the scene
  const lootQ = `(function(){var r=[];var L=(window.__lootPeek?__lootPeek():null);return L;})()`;
  // fallback: probe via __shotInfo drops + a fresh eval of the loot list if exposed
  console.log('drops A/B:', ra.drops, rb.drops, '| deadSeen A/B:', ra.deadSeen, rb.deadSeen);
  // deterministic wire-death check: A (host) kills one of its own branded enemy sim
  // bots — the bdead sweep must carry dk/ld so B spawns the same drops
  const target = (ra.remotes || []).map(r => r.split(':')).find(r => r[0][0] === 'b' && r[2] === '1' && r[3] !== 'dead');
  if (target) {
    await A.evaluate('__testBots(1)'); // freeze the sims — a wandering target whiffs every aimed shot and reads as a wire failure
    for (let i = 0; i < 10; i++) { await A.evaluate(`__mpShootAt('${target[0]}')`).catch(() => null); await sleep(300); }
    await sleep(1500);
    const rb2 = await B.evaluate(probe);
    console.log('after A kills', target[0], '— B deadSeen:', rb2.deadSeen, '| B drops:', rb2.drops, rb2.deadSeen > 0 ? '| WIRE DEATH: RX' : '| WIRE DEATH: MISSING');
  } else console.log('no branded enemy bot on A to shoot');
  // no-regen assertion: wound B, freeze all further damage with spawnProt, wait well
  // past the old 3.5s regen delay — hp must NOT rise (medkits are the only heal now)
  await A.evaluate('__testStun(20)');
  await B.evaluate('__testTp(-20,20,0)');
  let wounded = false;
  for (let i = 0; i < 20 && !wounded; i++) { wounded = await B.evaluate('__testWound(60)'); if (!wounded) await sleep(500); } // retry until B is alive to wound
  await B.evaluate('__testProt(60)'); // block all damage — hp can only move via regen (which must be gone)
  await sleep(500);
  const hp0 = await B.evaluate('__shotInfo().hp');
  await sleep(4500);
  const hp1 = await B.evaluate('__shotInfo().hp');
  const noRegen = wounded && hp0 <= 60 && hp1 <= hp0;
  console.log('B no-regen check: hp after wound =', hp0, '→ 4.5s later =', hp1, '| NO-REGEN:', noRegen ? 'PASS' : 'FAIL');
  if (errs.length) console.log('ERRORS:\n' + errs.join('\n'));
  process.exit(noRegen ? 0 : 1);
})();
