// Watch a royale match live: node roywatch.cjs <map> <secs>
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const map = process.argv[2] || 'valley';
  const secs = parseInt(process.argv[3] || '30', 10);
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/#shot=royale.' + map, { waitUntil: 'load', timeout: 90000 });
  const t0 = Date.now();
  while (Date.now() - t0 < secs * 1000) {
    await new Promise(r => setTimeout(r, 2500));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    const el = ((Date.now() - t0) / 1000).toFixed(1);
    if (!s) { console.log(el + 's  (no info yet)'); continue; }
    console.log(el + 's  state=' + s.state + ' spect=' + s.spect + ' alive=' + s.alive + '/' + s.botsN + ' dropping=' + s.dropping + ' hp=' + s.hp + ' zone=' + s.zoneR + '/' + s.zonePhase + ' kills=' + s.kills + ' gulag=' + s.gulag + ' t=' + s.t);
    if (s.state === 'over') break;
  }
  if (errs.length) console.log('ERRS', errs.join(' | '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
