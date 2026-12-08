// Spawn-distribution probe: solo TDM, calls __spawnProbe twice to show the
// scorer varies picks AND the recency fade prevents repeats.
// node tools/spawnprobe.cjs
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const br = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await br.newPage();
  page.on('pageerror', e => console.log('pageerror:', String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 120000 });
  const t0 = Date.now();
  while (Date.now() - t0 < 90000) {
    if (await page.evaluate('!!window.__spawnProbe').catch(() => false)) break;
    await sleep(1000);
  }
  await sleep(3000);
  const r1 = await page.evaluate('__spawnProbe(8)');
  console.log('run1', JSON.stringify(r1));
  const r2 = await page.evaluate('__spawnProbe(8)');
  console.log('run2', JSON.stringify(r2));
  const uniq = new Set(r1.concat(r2).map(p => p.join(',')));
  console.log('unique spots:', uniq.size, 'of', r1.length + r2.length, uniq.size >= 4 ? 'VARIED' : 'TOO-REPETITIVE');
  await br.close();
})().catch(e => { console.log('FAIL', e); process.exit(1); });
