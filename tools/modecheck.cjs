// Sweep all modes: load each, wait for live state, catch page errors.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const MODES = [
  ['tdm', 'yard'], ['dom', 'docks'], ['hardpoint', 'dust'], ['kc', 'yard'],
  ['ctf', 'docks'], ['ffa', 'dust'], ['gungame', 'yard'], ['duel', 'shipment'],
  ['royale', 'valley'], ['infected', 'yard'], ['waves', 'docks'], ['practice', 'yard'], ['ops', 'frost']
];
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'], defaultViewport: { width: 1280, height: 720 } });
  const only = process.argv[2];
  for (const [mode, map] of MODES) {
    if (only && mode !== only) continue;
    const page = await browser.newPage();
    const errs = [];
    page.on('pageerror', e => errs.push(String(e).slice(0, 140)));
    try {
      await page.goto('http://localhost:8787/#shot=' + mode + '.' + map, { waitUntil: 'domcontentloaded', timeout: 90000 });
      let s = null, t0 = Date.now();
      while (Date.now() - t0 < 55000) {
        await new Promise(r => setTimeout(r, 3000));
        s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
        if (s && s.state === 'playing' && s.prematch <= 0 && s.cd <= 0) break;
      }
      // let it run a bit for mid-match errors
      await new Promise(r => setTimeout(r, 8000));
      const s2 = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
      const tag = (s2 && s2.state) || (s && s.state) || 'NO-STATE';
      console.log(mode.padEnd(10) + ' ' + tag + (s2 ? '  alive=' + s2.alive + '/' + s2.botsN + ' t=' + s2.t : '') + (errs.length ? '  ERRORS: ' + errs.join(' | ') : '  ok'));
    } catch (e) { console.log(mode.padEnd(10) + ' LOAD-FAIL ' + String(e).slice(0, 100)); }
    await page.close();
  }
  await browser.close();
})();
