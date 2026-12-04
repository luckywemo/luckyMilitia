const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--window-size=1440,900'], defaultViewport:{width:1440,height:900} });
  const page = await browser.newPage();
  await page.goto('http://localhost:8787/index.html', { waitUntil:'domcontentloaded', timeout:90000 });
  await new Promise(r=>setTimeout(r,6000));
  await page.screenshot({path:'C:/Users/H/AppData/Local/Temp/splash2.png'});
  await browser.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
