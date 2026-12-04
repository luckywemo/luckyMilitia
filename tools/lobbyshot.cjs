// Lobby screenshot: splash -> one-click guest -> skip bootcamp -> lobby (COD flow)
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const out = process.argv[2] || 'C:/Users/H/AppData/Local/Temp/lobby.png';
  const wait = parseInt(process.argv[3] || '4000', 10);
  const splash = process.argv[4]; // optional splash screenshot path
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--window-size=1440,900'], defaultViewport:{width:1440,height:900} });
  const page = await browser.newPage();
  page.on('pageerror', e=>console.log('PAGEERR', String(e).slice(0,150)));
  await page.goto('http://localhost:8787/index.html', { waitUntil:'domcontentloaded', timeout:90000 });
  await new Promise(r=>setTimeout(r,5000));
  if (splash) { await page.screenshot({path:splash}); }
  // one-click guest -> boot -> skip bootcamp
  for (const sel of ['#guestBtn','#tutSkipBtn','#tutLobbyBtn']) {
    try { const b=await page.$(sel); if(b && await b.isIntersectingViewport().catch(()=>true)){ await b.click(); await new Promise(r=>setTimeout(r,1800)); } } catch(e){}
  }
  await new Promise(r=>setTimeout(r,wait));
  await page.screenshot({path:out});
  // dump which overlay is visible + featured tile pick state
  const vis = await page.evaluate(()=>{
    const ids=['bootOverlay','introOverlay','tutDoneOverlay','startOverlay','loadOverlay'];const o={};
    ids.forEach(i=>{const e=document.getElementById(i);o[i]=e&&getComputedStyle(e).display});
    return o;
  });
  console.log('VIS', JSON.stringify(vis));
  await browser.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
