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
    page.on('console', m => { if (m.type() === 'error') errs.push(tag + ': ' + m.text().slice(0, 200)); });
    page.on('pageerror', e => errs.push(tag + ' pageerror: ' + String(e).slice(0, 300)));
    await page.goto('http://localhost:8787/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 120000 });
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

  // teleport A to a distinctive spot — B's remote rig must track it
  await A.evaluate('__testTp(5,5,0.5)');
  await B.evaluate('__testTp(-8,-6,-2.0)');
  let okAB = false, okBA = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 15000 && !(okAB && okBA)) {
    const na = await A.evaluate('__net()'), nb = await B.evaluate('__net()');
    // A's view of B: remote at (-8,-6); B's view of A: remote at (5,5)
    if (na.remotes && na.remotes.length) {
      const r = na.remotes[0];
      okAB = Math.abs(r.p[0] - (-8)) < 2.5 && Math.abs(r.p[2] - (-6)) < 2.5;
    }
    if (nb.remotes && nb.remotes.length) {
      const r = nb.remotes[0];
      okBA = Math.abs(r.p[0] - 5) < 2.5 && Math.abs(r.p[2] - 5) < 2.5;
    }
    await sleep(500);
  }
  const na = await A.evaluate('__net()'), nb = await B.evaluate('__net()');
  console.log('A sees', JSON.stringify(na.remotes));
  console.log('B sees', JSON.stringify(nb.remotes));
  console.log('A me', JSON.stringify(na.me), '| B me', JSON.stringify(nb.me));

  await A.screenshot({ path: 'mp_a.png' });
  await B.screenshot({ path: 'mp_b.png' });

  const issues = [];
  if (!((na.remotes || []).length >= 1 && (nb.remotes || []).length >= 1)) issues.push('a client saw zero remotes');
  if (!okAB) issues.push('A did not track B\'s position');
  if (!okBA) issues.push('B did not track A\'s position');
  if (errs.length) issues.push(errs.length + ' console errors: ' + errs.slice(0, 4).join(' | '));
  console.log('ISSUES', issues.length ? issues.join(' | ') : 'none');
  for (const br of browsers) await br.close();
  process.exit(issues.length ? 1 : 0);
})().catch(e => { console.log('FATAL', String(e).slice(0, 400)); process.exit(1); });
