// cinecapture.cjs — records the engine cinematic frame-exact for the mobile lite video.
// Boots the real game (non-touch → full vignette), freezes cineTick's wall-clock dt
// (CINE.cap), then advances it 1/24s per captured frame so output is smooth 24fps
// regardless of SwiftShader render speed. Frames land in tools/cineframes/.
//   node tools/cinecapture.cjs [fps] [outdir]
const puppeteer=require('puppeteer-core');
const fs=require('fs'), path=require('path');
const FPS=+(process.argv[2]||24), OUT=process.argv[3]||path.join(__dirname,'cineframes');
const CHROME='C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const URL=process.env.CINE_URL||'http://localhost:8787/';
(async()=>{
  fs.mkdirSync(OUT,{recursive:true});
  const b=await puppeteer.launch({executablePath:CHROME,headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--touch-events=disabled'],defaultViewport:{width:1280,height:600}}); // 2.13:1 — matches landscape phones so cover-fit doesn't crop the baked captions
  const p=await b.newPage();
  p.on('pageerror',e=>console.log('PAGEERR:',String(e).slice(0,200)));
  // capture needs the REAL vignette — headless Chrome reports touch, which forces CINE.lite
  await p.evaluateOnNewDocument(()=>{ try{ delete window.ontouchstart; }catch(e){}
    try{ Object.defineProperty(navigator,'maxTouchPoints',{get:function(){return 0;}}); }catch(e){} });
  await p.goto(URL,{waitUntil:'domcontentloaded',timeout:120000});
  await new Promise(r=>setTimeout(r,6000));
  await p.evaluate(()=>{ document.getElementById('guestBtn').click(); });
  // wait for the cine to actually be running — the full (non-lite) download can take minutes under SwiftShader
  for(let i=0;i<300;i++){ await new Promise(r=>setTimeout(r,1000));
    const on=await p.evaluate('window.__cineDbg&&__cineDbg().on');
    if(on) break;
    if(i%15===14) console.log('waiting…', await p.evaluate('(document.getElementById("bootStage")||{}).textContent||"booting"'));
    if(i===299){ console.log('FAIL: cine never started'); await b.close(); process.exit(1); } }
  await p.evaluate(()=>{ __cineCap(1); var sk=document.getElementById('cineSkip'); if(sk) sk.style.display='none'; }); // freeze wall-clock advance — we drive the clock; live SKIP stays DOM, keep it out of the footage
  let n=0;
  for(;;){
    const st=await p.evaluate('(function(){ __cineStep(1/'+FPS+'); return __cineDbg(); })()');
    if(!st||!st.on){ console.log('cine ended at frame',n); break; }
    // give the renderer a beat to paint this frame, then grab it
    await new Promise(r=>setTimeout(r,140));
    await p.screenshot({path:path.join(OUT,String(n).padStart(4,'0')+'.png')});
    if(n%48===0) console.log('frame',n,'cine.t',st.t,'cap',st.cap);
    n++;
    if(n>FPS*40){ console.log('safety stop'); break; }
  }
  await b.close();
  console.log('DONE frames:',n,'->',OUT);
})();
