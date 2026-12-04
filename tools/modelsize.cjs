// Dump real bounding boxes of every kit GLB → JSON
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const fs = require('fs');
(async () => {
  const env = fs.readdirSync('assets/models/env').map(d => 'env/' + d + '/' + d + '_opt');
  const veg = fs.readdirSync('assets/models/veg').filter(f => f.endsWith('.glb')).map(f => 'veg/' + f.replace('.glb', ''));
  const bldg = fs.readdirSync('assets/models/bldg').filter(f => f.endsWith('.glb')).map(f => 'bldg/' + f.replace('.glb', ''));
  const all = env.concat(veg, bldg);
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('ERR', String(e).slice(0, 200)));
  await page.goto('http://localhost:8787/tools/modelsize.html', { waitUntil: 'load', timeout: 60000 });
  await page.evaluate(`go.apply(null, ${JSON.stringify(all)})`);
  await page.waitForFunction('window.__done===true', { timeout: 120000 });
  console.log(JSON.stringify(await page.evaluate('window.__sizes'), null, 1));
  await browser.close();
})().catch(e => { console.error('FAIL', e); process.exit(1); });
