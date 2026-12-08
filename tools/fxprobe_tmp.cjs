const WS=require('ws');
const R='ws://localhost:8787/ws';
function join(mode,team){ return new Promise(function(res){ var w=new WS(R);
  w.on('open',function(){ w.send(JSON.stringify({t:'join',name:'Luckywemo',mode:mode,team:team})); });
  w.on('message',function(d){ var m; try{m=JSON.parse(d)}catch(e){return} if(m.t==='welcome') res({w:w,id:m.id,team:m.team,mode:m.mode}); }); }); }
(async function(){
  var A=await join('coop',0), B=await join('coop',1);
  var arx=[], brx=[];
  A.w.on('message',function(d){ var m; try{m=JSON.parse(d)}catch(e){return} arx.push(m.t); });
  B.w.on('message',function(d){ var m; try{m=JSON.parse(d)}catch(e){return} brx.push(m.t); });
  await new Promise(r=>setTimeout(r,400));
  A.w.send(JSON.stringify({t:'stn',x:5.2,y:1,z:-3.4}));
  A.w.send(JSON.stringify({t:'smk',x:1,y:0.4,z:2}));
  A.w.send(JSON.stringify({t:'boom',x:0,y:0,z:0,r:7.5}));
  A.w.send(JSON.stringify({t:'emp'}));
  A.w.send(JSON.stringify({t:'smk',x:NaN,z:NaN})); // forged garbage — must be dropped
  B.w.send(JSON.stringify({t:'emp'})); // guest emp must forward too (it's their streak)
  await new Promise(r=>setTimeout(r,600));
  console.log('B rx:',JSON.stringify(brx));
  console.log('A rx:',JSON.stringify(arx));
  var ok = ['stn','smk','boom','emp'].every(function(t){return brx.indexOf(t)>=0;}) && brx.filter(function(t){return t==='emp'}).length===1 && arx.indexOf('emp')>=0 && arx.indexOf('stn')<0 && arx.indexOf('boom')<0; // emp from B->A proves guest pulse forwards; A's own sends must not self-echo
  console.log(ok?'FX WIRE: PASS':'FX WIRE: FAIL');
  process.exit(0);
})();
