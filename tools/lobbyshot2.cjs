const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--window-size=1440,900'], defaultViewport:{width:1440,height:900} });
  const page = await browser.newPage();
  await page.goto('http://localhost:8787/index.html', { waitUntil:'domcontentloaded', timeout:90000 });
  await new Promise(r=>setTimeout(r,5000));
  for (const sel of ['#guestBtn','#guestGo','#tutSkipBtn','#tutLobbyBtn']) {
    try { const b=await page.$(sel); if(b){ await b.click(); await new Promise(r=>setTimeout(r,1600)); } } catch(e){}
  }
  await new Promise(r=>setTimeout(r,1500));
  // pick MINI ROYALE
  await page.click('#modePick button[data-v="royale"]');
  await new Promise(r=>setTimeout(r,600));
  // scroll the center panel so the BR group is visible
  await page.evaluate(()=>{ const p=document.querySelectorAll('.lobbyPanel')[1]; if(p) p.scrollTop = p.scrollHeight; });
  await new Promise(r=>setTimeout(r,500));
  await page.screenshot({path:'C:/Users/H/AppData/Local/Temp/lobby4.png'});
  const st = await page.evaluate(()=>{ return {
    hint:(document.getElementById('mapHint')||{}).textContent,
    recs:[...document.querySelectorAll('#mapPick button.rec')].map(b=>b.getAttribute('data-v')),
    brief:document.getElementById('briefModeName').textContent }; });
  console.log('STATE', JSON.stringify(st));
  await browser.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
