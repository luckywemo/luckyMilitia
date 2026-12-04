const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'], defaultViewport: { width: 1280, height: 720 } });
  const page = await browser.newPage();
  page.on('pageerror', e => console.log('ERR ' + String(e).slice(0, 160)));
  await page.goto('http://localhost:8787/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 30; i++) {
    await new Promise(r => setTimeout(r, 4000));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    if (s) console.log('pm=' + s.prematch + ' cd=' + s.cd + ' t=' + s.t + ' tk=' + s.tk + ' ek=' + s.ek + ' state=' + s.state);
    if (s && s.t < 178) break;
  }
  await browser.close();
})();
