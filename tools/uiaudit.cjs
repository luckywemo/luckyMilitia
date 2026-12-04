// DESIGN.md §9 audit: capture splash+lobby at 375px and 1440px, measure h-scroll + font loads
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async () => {
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
    args: ['--no-sandbox','--enable-unsafe-swiftshader'] });
  for (const [w,h,tag] of [[375,812,'375'],[1440,900,'1440']]) {
    const page = await browser.newPage();
    await page.setViewport({width:w,height:h});
    await page.goto('http://localhost:8787/index.html', { waitUntil:'domcontentloaded', timeout:90000 });
    await new Promise(r=>setTimeout(r,6000));
    const m = await page.evaluate(()=>{
      const de=document.documentElement, db=document.body;
      return { hScroll: Math.max(de.scrollWidth,db.scrollWidth) - window.innerWidth,
        fonts: document.fonts ? document.fonts.size : -1,
        accent: getComputedStyle(de).getPropertyValue('--accent').trim() };
    });
    console.log(tag, 'splash', JSON.stringify(m));
    await page.screenshot({path:`C:/Users/H/AppData/Local/Temp/a_splash_${tag}.png`});
    // through to lobby
    for (const sel of ['#guestBtn','#guestGo','#tutSkipBtn','#tutLobbyBtn']) {
      try { const b=await page.$(sel); if(b){ await b.click(); await new Promise(r=>setTimeout(r,1600)); } } catch(e){}
    }
    await new Promise(r=>setTimeout(r,2000));
    const m2 = await page.evaluate(()=>{
      const de=document.documentElement, db=document.body;
      const ob=document.querySelectorAll('.lobbyPanel');
      return { hScroll: Math.max(de.scrollWidth,db.scrollWidth) - window.innerWidth,
        panels: ob.length, state:(document.getElementById('startOverlay')||{}).style? 'on':'?' };
    });
    console.log(tag, 'lobby', JSON.stringify(m2));
    await page.screenshot({path:`C:/Users/H/AppData/Local/Temp/a_lobby_${tag}.png`});
    await page.close();
  }
  await browser.close();
})().catch(e=>{console.error('FAIL',e);process.exit(1);});
