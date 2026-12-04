// Extract glTF JSON chunk from GLBs and list node names (bones) + animation clips
const fs=require('fs');
for(const f of process.argv.slice(2)){
  try{
    const b=fs.readFileSync(f);
    const jsonLen=b.readUInt32LE(12), j=JSON.parse(b.slice(20,20+jsonLen).toString());
    const names=(j.nodes||[]).map(n=>n.name||'?');
    const clips=(j.animations||[]).map(a=>a.name||'?');
    const skinned=(j.skins||[]).length;
    console.log('\n=== '+f+'  ('+(b.length/1048576).toFixed(1)+'MB, skins:'+skinned+')');
    console.log('nodes['+names.length+']:',names.join(','));
    console.log('anims:',clips.join(',')||'none');
  }catch(e){console.log('ERR',f,String(e).slice(0,100))}
}
