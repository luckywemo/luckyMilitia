const puppeteer=require('puppeteer-core');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async()=>{
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await b.newPage(); await p.setViewport({width:1280,height:720});
  let errs=0; p.on('pageerror',e=>{errs++;console.log('PAGEERR:',String(e).slice(0,200));});
  await p.goto('http://localhost:8787/#shot=tdm.yard',{waitUntil:'domcontentloaded'});
  await p.waitForFunction(()=>window.__mpProbe&&window.__mpProbe().state==='playing',{timeout:120000});
  await new Promise(r=>setTimeout(r,4000));
  // hint probe: simulate low-ammo condition via firing? Instead verify the pause sliders exist & endKcSkip handler works on the over-path — just confirm no errors + elements wired
  const chk=await p.evaluate(()=>({
    pauseSens:!!document.getElementById('pauseSens'),
    pauseVol:!!document.getElementById('pauseVol'),
    afBtn:document.getElementById('afBtn')?document.getElementById('afBtn').textContent:'?',
    gyroBtn:document.getElementById('gyroBtn')?document.getElementById('gyroBtn').textContent:'?',
    dnBtn:document.getElementById('dnBtn')?document.getElementById('dnBtn').textContent:'?'
  }));
  console.log(JSON.stringify(chk),'pageerrors:',errs);
  // pause sliders actually move sens/vol — set values through the real elements
  const chk2=await p.evaluate(()=>{const s=document.getElementById('pauseSens'); s.value=140; s.dispatchEvent(new Event('input')); const v=document.getElementById('pauseVol'); v.value=30; v.dispatchEvent(new Event('input')); return {sensLabel:document.getElementById('sensVal').textContent, sensRange:document.getElementById('sensRange').value, volLabel:document.getElementById('volMasterVal').textContent, volRange:document.getElementById('volMaster').value, pSensVal:document.getElementById('pauseSensVal').textContent};});
  console.log('pause slider sync:',JSON.stringify(chk2));
  await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
