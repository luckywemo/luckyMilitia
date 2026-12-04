// Audit HUD element rects vs viewport: node tools/hudfit.cjs [WxH]
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const [w, h] = (process.argv[2] || '897x414').split('x').map(Number);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    defaultViewport: { width: w, height: h, hasTouch: true, isMobile: true } });
  const page = await browser.newPage();
  await page.goto('http://localhost:8787/#shot=tdm.dust', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.evaluate(() => { document.getElementById('hud').style.display=''; document.getElementById('touchUI').style.display=''; document.body.classList.add('touch'); });
  for (let i = 0; i < 200; i++) {
    await new Promise(r => setTimeout(r, 800));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    if (s && s.state === 'playing' && s.prematch <= 0 && s.cd <= 0) break;
  }
  await new Promise(r => setTimeout(r, 2000));
  const out = await page.evaluate(() => {
    const ids = ['compass','matchBar','minimap','healthBox','ammoBox','nadeBox','loadoutBar','objBar','domBar',
      'killfeed','feed','boardBtn','streakTag','playerTag','interactPrompt','streakPanel','touchUI',
      'fireBtn','adsBtn','reloadBtn','jumpBtn','crouchBtn','grenBtn','weapBtn','streakBtnTouch','pauseBtn','stickBase','lookBtns','pmTimer'];
    const vw = innerWidth, vh = innerHeight, res = [];
    for (const id of ids) {
      const e = document.getElementById(id); if (!e) continue;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const r = e.getBoundingClientRect(); if (!r.width && !r.height) continue;
      const bad = [];
      if (r.left < -1) bad.push('left:' + r.left.toFixed(0));
      if (r.right > vw + 1) bad.push('right:+' + (r.right - vw).toFixed(0));
      if (r.top < -1) bad.push('top:' + r.top.toFixed(0));
      if (r.bottom > vh + 1) bad.push('bottom:+' + (r.bottom - vh).toFixed(0));
      res.push(id + ' [' + r.left.toFixed(0) + ',' + r.top.toFixed(0) + ' ' + r.width.toFixed(0) + 'x' + r.height.toFixed(0) + ']' + (bad.length ? '  <<OFF ' + bad.join(' ') : ''));
    }
    return res;
  });
  console.log('viewport ' + w + 'x' + h + '\n' + out.join('\n'));
  await browser.close();
})();
