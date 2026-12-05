// Touch-emulated load probe: does PL_LIGHT trip and does the preload stay byte-only?
// node tools/touchload.cjs [waitMs]
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const wait = parseInt(process.argv[2] || '25000', 10);
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars'],
    defaultViewport: { width: 844, height: 390, isMobile: true, hasTouch: true }
  });
  const page = await browser.newPage();
  const reqs = { models: 0, tex: 0, audio: 0, other: 0 };
  page.on('request', r => {
    const u = r.url();
    if (u.includes('/assets/models/')) reqs.models++;
    else if (u.includes('/assets/tex/')) reqs.tex++;
    else if (u.includes('/assets/audio/')) reqs.audio++;
    else if (u.startsWith('http')) reqs.other++;
  });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 300)));
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await new Promise(r => setTimeout(r, wait));
  const probe = await page.evaluate(() => ({
    touch: 'ontouchstart' in window, mtp: navigator.maxTouchPoints,
    state: (window.__shotInfo ? window.__shotInfo() : { noHook: true })
  }));
  console.log('REQS', JSON.stringify(reqs));
  console.log('PROBE', JSON.stringify(probe).slice(0, 800));
  if (errs.length) console.log('CONSOLE', errs.slice(0, 10).join('\n  '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
