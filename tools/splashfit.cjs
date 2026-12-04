// Splash fit audit: node tools/splashfit.cjs WxH
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const [w, h] = (process.argv[2] || '897x414').split('x').map(Number);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    defaultViewport: { width: w, height: h, hasTouch: true, isMobile: w < 950 } });
  const page = await browser.newPage();
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await new Promise(r => setTimeout(r, 3500));
  const m = await page.evaluate(() => {
    const g = id => document.getElementById(id);
    const gb = g('guestBtn'), ov = g('bootOverlay');
    const r = gb ? gb.getBoundingClientRect() : null;
    const bm = document.querySelector('.bootMain');
    return { vw: innerWidth, vh: innerHeight,
      btnVisible: r ? (r.bottom <= innerHeight && r.top >= 0) : 'n/a',
      btnTop: r ? Math.round(r.top) : null, btnBottom: r ? Math.round(r.bottom) : null,
      mainScroll: bm ? bm.scrollHeight - bm.clientHeight : null,
      cols: getComputedStyle(bm).gridTemplateColumns.split(' ').length };
  });
  console.log(JSON.stringify(m));
  await page.screenshot({ path: 'tools/splash_' + w + 'x' + h + '.png' });
  await browser.close();
})();
