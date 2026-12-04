// Cycle every TPS character body and screenshot each — "are they holding the gun?"
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const outDir = process.argv[2] || 'C:/Users/H/Desktop/app/evi/luckyMilitia testing online/shots';
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--hide-scrollbars','--window-size=1280,720'],
    defaultViewport: { width: 1280, height: 720 } });
  const page = await browser.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0,200)));
  await page.goto('http://localhost:8787/#shot=tdm.yard', { waitUntil:'domcontentloaded', timeout:120000 });
  await new Promise(r=>setTimeout(r,9000));
  const chars = await page.evaluate(() => window.__charList ? window.__charList() : null);
  console.log('CHARS', JSON.stringify(chars));
  for (const c of (chars||['char_casual','char_worker','char_suit','char_punk','char_hoodie','char_farmer','char_beach','char_king','char_astronaut','char_adventurer','soldier','soldier_green','soldier_swat'])) {
    const r = await page.evaluate(async (c) => {
      const id = window.__setChar ? window.__setChar(c) : 'nohook';
      await new Promise(r=>setTimeout(r,1200));
      const u = window.__tpsU || null;
      let gun=null, wrist=null;
      if (u) { wrist=!!u.wrist; if(u.gun){ u.gun.updateWorldMatrix(true,false); const b=new THREE.Box3().setFromObject(u.gun); const s=b.getSize(new THREE.Vector3()); gun={sz:+s.length().toFixed(2), vis:u.gun.visible, px:+u.gun.position.x.toFixed(3),py:+u.gun.position.y.toFixed(3),pz:+u.gun.position.z.toFixed(3)}; } }
      return {c, id, wrist, gun};
    }, c);
    console.log('SCAN', JSON.stringify(r));
    await page.screenshot({ path: outDir + '/char_' + c.replace(/\W/g,'_') + '.png' });
  }
  if (errs.length) console.log('CONSOLE', errs.slice(0,10).join('\n '));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
