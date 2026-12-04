// Fetch Poly Haven models → assets/models/env/{id}/{id}_opt.glb
// Poly Haven serves .gltf + separate textures; we repack into a single GLB.
// Usage: node tools/fetch_ph.cjs id1 id2 id3 ...  [--res 1k]
const fs=require('fs'), path=require('path');
const ROOT=path.join(__dirname,'..','assets','models','env');
const RES=(process.argv.includes('--res')?process.argv[process.argv.indexOf('--res')+1]:'1k');
const ids=process.argv.slice(2).filter(a=>!a.startsWith('--')&&a!==RES);
const UA={'User-Agent':'Mozilla/5.0 (LuckyMilitia asset fetcher)'};

async function get(u,buf){ const r=await fetch(u,{headers:UA}); if(!r.ok) throw new Error('HTTP '+r.status+' '+u); return buf?Buffer.from(await r.arrayBuffer()):r.json(); }

// pack a parsed gltf (buffers+images as file paths) into GLB bytes
function packGLB(gltf, dir){
  let bin=Buffer.alloc(0);
  // load each external buffer, keep order, concat
  gltf.buffers=gltf.buffers||[];
  for(const b of gltf.buffers){
    if(b.uri && !b.uri.startsWith('data:')){
      const f=fs.readFileSync(path.join(dir,decodeURIComponent(b.uri)));
      // 4-byte align before each buffer
      const pad=(4-bin.length%4)%4; if(pad) bin=Buffer.concat([bin,Buffer.alloc(pad)]);
      const off=bin.length; bin=Buffer.concat([bin,f]);
      // fix bufferViews that pointed into this buffer
      for(const bv of gltf.bufferViews||[]) if(bv.buffer===gltf.buffers.indexOf(b)) bv.byteOffset=(bv.byteOffset||0)+off;
      delete b.uri; b.byteLength=f.length;
    }
  }
  for(const img of gltf.images||[]){
    if(img.uri && !img.uri.startsWith('data:')){
      const f=fs.readFileSync(path.join(dir,decodeURIComponent(img.uri)));
      const pad=(4-bin.length%4)%4; if(pad) bin=Buffer.concat([bin,Buffer.alloc(pad)]);
      const off=bin.length; bin=Buffer.concat([bin,f]);
      gltf.bufferViews.push({buffer:0,byteOffset:off,byteLength:f.length});
      img.bufferView=gltf.bufferViews.length-1;
      img.mimeType=img.uri.toLowerCase().endsWith('.png')?'image/png':'image/jpeg';
      delete img.uri;
    }
  }
  // merge remaining buffers into buffer 0 if several
  // (already concatenated but each buffer still indexed — leave indices, GLB needs exactly one BIN chunk → rebuild)
  // Simpler: we concatenated all buffers in order; re-index every bufferView to buffer 0 is WRONG unless each buffer contributed contiguous.
  // Above we DID concat contiguously but only adjusted offsets for the buffer's own index — non-zero indices remain valid only if
  // buffer indices >0 also land correctly. To keep it bulletproof, collapse to ONE buffer record:
  const total=bin.length;
  gltf.buffers=[{byteLength:total}];
  for(const bv of gltf.bufferViews||[]) bv.buffer=0;
  const json=Buffer.from(JSON.stringify(gltf),'utf8');
  const jpad=(4-json.length%4)%4;
  const bpad=(4-bin.length%4)%4;
  const j=Buffer.concat([json,Buffer.alloc(jpad,0x20)]);
  const bb=Buffer.concat([bin,Buffer.alloc(bpad)]);
  const head=Buffer.alloc(12);
  head.writeUInt32LE(0x46546C67,0); head.writeUInt32LE(2,4); head.writeUInt32LE(12+8+j.length+8+bb.length,8);
  const ch1=Buffer.alloc(8); ch1.writeUInt32LE(j.length,0); ch1.writeUInt32LE(0x4E4F534A,4);
  const ch2=Buffer.alloc(8); ch2.writeUInt32LE(bb.length,0); ch2.writeUInt32LE(0x004E4942,4);
  return Buffer.concat([head,ch1,j,ch2,bb]);
}

(async()=>{
  for(const id of ids){
    try{
      const files=await get('https://api.polyhaven.com/files/'+id);
      const pack=(files.gltf&&files.gltf[RES]);
      if(!pack||!pack.gltf){ console.log('SKIP',id,'— no gltf/'+RES); continue; }
      const dir=path.join(ROOT,id); fs.mkdirSync(dir,{recursive:true});
      // download gltf
      const gltf=await get(pack.gltf.url);
      // download every include (textures) + the referenced .bin
      const inc=pack.gltf.include||{};
      const uris=new Set(Object.keys(inc));
      for(const b of gltf.buffers||[]) if(b.uri && !b.uri.startsWith('data:')) uris.add(decodeURIComponent(b.uri));
      for(const rel of uris){
        const entry=inc[rel]||inc[rel.replace(/\\/g,'/')];
        const url=entry?entry.url:('https://dl.polyhaven.org/file/ph-assets/Models/gltf/'+RES+'/'+id+'/'+rel);
        const dst=path.join(dir,rel); fs.mkdirSync(path.dirname(dst),{recursive:true});
        fs.writeFileSync(dst, await get(url,true));
      }
      const glb=packGLB(gltf,dir);
      fs.writeFileSync(path.join(dir,id+'_opt.glb'),glb);
      // cleanup intermediates — keep only the packed glb
      for(const rel of uris){ try{ fs.unlinkSync(path.join(dir,rel)); }catch(e){} }
      try{ fs.rmdirSync(path.join(dir,'textures')); }catch(e){}
      console.log('OK',id,(glb.length/1024).toFixed(0)+'KB');
    }catch(e){ console.log('ERR',id,String(e.message||e).slice(0,120)); }
  }
})();
