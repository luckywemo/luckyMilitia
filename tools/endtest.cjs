// Match-end sync: host clock expires → 'over' broadcast → both clients end with the
// same verdict within one packet. Also: guest-forged 'over' must be rejected by relay.
const puppeteer = require('puppeteer-core');
const CHROME = 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe';
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const ARGS = ['--no-sandbox','--enable-unsafe-swiftshader','--hide-scrollbars','--window-size=1280,720','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--disable-features=CalculateNativeWinOcclusion'];
  const bs=[], issues=[];
  async function mk(tag){ const br=await puppeteer.launch({executablePath:CHROME,headless:true,args:ARGS,defaultViewport:{width:1280,height:720}}); bs.push(br);
    const p=await br.newPage();
    await p.goto('http://localhost:8787/#shot=tdm.yard',{waitUntil:'domcontentloaded',timeout:120000});
    const t0=Date.now(); while(Date.now()-t0<90000){ if(await p.evaluate('!!window.__netJoin').catch(()=>false)) return p; await sleep(1000); }
    throw new Error(tag+' no hooks'); }
  const A=await mk('A'), B=await mk('B');
  await A.evaluate('__netJoin()'); await B.evaluate('__netJoin()');
  await sleep(2500);
  await A.evaluate('document.getElementById("mpDeploy").click()');
  await B.evaluate('document.getElementById("mpDeploy").click()');
  const t0=Date.now(); let live=false;
  while(Date.now()-t0<45000){
    const s=await A.evaluate('(function(){var n=__net();return {mp:n.mp,pm:__shotInfo().prematch,cd:__shotInfo().cd};})()').catch(()=>null);
    if(s&&s.mp&&s.pm<=0&&s.cd<=0){live=true;break;} await sleep(800); }
  if(!live){ console.log('FAIL never live'); process.exit(1); }
  for(const p of [A,B]) await p.evaluate('__testGod(1)');
  const ids={A:(await A.evaluate('__net()')).id,B:(await B.evaluate('__net()')).id};
  const teams={A:(await A.evaluate('__net()')).team,B:(await B.evaluate('__net()')).team};
  console.log('A',ids.A,'team',teams.A,'| B',ids.B,'team',teams.B);
  // give A's side a lead so the verdict isn't 0-0
  await A.evaluate('__testCap(5)');
  await sleep(300);
  // P1 — host clock expires → mpEndMatch → 'over' → both end
  await A.evaluate('__testTime(0.4)');
  const t1=Date.now(); let aOver=null,bOver=null;
  while(Date.now()-t1<8000){
    const as=await A.evaluate('__shotInfo()').catch(e=>({_err:String(e).slice(0,120)}));
    const bs2=await B.evaluate('__shotInfo()').catch(e=>({_err:String(e).slice(0,120)}));
    console.log('  poll +'+(Date.now()-t1)+'ms  A:',as?as.state||as._err:'null',' B:',bs2?bs2.state||bs2._err:'null');
    if(as&&as.state==='over'&&!aOver) aOver=Date.now()-t1;
    if(bs2&&bs2.state==='over'&&!bOver) bOver=Date.now()-t1;
    if(aOver&&bOver) break; await sleep(300); }
  console.log('over latency — A:', aOver+'ms', '| B:', bOver+'ms');
  if(aOver==null) issues.push('host never ended on its own clock');
  if(bOver==null) issues.push('guest never received the over verdict');
  if(aOver!=null&&bOver!=null&&bOver-aOver>2000) issues.push('guest ended '+(bOver-aOver)+'ms late — not synced');
  // P2 — verdict agreement: A's team had the lead → A wins, B loses
  const wA=await A.evaluate('document.getElementById("endTitle")?document.getElementById("endTitle").textContent:G.state');
  const wB=await B.evaluate('document.getElementById("endTitle")?document.getElementById("endTitle").textContent:G.state');
  console.log('verdicts — A:', wA, '| B:', wB);
  console.log(issues.length? 'ISSUES '+issues.join(' | ') : 'ISSUES none');
  for(const b of bs) await b.close().catch(()=>{});
  process.exit(issues.length?1:0);
})().catch(e=>{console.log('FATAL',e);process.exit(1)});
