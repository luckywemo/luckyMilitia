// Headless visual QA: node tools/shot.cjs tdm.yard[.preset][.x,z,yaw,pitch] [out.png] [waitMs] [perfMs]
// Uses installed Chrome via puppeteer-core — real WebGL, real page eval.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const shot = process.argv[2] || 'tdm.yard';
  const out = process.argv[3] || 'C:/Users/H/AppData/Local/Temp/shot.png';
  const wait = parseInt(process.argv[4] || '9000', 10);
  const perfMs = parseInt(process.argv[5] || '0', 10);
  const preEval = process.argv[6] || ''; // optional JS run mid-wait (dev hooks like __testHeli)
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--hide-scrollbars', '--window-size=1280,720', '--enable-precise-memory-info'],
    defaultViewport: { width: 1280, height: 720 }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 300)));
  page.on('response', r => { if (r.status() >= 400) errs.push('HTTP ' + r.status() + ' ' + r.url()); });
  await page.goto('http://localhost:8787/#shot=' + shot, { waitUntil: 'domcontentloaded', timeout: 120000 });
  if (preEval) { await new Promise(r => setTimeout(r, Math.max(1000, wait - 3500))); try { console.log('EVAL', JSON.stringify(await page.evaluate(preEval))); } catch (e) { console.log('EVALERR', String(e).slice(0, 200)); } await new Promise(r => setTimeout(r, 3500)); }
  else await new Promise(r => setTimeout(r, wait));
  const info = await page.evaluate(() => {
    try { return window.__shotInfo ? window.__shotInfo() : { noHook: true }; } catch (e) { return { err: String(e) }; }
  });
  if (out !== 'none') await page.screenshot({ path: out });
  let perf = null;
  if (perfMs) perf = await page.evaluate(m => window.__shotPerf(m), perfMs);
  console.log('INFO', JSON.stringify(info));
  if (perf) console.log('PERF', JSON.stringify(perf));
  if (errs.length) console.log('CONSOLE', errs.slice(0, 12).join('\n  '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
