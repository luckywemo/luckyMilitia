// Mobile HUD screenshot: node tools/mobshot.cjs [mode.map] [WxH]
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const mm = process.argv[2] || 'tdm.dust';
  const [w, h] = (process.argv[3] || '897x414').split('x').map(Number);
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    defaultViewport: { width: w, height: h, hasTouch: true, isMobile: true }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/#shot=' + mm, { waitUntil: 'domcontentloaded', timeout: 90000 });
  // restore chrome the shot-hook hides (it strips all body children)
  await page.evaluate(() => { document.getElementById('hud').style.display = ''; document.getElementById('touchUI').style.display = ''; document.body.classList.add('touch'); });
  let done = false;
  for (let i = 0; i < 200 && !done; i++) {
    await new Promise(r => setTimeout(r, 800));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    if (s && s.state === 'playing' && s.prematch <= 0 && s.cd <= 0) done = true;
  }
  await new Promise(r => setTimeout(r, 2500));
  await page.screenshot({ path: 'tools/mob_' + mm.replace('.', '_') + '.png' });
  const s = await page.evaluate(() => window.__shotInfo());
  console.log('state=' + s.state + ' pm=' + s.prematch + ' cd=' + s.cd);
  if (errs.length) console.log('ERRORS:\n' + errs.join('\n')); else console.log('no page errors');
  await browser.close();
})();
