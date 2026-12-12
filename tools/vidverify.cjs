const puppeteer=require('puppeteer-core');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
(async()=>{
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']});
  const p=await b.newPage();
  await p.emulate({viewport:{width:844,height:390,hasTouch:true,isMobile:true,deviceScaleFactor:2},
    userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'});
  p.on('pageerror',e=>console.log('PAGEERR:',String(e).slice(0,200)));
  await p.goto('http://localhost:8787/',{waitUntil:'domcontentloaded'});
  await new Promise(r=>setTimeout(r,4000));
  await p.click('#guestBtn');
  await p.waitForFunction(()=>document.getElementById("cineOverlay").classList.contains("liteVid"),{timeout:90000});
  console.log('liteVid on — waiting for playback...');
  await p.waitForFunction(()=>{const v=document.getElementById('cineVid');return v&&v.currentTime>2;},{timeout:30000});
  await p.screenshot({path:'tools/vid_mid.png'});
  const st=await p.evaluate(()=>{const v=document.getElementById('cineVid');return{t:+v.currentTime.toFixed(1),d:+v.duration.toFixed(1),rs:v.readyState,paused:v.paused};});
  console.log('mid:',JSON.stringify(st));
  await p.waitForFunction(()=>!document.body.classList.contains("cine"),{timeout:40000});
  const intro=await p.evaluate(()=>{const e=document.getElementById("introOverlay");return e?getComputedStyle(e).display:"MISSING";});
  const lobby=await p.evaluate(()=>{const e=document.getElementById("lobbyOverlay")||document.getElementById("lobby");return e?getComputedStyle(e).display:"MISSING";});
  console.log('after end: intro='+intro+' lobby='+lobby);
  await p.screenshot({path:'tools/vid_done.png'});
  await b.close();
})().catch(e=>{console.log('ERR',e.message);process.exit(1)});
