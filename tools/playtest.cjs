// Automated playtest: node tools/playtest.cjs <mode.map> [playSeconds] [tag]
// Loads #shot=mode.map, engages __botPlay autopilot, samples __shotInfo+__probeGuns
// every 2s, captures screenshots, reports anomalies + console errors.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const shot = process.argv[2] || 'ffa.dust';
  const playS = parseInt(process.argv[3] || '55', 10);
  const tag = process.argv[4] || 'pt';
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1280,720'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 300)));
  page.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url().split('/').pop()); });
  await page.goto('http://localhost:8787/#shot=' + shot, { waitUntil: 'domcontentloaded', timeout: 120000 });

  // wait for the match to actually start (prematch+countdown)
  let t0 = Date.now(), started = false;
  while (Date.now() - t0 < 25000) {
    const st = await page.evaluate('window.__shotInfo?JSON.stringify({s:__shotInfo().state,cd:__shotInfo().cd,pm:__shotInfo().prematch}):null').catch(() => null);
    if (st) { const o = JSON.parse(st); if (o.s === 'playing' && o.cd <= 0 && o.pm <= 0) { started = true; break; } }
    await new Promise(r => setTimeout(r, 1000));
  }
  console.log('STARTED', started);
  await page.evaluate('__botPlay(1)');

  const samples = [];
  let shots = 0;
  const end = Date.now() + playS * 1000;
  while (Date.now() < end) {
    const s = await page.evaluate('(function(){var i=__shotInfo?__shotInfo():{},g=__probeGuns?__probeGuns():{};return {hp:i.hp,k:i.kills,d:i.deaths,sc:i.score,resp:+i.respawn,bots:i.alive,mmE:i.mmE,tps:i.tps,tpsN:i.tpsNear,tpsV:i.tpsV,gunV:i.gunV,heli:i.heli,smk:i.smkN,ping:i.ping,val:i.val,orph:(g.orphans||[]).length,pos:g.pp};})()').catch(e => ({ err: String(e).slice(0, 120) }));
    s.t = Math.round((Date.now() - t0) / 1000);
    samples.push(s);
    if ((shots === 0 && s.t > 8) || (shots === 1 && s.t > playS * 0.55) || (shots === 2 && s.t > playS - 4)) {
      await page.screenshot({ path: tag + '_' + shots + '.png' }); shots++;
    }
    await new Promise(r => setTimeout(r, 2000));
  }
  await page.evaluate('__botPlay(0)');
  const fin = await page.evaluate('__shotInfo()').catch(() => null);

  console.log('SAMPLES');
  samples.forEach(s => console.log(' ', JSON.stringify(s)));
  console.log('FINAL', JSON.stringify(fin));
  // anomaly heuristics
  const issues = [];
  const kills = samples.map(s => s.k || 0), deaths = samples.map(s => s.d || 0);
  const fired = fin && fin.gmColor !== undefined;
  if (fin && fin.val && fin.val.length) issues.push('map validation: ' + JSON.stringify(fin.val));
  if (samples.some(s => (s.orph || 0) > 0)) issues.push('orphaned gunHolders detected');
  if (samples.every(s => (s.k || 0) === 0)) issues.push('autopilot never killed anyone — check aim/fire');
  const poss = samples.filter(s => s.pos).map(s => s.pos);
  if (poss.length > 3 && poss.every(p => Math.abs(p[0] - poss[0][0]) < 1.5 && Math.abs(p[1] - poss[0][1]) < 1.5)) issues.push('player never moved');
  if (errs.length) issues.push(errs.length + ' console/network errors');
  console.log('ISSUES', issues.length ? issues.join(' | ') : 'none');
  if (errs.length) console.log('ERRS\n  ' + errs.slice(0, 15).join('\n  '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
