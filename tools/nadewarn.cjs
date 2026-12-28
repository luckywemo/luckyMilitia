const puppeteer=require('puppeteer-core');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async()=>{
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
  const p=await b.newPage();
  await p.setViewport({width:1280,height:720});
  p.on('pageerror',e=>console.log('PAGEERR:',String(e).slice(0,160)));
  await p.goto('http://localhost:8787/#shot=tdm.yard',{waitUntil:'domcontentloaded'});
  // wait until playing
  await p.waitForFunction(()=>window.__net&&document.body.classList.contains('inMatch'),{timeout:120000});
  await new Promise(r=>setTimeout(r,2500));
  // park a hostile frag 4m in front of the player (player faces -z? use current pos + offset in yaw dir)
  const res=await p.evaluate(()=>{
    // player pos via __testTp no-op read isn't exposed — use camera through internals? Use G via __shotInfo? Simplest: teleport known spot, drop nade to the +x side
    window.__testTp(0,0); window.__testNade(4,0);
    return new Promise(res=>setTimeout(()=>{
      const nd=document.getElementById('nadeDir'), nw=document.getElementById('nadeWarn');
      res({dirOp:getComputedStyle(nd).opacity, dirTf:nd.style.transform, warn:getComputedStyle(nw).display});
    },800));
  });
  console.log('nade @+x:',JSON.stringify(res));
  await p.screenshot({path:'tools/nadewarn.png'});
  // nade explodes/moves out of range → arrow hides. Also test second bearing.
  const res2=await p.evaluate(()=>{
    window.__testNade(0,-5);
    return new Promise(res=>setTimeout(()=>{
      const nd=document.getElementById('nadeDir');
      res({dirOp:getComputedStyle(nd).opacity, dirTf:nd.style.transform});
    },600));
  });
  console.log('nade @-z:',JSON.stringify(res2));
  await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
