const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox', '--enable-unsafe-swiftshader'], defaultViewport: { width: 1440, height: 810 } });
  const page = await browser.newPage();
  await page.goto('http://localhost:8787/#shot=tdm.yard', { waitUntil: 'domcontentloaded', timeout: 90000 });
  for (let i = 0; i < 90; i++) {
    await new Promise(r => setTimeout(r, 1000));
    const s = await page.evaluate(() => window.__shotInfo ? window.__shotInfo() : null).catch(() => null);
    if (s && s.prematch > 0) {
      const d = await page.evaluate(() => {
        const h = document.getElementById('hud');
        return { inline: h.getAttribute('style'), cls: h.className, body: document.body.className };
      });
      console.log(JSON.stringify(d));
      break;
    }
  }
  await browser.close();
})();
