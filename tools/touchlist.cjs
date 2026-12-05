const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'],
    defaultViewport: { width: 844, height: 390, isMobile: true, hasTouch: true } });
  const page = await browser.newPage();
  const urls = [];
  page.on('request', r => { if (r.url().includes('/assets/models/')) urls.push(r.url().split('/assets/models/')[1]); });
  await page.goto('http://localhost:8787/', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await new Promise(r => setTimeout(r, 25000));
  console.log('COUNT', urls.length);
  console.log(urls.join('\n'));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
