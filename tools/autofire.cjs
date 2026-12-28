const puppeteer=require('puppeteer-core');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async()=>{
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage(); await p.setViewport({width:1280,height:720});
  p.on('pageerror',e=>console.log('PAGEERR:',String(e).slice(0,160)));
  await p.goto('http://localhost:8787/#shot=tdm.yard',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__mpProbe&&window.__mpProbe().state==='playing',{timeout:120000});
  await new Promise(r=>setTimeout(r,3500));
  const info=await p.evaluate(()=>{
    document.getElementById('afBtn').click();          // AUTO FIRE: ON
    window.__testGod(true);
    return __lookMod(null,0,0,0);                      // bot parked dead-ahead, stunned
  });
  console.log('parked:',info,'| afBtn:',await p.evaluate(()=>document.getElementById('afBtn').textContent));
  // watch the parked bot die with no fire input
  let dead=false;
  for(let i=0;i<120;i++){
    await new Promise(r=>setTimeout(r,200));
    const s=await p.evaluate(()=>{const t=__botTgt(); const live=t.filter(x=>!x.dead).length; return {live, dead:t.filter(x=>x.dead).length};});
    if(i%10===0) console.log(JSON.stringify(s));
    if(s.dead>=1){ dead=true; break; }
  }
  console.log(dead?'PASS — auto-fire fragged the parked bot':'FAIL — bot still alive');
  await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
