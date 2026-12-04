// Fetch poly.pizza models → given destination dir.
// Usage: node tools/fetch_pp.cjs destDir name=/m/ID name=/m/ID ...
//   or   node tools/fetch_pp.cjs destDir --search "quaternius car" --take 8 --prefix car_
const fs=require('fs'), path=require('path');
const UA={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'};
const dest=path.resolve(process.argv[2]);
const args=process.argv.slice(3);

async function html(u){ const r=await fetch(u,{headers:UA}); if(!r.ok) throw new Error('HTTP '+r.status+' '+u); return r.text(); }
async function bin(u){ const r=await fetch(u,{headers:UA}); if(!r.ok) throw new Error('HTTP '+r.status+' '+u); return Buffer.from(await r.arrayBuffer()); }
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  fs.mkdirSync(dest,{recursive:true});
  let jobs=[]; // {name, mid}
  if(args[0]==='--search'){
    const q=args[1], take=parseInt(args[3]||'8'), prefix=args[5]||'';
    const h=await html('https://poly.pizza/search/'+encodeURIComponent(q));
    const ids=[...new Set([...h.matchAll(/\/m\/([A-Za-z0-9]{9,12})/g)].map(m=>m[1]))].slice(0,take);
    console.log('found',ids.join(' '));
    jobs=ids.map((id,i)=>({name:prefix+i, mid:id}));
  } else {
    for(const a of args){ const i=a.indexOf('='); jobs.push({name:a.slice(0,i), mid:a.slice(i+1).replace(/^\/m\//,'')}); }
  }
  for(const j of jobs){
    try{
      const h=await html('https://poly.pizza/m/'+j.mid);
      const m=h.match(/static\.poly\.pizza\/([a-f0-9-]{36})\.glb/);
      if(!m){ console.log('SKIP',j.name,j.mid,'— no glb on page'); continue; }
      const glb=await bin('https://static.poly.pizza/'+m[1]+'.glb');
      const out=path.join(dest,j.name+'.glb');
      fs.writeFileSync(out,glb);
      console.log('OK',j.name,j.mid,(glb.length/1024).toFixed(0)+'KB');
      await sleep(400);
    }catch(e){ console.log('ERR',j.name,j.mid,String(e.message||e).slice(0,110)); }
  }
})();
