const puppeteer=require('puppeteer-core');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async()=>{
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await b.newPage(); await p.setViewport({width:1280,height:720});
  p.on('pageerror',e=>console.log('PAGEERR:',String(e).slice(0,160)));
  await p.goto('http://localhost:8787/#shot=tdm.yard',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__mpProbe&&window.__mpProbe().state==='playing',{timeout:120000});
  await new Promise(r=>setTimeout(r,3500));
  console.log(await p.evaluate(()=>{ window.__testCap(39); window.__testGod(true); return __lookMod(null,0,0,0); }));
  // park the live frag right where __lookMod put the bot: ~3m ahead of player — teleport player to known spot first is cleaner:
  // player is already parked; drop the frag slightly ahead — nearest hostile nade only needs to be within blast radius of the bot
  await p.evaluate(()=>{ window.__testNade(0,0); });
  const t0=Date.now(); let pendT=null, slowEndT=null, overT=null;
  for(let i=0;i<320;i++){
    await new Promise(r=>setTimeout(r,100));
    const s=await p.evaluate(()=>{const q=__mpProbe();return{state:q.state,pend:q.pend,slow:q.slow,kc:q.kc,end:getComputedStyle(document.getElementById('endOverlay')).display};});
    if(pendT===null&&s.pend){ pendT=Date.now()-t0; console.log('pend ON @',pendT); }
    if(pendT!==null&&slowEndT===null&&!s.pend&&s.state==='playing'||pendT!==null&&slowEndT===null&&s.state==='over'){ slowEndT=Date.now()-t0; console.log('pend OFF→over @',slowEndT); }
    if(overT===null&&s.end==='flex'){ overT=Date.now()-t0; console.log('overlay @',overT); break; }
  }
  console.log({pendT,slowEndT,overT});
  await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
