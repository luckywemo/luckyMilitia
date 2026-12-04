// Verify pre-match lobby: node tools/pmshot.cjs [mode.map]
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const mm = process.argv[2] || 'tdm.yard';
  const browser = await puppeteer.launch({
    executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--window-size=1440,810'],
    defaultViewport: { width: 1440, height: 810 }
  });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/#shot=' + mm, { waitUntil: 'domcontentloaded', timeout: 90000 });
  let pm = null, tries = 0;
  while (tries++ < 120) {
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    if (s && s.state === 'playing' && s.prematch > 0) { pm = s; break; }
    await new Promise(r => setTimeout(r, 350));
  }
  if (!pm) { console.log('no prematch window seen'); await browser.close(); return; }
  await page.evaluate(() => { document.getElementById('hud').style.display = ''; });
  console.log('PREMATCH ACTIVE  pm=' + pm.prematch + ' cd=' + pm.cd);
  // exercise the real handler immediately (dispatch click — bypasses coordinate checks)
  const r1 = await page.evaluate(() => {
    document.querySelector('#pmWeap button[data-v="sniper"]').click();
    document.querySelector('#pmOp button[data-v="recon"]').click();
    document.querySelector('#pmOptic button[data-v="reddot"]').click();
    return {
      on: document.querySelector('#pmWeap button.on') && document.querySelector('#pmWeap button.on').getAttribute('data-v'),
      op: document.querySelector('#pmOp button.on') && document.querySelector('#pmOp button.on').getAttribute('data-v'),
      optic: document.querySelector('#pmOptic button.on') && document.querySelector('#pmOptic button.on').getAttribute('data-v'),
      hudWeap: (document.getElementById('weaponName') || {}).textContent };
  });
  console.log('picked:', JSON.stringify(r1));
  await page.screenshot({ path: 'tools/pm_open.png' });
  await new Promise(r => setTimeout(r, 14000));
  const end = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null);
  console.log('after window: pm=' + (end && end.prematch) + ' cd=' + (end && end.cd) + ' state=' + (end && end.state));
  if (errs.length) console.log('ERRORS:\n' + errs.join('\n')); else console.log('no page errors');
  await browser.close();
})();
