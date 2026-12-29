
    (function(){
      "use strict";
      var errBox = document.getElementById('errBox');
      window.addEventListener('error', function(e){
        errBox.style.display='block';
        errBox.textContent = 'Something glitched: ' + (e.message || e.type) + ' — try Play Again / reload the page.';
      });

      var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
      if (isTouch) document.body.classList.add('touch');

      /* ================= Audio (synthesised, no files) ================= */
      var AC = null;
      var MUTED = false;
      var VOL={master:1,sfx:1,amb:1,mus:0.8,vox:1};
      function applyVol(){ if(!AC) return; AC.mst.gain.value=MUTED?0:VOL.master; AC.sfx.gain.value=VOL.sfx; AC.amb.gain.value=VOL.amb; AC.mus.gain.value=VOL.mus; AC.vox.gain.value=VOL.vox; }
      function sfxOut(){ return (AC&&AC.sfx)||AC.destination; }
      function ambOut(){ return (AC&&AC.amb)||AC.destination; }
      function uiOut(){ return (AC&&AC.sfx)||AC.destination; }
      function musOut(){ return (AC&&AC.mus)||AC.destination; }
      function voxOut(){ return (AC&&AC.vox)||AC.destination; }
      function audio(){ if(MUTED){ syncAmbience(); syncMusic(); return null; }
        if(!AC){ try{ AC = new (window.AudioContext||window.webkitAudioContext)();
          if(AC){ AC.mst=AC.createGain(); AC.sfx=AC.createGain(); AC.amb=AC.createGain(); AC.mus=AC.createGain(); AC.vox=AC.createGain();
            AC.sfx.connect(AC.mst); AC.amb.connect(AC.mst); AC.mus.connect(AC.mst); AC.vox.connect(AC.mst); AC.mst.connect(AC.destination); applyVol(); }
        }catch(e){} }
        if (AC && AC.state==='suspended') AC.resume(); syncAmbience(); syncMusic(); return AC; }
      function noiseBuf(dur){ var ac=audio(); if(!ac) return null;
        var b=ac.createBuffer(1, Math.max(1,(ac.sampleRate*dur)|0), ac.sampleRate);
        var d=b.getChannelData(0); for(var i=0;i<d.length;i++) d[i]=Math.random()*2-1; return b; }
      function sBeep(freq,dur,vol,type){ var ac=audio(); if(!ac) return;
        var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
        o.type=type||'sine'; o.frequency.value=freq;
        g.gain.setValueAtTime(vol||0.12,t); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+dur+0.02); }
      function sHit(){ sBeep(1150,0.07,0.10,'square'); }
      function sHead(){ sBeep(2350,0.05,0.09,'triangle'); sBeep(3100,0.09,0.06,'triangle'); } // the headshot ding
      function sKill(){ sBeep(660,0.09,0.12,'square'); setTimeout(function(){ sBeep(990,0.13,0.12,'square'); },70);
        var ac=audio(); if(!ac) return; var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
        o.type='sine'; o.frequency.setValueAtTime(150,t); o.frequency.exponentialRampToValueAtTime(55,t+0.12);
        g.gain.setValueAtTime(0.14,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.14);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+0.15); }
      function sHurt(){ sBeep(120,0.16,0.16,'sawtooth'); }
      function sReload(){ var w=curW(), k=(G.reloadDur||w.reload||1.05)/1.05; // scaled to real reload duration
        if(w.key==='shotgun'){ sClack(880,0,0.12); sClack(520,(k*320)|0,0.11); sClack(600,(k*680)|0,0.11); sClack(520,(k*1040)|0,0.11); sClack(1250,(k*1750)|0,0.15); }
        else if(w.key==='sniper'){ sClack(880,0,0.12); sClack(660,(k*520)|0,0.14); sClack(980,(k*1150)|0,0.12); sClack(1400,(k*1850)|0,0.16); }
        else { sClack(880,0,0.12); sClack(660,(k*240)|0,0.14); sClack(1350,(k*600)|0,0.16); } } // mag out → mag in → bolt rack
      function sEmpty(){ sBeep(1400,0.05,0.07,'square'); }
      function sWave(){ sBeep(440,0.12,0.12,'triangle'); setTimeout(function(){ sBeep(587,0.16,0.12,'triangle'); },120); }


      /* ================= Weapons ================= */
      var WEAPONS={
        m4:{key:'m4',name:'M4',type:'ASSAULT RIFLE',auto:true,rate:105,dmg:30,head:54,mag:30,reserve:180,reload:1.05,spreadHip:0.010,spreadAds:0.002,recoil:0.011,adsFov:52,kick:0.045,pellets:1,snd:2600,len:1.18,col:0x23272c,scale:1,r1:18,r2:40,min:20,mv:1},
        smg:{key:'smg',name:'RUS-79U',type:'SMG',auto:true,rate:55,dmg:20,head:36,mag:40,reserve:240,reload:0.9,spreadHip:0.02,spreadAds:0.007,recoil:0.006,adsFov:58,kick:0.028,pellets:1,snd:3200,len:0.82,col:0x25292e,scale:0.85,r1:9,r2:22,min:12,mv:1.06},
        sniper:{key:'sniper',name:'DL Q33',type:'SNIPER',auto:false,rate:1050,dmg:120,head:260,mag:5,reserve:30,reload:2.1,spreadHip:0.06,spreadAds:0.0004,recoil:0.05,adsFov:26,kick:0.13,pellets:1,snd:1500,len:1.55,col:0x222a32,scale:1.12,r1:999,r2:1000,min:120,mv:0.92},
        shotgun:{key:'shotgun',name:'BY15',type:'SHOTGUN',auto:false,rate:720,dmg:17,head:34,mag:6,reserve:36,reload:1.9,spreadHip:0.055,spreadAds:0.035,recoil:0.035,adsFov:60,kick:0.11,pellets:7,snd:1100,len:0.95,col:0x33291f,scale:1,r1:4,r2:12,min:5,mv:1.02},
        pistol:{key:'pistol',name:'X12',type:'PISTOL',auto:false,rate:260,dmg:28,head:48,mag:12,reserve:72,reload:0.85,spreadHip:0.018,spreadAds:0.006,recoil:0.014,adsFov:62,kick:0.05,pellets:1,snd:1900,len:0.42,col:0x272b31,scale:0.55,r1:11,r2:26,min:16,mv:1.10},
        revolver:{key:'revolver',name:'MAG-44',type:'HEAVY PISTOL',auto:false,rate:430,dmg:62,head:135,mag:6,reserve:36,reload:2.0,spreadHip:0.016,spreadAds:0.003,recoil:0.038,adsFov:56,kick:0.10,pellets:1,snd:1500,len:0.5,col:0x2a241e,scale:0.72,r1:14,r2:34,min:30,mv:1.08}
      };
      var WORDER=['m4','smg','sniper','shotgun'];
      /* each weapon's voice — transient crack / body / sub thump / mech clack / tail,
         tuned per platform (MW rule: every gun sounds like a different machine) */
      var GUN_SND={
        m4:     {crack:5200, crackG:0.22, body:2600, bodyG:0.25, bodyT:0.13, sub:92,  subG:0.21, tail:0.28, tailG:0.07,  mechF:1900, mechD:0.06},
        smg:    {crack:6300, crackG:0.17, body:3500, bodyG:0.19, bodyT:0.09, sub:115, subG:0.12, tail:0.17, tailG:0.045, mechF:2400, mechD:0.04},
        sniper: {crack:4400, crackG:0.33, body:1350, bodyG:0.37, bodyT:0.21, sub:58,  subG:0.34, tail:0.70, tailG:0.16,  mechF:2300, mechD:0.24, bolt:1},
        shotgun:{crack:3700, crackG:0.30, body:1050, bodyG:0.37, bodyT:0.17, sub:62,  subG:0.33, tail:0.44, tailG:0.12,  mechF:1500, mechD:0.19, pump:1},
        pistol: {crack:6900, crackG:0.17, body:2200, bodyG:0.19, bodyT:0.08, sub:125, subG:0.14, tail:0.13, tailG:0.04,  mechF:2700, mechD:0.045},
        revolver:{crack:3600, crackG:0.32, body:950,  bodyG:0.36, bodyT:0.16, sub:68,  subG:0.30, tail:0.40, tailG:0.11,  mechF:2100, mechD:0.13}
      };
      function sWeaponShot(w,enemy){ var ac=audio(); if(!ac) return;
        var tt=ac.currentTime, P=GUN_SND[w.key]||GUN_SND.m4;
        function nz(dur,fType,freq,g0,dec,dt0){ var s=ac.createBufferSource(); s.buffer=noiseBuf(dur);
          var f=ac.createBiquadFilter(); f.type=fType; f.frequency.value=freq;
          var g=ac.createGain(), t0=tt+(dt0||0); g.gain.setValueAtTime(g0,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+dec);
          s.connect(f); f.connect(g); g.connect(sfxOut()); s.start(t0); s.stop(t0+dur+0.02); }
        nz(0.03,'highpass',P.crack,P.crackG,0.028);                                  // transient crack
        nz(0.16,'bandpass',P.body,P.bodyG,P.bodyT);                                  // body — the gun's voice
        nz(P.tail+0.05,'lowpass',700,P.tailG,P.tail);                                // tail — energy downrange
        var o=ac.createOscillator(), og=ac.createGain();                             // sub thump
        o.type='sine'; o.frequency.setValueAtTime(P.sub,tt); o.frequency.exponentialRampToValueAtTime(38,tt+0.11);
        og.gain.setValueAtTime(P.subG,tt); og.gain.exponentialRampToValueAtTime(0.001,tt+0.12);
        o.connect(og); og.connect(sfxOut()); o.start(tt); o.stop(tt+0.13);
        nz(0.035,'bandpass',P.mechF,0.09,0.03,P.mechD);                              // mech clack
        if(P.pump){ sClack(1150,420,0.15); sClack(1500,560,0.13); }                  // pump forend back → forward
        else if(P.bolt){ sClack(2100,400,0.12); sClack(2600,540,0.10); }             // bolt lift → slam
      }
      /* noise-thud footstep — reads as a step, not a beep */
      function sStep(run){ sStepSurf(run,surfAt(player.y)); }
      /* enemy footstep — positional, occluded, falls off with distance */
      function sEnemyStep(x,z){ var ac=audio(); if(!ac||!vGate()) return; var s=spat(x,1.2,z); if(s.d>15) return;
        var t=ac.currentTime, src=ac.createBufferSource(); src.buffer=noiseBuf(0.05);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=Math.min(140+Math.random()*70,s.lpf);
        var pan=mkPan(s.pan); pan.connect(sfxOut());
        var g=ac.createGain(); var v=0.085*Math.max(0,1-s.d/15);
        g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.05);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.06); vOn(0.06); }
      /* short filtered-noise clack — mechanical foley (mag out / mag in / bolt rack) */
      function sClack(freq,delay,vol){ setTimeout(function(){ var ac=audio(); if(!ac) return; var t=ac.currentTime,src=ac.createBufferSource(); src.buffer=noiseBuf(0.032);
        var f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=freq; f.Q.value=2.4;
        var g=ac.createGain(); g.gain.setValueAtTime(vol||0.13,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.03);
        src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(t); src.stop(t+0.045); },delay); }
      function sBoom(big,pos){ if(pos){ sBoomAt(pos,big); return; } // positional when the blast point is known
        var ac=audio(); if(!ac) return; var tt=ac.currentTime, src=ac.createBufferSource(); src.buffer=noiseBuf(big?0.7:0.45);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=420; var g=ac.createGain();
        g.gain.setValueAtTime(big?0.5:0.35,tt); g.gain.exponentialRampToValueAtTime(0.001,tt+(big?0.65:0.4));
        src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(tt); src.stop(tt+0.75); }

      /* ================= Environmental ambience — procedural loops, one per map (wind / harbor / desert / sea / blizzard) ================= */
      var AMB={want:null,live:null,nodes:[]};
      function ambLayer(ft,freq,q,gain){ var src=AC.createBufferSource(); src.buffer=noiseBuf(2.7); src.loop=true;
        var f=AC.createBiquadFilter(); f.type=ft; f.frequency.value=freq; if(q) f.Q.value=q;
        var g=AC.createGain(); g.gain.value=gain; src.connect(f); f.connect(g); g.connect(ambOut()); src.start();
        return {src:src,f:f,g:g}; }
      function ambLfo(layer,rate,depth){ var o=AC.createOscillator(); o.type='sine'; o.frequency.value=rate;
        var g=AC.createGain(); g.gain.value=depth; o.connect(g); g.connect(layer.f.frequency); o.start(); return {o:o}; }
      function ambGainLfo(layer,rate,depth){ var o=AC.createOscillator(); o.type='sine'; o.frequency.value=rate;
        var g=AC.createGain(); g.gain.value=depth; o.connect(g); g.connect(layer.g.gain); o.start(); return {o:o}; }
      function syncAmbience(){
        var want=(AC&&!MUTED)?AMB.want:null;
        if(want===AMB.live) return;
        for(var i=0;i<AMB.nodes.length;i++){ var n=AMB.nodes[i]; try{ if(n.src)n.src.stop(); }catch(e){} try{ if(n.o)n.o.stop(); }catch(e){} }
        AMB.nodes.length=0; AMB.live=want; if(!want) return;
        var l;
        if(want==='wind'){ l=ambLayer('lowpass',420,0.7,0.045); AMB.nodes.push(l,ambLfo(l,0.11,180),ambGainLfo(l,0.07,0.015)); }
        else if(want==='desert'){ l=ambLayer('lowpass',540,0.7,0.04); AMB.nodes.push(l,ambLfo(l,0.13,240),ambGainLfo(l,0.09,0.012)); var d2=ambLayer('highpass',3000,0.3,0.012); AMB.nodes.push(d2); } // dry wind + faint dust hiss
        else if(want==='blizzard'){ l=ambLayer('bandpass',820,0.55,0.055); AMB.nodes.push(l,ambLfo(l,0.17,430),ambGainLfo(l,0.12,0.02)); var b2=ambLayer('lowpass',280,0.5,0.05); AMB.nodes.push(b2,ambLfo(b2,0.08,140)); }
        else if(want==='harbor'||want==='sea'){ var w=ambLayer('lowpass',280,0.8,want==='sea'?0.07:0.045); AMB.nodes.push(w,ambGainLfo(w,0.23,0.028)); // lapping water
          var w2=ambLayer('lowpass',520,0.6,0.03); AMB.nodes.push(w2,ambLfo(w2,0.09,220)); // wind over water
          if(want==='sea'){ var r=ambLayer('highpass',2600,0.4,0.02); AMB.nodes.push(r); } } // light rain hiss
      }
      function setAmbience(kind){ AMB.want=kind; syncAmbience(); }

      /* ===== audio system extensions — spatial, surfaces, impacts, foley, radio, music ===== */
      // simultaneous-voice cap — full-auto fights can't stack unlimited nodes (lower on touch)
      var VOICES=0;
      function vGate(){ var vmax=isTouch?12:(qPreset==='LOW'?14:qPreset==='HIGH'?28:20); return VOICES<vmax; }
      function vOn(d){ VOICES++; setTimeout(function(){ VOICES=Math.max(0,VOICES-1); },(d||0.4)*1000); }
      // spat(): world position → {d, pan, lpf, occl} for stereo placement, distance rolloff and
      // wall occlusion. camera.worldToLocal puts the source in listener space (x = right).
      var _sv1=new THREE.Vector3(), _sv2=new THREE.Vector3();
      function spat(x,y,z){ var r={d:99,pan:0,lpf:4200,occl:false}; if(!camera) return r;
        _sv1.set(x,y,z); camera.worldToLocal(_sv1); r.d=_sv1.length();
        r.pan=Math.max(-0.85,Math.min(0.85,_sv1.x/Math.max(1.6,r.d)*1.5));
        if(r.d<48 && r.d>0.8){ _sv2.set(player.pos.x,player.y+1.45,player.pos.z); _sv1.set(x,y,z); r.occl=lineBlocked(_sv2,_sv1); }
        r.lpf=Math.max(500, 4200 - r.d*58 - (r.occl?2500:0)); return r; }
      function mkPan(v){ if(AC.createStereoPanner){ var p=AC.createStereoPanner(); p.pan.value=v; return p; } return AC.createGain(); }
      // supersonic snap — a round cracking past the player's head. side: -1 left … +1 right
      function sWhiz(side){ var ac=audio(); if(!ac||!vGate()) return; var t=ac.currentTime;
        var pan=mkPan(Math.max(-0.7,Math.min(0.7,side*0.65))); pan.connect(sfxOut());
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.07);
        var f=ac.createBiquadFilter(); f.type='highpass'; f.frequency.value=3600+Math.random()*1800;
        var g=ac.createGain(); g.gain.setValueAtTime(0.15,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.055);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.08);
        var s2=ac.createBufferSource(); s2.buffer=noiseBuf(0.03);
        var f2=ac.createBiquadFilter(); f2.type='bandpass'; f2.frequency.value=7400; f2.Q.value=1.7;
        var g2=ac.createGain(); g2.gain.setValueAtTime(0.06,t+0.012); g2.gain.exponentialRampToValueAtTime(0.001,t+0.045);
        s2.connect(f2); f2.connect(g2); g2.connect(pan); s2.start(t); s2.stop(t+0.05); vOn(0.1); }
      // positional hostile fire — stereo placement + occlusion muffle; distant = dull + quiet
      function sShot(x,z,y,wk){ var ac=audio(); if(!ac||!vGate()) return;
        var s=spat(x,(y==null?1.35:y),z); if(s.d>58) return; var t=ac.currentTime;
        var wf={sniper:0.62,shotgun:0.78,pistol:1.35,smg:1.22}[wk]||1;
        var vol=Math.max(0.02,0.16/(1+s.d*0.055)), fr=Math.max(430,(950-s.d*15)*wf); fr=Math.min(fr,s.lpf);
        var pan=mkPan(s.pan); pan.connect(sfxOut());
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.15);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=fr;
        var g=ac.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.14);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.17);
        var t2=ac.createBufferSource(); t2.buffer=noiseBuf(0.3);
        var f2=ac.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=Math.max(280,Math.min(fr*0.5,s.lpf));
        var g2=ac.createGain(); g2.gain.setValueAtTime(vol*0.4,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.28);
        t2.connect(f2); f2.connect(g2); g2.connect(pan); t2.start(t); t2.stop(t+0.32);
        var o=ac.createOscillator(); o.type='square'; o.frequency.setValueAtTime(140,t);
        o.frequency.exponentialRampToValueAtTime(50,t+0.08);
        var og=ac.createGain(); og.gain.setValueAtTime(vol*0.45,t);
        og.gain.exponentialRampToValueAtTime(0.001,t+0.09);
        o.connect(og); og.connect(pan); o.start(t); o.stop(t+0.1); vOn(0.35); }
      /* surfaces — per-map ground material + standing-on-prop override */
      var SURF={concrete:{f:210,att:0.045,g:1}, dirt:{f:150,att:0.05,g:0.8}, sand:{f:120,att:0.06,g:0.7},
        grass:{f:145,att:0.055,g:0.75}, metal:{f:340,att:0.05,g:0.9,ring:1}, snow:{f:175,att:0.09,g:0.85,crunch:1},
        wood:{f:250,att:0.045,g:0.85,knock:1}, stone:{f:205,att:0.045,g:0.95}};
      var MAPSURF={yard:'concrete',docks:'concrete',dust:'sand',rust:'metal',dome:'concrete',
        shipment:'metal',raid:'stone',frost:'snow',nuke:'concrete',valley:'grass',region:'grass',gulag:'concrete'};
      function surfAt(y){ var m=MAPSURF[G.map]||'concrete'; if((y||0)>0.25) return (G.map==='shipment'||G.map==='rust'||G.map==='dome')?'metal':'wood'; return m; }
      function sStepSurf(run,surf){ var ac=audio(); if(!ac||!vGate()) return; var t=ac.currentTime, S=SURF[surf]||SURF.concrete;
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.05);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=S.f*(run?1.2:1)+Math.random()*S.f*0.35;
        var g=ac.createGain(); g.gain.setValueAtTime((run?0.11:0.065)*S.g,t); g.gain.exponentialRampToValueAtTime(0.001,t+S.att);
        src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(t); src.stop(t+S.att+0.02); vOn(S.att);
        if(S.crunch){ var c=ac.createBufferSource(); c.buffer=noiseBuf(0.07); var cf=ac.createBiquadFilter(); cf.type='bandpass'; cf.frequency.value=1350+Math.random()*400; cf.Q.value=0.9;
          var cg=ac.createGain(); cg.gain.setValueAtTime(run?0.05:0.032,t+0.012); cg.gain.exponentialRampToValueAtTime(0.001,t+0.085);
          c.connect(cf); cf.connect(cg); cg.connect(sfxOut()); c.start(t+0.01); c.stop(t+0.1); }
        else if(S.ring||S.knock){ var o=ac.createOscillator(),og=ac.createGain(); o.type='triangle';
          o.frequency.value=S.ring?1650+Math.random()*450:260+Math.random()*60;
          og.gain.setValueAtTime((run?0.03:0.018)*S.g,t); og.gain.exponentialRampToValueAtTime(0.001,t+0.07);
          o.connect(og); og.connect(sfxOut()); o.start(t); o.stop(t+0.08); } }
      function sLand(){ var s=surfAt(player.y); sStepSurf(true,s);
        var ac=audio(); if(!ac) return; var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
        o.type='sine'; o.frequency.setValueAtTime(120,t); o.frequency.exponentialRampToValueAtTime(48,t+0.1);
        g.gain.setValueAtTime(0.14,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.13);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+0.15); }
      /* material bullet impacts — metal ping / concrete tick / wood knock / dirt puff */
      function sImpact(x,y,z,obj){ var ac=audio(); if(!ac||!vGate()) return; var s=spat(x,y,z); if(s.d>44) return;
        var t=ac.currentTime, mat='concrete';
        if(obj && obj.material){ if(obj.material.metalness>0.4) mat='metal'; else if(obj.material.bumpMap) mat='concrete'; }
        var P={metal:{f:2700,dec:0.06,g:0.05,ping:1},concrete:{f:1750,dec:0.045,g:0.045},wood:{f:1050,dec:0.05,g:0.05},dirt:{f:650,dec:0.06,g:0.04}}[mat];
        var pan=mkPan(s.pan); pan.connect(sfxOut());
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.04);
        var f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=Math.min(P.f,s.lpf); f.Q.value=1.4;
        var v=P.g/(1+s.d*0.07), g=ac.createGain(); g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(0.001,t+P.dec);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+P.dec+0.03); vOn(P.dec);
        if(P.ping){ var o=ac.createOscillator(),og=ac.createGain(); o.type='sine'; o.frequency.value=2400+Math.random()*900;
          og.gain.setValueAtTime(v*0.7,t); og.gain.exponentialRampToValueAtTime(0.001,t+0.1); o.connect(og); og.connect(pan); o.start(t); o.stop(t+0.12); } }
      /* movement + weapon handling foley */
      function sWhoosh(f0,f1,dur,vol){ var ac=audio(); if(!ac||!vGate()) return; var t=ac.currentTime,src=ac.createBufferSource(); src.buffer=noiseBuf(dur+0.05);
        var f=ac.createBiquadFilter(); f.type='bandpass'; f.Q.value=0.8; f.frequency.setValueAtTime(f0,t); f.frequency.exponentialRampToValueAtTime(f1,t+dur);
        var g=ac.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+dur*0.3); g.gain.exponentialRampToValueAtTime(0.001,t+dur);
        src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(t); src.stop(t+dur+0.06); vOn(dur); }
      function sJump(){ sWhoosh(300,700,0.12,0.045); }
      function sSlide(){ sWhoosh(700,240,0.3,0.07); }
      function sDraw(){ sWhoosh(500,1200,0.1,0.05); sClack(1500,90,0.08); }
      function sAds(){ sClack(1600,0,0.045); }
      function sMeleeW(){ sWhoosh(900,280,0.16,0.09); }
      function sPin(){ sClack(2100,0,0.09); sClack(1400,120,0.05); } // frag pin pull + spoon pop
      function sThrow(){ sWhoosh(600,1500,0.14,0.06); }
      function sNadeTick(x,z){ var ac=audio(); if(!ac||!vGate()) return; var s=spat(x,0.3,z); if(s.d>24) return; var t=ac.currentTime;
        var pan=mkPan(s.pan); pan.connect(sfxOut());
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.03);
        var f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=Math.min(2200,s.lpf); f.Q.value=2;
        var g=ac.createGain(); g.gain.setValueAtTime(0.05/(1+s.d*0.1),t); g.gain.exponentialRampToValueAtTime(0.001,t+0.04);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.05); vOn(0.05); }
      /* fuse hiss on a live hostile frag — high-passed noise, positional + occluded like the bounce tick */
      function sFuse(x,z){ var ac=audio(); if(!ac||!vGate()) return; var s=spat(x,0.5,z); if(s.d>12) return; var t=ac.currentTime;
        var pan=mkPan(s.pan); pan.connect(sfxOut());
        var src=ac.createBufferSource(); src.buffer=noiseBuf(0.09);
        var f=ac.createBiquadFilter(); f.type='highpass'; f.frequency.value=Math.min(5200,s.lpf*2.4);
        var g=ac.createGain(); g.gain.setValueAtTime(0.03/(1+s.d*0.14),t); g.gain.exponentialRampToValueAtTime(0.001,t+0.09);
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.1); vOn(0.1); }
      /* positional explosion — core blast + shockwave tail + debris ticks, occluded behind walls */
      function sBoomAt(pos,big){ var ac=audio(); if(!ac) return; var s=spat(pos.x,(pos.y||0)+0.6,pos.z); if(s.d>70) return;
        var t=ac.currentTime, pan=mkPan(s.pan); pan.connect(sfxOut());
        var v=Math.min(0.55,(big?0.5:0.35)/(1+s.d*0.045));
        var src=ac.createBufferSource(); src.buffer=noiseBuf(big?0.7:0.45);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=Math.min(420,s.lpf*0.5); var g=ac.createGain();
        g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(0.001,t+(big?0.65:0.4));
        src.connect(f); f.connect(g); g.connect(pan); src.start(t); src.stop(t+0.75);
        var sub=ac.createOscillator(),sg=ac.createGain(); sub.type='sine';
        sub.frequency.setValueAtTime(70,t); sub.frequency.exponentialRampToValueAtTime(28,t+0.5);
        sg.gain.setValueAtTime(v*0.8,t); sg.gain.exponentialRampToValueAtTime(0.001,t+0.55);
        sub.connect(sg); sg.connect(pan); sub.start(t); sub.stop(t+0.6);
        for(var k=0;k<4;k++){ setTimeout(function(){ if(!vGate()) return; sBeep(1600+Math.random()*2400,0.03,0.02,'triangle'); },120+k*90+Math.random()*60); }
        vOn(0.7); }
      /* radio comms — squelch click + formant voice-ish bursts; rate-limited, skippable via VOICE slider */
      var _radioT=0;
      function sRadio(kind){ var ac=audio(); if(!ac) return; var now=ac.currentTime; if(now-_radioT<1.4) return; _radioT=now;
        var t=now+0.01;
        var s0=ac.createBufferSource(); s0.buffer=noiseBuf(0.04);
        var hf=ac.createBiquadFilter(); hf.type='highpass'; hf.frequency.value=2400;
        var hg=ac.createGain(); hg.gain.setValueAtTime(0.05,t); hg.gain.exponentialRampToValueAtTime(0.001,t+0.035);
        s0.connect(hf); hf.connect(hg); hg.connect(voxOut()); s0.start(t); s0.stop(t+0.05);
        var n={start:2,obj:3,warn:3,go:1,ack:2}[kind]||2, t0=t+0.05;
        for(var i=0;i<n;i++){ t0=t+0.06+i*(0.09+Math.random()*0.05);
          var v=ac.createBufferSource(); v.buffer=noiseBuf(0.09);
          var bf=ac.createBiquadFilter(); bf.type='bandpass'; bf.frequency.value=360+Math.random()*380; bf.Q.value=3.4;
          var bf2=ac.createBiquadFilter(); bf2.type='bandpass'; bf2.frequency.value=1050+Math.random()*550; bf2.Q.value=4.2;
          var vg=ac.createGain(); vg.gain.setValueAtTime(0.05,t0); vg.gain.exponentialRampToValueAtTime(0.001,t0+0.085);
          v.connect(bf); bf.connect(bf2); bf2.connect(vg); vg.connect(voxOut()); v.start(t0); v.stop(t0+0.1); }
        var t1=t0+0.11, s1=ac.createBufferSource(); s1.buffer=noiseBuf(0.03); s1.connect(hf); s1.start(t1); s1.stop(t1+0.04); } // squelch-out rides the same hf→hg path
      /* music — lobby: 4 rotating sequenced tracks w/ crossfades · match: tension pulse / quiet combat drone */
      var MUS={want:'menu',live:null,nodes:[],g:null};
      /* ---- lobby music sequencer — 16 steps/bar, lookahead-scheduled, tracks rotate + crossfade ---- */
      var MUSQ={iv:null,tg:null,idx:0,order:[],bar:0,step:0,nextT:0,round:0};
      /* hype idiom — driving kicks, galloping bass, stabs, risers. Energy that pushes you to DEPLOY. */
      var TRACKS=[
        {n:'LOCKED IN', bpm:128, bars:8, loops:2, root:73.42, ch:[[0,3,7],[0,3,7],[-4,0,3],[3,7,10]],
          kick:[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0], snr:[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
          hat:[2,0,1,0,2,0,1,0,2,0,1,0,2,0,1,2],
          bass:{pat:[0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1,0,-1],tp:'sawtooth',lp:500,vol:0.07,len:0.13},
          stab:{on:[4,12],vol:0.036},
          lead:{pat:[12,-1,-1,10,-1,-1,7,-1,-1,-1,-1,-1,15,-1,-1,-1],tp:'square',vol:0.022,prob:0.8,barFrom:4},
          riser:{every:4}},
        {n:'OVERTIME', bpm:140, bars:8, loops:2, root:82.4, ch:[[0,3,7],[0,3,7],[-4,0,3],[-2,2,5]],
          kick:[1,0,0,0,1,0,0,1,1,0,0,0,1,0,0,0], snr:[0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,0],
          hat:[2,0,1,1,2,0,1,1,2,0,1,1,2,0,1,1],
          bass:{pat:[0,-1,0,0,-1,0,0,-1,0,-1,0,0,-1,0,3,-1],tp:'sawtooth',lp:540,vol:0.068,len:0.11},
          stab:{on:[2,7,10],vol:0.034},
          lead:{pat:[-1,-1,12,-1,-1,-1,-1,-1,14,-1,-1,-1,12,-1,-1,-1],tp:'sawtooth',vol:0.02,prob:0.75,barFrom:2},
          riser:{every:2}},
        {n:'HARDPOINT', bpm:122, bars:8, loops:2, root:55, ch:[[0,3,7],[-4,0,3],[-9,-5,-2],[-2,2,5]],
          boom:[1,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0], snr:[0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0], roll:4,
          hat:[2,0,2,1,2,0,2,1,2,0,2,1,2,1,2,1],
          bass:{pat:[0,-1,-1,-1,-1,-1,-1,-1,0,-1,-1,-1,3,-1,-1,-1],tp:'sine',lp:180,vol:0.09,len:0.4},
          bell:{pat:[12,-1,-1,-1,-1,-1,10,-1,-1,-1,7,-1,-1,-1,-1,-1],vol:0.034,prob:0.8,oct:4},
          riser:{every:4}},
        {n:'FULL SEND', bpm:150, bars:8, loops:2, root:98, ch:[[0,3,7],[8,12,15],[3,7,10],[10,14,17]],
          kick:[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,1], snr:[0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0],
          hat:[2,1,2,1,2,1,2,1,2,1,2,1,2,1,2,1],
          bass:{pat:[0,-1,12,-1,0,-1,12,-1,0,-1,12,-1,0,-1,10,-1],tp:'sawtooth',lp:560,vol:0.066,len:0.12},
          stab:{on:[0,6,8,14],vol:0.03},
          lead:{pat:[12,-1,14,-1,15,-1,-1,-1,14,-1,12,-1,10,-1,-1,-1],tp:'sawtooth',vol:0.022,prob:0.9,barFrom:0},
          riser:{every:2}}
      ];
      function mqFr(root,st){ return root*Math.pow(2,st/12); }
      function mqNote(tp,fr,t,dur,vol,lp,att){ var o=AC.createOscillator(),g=AC.createGain(),d=MUSQ.tg; o.type=tp; o.frequency.value=fr;
        var h=d; if(lp){ var f2=AC.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=lp; f2.connect(d); h=f2; }
        g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(vol,t+(att||0.012)); g.gain.exponentialRampToValueAtTime(0.0007,t+dur);
        o.connect(g); g.connect(h); o.start(t); o.stop(t+dur+0.05); }
      function mqNz(t,dur,vol,fq,tp){ var s=AC.createBufferSource(); s.buffer=noiseBuf(dur+0.03); var f=AC.createBiquadFilter(); f.type=tp||'highpass'; f.frequency.value=fq;
        var g=AC.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0008,t+dur);
        s.connect(f); f.connect(g); g.connect(MUSQ.tg); s.start(t); s.stop(t+dur+0.03); }
      function mqChord(root,ch,t,dur,vol,tp,lp,att){ for(var i=0;i<ch.length;i++){ mqNote(tp,mqFr(root*2,ch[i]),t,dur,vol,lp,att); mqNote(tp,mqFr(root*2,ch[i])*1.006,t,dur,vol*0.8,lp,att); } }
      /* taiko war-drum — deep membrane thump, not an EDM kick */
      function mqBoom(t,v){ var o=AC.createOscillator(),g=AC.createGain(); o.type='sine';
        o.frequency.setValueAtTime(95,t); o.frequency.exponentialRampToValueAtTime(31,t+0.3);
        g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.4);
        o.connect(g); g.connect(MUSQ.tg); o.start(t); o.stop(t+0.45);
        var s=AC.createBufferSource(); s.buffer=noiseBuf(0.1); var f=AC.createBiquadFilter(); f.type='lowpass'; f.frequency.value=300;
        var g2=AC.createGain(); g2.gain.setValueAtTime(v*0.5,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.09);
        s.connect(f); f.connect(g2); g2.connect(MUSQ.tg); s.start(t); s.stop(t+0.1); }
      /* military snare — tight crack, short noise */
      function mqSnare(t,v){ mqNz(t,0.07,0.075*v,1600,'bandpass'); mqNote('triangle',196,t,0.06,0.045*v); }
      /* airy riser — the cinematic swell before a chord change */
      function mqRiser(t,dur,v){ var s=AC.createBufferSource(); s.buffer=noiseBuf(dur+0.05);
        var f=AC.createBiquadFilter(); f.type='bandpass'; f.Q.value=1.6;
        f.frequency.setValueAtTime(260,t); f.frequency.exponentialRampToValueAtTime(1500,t+dur);
        var g=AC.createGain(); g.gain.setValueAtTime(0.0008,t); g.gain.exponentialRampToValueAtTime(v,t+dur*0.85); g.gain.exponentialRampToValueAtTime(0.0009,t+dur);
        s.connect(f); f.connect(g); g.connect(MUSQ.tg); s.start(t); s.stop(t+dur+0.05); }
      function mqSched(t){
        var tr=TRACKS[MUSQ.order[MUSQ.idx]], spb=60/tr.bpm/4, bar=MUSQ.bar, st=MUSQ.step, ci=bar%tr.ch.length, chr=tr.ch[ci];
        var lv=(tr.vol||1);
        if(tr.kick && tr.kick[st]){ var ko=AC.createOscillator(),kg=AC.createGain(); ko.type='sine';
          ko.frequency.setValueAtTime(120,t); ko.frequency.exponentialRampToValueAtTime(40,t+0.1);
          kg.gain.setValueAtTime(0.27*lv,t); kg.gain.exponentialRampToValueAtTime(0.001,t+0.12); ko.connect(kg); kg.connect(MUSQ.tg); ko.start(t); ko.stop(t+0.14); }
        if(tr.boom && tr.boom[st] && (!tr.boomBars || bar%tr.boomBars===0)) mqBoom(t,0.3*lv);
        if(tr.snr && tr.snr[st]) mqSnare(t,lv);
        if(tr.roll && (bar%tr.roll)===tr.roll-1 && st>=12) mqSnare(t,lv*(0.4+((st-12)*0.2))); // roll into the downbeat
        if(tr.hat && tr.hat[st]) mqNz(t,0.03,0.026*lv*(tr.hat[st]===2?1:0.5),8400,'highpass');
        if(tr.tick && tr.tick[st]) mqNz(t,0.022,0.015*lv,5600,'bandpass'); // quiet metallic tick
        if(tr.tom && (bar%tr.tom.every)===tr.tom.every-1 && tr.tom.on.indexOf(st)>=0) mqNote('sine',170-(st-12)*30,t,0.16,0.075*lv);
        if(tr.drone && st===0){ mqNote('sawtooth',tr.root,t,spb*16*0.98,0.028*lv,170,0.3); mqNote('sine',tr.root*0.5,t,spb*16*0.98,0.045*lv,140,0.2); }
        if(tr.sub && st===0 && (bar%2)===0) mqNote('sine',tr.root*0.5,t,spb*16*1.8,0.055*lv,140);
        if(tr.padWhole && st===0) mqChord(tr.root*2,chr,t,spb*16*0.95,0.026*lv,'sawtooth',560,0.4);
        if(tr.padSwell && st===0) mqChord(tr.root*2,chr,t,spb*16*0.92,0.03*lv,'sawtooth',620,0.7);
        if(tr.swell && tr.swell.on.indexOf(st)>=0) mqChord(tr.root*2,chr,t,spb*10,tr.swell.vol*lv,'sawtooth',900,0.5);
        if(tr.horn && tr.horn.on.indexOf(st)>=0) mqChord(tr.root*2,chr,t,0.5,tr.horn.vol*lv,'sawtooth',950,0.05);
        if(tr.ost && tr.ost.pat[st]>=0) mqNote('sawtooth',mqFr(tr.root*2,chr[0]+tr.ost.pat[st]),t,0.09,tr.ost.vol*lv,tr.ost.lp);
        if(tr.bass && tr.bass.pat[st]>=0) mqNote(tr.bass.tp,mqFr(tr.root,chr[0]+tr.bass.pat[st]),t,tr.bass.len,tr.bass.vol*lv,tr.bass.lp);
        if(tr.stab && tr.stab.on.indexOf(st)>=0) mqChord(tr.root*2,chr,t,0.14,tr.stab.vol*lv,'sawtooth',1700);
        if(tr.lead && st<tr.lead.pat.length && tr.lead.pat[st]>=0 && bar>=(tr.lead.barFrom||0) && Math.random()<tr.lead.prob) mqNote(tr.lead.tp,mqFr(tr.root*4,chr[0]+tr.lead.pat[st]),t,spb*3,tr.lead.vol*lv,2800);
        if(tr.riser && st===0 && (bar%tr.riser.every)===tr.riser.every-1) mqRiser(t,spb*16,0.06*lv);
        if(tr.bell && tr.bell.pat[st]>=0 && Math.random()<tr.bell.prob){ var bo=tr.bell.oct||8; mqNote('sine',mqFr(tr.root*bo,chr[0]+tr.bell.pat[st]),t,spb*7,tr.bell.vol*lv); mqNote('sine',mqFr(tr.root*bo,chr[0]+tr.bell.pat[st])*2.01,t,spb*4,tr.bell.vol*0.4*lv); }
        if(tr.pluck && tr.pluck.pat[st]>=0 && Math.random()<tr.pluck.prob) mqNote('triangle',mqFr(tr.root*4,chr[0]+tr.pluck.pat[st]),t,spb*3.5,tr.pluck.vol*lv,2200);
      }
      function mqAdvance(){ // crossfade into the next shuffled track
        var tr=TRACKS[MUSQ.order[MUSQ.idx]];
        MUSQ.round++; if(MUSQ.round>=(tr.loops||2)){ MUSQ.round=0; MUSQ.idx++;
          if(MUSQ.idx>=MUSQ.order.length){ var prev=MUSQ.order[MUSQ.order.length-1];
            do{ MUSQ.order=[0,1,2,3].sort(function(){return Math.random()-0.5;}); }while(MUSQ.order[0]===prev);
            MUSQ.idx=0; }
          if(!MQF.el) radioSet(TRACKS[MUSQ.order[MUSQ.idx]].n); // procedural fallback — file player owns the label when live
          if(MUSQ.tg){ var old=MUSQ.tg, t=AC.currentTime; old.gain.setValueAtTime(old.gain.value,t); old.gain.linearRampToValueAtTime(0.0001,t+1.6);
            setTimeout(function(){ try{old.disconnect();}catch(e){} },1900);
            var ng=AC.createGain(); ng.gain.setValueAtTime(0.0001,t); ng.gain.linearRampToValueAtTime(1,t+2.2); ng.connect(MUS.g); MUSQ.tg=ng; } }
        MUSQ.bar=0; }
      function mqTick(){ if(!MUSQ.tg) return;
        var tr=TRACKS[MUSQ.order[MUSQ.idx]], spb=60/tr.bpm/4;
        while(MUSQ.nextT<AC.currentTime+0.42){ mqSched(MUSQ.nextT); MUSQ.nextT+=spb; MUSQ.step++;
          if(MUSQ.step>=16){ MUSQ.step=0; MUSQ.bar++; if(MUSQ.bar>=tr.bars) mqAdvance(); } } }
      function mqSeqStart(){ mqStop();
        if(!MUSQ.order.length) MUSQ.order=[0,1,2,3].sort(function(){return Math.random()-0.5;});
        radioSet(TRACKS[MUSQ.order[MUSQ.idx]].n);
        MUSQ.tg=AC.createGain(); MUSQ.tg.gain.value=0.0001; MUSQ.tg.connect(MUS.g);
        var t=AC.currentTime; MUSQ.tg.gain.linearRampToValueAtTime(1,t+1.4);
        MUSQ.idx=0; MUSQ.bar=0; MUSQ.step=0; MUSQ.round=0; MUSQ.nextT=t+0.08;
        MUSQ.iv=setInterval(mqTick,110); }
      /* real war-music files (Kevin MacLeod, CC-BY) streamed through the music bus; procedural sequencer is the offline fallback */
      var MQF={files:['war_prelude_and_action','war_hitman','war_volatile_reaction','war_clenched_teeth','war_dangerous'].map(function(f){return 'assets/audio/'+f+'.mp3';}), src:{}, order:[], idx:0, el:null, fail:false};
      if(window.__IDB) MQF.files.forEach(function(f){ window.__IDB.url(f).then(function(u){ MQF.src[f]=u; }).catch(function(){}); }); // IDB blob URLs when cached; plain path otherwise
      var RADIO_NAMES={'war_prelude_and_action':'PRELUDE AND ACTION','war_hitman':'HITMAN','war_volatile_reaction':'VOLATILE REACTION','war_clenched_teeth':'CLENCHED TEETH','war_dangerous':'DANGEROUS'};
      function radioSet(t){ var e=document.getElementById('radioTrack'); if(e) e.textContent=t; }
      function mqNext(){
        if(MUS.live!=='menu'||!MUS.g) return;
        var t=AC.currentTime;
        if(MUSQ.tg){ var old=MUSQ.tg; MUSQ.tg=null; try{ old.gain.setValueAtTime(old.gain.value,t); old.gain.linearRampToValueAtTime(0.0001,t+1.6);
          setTimeout(function(){ try{old.disconnect();}catch(e){} },1900); }catch(e){} }
        if(MQF.el){ var oe=MQF.el; MQF.el=null; setTimeout(function(){ try{oe.pause();}catch(e){} },1700); }
        MQF.idx++; if(MQF.idx>=MQF.order.length){ var prev=MQF.order[MQF.order.length-1];
          do{ MQF.order=MQF.files.map(function(_,i){return i;}).sort(function(){return Math.random()-0.5;}); }while(MQF.order[0]===prev);
          MQF.idx=0; }
        var _fkey=MQF.files[MQF.order[MQF.idx]].split('/').pop().replace('.mp3','');
        radioSet(RADIO_NAMES[_fkey]||_fkey.toUpperCase());
        var _mf=MQF.files[MQF.order[MQF.idx]];
        var el=new Audio(MQF.src[_mf]||_mf), ng=AC.createGain();
        ng.gain.setValueAtTime(0.0001,t); ng.gain.linearRampToValueAtTime(1,t+2.0); ng.connect(MUS.g); MUSQ.tg=ng;
        var src=AC.createMediaElementSource(el); src.connect(ng); MQF.el=el;
        el.onended=function(){ if(MQF.el===el) mqNext(); };
        el.ontimeupdate=function(){ if(MQF.el===el && el.duration && el.duration-el.currentTime<2.6) mqNext(); }; // start next inside the outro — gapless
        el.onerror=function(){ if(MQF.el===el){ MQF.fail=true; mqSeqStart(); } };
        el.play().catch(function(){ if(MQF.el===el){ MUS.live=null; } }); } // blocked → next gesture re-syncs and retries
      function mqStart(){ mqStop();
        if(MQF.fail){ mqSeqStart(); return; }
        MQF.order=MQF.files.map(function(_,i){return i;}).sort(function(){return Math.random()-0.5;}); MQF.idx=-1; mqNext(); }
      function mqStop(){ if(MUSQ.iv){ clearInterval(MUSQ.iv); MUSQ.iv=null; }
        if(MQF.el){ try{MQF.el.pause();}catch(e){} MQF.el=null; }
        if(MUSQ.tg){ var old=MUSQ.tg; MUSQ.tg=null; try{ old.gain.linearRampToValueAtTime(0.0001,AC.currentTime+0.5); setTimeout(function(){ try{old.disconnect();}catch(e){} },650); }catch(e){} } }
      function syncMusic(){ var want=(AC&&!MUTED)?MUS.want:null; if(want===MUS.live) return;
        mqStop();
        for(var i=0;i<MUS.nodes.length;i++){ var n=MUS.nodes[i]; try{ if(n.o)n.o.stop(); }catch(e){} try{ if(n.src)n.src.stop(); }catch(e){} }
        MUS.nodes.length=0; MUS.live=want; if(!want){ radioSet('STANDBY'); return; }
        if(!MUS.g){ MUS.g=AC.createGain(); MUS.g.gain.value=0.6; MUS.g.connect(musOut()); }
        var t=AC.currentTime;
        if(want==='menu'){ mqStart();
        } else if(want==='tense'){ var p=AC.createOscillator(); p.type='sine'; p.frequency.value=54;
          var pg=AC.createGain(); pg.gain.value=0; p.connect(pg); pg.connect(MUS.g); p.start();
          var pl=AC.createOscillator(); pl.type='square'; pl.frequency.value=1.05; var plg=AC.createGain(); plg.gain.value=0.05;
          pl.connect(plg); plg.connect(pg.gain); pl.start(); MUS.nodes.push({o:p},{o:pl});
        } else if(want==='combat'){ var cb=AC.createOscillator(); cb.type='triangle'; cb.frequency.value=65.4;
          var cg=AC.createGain(); cg.gain.value=0.011; var cf=AC.createBiquadFilter(); cf.type='lowpass'; cf.frequency.value=230;
          cb.connect(cf); cf.connect(cg); cg.connect(MUS.g); cb.start();
          var cl=AC.createOscillator(); cl.frequency.value=0.065; var clg=AC.createGain(); clg.gain.value=0.007; cl.connect(clg); clg.connect(cg.gain); cl.start();
          MUS.nodes.push({o:cb},{o:cl}); } }
      function setMusic(kind){ if(MUS.want===kind) return; MUS.want=kind; syncMusic(); }
      /* ambient one-shots — birds, gulls, machinery, distant war rumble; scheduled per map */
      var AMBX={timers:[],kinds:[]};
      function ambXStop(){ AMBX.timers.forEach(clearTimeout); AMBX.timers.length=0; AMBX.kinds=[]; }
      function ambXTick(k){ if(AC&&!MUTED){ var t=AC.currentTime;
        if(k==='bird'){ for(var i=0;i<3;i++){ var t0=t+i*0.15+Math.random()*0.05, o=AC.createOscillator(); o.type='sine';
          var f0=2400+Math.random()*800; o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(f0*0.6,t0+0.09);
          var og=AC.createGain(); og.gain.setValueAtTime(0.0001,t0); og.gain.linearRampToValueAtTime(0.015,t0+0.015); og.gain.exponentialRampToValueAtTime(0.0008,t0+0.11);
          o.connect(og); og.connect(ambOut()); o.start(t0); o.stop(t0+0.13); } }
        else if(k==='gull'){ for(var i2=0;i2<2;i2++){ var t1=t+i2*0.32, o2=AC.createOscillator(); o2.type='sawtooth';
          var f1=1150+Math.random()*180; o2.frequency.setValueAtTime(f1,t1); o2.frequency.exponentialRampToValueAtTime(f1*0.55,t1+0.27);
          var lp=AC.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2100;
          var og2=AC.createGain(); og2.gain.setValueAtTime(0.013,t1); og2.gain.exponentialRampToValueAtTime(0.0009,t1+0.3);
          o2.connect(lp); lp.connect(og2); og2.connect(ambOut()); o2.start(t1); o2.stop(t1+0.33); } }
        else if(k==='mach'){ var s2=AC.createBufferSource(); s2.buffer=noiseBuf(0.4);
          var lf=AC.createBiquadFilter(); lf.type='lowpass'; lf.frequency.value=105;
          var mg=AC.createGain(); mg.gain.setValueAtTime(0.055,t); mg.gain.exponentialRampToValueAtTime(0.001,t+0.38);
          s2.connect(lf); lf.connect(mg); mg.connect(ambOut()); s2.start(t); s2.stop(t+0.4);
          if(Math.random()<0.35){ var mt=900+Math.random()*2600; setTimeout(function(){ sBeep(mt,0.04,0.022,'triangle'); },700+Math.random()*900); } }
        else if(k==='war'){ var s3=AC.createBufferSource(); s3.buffer=noiseBuf(0.55);
          var wf2=acSafeFilter('lowpass',180); var wg=AC.createGain(); wg.gain.setValueAtTime(0.045,t); wg.gain.exponentialRampToValueAtTime(0.001,t+0.5);
          if(wf2){ s3.connect(wf2); wf2.connect(wg); } else s3.connect(wg);
          wg.connect(ambOut()); s3.start(t); s3.stop(t+0.55); } }
        AMBX.timers.push(setTimeout(function(){ ambXTick(k); },
          {bird:6500+Math.random()*9000, gull:10000+Math.random()*16000, mach:4200+Math.random()*4800, war:8000+Math.random()*12000}[k])); }
      function acSafeFilter(tp,fr){ try{ var f=AC.createBiquadFilter(); f.type=tp; f.frequency.value=fr; return f; }catch(e){ return null; } }
      var AMBX_MAP={yard:['bird','war'],dust:['war'],docks:['gull','mach','war'],raid:['bird','war'],frost:[],
        rust:['mach','war'],dome:['mach'],shipment:['gull','war'],nuke:['war'],valley:['bird','war'],region:['bird','war'],gulag:[]};
      function ambExtras(map){ ambXStop(); (AMBX_MAP[map]||[]).forEach(function(k){ AMBX.timers.push(setTimeout(function(){ ambXTick(k); },
        {bird:3500,gull:5000,mach:2500,war:6500}[k]||5000)); }); }
      /* UI foley */
      function sUIClick(){ var ac=audio(); if(!ac) return; var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
        o.type='triangle'; o.frequency.value=1150; g.gain.setValueAtTime(0.045,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.035);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+0.045); }
      function sUIHover(){ var ac=audio(); if(!ac||isTouch) return; var t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
        o.type='triangle'; o.frequency.value=1900; g.gain.setValueAtTime(0.016,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.02);
        o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+0.03); }

      /* ===== extended SFX — casings, melee hit, stingers, jet, pickups, heartbeat, zone, streaks ===== */
      /* brass tink — casing bounces off the ground shortly after each shot; rate-limited so full-auto doesn't stack */
      var _shellT=0;
      function sShell(){ var ac=audio(); if(!ac||!vGate()) return; var n=ac.currentTime; if(n-_shellT<0.14) return; _shellT=n;
        for(var i=0;i<2;i++){ var t=n+0.17+Math.random()*0.24+i*(0.06+Math.random()*0.09);
          var o=ac.createOscillator(),g=ac.createGain(),pan=mkPan(0.35+Math.random()*0.4); pan.connect(sfxOut());
          o.type='triangle'; o.frequency.value=3400+Math.random()*1200;
          g.gain.setValueAtTime(0.024-i*0.009,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.045);
          o.connect(g); g.connect(pan); o.start(t); o.stop(t+0.05); vOn(0.05); } }
      /* melee connect — wet crunch, not a clang */
      function sKnifeHit(){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        var s=ac.createBufferSource(); s.buffer=noiseBuf(0.07);
        var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=950;
        var g=ac.createGain(); g.gain.setValueAtTime(0.15,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.07);
        s.connect(f); f.connect(g); g.connect(sfxOut()); s.start(t); s.stop(t+0.08);
        var o=ac.createOscillator(),g2=ac.createGain(); o.type='sine';
        o.frequency.setValueAtTime(170,t); o.frequency.exponentialRampToValueAtTime(58,t+0.09);
        g2.gain.setValueAtTime(0.16,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.1);
        o.connect(g2); g2.connect(sfxOut()); o.start(t); o.stop(t+0.11); }
      /* match-end stingers — win: rising major brass + resolve · lose: sinking minor drone */
      function sSting(win){ var ac=audio(); if(!ac) return; var t=ac.currentTime, base=261.6;
        function tn(fr,tt,dur,vol,tp,lp){ var o=ac.createOscillator(),g=ac.createGain(); o.type=tp||'sawtooth';
          var h=sfxOut(); if(lp){ var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=lp; f.connect(h); h=f; }
          o.frequency.value=fr; g.gain.setValueAtTime(0.0001,tt); g.gain.linearRampToValueAtTime(vol,tt+0.04); g.gain.exponentialRampToValueAtTime(0.0008,tt+dur);
          o.connect(g); g.connect(h); o.start(tt); o.stop(tt+dur+0.06); }
        if(win){ [0,4,7].forEach(function(st,i){ tn(base*Math.pow(2,st/12),t+i*0.16,0.5,0.06,'sawtooth',1500); });
          tn(base,t+0.5,1.5,0.05,'sawtooth',1200); tn(base*2,t+0.5,1.6,0.04,'triangle');
          tn(base*1.5,t+0.55,1.4,0.028,'triangle'); // resolves on the tonic chord
        } else { tn(196,t,1.3,0.05,'sawtooth',520); tn(185,t+0.5,1.5,0.045,'sawtooth',460);
          var s=ac.createBufferSource(); s.buffer=noiseBuf(1.4); var f2=ac.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=160;
          var g=ac.createGain(); g.gain.setValueAtTime(0.07,t); g.gain.exponentialRampToValueAtTime(0.001,t+1.4);
          s.connect(f2); f2.connect(g); g.connect(sfxOut()); s.start(t); s.stop(t+1.45); } }
      /* jet flyover — doppler noise sweep across the stereo field + turbine whine; precedes the airstrike blast */
      function sJet(){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        var src=ac.createBufferSource(); src.buffer=noiseBuf(2.6);
        var f=ac.createBiquadFilter(); f.type='bandpass'; f.Q.value=1.1;
        f.frequency.setValueAtTime(240,t); f.frequency.exponentialRampToValueAtTime(1750,t+1.05); f.frequency.exponentialRampToValueAtTime(380,t+2.5);
        var g=ac.createGain(); g.gain.setValueAtTime(0.0008,t); g.gain.exponentialRampToValueAtTime(0.17,t+1.05); g.gain.exponentialRampToValueAtTime(0.0009,t+2.5);
        var pan=mkPan(0); if(pan.pan){ pan.pan.setValueAtTime(-0.75,t); pan.pan.linearRampToValueAtTime(0.75,t+2.4); }
        src.connect(f); f.connect(g); g.connect(pan); pan.connect(sfxOut()); src.start(t); src.stop(t+2.6);
        var o=ac.createOscillator(),g2=ac.createGain(); o.type='sawtooth';
        o.frequency.setValueAtTime(560,t); o.frequency.exponentialRampToValueAtTime(880,t+1.0); o.frequency.exponentialRampToValueAtTime(430,t+2.4);
        g2.gain.setValueAtTime(0.0006,t); g2.gain.exponentialRampToValueAtTime(0.045,t+1.0); g2.gain.exponentialRampToValueAtTime(0.0006,t+2.4);
        var f2=ac.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=2200;
        o.connect(f2); f2.connect(g2); g2.connect(pan); o.start(t); o.stop(t+2.5); }
      /* pickup foley — plate: ceramic seat clack · cash: banded-brick flap · weapon/crate: draw clack */
      function sPickup(k){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        if(k==='plate'){ sClack(700,0,0.09); sClack(480,60,0.07);
          var s=ac.createBufferSource(); s.buffer=noiseBuf(0.05); var f=ac.createBiquadFilter(); f.type='bandpass'; f.frequency.value=2400;
          var g=ac.createGain(); g.gain.setValueAtTime(0.05,t+0.02); g.gain.exponentialRampToValueAtTime(0.001,t+0.07);
          s.connect(f); f.connect(g); g.connect(sfxOut()); s.start(t+0.02); s.stop(t+0.09); }
        else if(k==='cash'){ for(var i=0;i<3;i++){ var o=ac.createOscillator(),g2=ac.createGain(); o.type='triangle';
            o.frequency.value=1500+i*260; g2.gain.setValueAtTime(0.035,t+i*0.045); g2.gain.exponentialRampToValueAtTime(0.001,t+i*0.045+0.04);
            o.connect(g2); g2.connect(sfxOut()); o.start(t+i*0.045); o.stop(t+i*0.045+0.05); }
          var s2=ac.createBufferSource(); s2.buffer=noiseBuf(0.09); var f3=ac.createBiquadFilter(); f3.type='highpass'; f3.frequency.value=3800;
          var g3=ac.createGain(); g3.gain.setValueAtTime(0.028,t); g3.gain.exponentialRampToValueAtTime(0.001,t+0.09);
          s2.connect(f3); f3.connect(g3); g3.connect(sfxOut()); s2.start(t); s2.stop(t+0.1); }
        else sDraw(); } // weap/crate/loadout — the draw clack IS the pickup sound
      /* low-HP heartbeat — lub-dub, tempo tightens as hp drops; caller rate-limits */
      function sHeart(){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        [0,0.19].forEach(function(d,i){ var o=ac.createOscillator(),g=ac.createGain(); o.type='sine';
          o.frequency.setValueAtTime(i?58:66,t+d); o.frequency.exponentialRampToValueAtTime(38,t+d+0.08);
          g.gain.setValueAtTime(0.14-i*0.05,t+d); g.gain.exponentialRampToValueAtTime(0.001,t+d+0.1);
          o.connect(g); g.connect(sfxOut()); o.start(t+d); o.stop(t+d+0.11); }); }
      /* royale zone siren — two-tone collapse warning, cuts over combat */
      function sZone(){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        [0,0.22].forEach(function(d,i){ var o=ac.createOscillator(),g=ac.createGain(); o.type='square';
          o.frequency.value=i?760:590; g.gain.setValueAtTime(0.05,t+d); g.gain.exponentialRampToValueAtTime(0.001,t+d+0.17);
          var f=ac.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2400;
          o.connect(f); f.connect(g); g.connect(sfxOut()); o.start(t+d); o.stop(t+d+0.18); }); }
      /* streak-earn sounds — UAV: satellite ping sweep · airstrike-ready: two-tone alert */
      function sStreak(k){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        if(k==='uav'){ var o=ac.createOscillator(),g=ac.createGain(); o.type='sine';
          o.frequency.setValueAtTime(880,t); o.frequency.exponentialRampToValueAtTime(1760,t+0.28);
          g.gain.setValueAtTime(0.0008,t); g.gain.linearRampToValueAtTime(0.08,t+0.05); g.gain.exponentialRampToValueAtTime(0.001,t+0.34);
          o.connect(g); g.connect(sfxOut()); o.start(t); o.stop(t+0.36);
          sBeep(1320,0.06,0.05,'square'); setTimeout(function(){ sBeep(1320,0.06,0.05,'square'); },170); }
        else { [660,880].forEach(function(fr,i){ var o2=ac.createOscillator(),g2=ac.createGain(); o2.type='square';
            o2.frequency.value=fr; g2.gain.setValueAtTime(0.055,t+i*0.19); g2.gain.exponentialRampToValueAtTime(0.001,t+i*0.19+0.15);
            var f2=ac.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=2600;
            o2.connect(f2); f2.connect(g2); g2.connect(sfxOut()); o2.start(t+i*0.19); o2.stop(t+i*0.19+0.16); }); } }
      /* rank-up sting on the results screen — bright 4-note rise + shimmer tail */
      function sLevelUp(){ var ac=audio(); if(!ac) return; var t=ac.currentTime, base=523;
        [0,4,7,12].forEach(function(st,i){ var o=ac.createOscillator(),g=ac.createGain(); o.type='triangle';
          var fr=base*Math.pow(2,st/12); o.frequency.value=fr;
          g.gain.setValueAtTime(0.05,t+i*0.09); g.gain.exponentialRampToValueAtTime(0.001,t+i*0.09+0.22);
          o.connect(g); g.connect(sfxOut()); o.start(t+i*0.09); o.stop(t+i*0.09+0.24); });
        var o2=ac.createOscillator(),g2=ac.createGain(); o2.type='sine'; o2.frequency.value=base*2;
        g2.gain.setValueAtTime(0.03,t+0.38); g2.gain.exponentialRampToValueAtTime(0.001,t+1.0);
        o2.connect(g2); g2.connect(sfxOut()); o2.start(t+0.38); o2.stop(t+1.05); }
      /* gulag — win: redeploy rise · lose: descent into the dark */
      function sGulag(win){ var ac=audio(); if(!ac) return; var t=ac.currentTime;
        if(win){ [523,659,784].forEach(function(fr,i){ var o=ac.createOscillator(),g=ac.createGain(); o.type='triangle';
            o.frequency.value=fr; g.gain.setValueAtTime(0.055,t+i*0.1); g.gain.exponentialRampToValueAtTime(0.001,t+i*0.1+0.3);
            o.connect(g); g.connect(sfxOut()); o.start(t+i*0.1); o.stop(t+i*0.1+0.32); }); }
        else { var o2=ac.createOscillator(),g2=ac.createGain(); o2.type='sawtooth';
          o2.frequency.setValueAtTime(220,t); o2.frequency.exponentialRampToValueAtTime(82,t+0.9);
          var f2=ac.createBiquadFilter(); f2.type='lowpass'; f2.frequency.value=700;
          g2.gain.setValueAtTime(0.07,t); g2.gain.exponentialRampToValueAtTime(0.001,t+0.95);
          o2.connect(f2); f2.connect(g2); g2.connect(sfxOut()); o2.start(t); o2.stop(t+1.0); } }

      /* ================= Three setup ================= */
      var container = document.getElementById('scene');
      var renderer;
      var _isTouchDev=(('ontouchstart' in window)||navigator.maxTouchPoints>0);
      // no MSAA/stencil on touch — the multisampled framebuffer at phone DPR is several
      // hundred MB of GPU RAM, and losing it mid-match is what context-loss kills on
      try{ renderer = new THREE.WebGLRenderer({antialias:!_isTouchDev, stencil:!_isTouchDev, powerPreference:'high-performance'}); }
      catch(gErr){
        errBox.style.display='block';
        errBox.textContent='Your browser/device could not start WebGL, so the battlefield cannot render. Enable hardware acceleration or update your browser, then reload.';
        throw gErr;
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio||1, isTouchCap())); function isTouchCap(){ return (('ontouchstart' in window)||navigator.maxTouchPoints>0)?1.35:1.75; }
      renderer.setSize(window.innerWidth, window.innerHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('outputColorSpace' in renderer && THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      container.appendChild(renderer.domElement);

      // touch-only texture cap — GLB/PNG textures decode at native size and a few
      // 2K maps are more than an iPhone tab's whole memory budget. Downscale to
      // <=1024px at load; desktop sees native resolution.
      var _texCap=isTouch?1024:0;
      function capTex(t){
        if(!_texCap||!t||!t.image) return;
        var im=t.image, w=im.width||im.videoWidth||0, h=im.height||im.videoHeight||0;
        if(!w||Math.max(w,h)<=_texCap) return;
        try{
          var s=_texCap/Math.max(w,h), cw=Math.max(1,Math.round(w*s)), ch=Math.max(1,Math.round(h*s));
          var c=document.createElement('canvas'); c.width=cw; c.height=ch;
          c.getContext('2d').drawImage(im,0,0,cw,ch);
          t.image=c; t.needsUpdate=true;
        }catch(e){}
      }
      function capGltfTex(gl){
        if(!_texCap||!gl||!gl.scene) return;
        var seen={};
        gl.scene.traverse(function(o){ var ml=o.material?(Array.isArray(o.material)?o.material:[o.material]):[];
          ml.forEach(function(mt){ for(var k in mt){ var v=mt[k]; if(v&&v.isTexture&&!seen[v.uuid]){ seen[v.uuid]=1; capTex(v); } } }); });
      }
      if(_texCap){
        if(THREE.GLTFLoader){ var _glLoad=THREE.GLTFLoader.prototype.load;
          THREE.GLTFLoader.prototype.load=function(u,onL,onP,onE){ return _glLoad.call(this,u,function(gl){ capGltfTex(gl); if(onL) onL(gl); },onP,onE); }; }
        if(THREE.TextureLoader){ var _txLoad=THREE.TextureLoader.prototype.load;
          THREE.TextureLoader.prototype.load=function(u,onL,onP,onE){ return _txLoad.call(this,u,function(t){ capTex(t); if(onL) onL(t); },onP,onE); }; }
      }

      var scene = new THREE.Scene();
      scene.background = new THREE.Color(0x8ec9ee);
      scene.fog = new THREE.Fog(0xcfe4f2, 45, 135);

      var camera = new THREE.PerspectiveCamera(74, window.innerWidth/window.innerHeight, 0.08, 220);

      var hemi = new THREE.HemisphereLight(0xeaf6ff, 0x8a9a7a, 1.12); scene.add(hemi);
      var sun = new THREE.DirectionalLight(0xfff2d0, 2.25);
      sun.position.set(28, 42, 16); sun.castShadow = true;
      sun.shadow.mapSize.set(1024,1024);
      sun.shadow.camera.left=-44; sun.shadow.camera.right=44;
      sun.shadow.camera.top=44; sun.shadow.camera.bottom=-44;
      sun.shadow.camera.far=130; sun.shadow.bias=-0.0003; sun.shadow.normalBias=0.02;
      scene.add(sun);
      var rim = new THREE.DirectionalLight(0x7fa8cc, 0.55); rim.position.set(-24,18,-30); scene.add(rim);
      var amb = new THREE.AmbientLight(0x404850, 0.22); scene.add(amb);
      buildEnv(); // PMREM environment from generated sky — metals/materials stop rendering as flat black
      // ---- Real sky dome: gradient + sun disc + horizon haze (true 3D sky, not flat colour) ----
      var skyDome = (function(){
        var geo = new THREE.SphereGeometry(180, 32, 18);
        var mat = new THREE.ShaderMaterial({
          side: THREE.BackSide, depthWrite:false, fog:false,
          uniforms:{ top:{value:new THREE.Color(0x3a6ea8)}, mid:{value:new THREE.Color(0x87a6bd)}, bot:{value:new THREE.Color(0xd8c9a8)}, sunDir:{value:new THREE.Vector3(0.5,0.65,0.3).normalize()}, sunCol:{value:new THREE.Color(0xffe9b8)} },
          vertexShader:'varying vec3 vW; void main(){ vW = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
          fragmentShader:'uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vW; void main(){ float h = clamp(vW.y, -0.08, 1.0); vec3 col = h>0.22 ? mix(mid, top, smoothstep(0.22,0.85,h)) : mix(bot, mid, smoothstep(-0.05,0.22,h)); float s = max(dot(normalize(vW), normalize(sunDir)), 0.0); col += sunCol * (pow(s, 220.0)*1.15 + pow(s,18.0)*0.28); col += vec3(1.0,0.92,0.75)*pow(1.0-abs(vW.y),6.0)*0.12; gl_FragColor = vec4(col,1.0); }'
        });
        var m = new THREE.Mesh(geo, mat); m.renderOrder=-10; scene.add(m); return m;
      })();
      function setSky(top,mid,bot){ if(!skyDome) return; skyDome.material.uniforms.top.value.setHex(top); skyDome.material.uniforms.mid.value.setHex(mid); skyDome.material.uniforms.bot.value.setHex(bot); }

      /* ================= Textures — high-detail procedural PBR-style ================= */
      function mkCanvas(w,h){ var c=document.createElement('canvas'); c.width=w; c.height=h; return [c,c.getContext('2d')]; }
      function toTex(c, rx, ry){ var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; if(rx) t.repeat.set(rx,ry||rx); if('colorSpace' in t && THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8; return t; }
      function grain(g,w,h,n,cols,aMax,sz){ for(var i=0;i<n;i++){ g.fillStyle=cols[(Math.random()*cols.length)|0]; g.globalAlpha=Math.random()*aMax; var s=1+Math.random()*(sz||3); g.fillRect(Math.random()*w,Math.random()*h,s,s); } g.globalAlpha=1; }
      function groundTexture(){
        var cc=mkCanvas(1024,1024), c=cc[0], g=cc[1];
        // packed dirt + cracked concrete base
        var grad=g.createLinearGradient(0,0,1024,1024); grad.addColorStop(0,'#8d7c5e'); grad.addColorStop(0.5,'#7d6e52'); grad.addColorStop(1,'#8a795c'); g.fillStyle=grad; g.fillRect(0,0,1024,1024);
        for(var p=0;p<26;p++){ g.fillStyle='rgba('+(100+Math.random()*40|0)+','+(88+Math.random()*30|0)+','+(58+Math.random()*22|0)+',0.20)'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,40+Math.random()*130,30+Math.random()*90,Math.random()*3,0,7); g.fill(); }
        for(var p2=0;p2<14;p2++){ g.fillStyle='rgba(52,46,36,0.16)'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,24+Math.random()*70,18+Math.random()*50,Math.random()*3,0,7); g.fill(); }
        grain(g,1024,1024,5500,['#5e5138','#9c8a66','#6b5c40','#a89878','#4a3f2c'],0.32,3);
        grain(g,1024,1024,2600,['#c2b28c','#3e3628'],0.2,2);
        // cracks
        g.strokeStyle='rgba(38,32,22,0.55)'; for(var cr=0;cr<22;cr++){ g.lineWidth=1+Math.random()*1.6; g.beginPath(); var x=Math.random()*1024,y=Math.random()*1024; g.moveTo(x,y); for(var s=0;s<6;s++){ x+=(Math.random()-0.5)*90; y+=(Math.random()-0.5)*90; g.lineTo(x,y); } g.stroke(); }
        // concrete slab seams + painted line (worn)
        g.strokeStyle='rgba(30,28,24,0.6)'; g.lineWidth=5; g.strokeRect(2,2,1020,1020); g.beginPath(); g.moveTo(512,0); g.lineTo(512,1024); g.moveTo(0,512); g.lineTo(1024,512); g.stroke();
        g.fillStyle='rgba(240,220,160,0.20)'; for(var wI=0;wI<300;wI++){ g.fillRect(Math.random()*1024, 500+Math.random()*18, 8+Math.random()*26, 4); }
        // tyre scuffs
        g.strokeStyle='rgba(28,26,24,0.20)'; for(var tI=0;tI<9;tI++){ g.lineWidth=10+Math.random()*8; g.beginPath(); g.arc(Math.random()*1024,Math.random()*1024,60+Math.random()*120,Math.random()*2,Math.random()*1.6+0.4); g.stroke(); }
        // dark asphalt repair patches + oil stains break up the tiling
        for(var ap=0;ap<8;ap++){ g.fillStyle='rgba(50,52,54,'+(0.13+Math.random()*0.13)+')'; g.fillRect(Math.random()*880,Math.random()*880,120+Math.random()*230,100+Math.random()*190); }
        for(var os=0;os<10;os++){ g.fillStyle='rgba(22,20,18,'+(0.10+Math.random()*0.16)+')'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,16+Math.random()*44,12+Math.random()*30,Math.random()*3,0,7); g.fill(); }
        // painted training-yard markings: worn ring, hazard corner, pad number
        g.strokeStyle='rgba(236,233,222,0.30)'; g.lineWidth=11; g.beginPath(); g.arc(512,512,208,0,7); g.stroke();
        g.strokeStyle='rgba(236,233,222,0.16)'; g.lineWidth=5; g.beginPath(); g.arc(512,512,148,0,7); g.stroke();
        g.fillStyle='rgba(240,180,60,0.26)'; for(var hz2=0;hz2<9;hz2++){ g.save(); g.translate(36+hz2*27,44); g.rotate(0.5); g.fillRect(-7,-26,14,52); g.restore(); }
        g.fillStyle='rgba(236,233,222,0.15)'; g.font='900 96px Arial'; g.fillText('07', 448, 552);
        return toTex(c,7,7);
      }
      var _gbCache=null, _cbCache=null, _mbCache=null, _camoCache=null;
      // per-map ground surfaces so every battlefield reads differently underfoot
      var _mgCache={};
      function mapGroundTex(kind){
        if(kind==='nuke'||kind==='rust') kind='dust'; else if(kind==='dome') kind='docks'; else if(kind==='valley'||kind==='region') kind='raid'; // reuse palettes — desert towns & industrial pads
        if(_mgCache[kind]) return _mgCache[kind];
        var cc=mkCanvas(1024,1024), c=cc[0], g=cc[1], i, rep=6;
        if(kind==='raid'){ // villa grounds — lawn with stone paths
          g.fillStyle='#8aa860'; g.fillRect(0,0,1024,1024);
          grain(g,1024,1024,24000,['#7a9a52','#9ab872','#6a8a4a','#a2c07a'],0.55,4);
          g.fillStyle='#b8b0a0'; g.fillRect(460,0,104,1024); g.fillRect(0,460,1024,104);
          grain(g,1024,1024,6000,['#a09888','#c8c0b0'],0.3,3);
          for(i=0;i<24;i++){ g.fillStyle='rgba(60,80,40,'+(0.15+Math.random()*0.2)+')'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,10+Math.random()*40,8+Math.random()*24,Math.random()*3,0,7); g.fill(); }
          rep=5;
        } else if(kind==='dust'){
          g.fillStyle='#c7a676'; g.fillRect(0,0,1024,1024);
          grain(g,1024,1024,26000,['#b8935f','#d6b88a','#a8835a','#e0c79c'],0.5,4);
          for(i=0;i<40;i++){ g.strokeStyle='rgba(120,90,55,0.18)'; g.lineWidth=2+Math.random()*5; g.beginPath(); var y=Math.random()*1024; g.moveTo(0,y); g.bezierCurveTo(300,y+Math.random()*60-30,700,y+Math.random()*60-30,1024,y); g.stroke(); }
          for(i=0;i<18;i++){ g.fillStyle='rgba(140,120,95,0.35)'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,8+Math.random()*26,6+Math.random()*16,Math.random()*3,0,7); g.fill(); }
        } else if(kind==='docks'){
          g.fillStyle='#7e8386'; g.fillRect(0,0,1024,1024);
          grain(g,1024,1024,22000,['#6f7477','#8d9295','#5f6467'],0.45,3);
          g.strokeStyle='rgba(40,44,46,0.55)'; g.lineWidth=3; for(i=0;i<=1024;i+=256){ g.beginPath(); g.moveTo(i,0); g.lineTo(i,1024); g.stroke(); g.beginPath(); g.moveTo(0,i); g.lineTo(1024,i); g.stroke(); }
          g.fillStyle='rgba(222,176,40,0.8)'; g.fillRect(118,0,16,1024); g.fillRect(886,0,16,1024);
          for(i=0;i<14;i++){ g.fillStyle='rgba(30,32,34,'+(0.15+Math.random()*0.25)+')'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,14+Math.random()*50,8+Math.random()*30,Math.random()*3,0,7); g.fill(); }
          rep=5;
        } else if(kind==='shipment'){
          g.fillStyle='#4a4b4c'; g.fillRect(0,0,1024,1024);
          grain(g,1024,1024,30000,['#3c3d3e','#5a5b5c','#646566','#333435'],0.55,3);
          g.fillStyle='rgba(235,235,225,0.75)'; for(i=0;i<1024;i+=128){ g.fillRect(500,i,22,70); }
          g.strokeStyle='rgba(225,180,40,0.7)'; g.lineWidth=10; g.strokeRect(40,40,944,944);
          for(i=0;i<20;i++){ g.strokeStyle='rgba(20,20,20,0.35)'; g.lineWidth=1+Math.random()*2; g.beginPath(); var x=Math.random()*1024, y2=Math.random()*1024; g.moveTo(x,y2); for(var k=0;k<5;k++){ x+=Math.random()*60-30; y2+=Math.random()*60-30; g.lineTo(x,y2); } g.stroke(); }
        } else if(kind==='frost'){
          g.fillStyle='#e9eff3'; g.fillRect(0,0,1024,1024);
          grain(g,1024,1024,24000,['#dbe4ea','#f6f9fb','#cdd9e1','#ffffff'],0.6,5);
          for(i=0;i<30;i++){ g.fillStyle='rgba(170,190,205,0.25)'; g.beginPath(); g.ellipse(Math.random()*1024,Math.random()*1024,20+Math.random()*80,10+Math.random()*30,Math.random()*3,0,7); g.fill(); }
          for(i=0;i<12;i++){ g.strokeStyle='rgba(150,165,175,0.35)'; g.lineWidth=6; g.beginPath(); var tx=Math.random()*1024; g.moveTo(tx,0); g.bezierCurveTo(tx+80,340,tx-80,680,tx+20,1024); g.stroke(); }
        } else return null;
        _mgCache[kind]=toTex(c,rep,rep); return _mgCache[kind];
      }
      // per-map perimeter wall materials — the arena shell commits to the map's theme (COD-style)
      var _mwCache={};
      function mapWallMat(kind){
        if(!kind || kind==='concrete') return wallMat;
        if(_mwCache[kind]) return _mwCache[kind];
        var cc=mkCanvas(512,256), c=cc[0], g=cc[1];
        if(kind==='cont'){ // SHIPMENT — corrugated container steel walls
          g.fillStyle='#4e5d66'; g.fillRect(0,0,512,256);
          for(var cx=0;cx<512;cx+=32){ var cg=g.createLinearGradient(cx,0,cx+32,0); cg.addColorStop(0,'rgba(0,0,0,0.36)'); cg.addColorStop(0.45,'rgba(255,255,255,0.13)'); cg.addColorStop(1,'rgba(0,0,0,0.32)'); g.fillStyle=cg; g.fillRect(cx,0,32,256); }
          grain(g,512,256,3000,['#000000','#ffffff'],0.10,3);
          for(var cr=0;cr<14;cr++){ g.fillStyle='rgba(122,62,28,'+(0.10+Math.random()*0.22)+')'; g.fillRect(Math.random()*512,120+Math.random()*80,4+Math.random()*10,40+Math.random()*80); }
          g.fillStyle='rgba(255,255,255,0.7)'; g.font='900 30px Arial'; g.fillText('LM CARGO',30,60);
          _mwCache[kind]=new THREE.MeshStandardMaterial({map:toTex(c,4,1), roughness:.62, metalness:.4, bumpMap:metalBump(), bumpScale:0.18});
          pbrInto(_mwCache[kind],'metalcorr',4,1,true);
        } else if(kind==='adobe'){ // DUST — tan plastered mud-brick
          g.fillStyle='#b99a6c'; g.fillRect(0,0,512,256);
          grain(g,512,256,5200,['#a8875a','#c9ac7e','#96794e','#d2b98e'],0.4,3);
          for(var ay=0;ay<256;ay+=64){ g.fillStyle='rgba(120,90,55,0.25)'; g.fillRect(0,ay,512,3); }
          g.fillStyle='rgba(90,65,40,0.4)'; g.fillRect(0,236,512,20);
          for(var ac=0;ac<8;ac++){ g.fillStyle='rgba(60,45,30,0.2)'; g.fillRect(Math.random()*512,Math.random()*150,10+Math.random()*30,60+Math.random()*80); }
          _mwCache[kind]=new THREE.MeshStandardMaterial({map:toTex(c,4,1), bumpMap:concreteBump(), bumpScale:0.3, roughness:0.97});
          pbrInto(_mwCache[kind],'concrete2',4,1,true);
        } else if(kind==='rock'){ // FROST — gray rock face with snow patches up top
          g.fillStyle='#6f6a63'; g.fillRect(0,0,512,256);
          grain(g,512,256,6000,['#5a554e','#7d786f','#4e4a44','#8d877d'],0.5,4);
          for(var rf=0;rf<26;rf++){ g.strokeStyle='rgba(30,28,25,0.4)'; g.lineWidth=2+Math.random()*4; g.beginPath(); var rx=Math.random()*512; g.moveTo(rx,Math.random()*100); g.lineTo(rx+Math.random()*80-40,256); g.stroke(); }
          for(var sn=0;sn<20;sn++){ g.fillStyle='rgba(235,242,248,'+(0.25+Math.random()*0.4)+')'; g.beginPath(); g.ellipse(Math.random()*512,Math.random()*90,14+Math.random()*40,6+Math.random()*14,0,0,7); g.fill(); }
          _mwCache[kind]=new THREE.MeshStandardMaterial({map:toTex(c,4,1), bumpMap:concreteBump(), bumpScale:0.5, roughness:0.98});
          pbrInto(_mwCache[kind],'rock',4,1,true);
        } else _mwCache[kind]=wallMat;
        return _mwCache[kind];
      }
      function groundBump(){
        if(_gbCache) return _gbCache;
        var cc=mkCanvas(512,512), c=cc[0], g=cc[1]; g.fillStyle='#808080'; g.fillRect(0,0,512,512);
        grain(g,512,512,3200,['#5a5a5a','#a8a8a8','#6e6e6e','#909090'],0.5,3);
        g.strokeStyle='rgba(40,40,40,0.8)'; for(var i=0;i<16;i++){ g.lineWidth=1.4; g.beginPath(); var x=Math.random()*512,y=Math.random()*512; g.moveTo(x,y); for(var s=0;s<5;s++){ x+=(Math.random()-0.5)*70; y+=(Math.random()-0.5)*70; g.lineTo(x,y);} g.stroke(); }
        var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(7,7); _gbCache=t; return t;
      }
      function crateTexture(){
        var cc=mkCanvas(512,512), c=cc[0], g=cc[1];
        g.fillStyle='#8a6a3e'; g.fillRect(0,0,512,512);
        // wood planks with grain
        for(var y=0;y<512;y+=86){ var tone=118+Math.random()*26; g.fillStyle='rgb('+(tone+22)+','+(tone-8)+','+(tone-52)+')'; g.fillRect(0,y,512,84); g.fillStyle='rgba(0,0,0,0.28)'; g.fillRect(0,y+82,512,4);
          g.strokeStyle='rgba(70,48,20,0.35)'; for(var gl=0;gl<9;gl++){ g.lineWidth=1; g.beginPath(); var gy=y+8+Math.random()*68; g.moveTo(0,gy); g.bezierCurveTo(150,gy+3,340,gy-3,512,gy+2); g.stroke(); } }
        grain(g,512,512,3000,['#5e4220','#a07c48','#6e4e26'],0.25,3);
        // frame + diagonal brace + corner metal + stencil
        g.strokeStyle='#4c3820'; g.lineWidth=26; g.strokeRect(13,13,486,486);
        g.strokeStyle='rgba(52,38,18,0.85)'; g.lineWidth=30; g.beginPath(); g.moveTo(20,492); g.lineTo(492,20); g.stroke();
        g.fillStyle='#2e2e2e'; [[0,0],[472,0],[0,472],[472,472]].forEach(function(k){ g.fillRect(k[0],k[1],40,40); });
        g.fillStyle='rgba(240,235,220,0.75)'; g.font='900 44px Arial'; g.fillText('07', 216, 290); g.font='700 19px Arial'; g.fillText('SUPPLY', 202, 322);
        return toTex(c,1,1);
      }
      function wallTexture(){
        var cc=mkCanvas(512,256), c=cc[0], g=cc[1];
        g.fillStyle='#787d80'; g.fillRect(0,0,512,256);
        // concrete panels + form lines + stains
        grain(g,512,256,4200,['#5c6063','#8b9093','#6a6e70','#4c5052'],0.3,3);
        for(var sx=0;sx<512;sx+=128){ g.fillStyle='rgba(0,0,0,0.35)'; g.fillRect(sx,0,3,256); }
        g.fillStyle='rgba(0,0,0,0.4)'; g.fillRect(0,250,512,6); g.fillStyle='rgba(255,255,255,0.10)'; g.fillRect(0,0,512,5);
        for(var st=0;st<12;st++){ var sg=g.createLinearGradient(0,0,0,256); sg.addColorStop(0,'rgba(40,38,32,0.28)'); sg.addColorStop(1,'rgba(40,38,32,0)'); g.fillStyle=sg; g.fillRect(Math.random()*512,0,8+Math.random()*20,256); }
        g.fillStyle='rgba(30,30,30,0.5)'; [[60,60],[196,60],[324,60],[452,60],[60,180],[196,180],[324,180],[452,180]].forEach(function(b){ g.beginPath(); g.arc(b[0],b[1],5,0,7); g.fill(); });
        g.fillStyle='rgba(232,163,61,0.9)'; g.fillRect(0,196,512,16); g.fillStyle='rgba(20,20,20,0.85)'; for(var hz=0;hz<512;hz+=32){ g.save(); g.translate(hz,196); g.rotate(0.6); g.fillRect(0,-6,14,28); g.restore(); }
        return toTex(c,4,1);
      }
      function concreteBump(){ if(_cbCache) return _cbCache; var cc=mkCanvas(256,256), c=cc[0], g=cc[1]; g.fillStyle='#808080'; g.fillRect(0,0,256,256); grain(g,256,256,3500,['#5f5f5f','#a2a2a2'],0.5,2); var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(4,1); _cbCache=t; return t; }
      function containerTexture(base){
        var cc=mkCanvas(512,256), c=cc[0], g=cc[1]; g.fillStyle=base; g.fillRect(0,0,512,256);
        // corrugation shading
        for(var x=0;x<512;x+=32){ var cg=g.createLinearGradient(x,0,x+32,0); cg.addColorStop(0,'rgba(0,0,0,0.34)'); cg.addColorStop(0.45,'rgba(255,255,255,0.14)'); cg.addColorStop(1,'rgba(0,0,0,0.30)'); g.fillStyle=cg; g.fillRect(x,0,32,256); }
        grain(g,512,256,2600,['#000000','#ffffff'],0.10,3);
        // rust streaks + bottom grime
        for(var r=0;r<16;r++){ g.fillStyle='rgba(122,62,28,'+(0.10+Math.random()*0.22)+')'; g.fillRect(Math.random()*512,120+Math.random()*80,4+Math.random()*10,40+Math.random()*80); }
        var bg=g.createLinearGradient(0,190,0,256); bg.addColorStop(0,'rgba(20,16,10,0)'); bg.addColorStop(1,'rgba(20,16,10,0.5)'); g.fillStyle=bg; g.fillRect(0,190,512,66);
        g.strokeStyle='rgba(0,0,0,0.5)'; g.lineWidth=10; g.strokeRect(5,5,502,246);
        g.fillStyle='rgba(255,255,255,0.78)'; g.font='900 34px Arial'; g.fillText('TACT-07', 26, 62); g.font='700 17px Arial'; g.fillText('MAX 24000 KG', 26, 90);
        return toTex(c,1,1);
      }
      function camoTexture(){
        if(_camoCache) return _camoCache;
        var cc=mkCanvas(256,256), c=cc[0], g=cc[1]; g.fillStyle='#6e7263'; g.fillRect(0,0,256,256);
        var cols=['#5d6152','#7a7e6e','#4c5044','#8a8e7e','#3e4238'];
        for(var i=0;i<42;i++){ g.fillStyle=cols[i%cols.length]; g.globalAlpha=0.85; g.beginPath(); g.ellipse(Math.random()*256,Math.random()*256,10+Math.random()*30,6+Math.random()*16,Math.random()*3,0,7); g.fill(); }
        g.globalAlpha=1; grain(g,256,256,1400,['#22281a','#7c8663'],0.18,2);
        _camoCache=toTex(c,2,2); return _camoCache;
      }
      function metalBump(){ if(_mbCache) return _mbCache; var cc=mkCanvas(128,128), c=cc[0], g=cc[1]; g.fillStyle='#7a7a7a'; g.fillRect(0,0,128,128); grain(g,128,128,900,['#5c5c5c','#9a9a9a'],0.4,2); var t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; _mbCache=t; return t; }

      /* ============ PBR texture pipeline — ambientCG CC0 sets in assets/tex/<key>/ ============ */
      // Maps are async-swapped INTO existing materials (pbrInto): procedural canvas stays as the
      // instant fallback, real PBR maps replace it when the files finish loading.
      var TEXSETS={
        asphalt:{p:'Asphalt033',ao:1}, sand:{p:'Ground054',ao:1}, dirt:{p:'Ground111',ao:1},
        metalcorr:{p:'CorrugatedSteel005',ao:1,met:1}, woodplanks:{p:'Planks037A',ao:1},
        fabric:{p:'Fabric086'}, grass:{p:'Grass005',ao:1}, snow:{p:'Snow015',ao:1},
        rock:{p:'Rock063',ao:1}, concrete:{p:'Concrete034'}, concrete2:{p:'Concrete046'},
        metalplate:{p:'Metal032',met:1}, gravel:{p:'Gravel023',ao:1}
      };
      var GTEX={yard:'asphalt', docks:'concrete', dust:'sand', shipment:'asphalt', frost:'snow',
        nuke:'sand', rust:'dirt', raid:'grass', dome:'concrete2', valley:'grass', region:'grass'};
      var _texL=null, _pbrTex=[];
      // Real graphics presets — defined early: pbrInto() reads the aniso level while materials are built.
      var QPRESETS=['LOW','MED','HIGH','ULTRA'];
      var QDEF={ LOW:{cap:0.75,sh:0,res:512, an:1,env:0.3},
                 MED:{cap:1.10,sh:1,res:1024,an:2,env:0.55},
                 HIGH:{cap:1.75,sh:1,res:2048,an:4,env:0.55},
                 ULTRA:{cap:2.00,sh:1,res:2048,an:8,env:0.7} };
      var qPreset='HIGH';
      function texLoader(){ return _texL||(_texL=new THREE.TextureLoader()); }
      function pbrInto(mat,key,rx,ry,keepMap,noMet){
        var s=TEXSETS[key]; if(!mat||!s) return mat;
        var base='assets/tex/'+key+'/'+s.p+'_1K-JPG_', L=texLoader();
        var gen=(mat.userData.pbrGen=(mat.userData.pbrGen||0)+1); // stale callbacks from an earlier map swap can't clobber the new set
        var aniso=QDEF[qPreset].an; try{ aniso=Math.min(aniso,renderer.capabilities.getMaxAnisotropy()); }catch(e){}
        function ld(map,prop,srgb){
          var url=base+map+'.jpg', pool=TEX_POOL[url];
          if(pool){ // silent preload already decoded + GPU-uploaded the source — clone is instant, no hitch
            var t=pool.clone();
            if(srgb&&THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace;
            t.repeat.set(rx||1,ry||1); t.anisotropy=aniso;
            mat[prop]=t; mat.needsUpdate=true; _pbrTex.push(t); return;
          }
          L.load(url, function(t){
            if(gen!==mat.userData.pbrGen) return;
            if(srgb&&THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace;
            t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx||1,ry||1);
            t.anisotropy=aniso; mat[prop]=t; mat.needsUpdate=true; _pbrTex.push(t);
          });
        }
        if(!keepMap) ld('Color','map',true); // keepMap: retain painted canvas albedo (stripes/stencils), upgrade relief only
        ld('NormalGL','normalMap'); ld('Roughness','roughnessMap');
        if(s.ao) ld('AmbientOcclusion','aoMap');
        if(s.met&&!noMet) ld('Metalness','metalnessMap');
        return mat;
      }
      /* ---- env prop library: Poly Haven CC0 glTF props (assets/models/env/, see CREDITS.json).
         putProp(M,id,x,z,opts) places a shared-geometry clone; opts:
           ry/sc/y  rotation, uniform scale, y offset
           c:[hw,hd,top,bot] + o:true  AABB collider + invisible bullet-blocking hit box
           pick:[names]               keep only named kit meshes, recentered to origin  ---- */
      var ENVP={}, ENVP_W={}, ENVHIT=new THREE.MeshBasicMaterial();
      /* deferred-load gate (touch): buildLayouts queues every map's GLB wants at boot, but only
         the ACTIVE map's props ever fetch+parse — the whole-set RAM dump is what jetsam-killed iOS.
         Waiters carry their target group g; lazyMapOf resolves g→map key; lazyActivate releases them. */
      var _lazyMk=null;
      function lazyMapOf(g){
        if(!g) return null;
        if(g===scene||g===skylineG) return 'yard'; // base-world dressing belongs to the yard arena
        for(var k in mapExtras){ var e=mapExtras[k]; if(e.group===g||e.group.children.indexOf(g)>-1) return k; }
        return null;
      }
      function _lazyGo(g){
        if(!g||!PL_LIGHT) return true;          // untagged caller or desktop: always go
        if(_lazyMk===null) return false;         // boot: nothing activated yet — hold all tagged wants
        var k=lazyMapOf(g); return k===null||k===_lazyMk; // unbound groups stay eager; bound ones wait for their map
      }
      function _kitFire(W,s){ W.list=W.list.filter(function(e){ if(_lazyGo(e.g)){ e.f(s); return false; } return true; }); }
      function _kitLoad(key){
        var W=ENVP_W[key]; if(!W||W.issued||!THREE.GLTFLoader) return; W.issued=true;
        new THREE.GLTFLoader().load(W.url,function(gl){
          var s=gl.scene;
          s.traverse(function(k){ if(k.isMesh){ k.castShadow=true; k.receiveShadow=true; } });
          ENVP[key]=s; _kitFire(W,s);
        },undefined,function(){ var s=new THREE.Group(); ENVP[key]=s; _kitFire(W,s); }); // failed prop → empty group: invisible, uncollided, still ticks
      }
      function lazyActivate(key){
        _lazyMk=key;
        for(var k in ENVP_W){ var W=ENVP_W[k]; if(ENVP[k]) _kitFire(W,ENVP[k]);
          if(W.list.some(function(e){ return _lazyGo(e.g); })) _kitLoad(k); }
      }
      function envProp(id,fn,g){
        if(ENVP[id]) return fn(ENVP[id]);
        (ENVP_W[id]=ENVP_W[id]||{list:[],issued:false,url:'assets/models/env/'+id+'/'+id+'_opt.glb'}).list.push({f:fn,g:g});
        if(_lazyGo(g)) _kitLoad(id);
      }
      // measure the placed clone's real bounds → collider + bullet blocker that match the visual
      function autoCol(M,m){ var bb=new THREE.Box3().setFromObject(m); if(bb.isEmpty())return;
        var cx=(bb.min.x+bb.max.x)/2, cz=(bb.min.z+bb.max.z)/2;
        var hw=Math.max(0.12,(bb.max.x-bb.min.x)*0.47), hd=Math.max(0.12,(bb.max.z-bb.min.z)*0.47);
        var bot=Math.max(0,bb.min.y), top=bb.max.y;
        M.c.push({x:cx,z:cz,hw:hw,hd:hd,bot:bot,top:top});
        var hb=new THREE.Mesh(new THREE.BoxGeometry(hw*2,Math.max(0.05,top-bot),hd*2),ENVHIT);
        hb.visible=false; hb.position.set(cx,(top+bot)/2,cz); M.g.add(hb); M.o.push(hb); }
      function putProp(M,id,x,z,o){ o=o||{};
        var auto=o.auto||o.c==='auto';
        if(o.c&&!auto){ M.c.push({x:x,z:z,hw:o.c[0],hd:o.c[1],bot:o.c[3]||0,top:o.c[2]});
          if(o.o){ var hb=new THREE.Mesh(new THREE.BoxGeometry(o.c[0]*2,o.c[2]-(o.c[3]||0),o.c[1]*2),ENVHIT);
            hb.visible=false; hb.position.set(x,(o.c[2]+(o.c[3]||0))/2,z); M.g.add(hb); M.o.push(hb); } }
        envProp(id,function(src){ var m=src.clone(true);
          if(o.pick){ var keep={}; o.pick.forEach(function(n){keep[n]=1;});
            var bb=new THREE.Box3(),tb=new THREE.Box3(),any=false;
            m.traverse(function(k){ if(k.isMesh){ if(!(keep[k.name]||keep[k.name.replace(/_\d+$/,'')])){k.visible=false;return;} any=true; tb.setFromObject(k); bb.union(tb); } });
            if(!any) return;
            var ctr=new THREE.Vector3(); bb.getCenter(ctr);
            var wrap=new THREE.Group(); m.position.set(-ctr.x,-bb.min.y,-ctr.z); wrap.add(m); m=wrap; }
          m.position.x=x; m.position.z=z; if(o.y)m.position.y=o.y;
          if(o.ry)m.rotation.y=o.ry; if(o.sc)m.scale.setScalar(o.sc); if(o.rx)m.rotation.x=o.rx; if(o.rz)m.rotation.z=o.rz;
          if(auto) autoCol(M,m);
          M.g.add(m); },M.g);
      }
      /* generic kit loader — Quaternius veg, Kenney buildings/roads (assets/models/*, CC0) */
      function kitProp(path,fn,g){
        var key='kit:'+path;
        if(ENVP[key]) return fn(ENVP[key]);
        (ENVP_W[key]=ENVP_W[key]||{list:[],issued:false,url:'assets/models/'+path}).list.push({f:fn,g:g});
        if(_lazyGo(g)) _kitLoad(key);
      }
      function vegProp(id,fn,g){ kitProp('veg/'+id+'.glb',fn,g); }
      function bldgProp(id,fn,g){ kitProp('bldg/'+id+'.glb',fn,g); }
      /* downloaded vehicles — normalize to real-world length o.len on the ground, auto-collider */
      function vehProp(M,id,x,z,o){ o=o||{};
        kitProp('vehicles/'+id+'.glb',function(src){ var m=src.clone(true);
          var bb=new THREE.Box3().setFromObject(m), sz=bb.getSize(new THREE.Vector3());
          var len=Math.max(sz.x,sz.z)||1, tgt=o.len||4.4, sc=tgt/len;
          var wrap=new THREE.Group(); m.scale.setScalar(sc);
          m.position.set(-(bb.min.x+bb.max.x)/2*sc, -bb.min.y*sc, -(bb.min.z+bb.max.z)/2*sc);
          wrap.add(m); wrap.position.set(x,o.y||0,z); if(o.ry) wrap.rotation.y=o.ry;
          autoCol(M,wrap); M.g.add(wrap);
          if(o.wreck){ m.traverse(function(k){ if(k.isMesh){ var mt=k.material; if(mt&&mt.color){ mt=mt.clone(); mt.color.offsetHSL(0,-0.5,-0.32); k.material=mt; } } });
            puffSmoke(new THREE.Vector3(x,0.8,z),2,0x2a2a2a); }
        },M.g);
      }
      /* pre-warm the picked map's assets during lobby idle — GLBs parse now instead of mid-deploy */
      var _prewarmed=null;
      function prewarmMap(key){
        if(_prewarmed===key) return; _prewarmed=key;
        var cfg=MAPCFG[key]; if(!cfg) return;
        lazyActivate(key); // touch: the picked map's GLB set streams during lobby idle — bounded to ~one map, not all eleven
        var env=cfg.env||'base', vg;
        if(env==='farmland'||env==='villa'||env==='region') vg=['grass','grass_wispy','pebble','bush'];
        else if(env==='desert'||env==='testtown'||env==='industrial') vg=['pebble','dead_c','grass_wispy'];
        else if(env==='arctic') vg=[];
        else vg=['pebble'];
        vg.forEach(function(v){ vegProp(v,function(){}); });
        var gk=GTEX[key], ts=TEXSETS[gk];
        if(ts){ var base='assets/tex/'+gk+'/'+ts.p+'_1K-JPG_';
          ['Color','NormalGL','Roughness',ts.ao?'AmbientOcclusion':null,ts.met?'Metalness':null].forEach(function(m){ if(m){ var im=new Image(); im.src=base+m+'.jpg'; } }); }
      }
      /* ============ Silent asset preload (DEATHBOX-style) ============
         Everything downloads in the background while the player sits in the lobby —
         GLBs parse through the REAL loaders into the ENVP/kit caches, ground textures
         decode+upload to the GPU into TEX_POOL (pbrInto then clones them instantly),
         audio/UI/misc just warm the HTTP cache. DEPLOY after warmup = zero hitches. */
      var PL={q:[],seen:{},done:0,total:0,started:false,bytesDone:0,bytesTotal:0};
      var TEX_POOL={};
      function plTick(n){ PL.done++; if(n) PL.bytesDone+=n; }
      function plImg(url){ var im=new Image(); im.onload=function(){plTick();}; im.onerror=function(){plTick();}; im.src=url; }
      function plFetch(url){ try{ fetch(url).then(function(r){ if(!r.ok) throw 0; return r.blob(); }).then(function(b){plTick(b.size);},function(){plTick();}); }catch(e){ plTick(); } }
      function plTex(url){ texLoader().load(url,function(t){ try{ t.wrapS=t.wrapT=THREE.RepeatWrapping; if(renderer.initTexture) renderer.initTexture(t); TEX_POOL[url]=t; }catch(e){} plTick(); },undefined,function(){plTick();}); }
      var PL_ENV=['ammo_box','Barrel_01','Barrel_02','barrel_03','barrel_stove','boombox','cardboard_box_01','CheeseBox_01','CoffeeCart_01','compost_bags','concrete_road_barrier_02','covered_car','dead_quiver_trunk','dead_tree_trunk_02','dining_table','hand_truck','hanging_industrial_lamp','industrial_pastic_container','industrial_storage_cart','medical_box','metal_tool_chest','metal_toolbox','modular_chainlink_fence','modular_pipes','old_military_crate','old_tyre','outdoor_table_chair_set_01','painted_wooden_bench','planter_box_01','planter_box_02','plastic_container','plastic_crate_01','plastic_crate_02','plastic_crate_03','portable_generator','portable_searchlight','portable_welding_cart','power_box_01','propane_tank','rusted_wheel_rim_01','small_lpg_tank','street_lamp_01','street_lamp_02','tool_cart','tree_stump_01','utility_box_01','utility_box_02','vintage_suitcase','wooden_bookshelf_worn','wooden_military_crate','wooden_picnic_table'];
      var PL_VEG=['bush','bush_flowers','dead_a','dead_b','dead_c','fern','grass','grass_tall','grass_wispy','pebble','pine_a','pine_b','pine_c','plant_big','rock_med','rock_med_b','tree_a','tree_b','tree_c','tree_d','twisted_a','twisted_b'];
      var PL_BLDG=['bld_a','bld_b','bld_c','bld_d','bld_e','bld_i','bld_j','bld_k','bld_l','bld_m','bld_n','bld_o','bld_p','bld_q','bld_r','bld_s','bld_t','bld_u','cons_barrier','cons_cone','light_sq','road_crossing','road_straight'];
      var PL_VEH=['car_0','car_1','car_3','car_4','car_5','truck_0','truck_1','truck_2','truck_3'];
      var PL_OP=['soldier_bot.glb','soldier_lobby.glb','weapon_rifle.glb','weapon_shotgun.glb','weapon_smg.glb','weapon_sniper.glb'];
      var PL_LIGHT=(('ontouchstart' in window)||navigator.maxTouchPoints>0); // touch: warm bytes only — the parse/decode jobs hold ~200MB in RAM+GPU and jetsam-kill iOS tabs
      function plEnqueue(){ // build the queue once — dedup via PL.seen so re-picks cost nothing
        function add(key,fn){ if(PL.seen[key]) return; PL.seen[key]=1; PL.total++; PL.q.push(fn); }
        if(!PL_LIGHT){
          PL_ENV.forEach(function(id){ add('env:'+id,function(){ envProp(id,plTick); }); });
          PL_VEG.forEach(function(id){ add('veg/'+id,function(){ vegProp(id,plTick); }); });
          PL_BLDG.forEach(function(id){ add('bldg/'+id,function(){ bldgProp(id,plTick); }); });
          PL_VEH.forEach(function(id){ add('veh/'+id,function(){ kitProp('vehicles/'+id+'.glb',plTick); }); });
          PL_OP.forEach(function(f){ add('op/'+f,function(){ kitProp('operator/'+f,plTick); }); });
          ['rifle','smg','sniper','shotgun','pistol','revolver'].forEach(function(f){ add('weap/'+f,function(){ kitProp('weapons/'+f+'.glb',plTick); }); });
          Object.keys(TEXSETS).forEach(function(k){ var s=TEXSETS[k], base='assets/tex/'+k+'/'+s.p+'_1K-JPG_';
            ['Color','NormalGL','Roughness',s.ao?'AmbientOcclusion':null,s.met?'Metalness':null].forEach(function(m){
              if(!m) return; var u=base+m+'.jpg'; add(u,function(){ plTex(u); }); }); });
          ['kloppenheim','kloppenheim_06','urban_street_01','urban_alley_01'].forEach(function(k){ var u='assets/tex/sky_'+k+'.jpg'; add(u,function(){ plImg(u); }); });
        }
        MQF.files.forEach(function(u){ add(u,function(){ plFetch(u); }); });
        ['yard','docks','dust','shipment','frost','nuke','rust','raid','dome','valley','region'].forEach(function(k){ var u='assets/ui/thumbs/'+k+'.png'; add(u,function(){ plImg(u); }); });
        ['assets/logo.webp','assets/key-art.webp','assets/soldier-poster.webp'].forEach(function(u){ add(u,function(){ plFetch(u); }); });
        if(PL_LIGHT) add('assets/cine_lite.mp4',function(){ plFetch('assets/cine_lite.mp4'); }); // the lite cinematic IS part of the download — buffered before DEPLOY
        if(!PL_LIGHT){ // ~200MB of GLB bytes queued for IDB writes on page-open is a jetsam kill on iOS —
          // touch devices fetch these on demand at deploy instead (IDB still caches them after)
          ['assets/models/soldier.glb','assets/models/soldier_swat.glb','assets/models/soldier_green.glb','assets/models/char_punk.glb','assets/models/char_casual.glb','assets/models/char_hoodie.glb','assets/models/char_worker.glb','assets/models/char_farmer.glb','assets/models/char_suit.glb','assets/models/char_adventurer.glb','assets/models/char_beach.glb','assets/models/char_king.glb','assets/models/char_astronaut.glb','assets/models/show_warrior.glb','assets/models/show_armored.glb','assets/models/show_scout.glb','assets/models/show_lawman.glb','assets/models/show_trooper.glb'].forEach(function(u){ add(u,function(){ plFetch(u); }); });
        }
      }
      function plPump(){
        if(!PL.q.length) return; // queue drains; started stays true — re-added only via plEnqueue
        var n=0;
        while(n<3 && PL.q.length){ var f=PL.q.shift(); n++; try{ f(); }catch(e){ plTick(); } }
        setTimeout(plPump, 26); // ~115 files/sec of queue starts; parse spread keeps the lobby smooth
      }
      function plStart(){ if(PL.started) return; PL.started=true; plEnqueue(); plPump(); }
      function putVeg(M,id,x,z,o){ o=o||{};
        var auto=o.auto||o.c==='auto';
        if(o.c&&!auto){ M.c.push({x:x,z:z,hw:o.c[0],hd:o.c[1],bot:o.c[3]||0,top:o.c[2]});
          if(o.o){ var hb=new THREE.Mesh(new THREE.BoxGeometry(o.c[0]*2,o.c[2]-(o.c[3]||0),o.c[1]*2),ENVHIT);
            hb.visible=false; hb.position.set(x,(o.c[2]+(o.c[3]||0))/2,z); M.g.add(hb); M.o.push(hb); } }
        (o.bldg?bldgProp:vegProp)(id,function(src){ var m=src.clone(true);
          m.position.set(x,o.y||0,z); if(o.ry)m.rotation.y=o.ry; if(o.sc)m.scale.setScalar(o.sc);
          if(auto) autoCol(M,m);
          M.g.add(m); },M.g);
      }
      // Generated equirect sky → PMREM → scene.environment: gives metals/glass real reflections
      // (no HDR loader in the vendored UMD build, so we bake a canvas sky to match the sun).
      function skyEquirect(){
        var c=document.createElement('canvas'); c.width=1024; c.height=512;
        var g=c.getContext('2d');
        var gr=g.createLinearGradient(0,0,0,512);
        gr.addColorStop(0,'#2e5f9e'); gr.addColorStop(0.34,'#6fa8d8'); gr.addColorStop(0.48,'#b7d3e4');
        gr.addColorStop(0.52,'#c9cfd0'); gr.addColorStop(0.55,'#8a8f7c'); gr.addColorStop(1,'#4c5342');
        g.fillStyle=gr; g.fillRect(0,0,1024,512);
        // sun disc — bright enough to read as a specular highlight in PBR; placed at the
        // equirect projection of the sun direction normalize(28,42,16) ≈ (u .58, v .79)
        var sx=595, sy=105;
        var sg=g.createRadialGradient(sx,sy,0,sx,sy,90);
        sg.addColorStop(0,'rgba(255,252,235,1)'); sg.addColorStop(0.12,'rgba(255,240,200,0.9)');
        sg.addColorStop(0.4,'rgba(255,225,170,0.25)'); sg.addColorStop(1,'rgba(255,220,160,0)');
        g.fillStyle=sg; g.beginPath(); g.arc(sx,sy,90,0,7); g.fill();
        // sparse soft clouds for env-map variety
        g.globalAlpha=0.5;
        for(var i=0;i<26;i++){ g.fillStyle='rgba(255,255,255,'+(0.25+Math.random()*0.3)+')'; g.beginPath(); g.ellipse(Math.random()*1024,60+Math.random()*160,40+Math.random()*90,8+Math.random()*18,0,0,7); g.fill(); }
        g.globalAlpha=1;
        var t=new THREE.CanvasTexture(c); t.mapping=THREE.EquirectangularReflectionMapping;
        if(THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace;
        return t;
      }
      var envDone=false;
      var ENV_BAKE={}, ENV_LOADING={}, envSkyKey='';
      function envFor(key){
        key=key||'kloppenheim'; envSkyKey=key;
        if(ENV_BAKE[key]){ scene.environment=ENV_BAKE[key]; return; }
        if(ENV_LOADING[key]) return; ENV_LOADING[key]=1;
        // Poly Haven HDRI → tonemapped equirect JPG (CC0) — one per map mood, PMREM-baked once then cached
        new THREE.TextureLoader().load('assets/tex/sky_'+key+'.jpg',function(t){
          try{
            t.mapping=THREE.EquirectangularReflectionMapping; if(THREE.SRGBColorSpace)t.colorSpace=THREE.SRGBColorSpace;
            var pm2=new THREE.PMREMGenerator(renderer);
            ENV_BAKE[key]=pm2.fromEquirectangular(t).texture; pm2.dispose(); t.dispose();
            if(envSkyKey===key) scene.environment=ENV_BAKE[key];
          }catch(e){ delete ENV_LOADING[key]; }
        });
      }
      function buildEnv(){
        if(envDone) return;
        try{
          var pm=new THREE.PMREMGenerator(renderer);
          var env=pm.fromEquirectangular(skyEquirect()).texture;
          scene.environment=env;
          if('environmentIntensity' in scene) scene.environmentIntensity=0.55;
          envFor('kloppenheim');
          pm.dispose(); envDone=true;
        }catch(e){ /* headless/stub renderer — env lighting skipped */ }
      }

      /* ================= World ================= */
      var ARENA = 30; // half-extent
      var BND = {x0:-29.4,z0:-29.4,x1:29.4,z1:29.4}; // playfield rect — per-map (applyMap), COD maps aren't all squares
      var SIGHT = 34; // bot vision range — per-map (applyMap); big maps see further
      var floors = []; // walkable surfaces above ground: {x,z,hw,hd,y} flats and {...,ax,y0,y1} ramps — merged per map
      var colliders = []; // {x,z,hw,hd} static AABBs the player & bots collide with
      var obstacles = []; // meshes for bullet raycast
      var ground = new THREE.Mesh(
        new THREE.PlaneGeometry(ARENA*2+30, ARENA*2+30, 48, 48),
        new THREE.MeshStandardMaterial({map:groundTexture(), bumpMap:groundBump(), bumpScale:0.55, roughness:0.96, metalness:0.02}));
      ground.rotation.x = -Math.PI/2; ground.receiveShadow = true; scene.add(ground);
      // wet patch / oil sheen decals for depth (catch the light like real ground)
      var sheenMat = new THREE.MeshStandardMaterial({color:0x2c2f30, roughness:0.18, metalness:0.55, transparent:true, opacity:0.26, polygonOffset:true, polygonOffsetFactor:-1});
      var sheenG=new THREE.Group(); scene.add(sheenG); // hidden on maps where oil sheen makes no sense (frost)
      [[-6,4,5,3.4],[11,-9,4,2.6],[3,18,6,3]].forEach(function(s){ var sm=new THREE.Mesh(new THREE.CircleGeometry(1,22), sheenMat); sm.rotation.x=-Math.PI/2; sm.scale.set(s[2],s[3],1); sm.position.set(s[0],0.015,s[1]); sm.receiveShadow=true; sheenG.add(sm); });

      var wallMat = new THREE.MeshStandardMaterial({map:wallTexture(), bumpMap:concreteBump(), bumpScale:0.35, roughness:0.88, metalness:0.06});
      pbrInto(wallMat,'concrete',3,1.5,true); // painted concrete albedo stays; real normal/roughness replace the flat bump feel
      function addWall(x,z,w,d,h){
        var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), wallMat);
        m.position.set(x,h/2,z); m.castShadow=true; m.receiveShadow=true; scene.add(m);
        colliders.push({x:x,z:z,hw:w/2,hd:d/2,bot:0,top:h}); obstacles.push(m); return m;
      }
      var arenaWalls=[];
      arenaWalls.push(addWall(0,-ARENA-1, ARENA*2+4, 2, 5));
      arenaWalls.push(addWall(0, ARENA+1, ARENA*2+4, 2, 5));
      arenaWalls.push(addWall(-ARENA-1,0, 2, ARENA*2+4, 5));
      arenaWalls.push(addWall( ARENA+1,0, 2, ARENA*2+4, 5));

      var crateMat = new THREE.MeshStandardMaterial({map:crateTexture(), bumpMap:metalBump(), bumpScale:0.18, roughness:0.82, metalness:0.02});
      pbrInto(crateMat,'woodplanks',1,1,true); // stencil/brace albedo kept, real plank relief underneath
      var darkMat  = new THREE.MeshStandardMaterial({color:0x666c72, roughness:0.5, metalness:0.5, bumpMap:metalBump(), bumpScale:0.12, envMapIntensity:1.2});
      pbrInto(darkMat,'metalplate',2,2);      // real brushed-plate albedo under the tint
      var rustMat  = new THREE.MeshStandardMaterial({color:0x8a4a2a, roughness:0.72, metalness:0.3});
      var crateEdgeMat = new THREE.MeshStandardMaterial({color:0x4c3820, roughness:0.85});
      function addCrate(x,z,s,h){
        // STANDARD 3D crate: a single plain box with a wood texture — the normal game-prop crate
        var grp=new THREE.Group(); var hh=h||s;
        var m=new THREE.Mesh(new THREE.BoxGeometry(s,hh,s), crateMat);
        m.castShadow=true; m.receiveShadow=true; grp.add(m);
        grp.position.set(x,hh/2,z); grp.rotation.y=(Math.random()*0.14-0.07);
        scene.add(grp);
        colliders.push({x:x,z:z,hw:s/2,hd:s/2,bot:0,top:hh}); obstacles.push(m); m.userData.grp=grp; return m;
      }
      function addPillar(x,z){
        var grp=new THREE.Group();
        var m=new THREE.Mesh(new THREE.CylinderGeometry(0.85,0.98,6,20), darkMat);
        m.castShadow=true; m.receiveShadow=true; grp.add(m);
        var base=new THREE.Mesh(new THREE.CylinderGeometry(1.18,1.3,0.5,20), wallMat); base.position.y=-2.75; base.castShadow=true; base.receiveShadow=true; grp.add(base);
        var band=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,0.5,20), rustMat); band.position.y=1.4; grp.add(band);
        var cap=new THREE.Mesh(new THREE.CylinderGeometry(1.02,0.92,0.35,20), darkMat); cap.position.y=3.05; cap.castShadow=true; grp.add(cap);
        grp.position.set(x,3,z); scene.add(grp);
        colliders.push({x:x,z:z,hw:0.95,hd:0.95,bot:0,top:6.4}); obstacles.push(m); return m;
      }
      function addBarrel(x,z){
        var grp=new THREE.Group();
        var bodyCols=[0x8a4a2a,0x3f5a3a,0x4a5a6b,0x7a2e2e]; var bc=bodyCols[(Math.random()*bodyCols.length)|0];
        var bm=new THREE.MeshStandardMaterial({color:bc, roughness:0.55, metalness:0.5, bumpMap:metalBump(), bumpScale:0.1});
        var m=new THREE.Mesh(new THREE.CylinderGeometry(0.55,0.55,1.35,20), bm);
        m.castShadow=true; m.receiveShadow=true; grp.add(m);
        [-0.38,0,0.38].forEach(function(yy){ var rib=new THREE.Mesh(new THREE.TorusGeometry(0.56,0.028,8,24), bm); rib.rotation.x=Math.PI/2; rib.position.y=yy; grp.add(rib); });
        var lid=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.5,0.06,20), darkMat); lid.position.y=0.7; grp.add(lid);
        grp.position.set(x,0.675,z); scene.add(grp);
        colliders.push({x:x,z:z,hw:0.55,hd:0.55,bot:0,top:1.35}); obstacles.push(m); regProp(m,'barrel',40,colliders[colliders.length-1],grp); return m;
      }
      var _yc0={s:scene.children.length,c:colliders.length,o:obstacles.length};
      // Cover layout — symmetric-ish yard
      addCrate(-8,-8,2.6); addCrate(-8,-5.2,2.6); addCrate(8,8,2.6); addCrate(8,5.2,2.6);
      addCrate(-14,6,3.2); addCrate(14,-6,3.2); addCrate(-3.5,-16,3.4); addCrate(3.5,16,3.4);
      addCrate(-20,-18,2.6); addCrate(20,18,2.6); addCrate(-20,16,2.6); addCrate(20,-16,2.6);
      addCrate(-4,2,2.2); addCrate(4,-2,2.2); addCrate(-16,-2,2.4); addCrate(16,2,2.4);
      addCrate(10,-14,2.4); addCrate(-10,14,2.4);
      addPillar(-11,-11); addPillar(11,11); addPillar(-11,20); addPillar(11,-20);
      addBarrel(-5.5,-13); addBarrel(-4.4,-13.4); addBarrel(6,12); addBarrel(18,10.5); addBarrel(-18,-10);
      // Stacked crates (visual height, same footprint) — lift the whole group
      var s1=addCrate(-8,-8,2.6); if(s1.userData.grp) s1.userData.grp.position.y=2.6+1.3; colliders[colliders.length-1].top=5.2; // stacked crate — full stack height
      // instanced scatter — one draw call per geometry+material set instead of one per mesh
      function instMeshes(geo, mat, xforms, parent, shadow){
        var im=new THREE.InstancedMesh(geo, mat, xforms.length), m4=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler(), s=new THREE.Vector3();
        xforms.forEach(function(t,i){ e.set(t.rx||0,t.ry||0,t.rz||0); q.setFromEuler(e); s.setScalar(t.s||1); m4.compose(new THREE.Vector3(t.x,t.y,t.z),q,s); im.setMatrixAt(i,m4); });
        im.instanceMatrix.needsUpdate=true; im.castShadow=shadow!==false; im.receiveShadow=true; (parent||scene).add(im); return im;
      }
      // Extra ground detail: scattered rocks, broken slabs, tufts — sells real 3D depth
      (function scatterDetail(){
        var rockMat=new THREE.MeshStandardMaterial({color:0x6e6a62, roughness:0.95});
        pbrInto(rockMat,'rock',1.5,1.5);
        var slabMat=new THREE.MeshStandardMaterial({color:0x7d7f7c, roughness:0.9, bumpMap:concreteBump(), bumpScale:0.2});
        var rxf=[];
        for(var ri=0;ri<28;ri++){ rxf.push({x:(Math.random()-0.5)*54,y:0.07,z:(Math.random()-0.5)*54,rx:Math.random()*3,ry:Math.random()*3,rz:Math.random()*3,s:0.09+Math.random()*0.16}); }
        var rockIM=instMeshes(new THREE.DodecahedronGeometry(1,0), rockMat, rxf);
        for(var si2=0;si2<10;si2++){ var sl=new THREE.Mesh(new THREE.BoxGeometry(0.7+Math.random()*0.9,0.07,0.5+Math.random()*0.6), slabMat); sl.position.set((Math.random()-0.5)*52,0.035,(Math.random()-0.5)*52); sl.rotation.y=Math.random()*3; sl.receiveShadow=true; sl.castShadow=true; scene.add(sl); }
        var tuftMat=new THREE.MeshStandardMaterial({color:0x6d6b4a, roughness:1, side:THREE.DoubleSide});
        var txf=[];
        for(var ti=0;ti<22;ti++){
          var ax=(Math.random()-0.5)*56, az=(Math.random()-0.5)*56; if(Math.abs(ax)<18&&Math.abs(az)<18){ ax=Math.sign(ax||1)*(18+Math.random()*10); } // weeds hug edges/cracks, not mid-lane
          txf.push({x:ax,y:0.12,z:az,rz:(Math.random()-0.5)*0.45,s:0.08+Math.random()*0.05}); }
        var tuftIM=instMeshes(new THREE.ConeGeometry(1,3.2,5), tuftMat, txf, null, false);
        // when the scanned veg GLBs arrive, swap the placeholder cones/rocks for real grass + stones (still one draw call each)
        function vegGeo(id,fn){ vegProp(id,function(src){ var geo=null,mat=null; src.traverse(function(k){ if(k.isMesh&&!geo){geo=k.geometry;mat=k.material;} }); if(geo)fn(geo,mat); }); }
        vegGeo('grass_tall',function(geo,mat){ scene.remove(tuftIM); instMeshes(geo,mat,txf.map(function(t){ return {x:t.x,y:0,z:t.z,ry:t.rz*6.28,s:t.s*6.5}; }),null,false); });
        vegGeo('rock_med',function(geo,mat){ scene.remove(rockIM); instMeshes(geo,mat,rxf.map(function(t){ return {x:t.x,y:0,z:t.z,rx:t.rx,ry:t.ry,rz:t.rz,s:t.s*0.9}; })); });
      })();
      // Watch tower — proper legs, ladder, cab with windows (not a solid block)
      var tower=new THREE.Group();
      var tLegMat=darkMat;
      [[-1.6,-1.6],[1.6,-1.6],[-1.6,1.6],[1.6,1.6]].forEach(function(k){ var leg=new THREE.Mesh(new THREE.BoxGeometry(0.32,9,0.32), tLegMat); leg.position.set(k[0],4.5,k[1]); leg.castShadow=true; tower.add(leg); });
      var tCore=new THREE.Mesh(new THREE.BoxGeometry(2.2,9,2.2), wallMat); tCore.position.y=4.5; tCore.castShadow=true; tower.add(tCore);
      var tTop=new THREE.Mesh(new THREE.BoxGeometry(5.6,0.4,5.6), rustMat); tTop.position.y=9.2; tTop.castShadow=true; tower.add(tTop);
      var tCab=new THREE.Mesh(new THREE.BoxGeometry(4.6,1.7,4.6), new THREE.MeshStandardMaterial({color:0x3d4a52, roughness:0.5, metalness:0.4})); tCab.position.y=10.2; tCab.castShadow=true; tower.add(tCab);
      var tGlass=new THREE.Mesh(new THREE.BoxGeometry(4.7,0.7,4.7), new THREE.MeshStandardMaterial({color:0x9fc4d8, roughness:0.12, metalness:0.7})); tGlass.position.y=10.45; tower.add(tGlass);
      var tRoof=new THREE.Mesh(new THREE.ConeGeometry(4.2,1.8,4), new THREE.MeshStandardMaterial({color:0x37414a,roughness:0.65, metalness:0.3}));
      tRoof.position.y=11.9; tRoof.rotation.y=Math.PI/4; tRoof.castShadow=true; tower.add(tRoof);
      tower.position.set(0,0,-ARENA+3.4); scene.add(tower);
      colliders.push({x:0,z:-ARENA+3.4,hw:2.1,hd:2.1,bot:0,top:10.9}); obstacles.push(tCore);

      // COD-style map dressing: shipping containers, barriers, sandbags
      var contCols=['#2e6da4','#b3541e','#3f6b35','#7a2e2e']; var contHex=[0x2e6da4,0xb3541e,0x3f6b35,0x7a2e2e];
      function addContainer(x,z,ry,ci){
        var tex=containerTexture(contCols[ci%4]);
        // STANDARD 3D container: one box, one standard material — the normal game-prop container
        var cm=new THREE.MeshStandardMaterial({map:tex, roughness:.58, metalness:.42, bumpMap:metalBump(), bumpScale:0.14});
        pbrInto(cm,'metalcorr',2.5,1,true);
        var m=new THREE.Mesh(new THREE.BoxGeometry(6,2.6,2.4), cm);
        m.position.set(x,1.3,z); m.rotation.y=ry; m.castShadow=true; m.receiveShadow=true; scene.add(m);
        colliders.push({x:x,z:z,hw:Math.abs(Math.cos(ry))*3+Math.abs(Math.sin(ry))*1.2, hd:Math.abs(Math.sin(ry))*3+Math.abs(Math.cos(ry))*1.2, bot:0,top:2.6});
        obstacles.push(m); return m;
      }
      addContainer(-22,-6,0,0); addContainer(22,8,Math.PI/2,1); addContainer(-6,24,0,2); addContainer(12,-24,0,3);
      var sandMat=new THREE.MeshStandardMaterial({color:0xa08b5f,roughness:1, bumpMap:groundBump(), bumpScale:0.25});
      pbrInto(sandMat,'fabric',2,2); // burlap weave under the sand tint
      var _bagXf=[]; // all sandbag capsules render as ONE instanced mesh (built after all addSand calls)
      function addSand(x,z){
        var rows=[[0,0.22,0,3],[0.12,0.58,0,3],[-0.05,0.9,0,2]];
        rows.forEach(function(r){ for(var bi=0;bi<r[3];bi++){ _bagXf.push({x:x-0.62+bi*0.62+r[0], y:r[1], z:z+r[2]+(Math.random()-0.5)*0.06, ry:(Math.random()-0.5)*0.2, rz:Math.PI/2}); } });
        var hit=new THREE.Mesh(new THREE.BoxGeometry(2.4,0.95,0.9), new THREE.MeshBasicMaterial({transparent:true, opacity:0, depthWrite:false})); hit.position.set(x,0.47,z); scene.add(hit);
        colliders.push({x:x,z:z,hw:1.2,hd:0.45,bot:0,top:0.95}); obstacles.push(hit); return hit;
      }
      addSand(0,-10); addSand(2.5,-10); addSand(-14,18); addSand(16,-14);
      instMeshes(new THREE.CapsuleGeometry(0.21,0.5,3,10), sandMat, _bagXf);
      var barrierMat=new THREE.MeshStandardMaterial({map:wallTexture(), roughness:.62, metalness:.08, bumpMap:concreteBump(), bumpScale:0.25});
      pbrInto(barrierMat,'concrete',2,1,true);
      function addBarrier(x,z,ry){
        var grp=new THREE.Group();
        var m=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.78,0.32), barrierMat); m.position.y=0.62; m.castShadow=true; m.receiveShadow=true; grp.add(m);
        var foot=new THREE.Mesh(new THREE.BoxGeometry(2.2,0.26,0.62), barrierMat); foot.position.y=0.13; foot.castShadow=true; grp.add(foot);
        var stripe=new THREE.Mesh(new THREE.BoxGeometry(2.22,0.16,0.34), new THREE.MeshStandardMaterial({color:0xd84b35, roughness:.6})); stripe.position.y=0.72; grp.add(stripe);
        grp.position.set(x,0,z); grp.rotation.y=ry; scene.add(grp);
        colliders.push({x:x,z:z,hw:1.1,hd:0.4,bot:0,top:1.0}); obstacles.push(m); return m;
      }
      addBarrier(6,6,0.4); addBarrier(-6,-4,-0.3); addBarrier(0,14,0);

      // ===== COD-style set dressing: truck, houses, trees, signs, poles — kills the "empty boxes" look =====
      (function dressing(){
        function DB(geo,mat,x,y,z,parent){ var m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; (parent||scene).add(m); return m; }
        var canvasMat=new THREE.MeshStandardMaterial({color:0x4c5a3c, roughness:0.95});
        var tyreMat=new THREE.MeshStandardMaterial({color:0x17181a, roughness:0.92});
        var hubMat=new THREE.MeshStandardMaterial({color:0x8b9094, roughness:0.4, metalness:0.7});
        var glassMat=new THREE.MeshStandardMaterial({color:0x9fc8de, roughness:0.1, metalness:0.65});
        var truckMat=new THREE.MeshStandardMaterial({color:0x5a6248, roughness:0.55, metalness:0.35, bumpMap:metalBump(), bumpScale:0.08});
        // --- military truck (HMMWV-style flatbed with canvas cover) ---
        var truck=new THREE.Group();
        DB(new THREE.BoxGeometry(2.3,0.5,6.4), truckMat, 0,0.85,0, truck); // chassis/bed
        DB(new THREE.BoxGeometry(2.26,0.95,1.7), truckMat, 0,1.55,-2.25, truck); // cab
        var shield=DB(new THREE.BoxGeometry(2.0,0.62,0.06), glassMat, 0,1.78,-3.08, truck); shield.rotation.x=-0.18;
        DB(new THREE.BoxGeometry(2.32,0.34,0.3), darkMat, 0,0.62,-3.3, truck); // bumper
        DB(new THREE.BoxGeometry(1.7,0.3,0.08), darkMat, 0,1.06,-3.22, truck); // grille
        [-0.85,0.85].forEach(function(hx){ var hl=DB(new THREE.BoxGeometry(0.34,0.16,0.05), new THREE.MeshBasicMaterial({color:0xffe9a8}), hx,1.08,-3.24, truck); hl.castShadow=false; });
        DB(new THREE.BoxGeometry(2.34,0.75,3.3), truckMat, 0,1.5,1.15, truck); // bed walls
        var cover=DB(new THREE.CylinderGeometry(1.16,1.16,3.2,14), canvasMat, 0,1.8,1.15, truck);
        cover.rotation.x=Math.PI/2; cover.scale.set(1,1,0.55);
        [[-1.18,-2.2],[1.18,-2.2],[-1.18,2.1],[1.18,2.1]].forEach(function(w){
          var wh=DB(new THREE.CylinderGeometry(0.52,0.52,0.3,18), tyreMat, w[0],0.52,w[1], truck); wh.rotation.z=Math.PI/2;
          var hub=DB(new THREE.CylinderGeometry(0.2,0.2,0.32,12), hubMat, w[0],0.52,w[1], truck); hub.rotation.z=Math.PI/2;
        });
        truck.position.set(-19.5,0,-19.5); truck.rotation.y=0.65; scene.add(truck);
        colliders.push({x:-19.5,z:-19.5,hw:2.6,hd:2.9,bot:0,top:2.4}); obstacles.push(truck.children[1]);
        // --- two yard houses with pyramid roofs, doors, lit windows (Standoff vibe) ---
        function house(x,z,ry,wallCol){
          var hg=new THREE.Group();
          var hm=new THREE.MeshStandardMaterial({color:wallCol, roughness:0.9, bumpMap:concreteBump(), bumpScale:0.2});
          DB(new THREE.BoxGeometry(6.4,3.3,5.2), hm, 0,1.65,0, hg);
          var roof=DB(new THREE.ConeGeometry(5.1,2.0,4), new THREE.MeshStandardMaterial({color:0x6e3b26, roughness:0.8}), 0,4.3,0, hg); roof.rotation.y=Math.PI/4; roof.scale.set(1.18,1,0.96);
          DB(new THREE.BoxGeometry(1.1,2.1,0.1), darkMat, -1.4,1.05,2.62, hg); // door
          [[1.3,2.0],[-2.2,2.0]].forEach(function(wp){ var win=DB(new THREE.PlaneGeometry(1.05,0.85), new THREE.MeshBasicMaterial({color:0xffd98f}), wp[0],wp[1],2.63, hg); win.castShadow=false; });
          DB(new THREE.BoxGeometry(6.6,0.18,1.2), rustMat, 0,2.32,3.0, hg); // awning
          hg.position.set(x,0,z); hg.rotation.y=ry; scene.add(hg);
          colliders.push({x:x,z:z,hw:3.2,hd:2.6,bot:0,top:3.3}); obstacles.push(hg.children[0]);
          return hg;
        }
        house(-25.5,13.5,0.85,0xb8a888); house(25.5,-13.5,-2.25,0xa89880);
        // --- real stylized trees (Quaternius MegaKit GLBs, CC0) — replaces primitive crown clusters ---
        var VEGM={g:scene,c:colliders,o:obstacles};
        putVeg(VEGM,'tree_a',-24.5,-3,{sc:0.62,ry:0.4,c:[0.35,0.35,2.6],o:true});
        putVeg(VEGM,'tree_c',24,20.5,{sc:0.6,ry:2.2,c:[0.35,0.35,2.6],o:true});
        putVeg(VEGM,'tree_b',13,25.5,{sc:0.68,ry:4.1,c:[0.35,0.35,2.6],o:true});
        putVeg(VEGM,'tree_d',-13,-25.5,{sc:0.58,ry:5.6,c:[0.35,0.35,2.6],o:true});
        // bushes softening the wall bases + a medium rock by the west wall
        putVeg(VEGM,'bush',-26.5,-8,{sc:1.1,ry:0.7});
        putVeg(VEGM,'bush_flowers',26.5,9,{sc:1.0,ry:3.9});
        putVeg(VEGM,'bush',9.5,27,{sc:0.9,ry:2.0});
        putVeg(VEGM,'fern',-27,15.5,{sc:0.28,ry:1.2});
        putVeg(VEGM,'rock_med',-26.8,-12.5,{sc:0.5,ry:2.6,c:[1.0,0.85,0.95],o:true});
        // --- wall signs: painted sector plates on the perimeter ---
        function signTex(big,small){
          var cc=mkCanvas(512,256), c=cc[0], g=cc[1];
          g.fillStyle='#20262b'; g.fillRect(0,0,512,256);
          g.strokeStyle='#ff8f12'; g.lineWidth=10; g.strokeRect(10,10,492,236);
          g.fillStyle='#f2ede3'; g.font='900 74px Arial'; g.textAlign='center'; g.fillText(big,256,118);
          g.fillStyle='#ff8f12'; g.font='800 34px Arial'; g.fillText(small,256,182);
          g.fillStyle='rgba(255,255,255,0.5)'; g.font='700 22px Arial'; g.fillText('AUTHORISED PERSONNEL ONLY',256,222);
          return toTex(c,1,1);
        }
        function sign(x,z,ry,tex){ var s=new THREE.Mesh(new THREE.PlaneGeometry(6.4,3.2), new THREE.MeshStandardMaterial({map:tex, roughness:0.7})); s.position.set(x,2.7,z); s.rotation.y=ry; scene.add(s); return s; }
        sign(0,-29.9,0, signTex('SECTOR 07','LUCKYMILITIA'));
        sign(-29.9,6,Math.PI/2, signTex('RANGE 3','LIVE FIRE'));
        sign(29.9,-6,-Math.PI/2, signTex('DEPOT','AMMO · FUEL'));
        // --- power poles + sagging wires ---
        var poleMat=new THREE.MeshStandardMaterial({color:0x3d3125, roughness:1});
        var wirePts=[];
        [[-27,-27],[27,27]].forEach(function(pp){
          DB(new THREE.CylinderGeometry(0.11,0.14,8.5,8), poleMat, pp[0],4.25,pp[1]);
          DB(new THREE.BoxGeometry(2.4,0.14,0.14), poleMat, pp[0],7.9,pp[1]);
          wirePts.push(new THREE.Vector3(pp[0],7.9,pp[1]));
        });
        var midPt=wirePts[0].clone().lerp(wirePts[1],0.5); midPt.y-=2.6;
        var wireCurve=new THREE.QuadraticBezierCurve3(wirePts[0],midPt,wirePts[1]);
        var wire=new THREE.Line(new THREE.BufferGeometry().setFromPoints(wireCurve.getPoints(24)), new THREE.LineBasicMaterial({color:0x14161a, transparent:true, opacity:0.75}));
        scene.add(wire);
      })();

      // everything since the cover layout belongs to Training Yard only; other maps build their own layouts
      var _yardCover=(function(){ var g=new THREE.Group(); scene.children.slice(_yc0.s).forEach(function(k){ g.add(k); }); scene.add(g); return {g:g, c:colliders.splice(_yc0.c), o:obstacles.splice(_yc0.o)}; })();
      // Distant city / hills — lit 3D blocks with window glow, not flat silhouettes (Yard's horizon only)
      var skylineG=new THREE.Group(); scene.add(skylineG);
      (function buildSkyline(){
        for(var si=0; si<11; si++){
          var h=9+Math.random()*16, wdt=6+Math.random()*7;
          // hazed silhouette blocks — no painted windows; distance fog does the depth cue
          var bMat=new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL(0.57,0.10,0.30+Math.random()*0.08), roughness:1, metalness:0});
          var sil=new THREE.Mesh(new THREE.BoxGeometry(wdt,h,wdt), bMat);
          var ang=(si/11)*Math.PI*2 + 0.3;
          var dist=68+Math.random()*14;
          sil.position.set(Math.cos(ang)*dist, h/2-0.5, Math.sin(ang)*dist); sil.lookAt(0,h/2-0.5,0); skylineG.add(sil);
          // stepped roof blocks break the single-box silhouette
          if(Math.random()<0.6){ var cap=new THREE.Mesh(new THREE.BoxGeometry(wdt*0.5,1.5+Math.random()*2,wdt*0.5), bMat); cap.position.y=h/2+0.7; sil.add(cap); }
        }
        // low hills ring
        var hillMat=new THREE.MeshStandardMaterial({color:0x5c6650, roughness:1});
        for(var hi=0;hi<6;hi++){ var hill=new THREE.Mesh(new THREE.SphereGeometry(16+Math.random()*10,14,10), hillMat); var ha=(hi/6)*Math.PI*2+0.7; hill.scale.y=0.22; hill.position.set(Math.cos(ha)*95,-1,Math.sin(ha)*95); skylineG.add(hill); }
        // mid-ground town ring — Kenney suburb buildings (CC0) on the outer ground plane between
        // the compound wall and the skyline blocks; reads as the settlement around the base
        var TOWN={g:skylineG,c:[],o:[]};
        [['bld_e',43,-18,10,2.8],['bld_a',44,-3,9.5,3.0],['bld_t',43,12,10,3.2],
         ['bld_b',-43,-13,10,0.4],['bld_n',-43,5,10,0.2],['bld_c',-44,17,9.5,0.5],
         ['bld_t',-12,-44,10.5,1.7],['bld_e',10,-43,9.5,1.5],
         ['bld_a',-8,43,10,4.6],['bld_n',18,44,10,4.9]].forEach(function(t){
          putVeg(TOWN,t[0],t[1],t[2],{sc:t[3],ry:t[4],bldg:1}); });
        // access road along the east gate — painted asphalt tiles under the town edge
        for(var rz=-2;rz<=2;rz++) putVeg(TOWN,'road_straight',38,rz*12,{sc:12,ry:Math.PI/2,y:0.02,bldg:1});
        putVeg(TOWN,'road_crossing',38,-36,{sc:12,ry:Math.PI/2,y:0.02,bldg:1});
      })();

      // Drifting clouds — soft billboarded puffs (radial-gradient sprites read as real sky, not blobs)
      var cloudGroup=new THREE.Group(); scene.add(cloudGroup);
      var cloudTex=(function(){ var cc=mkCanvas(128,128), c=cc[0], g=cc[1]; var rg=g.createRadialGradient(64,64,4,64,64,62); rg.addColorStop(0,'rgba(255,255,255,0.95)'); rg.addColorStop(0.45,'rgba(250,250,252,0.55)'); rg.addColorStop(1,'rgba(250,250,252,0)'); g.fillStyle=rg; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); })();
      var cloudMat=new THREE.MeshBasicMaterial({map:cloudTex, transparent:true, opacity:0.8, depthWrite:false, fog:false});
      for(var ci2=0; ci2<9; ci2++){
        var cl=new THREE.Group();
        for(var cj=0; cj<5; cj++){ var puff=new THREE.Mesh(new THREE.PlaneGeometry(6.5+Math.random()*4,3.0+Math.random()*1.4), cloudMat); puff.position.set(cj*3.1-6.2,Math.random()*0.9,Math.random()*1.8); cl.add(puff); }
        cl.position.set((Math.random()-0.5)*130, 24+Math.random()*9, (Math.random()-0.5)*130);
        cloudGroup.add(cl);
      }

      /* ===== v3 map extras: Shipment lanes + Frost Ridge props ===== */
      var baseColliders=colliders.slice(), baseObstacles=obstacles.slice();
      var mapExtras={};
      function extraBox(group,geo,mat,x,y,z,ry,hw,hd,cols,obs){
        var m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); if(ry) m.rotation.y=ry;
        m.castShadow=true; m.receiveShadow=true; group.add(m);
        if(hw!==null && hw!==undefined && cols && obs){ cols.push({x:x,z:z,hw:hw,hd:hd}); obs.push(m); }
        return m;
      }
      (function buildExtras(){
        // --- FROST RIDGE: snow drifts, pines, ice barriers ---
        var gF=new THREE.Group(); gF.visible=false; scene.add(gF);
        var cF=[], oF=[];
        var snowMat=new THREE.MeshStandardMaterial({color:0xe8eef2,roughness:1});
        pbrInto(snowMat,'snow',2,2);
        var iceMat=new THREE.MeshStandardMaterial({color:0x9fc8dd,roughness:.35,metalness:.15});
        var pineMat=new THREE.MeshStandardMaterial({color:0x2c4a34,roughness:.9});
        var trunkMat=new THREE.MeshStandardMaterial({color:0x4a3520,roughness:.9});
        [[-9,-4,3.4],[10,6,4.2],[-17,-15,3], [18,20,3.6],[-3,19,2.8],[14,-19,3.2]].forEach(function(s){
          extraBox(gF,new THREE.BoxGeometry(s[2],0.85,s[2]*0.7), snowMat, s[0],0.42,s[1], Math.random()*0.8, s[2]/2,s[2]*0.35, cF,oF);
        });
        [[-20,4],[20,-4],[5,-22],[-6,24]].forEach(function(p){
          extraBox(gF,new THREE.CylinderGeometry(0.16,0.22,1.4,8), trunkMat, p[0],0.7,p[1], 0, 0.5,0.5, cF,oF);
          var cone=extraBox(gF,new THREE.ConeGeometry(1.5,3.4,8), pineMat, p[0],2.9,p[1], 0, null,null, cF,oF); cone.castShadow=true;
          var cone2=extraBox(gF,new THREE.ConeGeometry(1.05,2.4,8), pineMat, p[0],4.3,p[1], 0, null,null, cF,oF); cone2.castShadow=true;
        });
        extraBox(gF,new THREE.BoxGeometry(3.2,1.15,0.5), iceMat, 0,0.57,-12, 0.3, 1.6,0.45, cF,oF);
        extraBox(gF,new THREE.BoxGeometry(3.2,1.15,0.5), iceMat, -12,0.57,13, -0.5, 1.6,0.45, cF,oF);
        extraBox(gF,new THREE.BoxGeometry(6,2.6,2.4), new THREE.MeshStandardMaterial({color:0x5b7d94,roughness:.6,metalness:.35}), 19,1.3,-16, 0, 3,1.2, cF,oF);
        // mirrored ice-barrier pairs — the head-on engagement cover Treyarch talks about
        [[-8,-11],[8,11],[-11,17],[11,-18]].forEach(function(s){ extraBox(gF,new THREE.BoxGeometry(3.0,1.15,0.5),iceMat,s[0],0.57,s[1],0.4+s[0]*0.05,1.5,0.4,cF,oF); });
        // scattered drifts so no approach is a naked sprint
        [[-4,-14,3.6],[4,14,3.2],[-17,9,2.8],[17,-3,3.0],[6,-20,2.6],[-6,21,2.9]].forEach(function(s){
          extraBox(gF,new THREE.BoxGeometry(s[2],0.9,s[2]*0.72), snowMat, s[0],0.45,s[1], Math.random()*0.9, s[2]/2,s[2]*0.36, cF,oF); });
        mapExtras.frost={group:gF,colliders:cF,obstacles:oF};
      })();

      /* ===== COD-style three-lane layout (yard, docks, dust): two window-lined buildings split the map into
         left / centre / right lanes, with a mid doorway and open ends as connectors ===== */
      var GLASS=[], glassPaneMat=new THREE.MeshStandardMaterial({color:0xaedcf0,roughness:0.05,metalness:0.6,transparent:true,opacity:0.3,side:THREE.DoubleSide,depthWrite:false});
      (function buildLanes(){
        var defs={yard:[0x9a9a92,0x5b5f63]};
        Object.keys(defs).forEach(function(key){
          var g=new THREE.Group(); g.visible=false; scene.add(g); var cols=[], obs=[];
          var wm=new THREE.MeshStandardMaterial({color:defs[key][0], roughness:0.9, bumpMap:concreteBump(), bumpScale:0.2}), tm=new THREE.MeshStandardMaterial({color:defs[key][1], roughness:0.7});
          pbrInto(wm,'concrete2',2.5,1.5); pbrInto(tm,'concrete',2,1);
          [-11,11].forEach(function(x){ [-5.75,5.75].forEach(function(zc){
            extraBox(g,new THREE.BoxGeometry(0.45,1.0,7.5), wm, x,0.5,zc, 0, null,null);
            extraBox(g,new THREE.BoxGeometry(0.45,0.95,7.5), wm, x,2.42,zc, 0, null,null);
            extraBox(g,new THREE.BoxGeometry(0.6,0.12,7.7), tm, x,2.96,zc, 0, null,null);
            [-3.5,0,3.5].forEach(function(dz){ extraBox(g,new THREE.BoxGeometry(0.5,0.95,0.5), tm, x,1.47,zc+dz, 0, null,null); });
            g.children.slice(-6).forEach(function(m){ obs.push(m); });
            cols.push({x:x,z:zc,hw:0.28,hd:3.75});
            [-1.75,1.75].forEach(function(dz){ var pane=new THREE.Mesh(new THREE.PlaneGeometry(3.0,0.95),glassPaneMat); pane.rotation.y=Math.PI/2; pane.position.set(x,1.475,zc+dz); g.add(pane); GLASS.push(pane); regProp(pane,'glass',1,null,pane); });
          }); });
          var wps=[]; [-11,11].forEach(function(x){ [-12.5,0,12.5].forEach(function(z){ wps.push({x:x,z:z}); }); });
          g.add(_yardCover.g); cols=cols.concat(_yardCover.c); obs=obs.concat(_yardCover.o);
          mapExtras[key]={group:g,colliders:cols,obstacles:obs,wps:wps};
        });
      })();
      /* ===== per-map COD-style layouts: each battlefield has its own buildings, lanes and cover ===== */
      var MAPANIM=[];
      function lampPost(M,x,z,h,ph,key){
        var pm=darkMat; bxRaw(M.g,new THREE.CylinderGeometry(0.08,0.1,h,8),pm,x,h/2,z); bxRaw(M.g,new THREE.BoxGeometry(1.1,0.08,0.08),pm,x+0.5,h,z);
        var pv=new THREE.Group(); pv.position.set(x+1.0,h,z); M.g.add(pv);
        var cab=new THREE.Mesh(new THREE.CylinderGeometry(0.01,0.01,0.6,4),pm); cab.position.y=-0.3; pv.add(cab);
        var shade=new THREE.Mesh(new THREE.ConeGeometry(0.28,0.22,12,1,true),new THREE.MeshStandardMaterial({color:0x2f3a40,roughness:0.5,metalness:0.6,side:THREE.DoubleSide})); shade.position.y=-0.66; pv.add(shade);
        var bulb=new THREE.Mesh(new THREE.SphereGeometry(0.08,8,6),new THREE.MeshBasicMaterial({color:0xffe2a0})); bulb.position.y=-0.74; pv.add(bulb);
        MAPANIM.push({map:key,fn:function(dt,t){ pv.rotation.z=Math.sin(t*1.4+ph)*0.13; pv.rotation.x=Math.sin(t*1.1+ph*2)*0.07; }});
      }
      function bxRaw(g,geo,mat,x,y,z){ var m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; g.add(m); return m; }
      var exBarrelMat=new THREE.MeshStandardMaterial({color:0xb3261e,roughness:0.5,metalness:0.4,bumpMap:metalBump(),bumpScale:0.08}), exBandMat=new THREE.MeshStandardMaterial({color:0xe8c22a,roughness:0.6});
      (function buildLayouts(){
        var _cm={};
        function M0(g,c,o){ return {g:g,c:c,o:o,f:[]}; }
        function L(){ var g=new THREE.Group(); g.visible=false; scene.add(g); return M0(g,[],[]); }
        // walkable surfaces: explicit floors {x,z,hw,hd,y} and stair ramps {...,ax,y0,y1} — floorAt() reads these
        function roofFloor(M,cx,cz,w,d,y){ M.f.push({x:cx,z:cz,hw:w/2,hd:d/2,y:y}); }
        function stairs(M,x,z,dx,dz,run,w,top,mat){
          var n=Math.max(3,Math.round(top/0.26));
          M.f.push({x:x+dx*run/2, z:z+dz*run/2, hw:dx?run/2:w/2, hd:dz?run/2:w/2, ax:dx?'x':'z',
            y0:((dx||dz)>0?0:top), y1:((dx||dz)>0?top:0)});
          for(var i=0;i<n;i++){ var sx=x+dx*run*(i+0.5)/n, sz=z+dz*run*(i+0.5)/n;
            bx(M,dx?run/n:w,top*(i+1)/n,dz?run/n:w,mat||darkMat,sx,sz,0,false); } // visual steps — the ramp floor does the climbing
        }
        // upper-story wall band at height y — gaps are full window holes through the band
        function uwall(M,ax,az,bx2,bz,y,h,t,mat,gaps){
          var hor=az===bz, len=hor?bx2-ax:bz-az, cur=0; gaps=(gaps||[]).slice().sort(function(a,b){return a[0]-b[0];}).concat([[len+0.0001,0]]);
          gaps.forEach(function(gp){ var a=cur, e=gp[0]-gp[1]/2; if(e-a>0.05){ var mid=(a+e)/2, l=e-a; if(hor) bx(M,l,h,t,mat,ax+mid,az,y); else bx(M,t,h,l,mat,ax,az+mid,y); } cur=gp[0]+gp[1]/2; });
        }
        // horizontal pipe run between two points at height h — overhead visual clutter
        function pipe(M,x1,z1,x2,z2,h,mat){
          var len=Math.hypot(x2-x1,z2-z1); var m=new THREE.Mesh(new THREE.CylinderGeometry(0.26,0.26,len,10),mat);
          m.rotation.z=Math.PI/2; m.rotation.y=-Math.atan2(z2-z1,x2-x1); m.position.set((x1+x2)/2,h,(z1+z2)/2); m.castShadow=true; M.g.add(m); return m;
        }
        function std(col,r,met){ return new THREE.MeshStandardMaterial({color:col, roughness:r||0.9, metalness:met||0, bumpMap:concreteBump(), bumpScale:0.18}); }
        function bx(M,w,h,d,mat,x,z,y,solid){ var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,(y||0)+h/2,z); m.castShadow=true; m.receiveShadow=true; M.g.add(m); if(solid!==false){ M.c.push({x:x,z:z,hw:w/2,hd:d/2,bot:y||0,top:(y||0)+h}); M.o.push(m); if(mat===crateMat && w<=1.8 && h<=1.8) regProp(m,'crate',120,M.c[M.c.length-1],m); } return m; }
        function exBarrel(M,x,z){ var m=cyl(M,0.5,1.25,exBarrelMat,x,z); var band=cyl(M,0.51,0.16,exBandMat,x,z,0.75,false); regProp(m,'barrel',40,M.c[M.c.length-1],m,[band]); return m; }
        function cyl(M,r,h,mat,x,z,y,solid){ var m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,18),mat); m.position.set(x,(y||0)+h/2,z); m.castShadow=true; m.receiveShadow=true; M.g.add(m); if(solid!==false){ M.c.push({x:x,z:z,hw:r,hd:r,bot:y||0,top:(y||0)+h}); M.o.push(m); } return m; }
        function contMat(i){ if(!_cm[i]){ _cm[i]=new THREE.MeshStandardMaterial({map:containerTexture(contCols[i%4]), roughness:.58, metalness:.42, bumpMap:metalBump(), bumpScale:0.14}); pbrInto(_cm[i],'metalcorr',2.5,1,true); } return _cm[i]; }
        function cont(M,x,z,vert,ci,stack){ var w=vert?2.4:6, d=vert?6:2.4; bx(M,w,2.6,d,contMat(ci),x,z); if(stack!==undefined) bx(M,w,2.6,d,contMat(stack),x,z,2.6,false); }
        // axis-aligned wall from (ax,az) to (bx2,bz) with door gaps [offset-from-start, width]
        function wall(M,ax,az,bx2,bz,h,t,mat,gaps){
          var hor=az===bz, len=hor?bx2-ax:bz-az, cur=0; gaps=(gaps||[]).slice().sort(function(a,b){return a[0]-b[0];}).concat([[len+0.0001,0]]);
          gaps.forEach(function(gp){ var a=cur, e=gp[0]-gp[1]/2; if(e-a>0.05){ var mid=(a+e)/2, l=e-a; if(hor) bx(M,l,h,t,mat,ax+mid,az); else bx(M,t,h,l,mat,ax,az+mid); }
            if(gp[1]>0){ var sill=gp[2]||0, top=2.3;
              if(sill>0.05){ if(hor) bx(M,gp[1],sill,t,mat,ax+gp[0],az); else bx(M,t,sill,gp[1],mat,ax,az+gp[0]); } // solid sill — blocks the opening, mantle can vault it
              if(h-top>0.3){ if(hor) bx(M,gp[1],h-top,t,mat,ax+gp[0],az,top,false); else bx(M,t,h-top,gp[1],mat,ax,az+gp[0],top,false); } }
            cur=gp[0]+gp[1]/2; });
        }
        // building with doorways: doors = {n:[[off,w]], s:..., e:..., w:...}; n = -z side
        function building(M,cx,cz,w,d,h,mat,roofMat,doors){
          doors=doors||{}; var x0=cx-w/2, x1=cx+w/2, z0=cz-d/2, z1=cz+d/2, t=0.4;
          wall(M,x0,z0,x1,z0,h,t,mat,doors.n); wall(M,x0,z1,x1,z1,h,t,mat,doors.s);
          wall(M,x0,z0+t/2,x0,z1-t/2,h,t,mat,(doors.w||[]).map(function(g){return [g[0]-t/2,g[1],g[2]];}));
          wall(M,x1,z0+t/2,x1,z1-t/2,h,t,mat,(doors.e||[]).map(function(g){return [g[0]-t/2,g[1],g[2]];}));
          bx(M,w+0.5,0.28,d+0.5,roofMat,cx,cz,h,false);
        }
        // furnished interior: floor slab + table/cot/shelf — real props inside the doorway shell
        // yy = floor height (0 ground, >0 upper story) — props sit on the slab at that level
        function furnish(M,cx,cz,w,d,floorMat,yy){
          yy=yy||0; var wood=new THREE.MeshStandardMaterial({color:0x6b4a2e,roughness:0.9});
          bx(M,w-0.5,0.06,d-0.5,floorMat||std(0x6e6250),cx,cz,yy+0.01,false);
          bx(M,1.5,0.72,0.8,wood,cx-w*0.18,cz-d*0.12,yy);
          bx(M,0.85,0.46,1.9,std(0x7e3a30),cx+w*0.26,cz+d*0.18,yy);
          bx(M,0.35,1.5,1.1,wood,cx+w*0.34,cz-d*0.3,yy);
        }
        // walk-in container: three walls + open top + doorway at one end — Shipment spec
        function contOpen(M,x,z,vert,ci){
          var m=contMat(ci), w=vert?2.4:6, d=vert?6:2.4, t=0.12, h=2.5;
          if(vert){ wall(M,x-w/2,z-d/2,x-w/2,z+d/2,h,t,m); wall(M,x+w/2,z-d/2,x+w/2,z+d/2,h,t,m);
            wall(M,x-w/2,z+d/2,x+w/2,z+d/2,h,t,m,[[d/2-1.0,2.0]]); wall(M,x-w/2,z-d/2,x+w/2,z-d/2,h,t,m); }
          else { wall(M,x-w/2,z-d/2,x-w/2,z+d/2,h,t,m); wall(M,x+w/2,z-d/2,x+w/2,z+d/2,h,t,m);
            wall(M,x-w/2,z+d/2,x+w/2,z+d/2,h,t,m,[[w/2-1.0,2.0]]); wall(M,x-w/2,z-d/2,x+w/2,z-d/2,h,t,m); }
          var lip=bx(M,w+0.15,0.12,0.3,m,x,z+d/2+0.05,h,false); // top door frame trim
          bx(M,1.2,0.5,0.9,crateMat,x-0.4,z,0,false); bx(M,0.8,0.8,0.8,crateMat,x+0.6,z-0.5);  // cargo inside
        }
        // abandoned pickup truck — Dustfall spec
        function vehicle(M,x,z,rot,bodyCol){
          var bm=new THREE.MeshStandardMaterial({color:bodyCol||0x5a6a4a,roughness:0.7,metalness:0.3});
          var rm=new THREE.MeshStandardMaterial({color:0x1a1c1e,roughness:0.95});
          var g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rot||0; M.g.add(g);
          var mk=function(w,h,d,mat,px,py,pz){ var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(px,py,pz); m.castShadow=true; g.add(m); return m; };
          mk(1.9,0.55,4.4,bm,0,0.62,0); mk(1.75,0.62,1.5,bm,0,1.18,-0.9); mk(1.78,0.5,1.9,bm,0,1.0,1.25);
          var gl=new THREE.Mesh(new THREE.BoxGeometry(1.6,0.5,0.06),new THREE.MeshStandardMaterial({color:0x9fc4d8,roughness:0.15,metalness:0.6})); gl.position.set(0,1.3,-1.62); g.add(gl);
          [[-0.85,-1.5],[0.85,-1.5],[-0.85,1.5],[0.85,1.5]].forEach(function(p){ var w2=new THREE.Mesh(new THREE.CylinderGeometry(0.36,0.36,0.26,14),rm); w2.rotation.z=Math.PI/2; w2.position.set(p[0],0.36,p[1]); g.add(w2); });
          var along=Math.abs(Math.sin(rot||0))>0.7; M.c.push({x:x,z:z,hw:along?2.3:1.1,hd:along?1.1:2.3,bot:0,top:1.7}); M.o.push(g); return g;
        }
        // rooftop satellite dish — Dustfall spec
        function satDish(M,x,z,y){
          var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.9,8),darkMat); pole.position.set(x,y+0.45,z); M.g.add(pole);
          var dsh=new THREE.Mesh(new THREE.SphereGeometry(0.55,10,6,0,6.3,0,1.2),new THREE.MeshStandardMaterial({color:0xc8ccd0,roughness:0.6,metalness:0.4,side:THREE.DoubleSide}));
          dsh.position.set(x,y+1.05,z); dsh.rotation.x=-0.8; dsh.rotation.y=Math.random()*6.28; M.g.add(dsh);
        }
        function palm(M,x,z){ cyl(M,0.22,5.2,new THREE.MeshStandardMaterial({color:0x6b5236,roughness:1}),x,z); var lm=new THREE.MeshStandardMaterial({color:0x4e7a34,roughness:1,side:THREE.DoubleSide});
          for(var i=0;i<6;i++){ var lf=new THREE.Mesh(new THREE.ConeGeometry(0.5,2.6,4),lm); lf.position.set(x+Math.sin(i)*0.9,5.0,z+Math.cos(i)*0.9); lf.rotation.set(Math.cos(i)*1.2,0,-Math.sin(i)*1.2); M.g.add(lf); (function(lf,bx0,bz0,k){ MAPANIM.push({map:'dust',fn:function(dt,t){ var sw=Math.sin(t*1.2+x*0.3+k)*0.07; lf.rotation.x=bx0+sw; lf.rotation.z=bz0+sw*0.6; }}); })(lf,lf.rotation.x,lf.rotation.z,i); } }

        /* ===== structure kit — the "rebuilt battlefields" vocabulary ===== */
        // window wall at height y: gaps[off,w,sillH,lintH] → solid sill + floating lintel, real head-glitch windows
        function wwall(M,ax,az,bx2,bz,y,h,t,mat,gaps,glass){
          var hor=az===bz, len=hor?bx2-ax:bz-az, cur=0;
          (gaps||[]).slice().sort(function(a,b){return a[0]-b[0];}).concat([[len+0.0001,0]]).forEach(function(gp){
            var a=cur, e=gp[0]-gp[1]/2;
            if(e-a>0.05){ var mid=(a+e)/2, l=e-a; if(hor) bx(M,l,h,t,mat,ax+mid,az,y); else bx(M,t,h,l,mat,ax,az+mid,y); }
            if(gp[1]>0){ var sll=gp[2]==null?0.95:gp[2], lint=gp[3]==null?0.6:gp[3];
              if(sll>0.05){ if(hor) bx(M,gp[1],sll,t,mat,ax+gp[0],az,y); else bx(M,t,sll,gp[1],mat,ax,az+gp[0],y); }
              if(lint>0.05){ if(hor) bx(M,gp[1],lint,t,mat,ax+gp[0],az,y+h-lint,false); else bx(M,t,lint,gp[1],mat,ax,az+gp[0],y+h-lint,false); }
              if(glass&&sll>0.05){ var ph=h-sll-lint;
                if(ph>0.2){ var pane=new THREE.Mesh(new THREE.PlaneGeometry(gp[1],ph),glassPaneMat);
                  if(!hor) pane.rotation.y=Math.PI/2; pane.position.set(hor?ax+gp[0]:ax, y+sll+ph/2, hor?az:az+gp[0]);
                  M.g.add(pane); GLASS.push(pane); regProp(pane,'glass',1,null,pane); } } }
            cur=gp[0]+gp[1]/2; });
        }
        // evenly-spaced window gaps for a band of length len: door overrides near stair landings
        function winGaps(len,opts){ opts=opts||{}; var out=[], w=opts.w||1.4, step=opts.step||3.0, n=Math.max(1,Math.floor((len-1.2)/step));
          for(var i=0;i<n;i++){ var off=0.9+(i+0.5)*((len-1.8)/n); if(opts.skip&&Math.abs(off-opts.skip)<2.2) continue; out.push([off,w,opts.sill==null?0.95:opts.sill,opts.lint==null?0.55:opts.lint]); }
          if(opts.door!==undefined) out.push([opts.door,1.35,0,0.6]); return out; }
        // MULTI-STORY enterable building — floors of windowed walls over a solid slab each level,
        // external staircases climb the faces and land at door gaps; parapet ring on the roof.
        // doors = {n:[[off,w]],s,e,w} ground doors. o.stair = face sequence ['w','n',...] per level.
        function storyBldg(M,cx,cz,w,d,fl,mat,roofMat,doors,o){
          o=o||{}; var t=0.42, flH=o.flH||3.05, sh=0.26;
          var x0=cx-w/2, x1=cx+w/2, z0=cz-d/2, z1=cz+d/2;
          doors=doors||{s:[[w/2-0.8,1.6]]};
          wall(M,x0,z0,x1,z0,flH,t,mat,doors.n); wall(M,x0,z1,x1,z1,flH,t,mat,doors.s);
          wall(M,x0,z0+t/2,x0,z1-t/2,flH,t,mat,(doors.w||[]).map(function(g){return [g[0]-t/2,g[1],g[2]];}));
          wall(M,x1,z0+t/2,x1,z1-t/2,flH,t,mat,(doors.e||[]).map(function(g){return [g[0]-t/2,g[1],g[2]];}));
          if(o.furn!==false) furnish(M,cx,cz,w,d);
          var stairFaces=o.stair||['w','n','e','s'];
          function landing(lx,lz,ly){ M.f.push({x:lx,z:lz,hw:1.15,hd:1.15,y:ly}); bx(M,2.0,0.24,2.0,roofMat,lx,lz,ly-0.24,false); }
          for(var f=1;f<fl;f++){
            var y=f*flH;
            bx(M,w-0.15,sh,d-0.15,roofMat,cx,cz,y-sh); roofFloor(M,cx,cz,w-0.15,d-0.15,y);
            // windowed bands on all 4 faces; the stair's landing face carries a door gap instead
            var land=stairFaces[(f-1)%stairFaces.length], dgap=((land==='w'||land==='e')?d:w)*0.3, gl=o.glass!==false;
            wwall(M,x0,z0,x1,z0,y,flH-0.45,t,mat,winGaps(w,{door:land==='n'?dgap:undefined}),gl);
            wwall(M,x0,z1,x1,z1,y,flH-0.45,t,mat,winGaps(w,{door:land==='s'?dgap:undefined}),gl);
            wwall(M,x0,z0,x0,z1,y,flH-0.45,t,mat,winGaps(d,{door:land==='w'?dgap:undefined}),gl);
            wwall(M,x1,z0,x1,z1,y,flH-0.45,t,mat,winGaps(d,{door:land==='e'?dgap:undefined}),gl);
            if(o.furn!==false) furnish(M,cx,cz,w-1,d-1,null,y); // upstairs gets its own lived-in floor
            // external stair climbing the face, topping out on a stoop slab right at the door gap
            if(land==='w'){ var dw=z0+dgap; stairs(M,x0-1.0,dw-4.6,0,1,4.6,1.4,flH,roofMat); landing(x0-0.45,dw,y); }
            else if(land==='e'){ var de=z0+dgap; stairs(M,x1+1.0,de-4.6,0,1,4.6,1.4,flH,roofMat); landing(x1+0.45,de,y); }
            else if(land==='n'){ var dn=x0+dgap; stairs(M,dn-4.6,z0-1.0,1,0,4.6,1.4,flH,roofMat); landing(dn,z0-0.45,y); }
            else { var ds=x0+dgap; stairs(M,ds-4.6,z1+1.0,1,0,4.6,1.4,flH,roofMat); landing(ds,z1+0.45,y); }
          }
          // roof slab + parapet + clutter — every story tops out in a usable power position
          var ry=fl*flH;
          bx(M,w+0.3,sh,d+0.3,roofMat,cx,cz,ry-sh); roofFloor(M,cx,cz,w+0.3,d+0.3,ry);
          var pm=o.parapet!==undefined?o.parapet:0.55;
          if(pm>0){ bx(M,w+0.3,pm,0.18,mat,cx,z0-0.06,ry); bx(M,w+0.3,pm,0.18,mat,cx,z1+0.06,ry); bx(M,0.18,pm,d+0.3,mat,x0-0.06,cz,ry); bx(M,0.18,pm,d+0.3,mat,x1+0.06,cz,ry); }
          if(o.ac!==false){ bx(M,1.1,0.7,1.1,darkMat,cx-w*0.22,cz-d*0.2,ry,false); bx(M,0.5,0.4,1.8,darkMat,cx+w*0.28,cz+d*0.15,ry,false); }
          if(o.dish) satDish(M,cx+w*0.3,cz-d*0.3,ry);
        }
        // canvas-texture signage — real shop names, not blank boards
        function signTex(txt,bg,fg){
          var cc=mkCanvas(256,64), g=cc[1];
          g.fillStyle=bg; g.fillRect(0,0,256,64);
          g.fillStyle='rgba(0,0,0,0.25)'; g.fillRect(0,52,256,12);
          g.fillStyle=fg; g.font='900 26px Arial'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(txt,128,32);
          var t=new THREE.CanvasTexture(cc[0]); return t;
        }
        function sign(M,txt,x,y,z,w2,ry,bg,fg){
          var m=new THREE.Mesh(new THREE.PlaneGeometry(w2,Math.max(0.5,w2*0.24)), new THREE.MeshBasicMaterial({map:signTex(txt,bg||'#20262c',fg||'#ffd28a'),side:THREE.DoubleSide}));
          m.position.set(x,y,z); m.rotation.y=ry||0; M.g.add(m); return m;
        }
        // one-story shopfront: facade w/ door + display window, striped awning, hanging sign, lit interior
        function shopfront(M,cx,cz,w,d,mat,face,name,o){
          o=o||{}; var t=0.4, h=o.h||3.0, dir=(face==='n'?-1:1), fz=(face==='n'?cz-d/2:cz+d/2);
          var x0=cx-w/2,x1=cx+w/2,z0=cz-d/2,z1=cz+d/2;
          if(face==='s'){ wall(M,x0,z1,x1,z1,h,t,mat,[[w*0.30,1.5],[w*0.62,2.4,0.9,0.7]]); wall(M,x0,z0,x1,z0,h,t,mat); }
          else { wall(M,x0,z0,x1,z0,h,t,mat,[[w*0.30,1.5],[w*0.62,2.4,0.9,0.7]]); wall(M,x0,z1,x1,z1,h,t,mat); }
          wall(M,x0,z0,x0,z1,h,t,mat); wall(M,x1,z0,x1,z1,h,t,mat);
          bx(M,w+0.3,0.24,d+0.3,std(0x6a5a48),cx,cz,h,false);
          furnish(M,cx,cz,w,d);
          // awning — angled canvas over the door+window bay
          var aw=new THREE.Mesh(new THREE.BoxGeometry(w*0.46,0.08,1.5), new THREE.MeshStandardMaterial({map:signTex(' ','#'+(o.awC||'a8402e'),'#'+(o.awC||'a8402e')),roughness:0.85,side:THREE.DoubleSide}));
          aw.position.set(cx-w*0.08,h*0.82,fz+dir*0.85); aw.rotation.x=dir*0.32; aw.castShadow=true; M.g.add(aw);
          bx(M,0.06,0.06,1.4,darkMat,cx-w*0.08-w*0.22,h*0.74,fz+dir*0.82,false); bx(M,0.06,0.06,1.4,darkMat,cx-w*0.08+w*0.22,h*0.74,fz+dir*0.82,false);
          sign(M,name,cx,h+0.55,fz+dir*0.26,Math.min(w*0.8,5.2),face==='n'?Math.PI:0,o.signBg,o.signFg);
        }
        // burnt wreck — sedan/van/bus hulk: charred body, sagging on dead tires, soot ring underneath
        function wreck(M,x,z,rot,col,kind){
          var g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=rot||0; M.g.add(g);
          var burn=new THREE.MeshStandardMaterial({color:0x23201c,roughness:0.95,metalness:0.15});
          var body=new THREE.MeshStandardMaterial({color:col||0x5a4a3a,roughness:0.8,metalness:0.25});
          var mk=function(w,h,d,mat,px,py,pz,rx,rz){ var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(px,py,pz); if(rx)m.rotation.x=rx; if(rz)m.rotation.z=rz; m.castShadow=true; g.add(m); return m; };
          var L2=(kind==='bus'?6.2:4.2), W2=(kind==='bus'?2.2:1.85), H2=(kind==='bus'?1.5:0.8);
          mk(W2,H2,L2,body,0,0.55+H2*0.35,0);                                    // hull
          mk(W2*0.92,H2*0.9,kind==='bus'?L2*0.9:L2*0.42,burn,0,1.05+H2*0.5,kind==='bus'?0:-L2*0.08); // burnt cabin
          if(kind!=='bus') mk(W2*0.8,0.35,L2*0.28,body,0,0.62+L2*0.02,L2*0.38,0.18); // hood slump
          var rim=new THREE.MeshStandardMaterial({color:0x17181a,roughness:0.9});
          var nW=(kind==='bus'?3:2);
          for(var wi=0;wi<4;wi++){ if(wi===2&&kind!=='bus') continue; // one wheel gone — the hulk lists
            var w2=new THREE.Mesh(new THREE.CylinderGeometry(0.33,0.33,0.24,10),rim);
            w2.rotation.z=Math.PI/2; w2.position.set((wi%2?1:-1)*W2*0.46,0.33,(wi<2?-1:1)*L2*0.33); g.add(w2); }
          g.rotation.z=(kind==='bus'?0:0.045);
          var along=Math.abs(Math.sin(rot||0))>0.7;
          M.c.push({x:x,z:z,hw:along?L2*0.55:W2*0.62,hd:along?W2*0.62:L2*0.55,bot:0,top:kind==='bus'?2.6:1.6});
          M.o.push(g);
          // soot ring on the ground under the wreck
          var soot=new THREE.Mesh(new THREE.CircleGeometry(L2*0.42,14),new THREE.MeshBasicMaterial({color:0x14100c,transparent:true,opacity:0.5,depthWrite:false}));
          soot.rotation.x=-Math.PI/2; soot.position.set(x,0.015,z); M.g.add(soot);
          return g;
        }
        // telephone/power pole with crossarm
        function pole(M,x,z){ cyl(M,0.13,6.2,darkMat,x,z); bx(M,1.7,0.1,0.1,darkMat,x,z,5.6,false); }
        // cinder-block garden wall / compound wall — quick cover lines
        function planter(M,x,z,w,d){ bx(M,w,0.75,d,std(0x9a9488),x,z); }

        // ---- YARD: watch platform — first real elevation on the range ----
        var Y=L();
        bx(Y,3.4,2.7,3.4,darkMat,16,-21);
        bx(Y,3.4,0.7,0.2,darkMat,16,-22.8,2.7); bx(Y,0.2,0.7,3.4,darkMat,14.3,-21,2.7); // deck rails (walk-proof at height, ghost at ground)
        stairs(Y,16,-17.6,0,-1,4.6,1.3,2.7,wallMat);
        // merge into the lanes group buildLanes already created — do NOT overwrite (it holds lane buildings + _yardCover props)
        var YE=mapExtras.yard; Y.g.visible=true; YE.group.add(Y.g); YE.colliders=YE.colliders.concat(Y.c); YE.obstacles=YE.obstacles.concat(Y.o); YE.floors=(YE.floors||[]).concat(Y.f);

        // ---- YARD V2 dressing: firing-range lane paint, target frames, impact berm, tires, fuel drums ----
        var Y2=L();
        // painted range markings — the real asphalt albedo covered the old canvas paint, so the
        // markings come back as a proper decal plane (canvas top edge maps to -z / the target end)
        var laneTex=(function(){ var cc=mkCanvas(512,512), c=cc[0], g=cc[1];
          g.clearRect(0,0,512,512);
          g.strokeStyle='rgba(238,232,210,0.5)'; g.lineWidth=4;
          for(var li=0;li<5;li++){ var lx=56+li*100; g.beginPath(); g.moveTo(lx,60); g.lineTo(lx,470); g.stroke(); }
          g.strokeStyle='rgba(228,160,60,0.55)'; g.lineWidth=9; g.strokeRect(30,406,452,52);       // firing-line band near +z
          g.fillStyle='rgba(238,232,210,0.65)'; g.font='900 46px Arial'; g.textAlign='center';
          for(var ln2=0;ln2<4;ln2++) g.fillText(String(ln2+1), 106+ln2*100, 108);                  // lane numbers at target end
          g.globalAlpha=0.3; grain(g,512,512,1100,['#1e1e1e','#585858'],0.5,3); g.globalAlpha=1;   // paint wear
          var t=new THREE.CanvasTexture(c); if(THREE.SRGBColorSpace) t.colorSpace=THREE.SRGBColorSpace; return t; })();
        var laneDecal=new THREE.Mesh(new THREE.PlaneGeometry(30,30), new THREE.MeshBasicMaterial({map:laneTex, transparent:true, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-2}));
        laneDecal.rotation.x=-Math.PI/2; laneDecal.position.set(0,0.03,-9); Y2.g.add(laneDecal);
        // paper target frames on the firing line — wood posts + silhouette boards
        var tgtBoardMat=new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:0.95});
        var tgtPrintMat=new THREE.MeshStandardMaterial({color:0x35383a,roughness:0.9});
        var postMat=new THREE.MeshStandardMaterial({color:0x6b5236,roughness:0.95});
        pbrInto(postMat,'woodplanks',1,1,true);
        [[-12],[ -6],[0],[6],[12]].forEach(function(tp){
          var tx=tp[0], tz=-24.2;
          bxRaw(Y2.g,new THREE.BoxGeometry(0.09,1.55,0.09),postMat,tx-0.55,0.78,tz);
          bxRaw(Y2.g,new THREE.BoxGeometry(0.09,1.55,0.09),postMat,tx+0.55,0.78,tz);
          bxRaw(Y2.g,new THREE.BoxGeometry(1.3,0.07,0.07),postMat,tx,1.42,tz);
          var board=bxRaw(Y2.g,new THREE.BoxGeometry(0.62,0.8,0.05),tgtBoardMat,tx,1.05,tz);
          bxRaw(Y2.g,new THREE.BoxGeometry(0.34,0.5,0.056),tgtPrintMat,tx,1.0,tz+0.001);
          bxRaw(Y2.g,new THREE.CylinderGeometry(0.09,0.09,0.056,10),tgtPrintMat,tx,1.33,tz+0.001).rotation.x=Math.PI/2;
          Y2.c.push({x:tx,z:tz,hw:0.55,hd:0.12,bot:0,top:1.5}); Y2.o.push(board);
        });
        // impact berm behind the targets — packed-earth mound, real dirt PBR
        var bermMat=new THREE.MeshStandardMaterial({color:0x8a7a5c,roughness:1});
        pbrInto(bermMat,'dirt',5,1.6);
        var berm=new THREE.Mesh(new THREE.SphereGeometry(1,20,12), bermMat);
        berm.scale.set(15,2.6,3.4); berm.position.set(0,-1.1,-28.4); berm.castShadow=true; berm.receiveShadow=true; Y2.g.add(berm);
        Y2.c.push({x:0,z:-28.2,hw:13.5,hd:2.6,bot:0,top:1.5}); Y2.o.push(berm);
        // tire stack + scattered spares — real scanned tyre prop replaces the torus stack
        Y2.c.push({x:-18.1,z:-16.6,hw:0.9,hd:0.9,bot:0,top:0.95});
        putProp(Y2,'old_tyre',-18.2,-16.8,{rx:Math.PI/2,y:0.08,ry:0.4});
        putProp(Y2,'old_tyre',-18.15,-16.75,{rx:Math.PI/2,y:0.24,ry:1.9});
        putProp(Y2,'old_tyre',-18.28,-16.7,{rx:Math.PI/2,y:0.4,ry:3.4});
        putProp(Y2,'old_tyre',-17.35,-16.1,{rx:1.15,y:0.28,ry:0.9});
        putProp(Y2,'old_tyre',10.5,-22.6,{rx:Math.PI/2,y:0.08,ry:2.2});
        // fuel drums near the truck — shootable like any COD barrel
        exBarrel(Y2,-21.4,-16.3); exBarrel(Y2,-20.2,-15.4);
        // static barrel cluster + stove by the west wall (dressing only — the exBarrels stay the shootable ones)
        putProp(Y2,'Barrel_01',-25.9,-9.6,{ry:0.7,c:[0.3,0.3,0.9],o:true});
        putProp(Y2,'barrel_03',-25.2,-10.3,{ry:2.1,c:[0.32,0.32,0.95],o:true});
        putProp(Y2,'Barrel_02',-25.6,-8.7,{ry:4.0,c:[0.25,0.25,0.9],o:true});
        putProp(Y2,'barrel_stove',18.9,-24.4,{ry:-0.6,c:[0.3,0.3,0.88],o:true});
        // jersey barriers splitting the firing lanes — proper range cover
        putProp(Y2,'concrete_road_barrier_02',-3.4,-7.5,{ry:0.04,c:[0.8,0.23,1.1],o:true});
        putProp(Y2,'concrete_road_barrier_02',3.4,-7.5,{ry:-0.05,c:[0.8,0.23,1.1],o:true});
        putProp(Y2,'concrete_road_barrier_02',-13.5,-4,{ry:1.62,c:[0.23,0.8,1.1],o:true});
        putProp(Y2,'concrete_road_barrier_02',13.5,-4,{ry:1.55,c:[0.23,0.8,1.1],o:true});
        // tarped vehicle parked by the west wall
        putProp(Y2,'covered_car',-24.3,-3.5,{ry:0.08,c:[0.95,2.2,1.7],o:true});
        // range lamps flanking the firing line
        putProp(Y2,'street_lamp_01',-13.2,1.5,{ry:Math.PI,c:[0.2,0.2,3.8],o:true});
        putProp(Y2,'street_lamp_01',13.2,1.5,{ry:Math.PI,c:[0.2,0.2,3.8],o:true});
        // logistics clutter near the watch platform: pallet, crates, boxes, cart, hand truck
        bxRaw(Y2.g,new THREE.BoxGeometry(1.7,0.12,1.5),postMat,19.3,0.06,-13.2);
        putProp(Y2,'plastic_crate_02',19.0,-13.4,{ry:0.2,y:0.12,c:[0.26,0.21,0.4,0.12]});
        putProp(Y2,'industrial_pastic_container',19.75,-13.0,{ry:1.8,y:0.12,c:[0.24,0.32,0.58,0.12]});
        putProp(Y2,'plastic_crate_03',19.1,-12.7,{ry:0.35,y:0.37});
        putProp(Y2,'ammo_box',19.0,-13.4,{ry:0.9,y:0.5});
        putProp(Y2,'cardboard_box_01',20.6,-13.6,{ry:0.5,c:[0.27,0.2,0.36]});
        putProp(Y2,'metal_toolbox',20.6,-13.6,{ry:1.2,y:0.36});
        putProp(Y2,'CheeseBox_01',19.75,-13.0,{ry:0.3,y:0.72});
        putProp(Y2,'industrial_storage_cart',21.9,-12.4,{ry:-1.2,c:[0.82,0.56,1.4],o:true});
        putProp(Y2,'hand_truck',18.0,-11.7,{ry:2.4,c:[0.3,0.36,1.4],o:true});
        // fallen logs + stumps dressing the berm line — scanned wood beats primitives
        putProp(Y2,'dead_tree_trunk_02',8.5,-26.6,{ry:0.28,c:[2.05,0.55,1.0],o:true});
        putProp(Y2,'dead_quiver_trunk',-14.2,-26.2,{ry:0.8,c:[0.16,0.16,1.9]});
        putProp(Y2,'tree_stump_01',-21.5,-24.5,{ry:1.4,c:[0.75,0.8,0.55],o:true});
        // chain-link fence section + pipe run against the east wall
        putProp(Y2,'modular_chainlink_fence',27.2,-6.5,{ry:Math.PI/2,pick:['modular_chainlink_fence','modular_chainlink_post','modular_chainlink_post_middle','modular_chainlink_fence_end_01','modular_chainlink_fence_end_02'],c:[0.4,2.0,3.3],o:true});
        putProp(Y2,'modular_pipes',27.6,-14.5,{ry:-Math.PI/2,pick:['pipe_200cm_metal','pipe_100cm_metal','pipe_turn_long_metal','pipe_junction_t_metal','pipe_support_metal','pipe_support_long_metal'],c:[0.4,1.1,1.6],o:true});
        // construction corner by the fence — cones + work barrier
        putVeg(Y2,'cons_barrier',25.8,2.4,{sc:9,ry:0.12,c:[0.45,0.95,1.0],o:true,bldg:1});
        putVeg(Y2,'cons_cone',24.6,4.1,{sc:8,ry:0.4,bldg:1});
        putVeg(Y2,'cons_cone',25.5,5.0,{sc:8,ry:2.1,bldg:1});
        putVeg(Y2,'cons_cone',26.3,4.5,{sc:8,ry:4.4,bldg:1});
        putVeg(Y2,'light_sq',-27.5,24.5,{sc:8,ry:0.6,c:[0.4,0.4,4.8],o:true,bldg:1});
        // drainage pipe along the east perimeter wall
        pipe(Y2, 28.9,26, 28.9,8, 0.5, darkMat);
        // merge
        Y2.g.visible=true; YE.group.add(Y2.g); YE.colliders=YE.colliders.concat(Y2.c); YE.obstacles=YE.obstacles.concat(Y2.o); YE.floors=(YE.floors||[]).concat(Y2.f);
        // ---- rebuild pass: a two-story killhouse at the SW corner — the range's opposing power
        //   position to the watch platform, plus a wrecked APC hull as a permanent range target ----
        var Y3=L();
        storyBldg(Y3,-20,18,7,6,2,std(0x8f9488,0.9,0.05),std(0x5b5f63,0.75,0.2),{e:[[3.2,2.0]],n:[[2.6,1.4,1.1]]},{stair:['s'],flH:3.2});
        vehProp(Y3,'truck_1',-26,8,{ry:1.5,len:6.5});           // range support truck
        putProp(Y3,'old_military_crate',-23.5,13.5,{ry:0.5,auto:1});
        putProp(Y3,'wooden_military_crate',-22.4,14.6,{ry:1.8,auto:1});
        putProp(Y3,'medical_box',-24.8,15.2,{ry:2.6,auto:1});
        putProp(Y3,'portable_generator',-25.5,11.4,{ry:-0.4,auto:1});
        sign(Y3,'KILLHOUSE',-20,4.5,14.9,3.8,Math.PI,'#22301e','#cfe8b0');
        wreck(Y3,-10,23,0.8,0x4a5240,'bus');  // torched carrier hulk mid-south lane
        putProp(Y3,'concrete_road_barrier_02',-15,16,{ry:0.6,c:[0.8,0.23,1.1],o:true});
        exBarrel(Y3,-24.5,14);
        Y3.g.visible=true; YE.group.add(Y3.g); YE.colliders=YE.colliders.concat(Y3.c); YE.obstacles=YE.obstacles.concat(Y3.o); YE.floors=YE.floors.concat(Y3.f);

        // ---- DOCKS: warehouse (left lane), container yard (centre), crane pier (right) ----
        var D=L(), metal=std(0x5d6b75,0.6,0.35), conc=std(0x8b8f92), roofD=std(0x3b4248,0.7,0.3);
        building(D,-20,0,10,18,4.6,metal,roofD,{e:[[5,2.4],[13,2.4]],n:[[5,2.6]],s:[[5,2.6]]});
        bx(D,1.8,1.8,1.8,crateMat,-22.5,-5); bx(D,1.8,1.8,1.8,crateMat,-17.6,4.6); bx(D,0.8,2.2,4,darkMat,-21,1.5);
        cont(D,-6,-10,true,0,1); cont(D,6,10,true,3); cont(D,0,-17,false,2); cont(D,0,14,false,1);
        bx(D,1.6,1.6,1.6,crateMat,-3.2,5.4); bx(D,1.6,1.6,1.6,crateMat,3.2,-5.4); bx(D,1.6,1.6,1.6,crateMat,3.2,-5.4,1.6,false);
        bx(D,2.6,1.05,0.5,conc,8.5,-2); bx(D,2.6,1.05,0.5,conc,-8.5,2); bx(D,0.5,1.1,3.2,conc,13.5,0);
        [[17,-3],[17,3],[25,-3],[25,3]].forEach(function(k){ bx(D,0.8,11,0.8,new THREE.MeshStandardMaterial({color:0xd8a12a,roughness:0.6,metalness:0.4}),k[0],k[1]); });
        bx(D,9.4,0.8,0.8,darkMat,21,-3,11,false); bx(D,9.4,0.8,0.8,darkMat,21,3,11,false); var hang=bx(D,6,2.6,2.4,contMat(1),21,0,6.5,false), cable=bx(D,0.05,3.2,0.05,darkMat,21,0,9.1,false);
        MAPANIM.push({map:'docks',fn:function(dt,t){ var z=Math.sin(t*0.25)*2.2; hang.position.z=z; cable.position.z=z; hang.rotation.y=Math.sin(t*0.5)*0.08; hang.rotation.x=Math.sin(t*0.9)*0.02; }});
        cont(D,21,10.5,false,0,2); cont(D,22,-10,false,3);
        bx(D,2.2,2.2,2.2,crateMat,20,-17.5,0); bx(D,1.4,1.4,1.4,crateMat,23,-20);
        [[27,-20],[27,-8],[27,6],[27,18]].forEach(function(k){ cyl(D,0.3,0.8,darkMat,k[0],k[1]); });
        bx(D,2.4,1.0,1.2,conc,-10,-20); bx(D,2.4,1.0,1.2,conc,10,20);
        exBarrel(D,-12,-23); exBarrel(D,12,-19); lampPost(D,-9,-25,4.2,0,'docks'); lampPost(D,9,25,4.2,1.7,'docks');
        // ---- harbor edge: the east side opens onto water — quay lip, ship, gantry skyline ----
        bx(D,0.6,1.05,62,conc,30.6,0);          // low quay wall — chest-high cover, keeps units inside
        [[30.6,-24],[30.6,-12],[30.6,12],[30.6,24]].forEach(function(k3){ cyl(D,0.26,1.0,new THREE.MeshStandardMaterial({color:0x4c3a24,roughness:0.9}),k3[0],k3[1]); }); // timber bollards
        var water=new THREE.Mesh(new THREE.PlaneGeometry(60,120), new THREE.MeshStandardMaterial({color:0x16455e,roughness:0.12,metalness:0.85,transparent:true,opacity:0.94}));
        water.rotation.x=-Math.PI/2; water.position.set(62,0.14,0); D.g.add(water);
        MAPANIM.push({map:'docks',fn:function(dt,t){ water.position.y=0.14+Math.sin(t*0.55)*0.04; }});
        bx(D,7,8,30,new THREE.MeshStandardMaterial({color:0x33424e,roughness:0.7,metalness:0.5}),44,0,0,false);   // moored ship hull
        bx(D,7.4,0.5,30.6,new THREE.MeshStandardMaterial({color:0x8a3a2e,roughness:0.6}),44,0,8,false);          // red waterline stripe
        bx(D,4,3,6,contMat(2),44,-6,8,false); bx(D,4,3,6,contMat(0),44,5,8,false);                              // deck containers
        bx(D,24,0.7,110,conc,75,0,-0.2,false);                                                                  // far quay strip
        [[78,-32],[74,20]].forEach(function(k2){ var cm2=new THREE.MeshStandardMaterial({color:0x44525c,roughness:0.8}); bx(D,1,24,1,cm2,k2[0],k2[1],0,false); bx(D,1,24,1,cm2,k2[0],k2[1]+14,0,false); bx(D,1.2,1.2,16,cm2,k2[0],k2[1]+7,23,false); }); // horizon gantry cranes
        // corrugated warehouse walls on the three closed sides — the quay stays open
        var wh=mapWallMat('cont');
        wall(D,-30,-30,30,-30,5,1.6,wh); wall(D,-30,30,30,30,5,1.6,wh); wall(D,-30,-30,-30,30,5,1.6,wh);
        // roof access: metal stairs up the warehouse's east face → walkable roof
        stairs(D,-14.2,-7.5,0,1,6.5,1.3,4.85,metal); roofFloor(D,-20,0,10,18,4.88);
        // scanned props: drum cluster + tyres by the crane base, cargo clutter on the pier
        putProp(D,'Barrel_01',18.4,5.9,{ry:0.4,c:[0.3,0.3,0.9],o:true});
        putProp(D,'barrel_03',19.1,6.5,{ry:2.6,c:[0.32,0.32,0.95],o:true});
        putProp(D,'old_tyre',17.5,5.5,{rx:Math.PI/2,y:0.08,ry:1.2});
        putProp(D,'old_tyre',17.6,5.6,{rx:Math.PI/2,y:0.24,ry:2.8});
        putProp(D,'old_tyre',-12.5,21.5,{rx:1.15,y:0.28,ry:0.6});
        putProp(D,'industrial_storage_cart',-24.6,8.5,{ry:0.9,c:[0.82,0.56,1.4],o:true});
        putProp(D,'hand_truck',-23.8,7.6,{ry:2.1,c:[0.3,0.36,1.4],o:true});
        putProp(D,'plastic_crate_02',-25.2,6.8,{ry:0.4,c:[0.26,0.21,0.27]});
        putProp(D,'cardboard_box_01',-25.4,7.6,{ry:1.9,c:[0.27,0.2,0.36]});
        putProp(D,'concrete_road_barrier_02',-6,-14.5,{ry:0.03,c:[0.8,0.23,1.1],o:true});
        putProp(D,'concrete_road_barrier_02',6,15.5,{ry:-0.04,c:[0.8,0.23,1.1],o:true});
        // ---- COD lane pass: the open quay gets a container yard — staggered rows cut it into
        //   west / centre / east lanes; crates, carts and barriers are the mid-fight cover ----
        cont(D,-6,-7,false,0,2); cont(D,4,-3,true,1); cont(D,-12,6,false,2); cont(D,8,10,false,3);
        cont(D,-17,-13,false,1); cont(D,15,-13,true,0);
        bx(D,2.2,1.4,2.2,crateMat,-2,12); bx(D,1.4,1.1,1.4,crateMat,2,-8); bx(D,1.8,1.3,1.8,crateMat,-8,0);
        putProp(D,'industrial_storage_cart',-1,6,{ry:0.4,c:[0.82,0.56,1.4],o:true});
        putProp(D,'concrete_road_barrier_02',-16,2,{ry:0.05,c:[0.8,0.23,1.1],o:true});
        putProp(D,'concrete_road_barrier_02',16,-6,{ry:-0.05,c:[0.8,0.23,1.1],o:true});
        putProp(D,'plastic_crate_02',10,-9,{ry:0.7,auto:1});
        exBarrel(D,-5,-12); exBarrel(D,10,4);
        // ---- rebuild pass: two-story harbormaster office on the south quay (enterable, stair up the west
        //   face to a windowed ops floor), dock trucks wrecked on the apron, quay signage ----
        storyBldg(D,-8,23,7,6,2,conc,roofD,{n:[[3.4,2.2]],e:[[2.2,1.3,1.1]]},{stair:['w'],flH:3.3});
        sign(D,'HARBOR OFFICE',-8,4.6,19.85,4.6,Math.PI,'#1c2e3a','#ffd28a');
        wreck(D,-16,-21,0.12,0x3a4a52,'sedan'); wreck(D,23.5,-15,1.5,0x5a3a2a,'sedan');
        vehProp(D,'car_3',-8,-17.5,{ry:1.58,len:8.5});          // port lorry on the quay
        vehProp(D,'truck_0',16,20.5,{ry:-1.6,len:6.5});
        vehProp(D,'car_1',27.5,6.5,{ry:0.1,len:4.2});
        putProp(D,'plastic_container',20.5,-11.5,{ry:0.7,auto:1});
        putProp(D,'plastic_crate_01',-19.5,-8.8,{ry:1.3,auto:1});
        putProp(D,'portable_searchlight',-4.5,22.5,{ry:0.9,auto:1}); // dockside floodlight
        putProp(D,'power_box_01',-25.5,-14,{ry:Math.PI/2,auto:1});
        putProp(D,'utility_box_02',-24.6,-12.6,{ry:Math.PI/2,auto:1});
        putProp(D,'hand_truck',-11.5,19.5,{ry:2.0,c:[0.3,0.36,1.4],o:true});
        putProp(D,'industrial_storage_cart',-4.5,19.8,{ry:-0.7,c:[0.82,0.56,1.4],o:true});
        lampPost(D,-14,21,4.2,2.4,'docks'); pole(D,14,-24); pole(D,-22,26);
        // port skyline past the walls — the harbor keeps going on three sides
        [['bld_k',-46,-14,12,1.0],['bld_l',-48,16,11,1.8],['bld_m',-46,38,10,0.7],
         ['bld_o',-40,-42,12,0.5],['bld_q',-14,-47,11,1.2],['bld_r',16,-48,10,2.2],
         ['bld_s',-42,44,10,0.4]].forEach(function(t){
          putVeg(D,t[0],t[1],t[2],{sc:t[3],ry:t[4],bldg:1}); });
        mapExtras.docks={group:D.g,colliders:D.c,obstacles:D.o,floors:D.f};

        // ---- FROST structural pass: a bare snowfield doesn't play. Mid ops hut anchors the centre
        //   lane, comms shed anchors east, container stack west — three lanes, real interiors ----
        (function(){ var FM={g:mapExtras.frost.group,c:mapExtras.frost.colliders,o:mapExtras.frost.obstacles,f:[]};
          var concF=std(0x8f99a4,0.85,0.05), darkF=std(0x46525c,0.7,0.3);
          building(FM,0,7,7,6,3.2,concF,darkF,{n:[[3,2.4]],s:[[3,2.4]],e:[[2,1.4,1.1]]}); furnish(FM,0,7,7,6,std(0x7e8894));
          building(FM,19,-11,6,5,3.0,concF,darkF,{s:[[2.6,2.2]],w:[[2,1.3,1.1]]}); furnish(FM,19,-11,6,5,std(0x8a949e));
          cont(FM,-15,-4,true,0); cont(FM,-12,8,false,1,2); cont(FM,15,15,false,3);
          putVeg(FM,'rock_med',-19,-11,{sc:0.85,ry:0.7,auto:1});
          putVeg(FM,'rock_med_b',21,23,{sc:0.9,ry:2.1,auto:1});
          putVeg(FM,'pine_a',-19,-16,{sc:0.9,ry:0.3,c:[0.45,0.45,3.4],o:true});
          putVeg(FM,'pine_b',19,-22,{sc:1.0,ry:1.9,c:[0.45,0.45,3.6],o:true});
          putVeg(FM,'dead_b',-2,-19,{sc:0.85,ry:0.6,c:[0.4,0.4,2.6],o:true});
          putProp(FM,'plastic_crate_02',4.6,4.7,{ry:0.6,auto:1});
          putProp(FM,'plastic_crate_03',5.1,4.1,{ry:2.0,auto:1});
          putProp(FM,'Barrel_01',-4.4,4.8,{ry:1.1,auto:1});
          putProp(FM,'industrial_storage_cart',-15.5,-9.5,{ry:0.3,auto:1});
          lampPost(FM,10,14,4.0,0.4,'frost');
        })();

        // ---- DUST DEPOT: alley houses (left), market street (centre), walled compound (right) ----
        var U=L(), adobe=std(0xc9a87a), adobe2=std(0xb38d60), roofU=std(0x8f6e4a), wood=new THREE.MeshStandardMaterial({color:0x6b4a2e,roughness:0.9});
        building(U,-26,-20,6,6,3.6,adobe,roofU,{e:[[3,2.2]],s:[[2,1.3,1.1]]});
        building(U,-26,-7,6,7,4.2,adobe2,roofU,{e:[[3.5,2.2]],s:[[3,2.2]],n:[[2,1.3,1.1]]});
        building(U,-26,6,6,7,3.6,adobe,roofU,{e:[[3.5,2.2]],n:[[3,2.2]],s:[[2,1.3,1.1]]});
        building(U,-26,19,6,6,4.4,adobe2,roofU,{e:[[3,2.2]],n:[[2,1.3,1.1]]});
        building(U,-15,-7,5,5,3.2,adobe2,roofU,{w:[[2.5,2]],e:[[2.5,2]],s:[[1.5,1.3,1.1]]});
        building(U,-15,7,5,5,3.8,adobe,roofU,{w:[[2.5,2]],e:[[2.5,2]],n:[[1.5,1.3,1.1]]});
        var cloth=[0xa83a2a,0x2f6f8f,0xc9a227,0x6d8a3a];
        [[-6,9],[6,-9],[-6,-12],[6,12]].forEach(function(st,i){ bx(U,2.4,0.9,1.0,wood,st[0],st[1]);
          [[-1.1,-0.6],[1.1,-0.6],[-1.1,0.6],[1.1,0.6]].forEach(function(q){ bx(U,0.08,2.2,0.08,wood,st[0]+q[0],st[1]+q[1],0,false); });
          var cv2=bx(U,2.8,0.06,1.8,new THREE.MeshStandardMaterial({color:cloth[i],roughness:1,side:THREE.DoubleSide}),st[0],st[1],2.2,false); MAPANIM.push({map:'dust',fn:function(dt,t){ cv2.rotation.x=Math.sin(t*3.1+i)*0.06; cv2.rotation.z=Math.sin(t*2.3+i*2)*0.04; cv2.position.y=2.23+Math.sin(t*4+i)*0.02; }}); });
        cyl(U,1.2,0.9,adobe2,0,-19); bx(U,2.0,1.1,1.2,wood,4.2,4.4); bx(U,1.2,1.2,1.2,crateMat,-4.4,-4.6);
        wall(U,13,-9,13,9,2.6,0.5,adobe,[[9,2.6]]); wall(U,27,-9,27,9,2.6,0.5,adobe,[]);
        wall(U,13,-9,27,-9,2.6,0.5,adobe,[[7,2.6]]); wall(U,13,9,27,9,2.6,0.5,adobe,[[7,2.6]]);
        building(U,22.5,-3.5,5,4,3.4,adobe2,roofU,{w:[[2,2]]});
        palm(U,17,4); palm(U,24.5,5); palm(U,10,21); palm(U,-9,-23);
        exBarrel(U,16,-5.5); exBarrel(U,17.2,-6.4);
        bx(U,2.6,1.05,0.5,adobe2,0,-9.5); bx(U,0.5,1.05,2.6,adobe2,9,5);
        // ---- sandstone spires inside + mesa skyline outside — a desert, not a warehouse ----
        var rockU=new THREE.MeshStandardMaterial({color:0xa8825c,roughness:1});
        [[-8,-15,2.4,7.5],[10,17,1.9,5.5],[19,-17,2.1,6.5]].forEach(function(sp){ var spm=new THREE.Mesh(new THREE.ConeGeometry(sp[2],sp[3],6), rockU); spm.position.set(sp[0],sp[3]/2-0.15,sp[1]); spm.rotation.y=Math.random()*3; spm.castShadow=true; U.g.add(spm); U.c.push({x:sp[0],z:sp[1],hw:sp[2]*0.6,hd:sp[2]*0.6}); U.o.push(spm); });
        var mesaMat=new THREE.MeshStandardMaterial({color:0xb28c5a,roughness:1});
        for(var mi2=0;mi2<4;mi2++){ var me=new THREE.Mesh(new THREE.CylinderGeometry(12+mi2*4,18+mi2*4,6+mi2*2.5,9), mesaMat); var ma2=mi2*1.6+0.8; me.position.set(Math.cos(ma2)*82,1.5,Math.sin(ma2)*82); U.g.add(me); }
        // ---- village edge: irregular adobe walls, a collapsed section, rock outcrops eating the corners, dunes outside ----
        var rockD=new THREE.MeshStandardMaterial({color:0x8a6b4a,roughness:1});
        wall(U,-28,-26,28,-26,3.3,0.6,adobe); wall(U,-28,-26,-28,26,3.6,0.6,adobe); wall(U,28,-26,28,26,2.9,0.6,adobe2);
        wall(U,-28,26,-12,26,2.9,0.6,adobe2); wall(U,3,26,28,26,3.0,0.6,adobe2);
        bx(U,5,0.8,0.8,adobe2,-5.5,26); // collapsed stub — low cover in the breach
        for(var rb=0;rb<8;rb++){ var rbk=new THREE.Mesh(new THREE.DodecahedronGeometry(0.4+Math.random()*0.7,0), rockD); rbk.position.set(-9+rb*1.6,0.35,25.8+Math.random()*1.2); U.g.add(rbk); }
        [[-31,-29,4,9],[30,29,3.4,7.5],[-31,28,3,6],[29,-30,3.6,8]].forEach(function(rp){ var rk=new THREE.Mesh(new THREE.ConeGeometry(rp[2],rp[3],7), rockD); rk.position.set(rp[0],rp[3]/2-0.5,rp[1]); rk.rotation.y=Math.random()*3; rk.castShadow=true; U.g.add(rk); U.o.push(rk); });
        var duneM=new THREE.MeshStandardMaterial({color:0xc7a676,roughness:1});
        for(var dn=0;dn<8;dn++){ var du=new THREE.Mesh(new THREE.SphereGeometry(14+Math.random()*8,12,8), duneM); var da=dn*0.8+0.3; du.scale.y=0.16; du.position.set(Math.cos(da)*52,0,Math.sin(da)*52); U.g.add(du); }
        // ---- Dustfall detail pass: furnished interiors, rooftop life, abandoned vehicles, courtyard well ----
        furnish(U,-26,-20,6,6,std(0x9a8560)); furnish(U,-26,6,6,7,std(0x8d7a58)); furnish(U,22.5,-3.5,5,4,std(0x93805e));
        satDish(U,-24.6,-18.6,3.88); satDish(U,-27.4,7.5,3.88); satDish(U,23.8,-2.2,3.68);
        cyl(U,0.8,1.2,adobe2,-27,-21,3.88,false); cyl(U,0.7,1.1,adobe,21.4,-4.6,3.68,false); // rooftop water tanks
        [[-26,-20,3.6],[-26,-7,4.2],[-26,6,3.6],[-26,19,4.4]].forEach(function(p){ // rooftop parapet terraces — solid rails at roof height, ghost at ground level
          bx(U,6.6,0.62,0.25,adobe2,p[0],p[1]-3.2,p[2]+0.28); bx(U,6.6,0.62,0.25,adobe2,p[0],p[1]+3.2,p[2]+0.28);
          bx(U,0.25,0.62,6.6,adobe2,p[0]-3.2,p[1],p[2]+0.28); bx(U,0.25,0.62,6.6,adobe2,p[0]+3.2,p[1],p[2]+0.28); });
        vehicle(U,9,-16,0.35,0x6a5a3a); vehicle(U,-9,17,-1.2,0x4a5a62); var wreckU=vehicle(U,18,15,2.6,0x74584a); wreckU.rotation.z=0.16; // abandoned + one listing wreck
        cyl(U,0.9,0.8,adobe,1,-21); bx(U,0.18,2.0,0.18,wood,0.3,-21); bx(U,0.18,2.0,0.18,wood,1.7,-21); bx(U,2.0,0.16,1.2,roofU,1,-21,2.0,false); // courtyard well
        // roof access: adobe stairs rising west onto the middle alley house + the compound building
        stairs(U,-21.5,6,-1,0,5.0,1.3,3.85,adobe); roofFloor(U,-26,6,6,7,3.88);
        stairs(U,25.4,-3.5,1,0,4.6,1.2,3.65,adobe2); roofFloor(U,22.5,-3.5,5,4,3.68);
        // dead snags on the outskirts — stylized GLB trees suit the desert
        putVeg(U,'dead_a',-26.5,-24,{sc:0.55,ry:0.8,c:[0.4,0.4,2.6],o:true});
        putVeg(U,'dead_b',26.5,24,{sc:0.62,ry:2.9,c:[0.4,0.4,2.6],o:true});
        putVeg(U,'dead_c',-26.8,18.5,{sc:0.5,ry:4.7,c:[0.4,0.4,2.6],o:true});
        // ---- COD lane pass: rubble barricades mid-market so the street run isn't a straight firing lane ----
        bx(U,3.4,1.05,0.8,adobe2,-2,-1); bx(U,2.8,1.05,0.8,adobe2,3,8); bx(U,0.8,1.05,3.2,adobe2,-7,3);
        bx(U,1.6,1.2,1.6,crateMat,7,-3); exBarrel(U,-3,12);
        // ---- market street rebuild: real shopfronts with awnings + signs along the north wall,
        //   a two-story café (enterable, outside stair) as the east power position, wrecked cars ----
        shopfront(U,-14,-22.6,6,4.4,adobe,'s','BAKERY',{awC:'6d8a3a',signBg:'#5a4218',signFg:'#ffe8b0'});
        shopfront(U,-5.2,-22.6,5,4.4,adobe2,'s','SPICES',{awC:'c9a227',signBg:'#6a3a1a',signFg:'#ffd28a'});
        shopfront(U,4.2,-22.9,6.4,4.4,adobe,'s','AUTO REPAIR',{awC:'2f6f8f',signBg:'#22384a',signFg:'#cfe8ff'});
        storyBldg(U,18,-15,7,6,2,adobe2,roofU,{s:[[3.4,1.7]],w:[[3.0,1.5]],e:[[2.4,1.3,1.1]]},{stair:['e'],dish:true});
        wreck(U,9.5,-17.5,-0.5,0x4a5a62,'sedan'); wreck(U,-14,21.5,2.2,0x6a5a3a,'sedan');
        vehProp(U,'car_5',-2.5,18.6,{ry:0.35,len:5.6});         // market van on the souk street
        vehProp(U,'car_1',-18,-13.5,{ry:2.9,len:4.2});
        putProp(U,'CoffeeCart_01',4.8,16.4,{ry:-0.5,auto:1});   // the chai cart that anchors the souk
        putProp(U,'metal_tool_chest',-16.5,15.8,{ry:0.4,auto:1});// AUTO REPAIR clutter
        putProp(U,'rusted_wheel_rim_01',-15.8,16.6,{ry:2.2,auto:1});
        putProp(U,'tool_cart',-17.8,14.6,{ry:1.2,auto:1});
        putProp(U,'compost_bags',-6.5,20.5,{ry:0.8,auto:1});    // grain sacks by the stalls
        putProp(U,'utility_box_01',14.8,19.5,{ry:Math.PI,auto:1});
        bx(U,2.2,0.85,1.1,wood,11,-20.5); bx(U,0.09,1.9,0.09,wood,10,-21,0,false); bx(U,0.09,1.9,0.09,wood,12,-20,0,false);
        bx(U,2.6,0.06,1.6,new THREE.MeshStandardMaterial({color:0x6d8a3a,roughness:1,side:THREE.DoubleSide}),11,-20.5,1.9,false); // market canopy
        pole(U,-18,-19.8); pole(U,13.8,-22.2); lampPost(U,-9,-19.6,3.8,0.6,'dust');
        mapExtras.dust={group:U.g,colliders:U.c,obstacles:U.o,floors:U.f};

        // ---- SHIPMENT: a cargo ship at sea — steel deck, bulwark rails, stern castle, ocean on every side ----
        var S=L();
        var steel=new THREE.MeshStandardMaterial({color:0x39434c,roughness:.55,metalness:.5,bumpMap:metalBump(),bumpScale:0.1});
        var hullM=new THREE.MeshStandardMaterial({color:0x232c33,roughness:.7,metalness:.45});
        var sup=new THREE.MeshStandardMaterial({color:0xdadde0,roughness:.6,bumpMap:concreteBump(),bumpScale:.2});
        // own deck — the shared ground is hidden on this map
        var deck=new THREE.Mesh(new THREE.PlaneGeometry(56,46), new THREE.MeshStandardMaterial({map:mapGroundTex('shipment'),roughness:.8,metalness:.12}));
        deck.rotation.x=-Math.PI/2; deck.receiveShadow=true; deck.position.y=0.02; S.g.add(deck);
        // stern castle — bridge block, funnel, mast with a spinning radar bar
        bx(S,44,9,5,sup,0,-22);
        bx(S,16,4.5,4,sup,0,-22,9,false);
        bx(S,10,2.4,4.4,steel,0,-22.5,13.5,false);
        for(var bw=-12;bw<=12;bw+=3){ var win=new THREE.Mesh(new THREE.PlaneGeometry(2,1.1), new THREE.MeshBasicMaterial({color:0x2c4a5e})); win.position.set(bw,11,-19.9); S.g.add(win); }
        cyl(S,0.12,6,darkMat,-8,-22.5,9,false);
        var rad=bx(S,3,0.14,0.14,darkMat,-8,-22.5,14.6,false); MAPANIM.push({map:'shipment',fn:function(dt,t){ rad.rotation.y=t*0.9; }});
        // bulwark rails — the sea is visible over every edge (this is what makes it a ship)
        wall(S,-25,19.5,25,19.5,1.3,0.4,steel);
        wall(S,-25.5,-19.5,-25.5,19.5,1.3,0.4,steel); wall(S,25.5,-19.5,25.5,19.5,1.3,0.4,steel);
        // hull sides below the deck + angled bow plates
        bx(S,1.5,4,44,hullM,-26.2,-1,-2.3,false); bx(S,1.5,4,44,hullM,26.2,-1,-2.3,false);
        bx(S,52,4,1.5,hullM,0,-25.5,-2.3,false);
        var b1=bx(S,1.5,5,32,hullM,14,34,-2.4,false); b1.rotation.y=-0.5; var b2=bx(S,1.5,5,32,hullM,-14,34,-2.4,false); b2.rotation.y=0.5;
        // open sea
        var sea=new THREE.Mesh(new THREE.PlaneGeometry(260,260), new THREE.MeshStandardMaterial({color:0x123d52,roughness:.1,metalness:.8}));
        sea.rotation.x=-Math.PI/2; sea.position.set(0,-1.7,0); S.g.add(sea);
        MAPANIM.push({map:'shipment',fn:function(dt,t){ sea.position.y=-1.7+Math.sin(t*0.5)*0.12; }});
        // deck cargo — chaotic container lanes like COD Shipment
        cont(S,-15,-13,false,0,1); cont(S,0,-13,false,2); cont(S,15,-13,false,3,0);
        cont(S,-10,-5,true,1); cont(S,10,-5,true,3);
        cont(S,-15,3,false,3); cont(S,15,3,false,1); cont(S,0,4,true,0,2);
        cont(S,-8,12,false,2); cont(S,8,12,false,0,3);
        cont(S,-21,8,true,2); cont(S,21,8,true,1);
        bx(S,1.6,1.6,1.6,crateMat,5.6,5.6); bx(S,1.6,1.6,1.6,crateMat,-5.6,-5.6); bx(S,1.6,1.6,1.6,crateMat,-5.6,-5.6,1.6,false);
        bx(S,2.4,1.05,0.4,barrierMat,-5.5,6.5); bx(S,2.4,1.05,0.4,barrierMat,5.5,-6.5);
        exBarrel(S,-17,8); exBarrel(S,17,-8);
        [[-23,-12,0.7],[23,-12,2.4],[-23,15,4.0],[23,15,5.5]].forEach(function(q){ lampPost(S,q[0],q[1],4.6,q[2],'shipment'); }); // deck floodlights
        // ---- Iron Shipment detail pass: walk-in containers, forklift, wet deck, lifebuoys ----
        contOpen(S,-8,-1,false,1); contOpen(S,12,9,true,3);
        var flm=new THREE.MeshStandardMaterial({color:0xd8a12a,roughness:0.55,metalness:0.35}); // forklift — spec: loading equipment
        var flg=new THREE.Group(); flg.position.set(-19,0,-6); flg.rotation.y=0.7; S.g.add(flg);
        var flb=function(w,h,d,mat,px,py,pz){ var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(px,py,pz); m.castShadow=true; flg.add(m); return m; };
        flb(1.2,0.9,1.9,flm,0,0.75,0); flb(0.9,0.55,0.8,flm,0,1.35,0.45); flb(0.08,1.7,0.9,darkMat,0,1.35,-1.05); flb(0.7,0.12,1.3,darkMat,-0.28,0.4,-1.7); flb(0.7,0.12,1.3,darkMat,0.28,0.4,-1.7);
        [[-0.55,-0.65],[0.55,-0.65],[-0.55,0.65],[0.55,0.65]].forEach(function(wp){ var w2=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,0.24,12),darkMat); w2.rotation.z=Math.PI/2; w2.position.set(wp[0],0.3,wp[1]); flg.add(w2); });
        S.c.push({x:-19,z:-6,hw:1.0,hd:1.5,bot:0,top:2.0}); S.o.push(flg);
        [[-12,6,4,2.6],[7,-9,3.4,2.2],[18,0,2.8,2.0]].forEach(function(p){ var sh=new THREE.Mesh(new THREE.CircleGeometry(1,20),new THREE.MeshStandardMaterial({color:0x1a222a,roughness:0.05,metalness:0.9,transparent:true,opacity:0.55})); sh.rotation.x=-Math.PI/2; sh.position.set(p[0],0.045,p[1]); sh.scale.set(p[2],p[3],1); S.g.add(sh); }); // wet deck sheens — rain pools
        [[-25.2,-8],[25.2,6],[-10,19.3]].forEach(function(p){ var lb=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.1,8,20),new THREE.MeshStandardMaterial({color:0xe8642a,roughness:0.6})); lb.position.set(p[0],1.15,p[1]); lb.rotation.y=Math.abs(p[0])>20?Math.PI/2:0; S.g.add(lb); }); // lifebuoys on the bulwark
        // deck stairs onto the centre container — Shipment's high ground
        stairs(S,4.3,-13,-1,0,4.2,1.2,2.6,steel);
        mapExtras.shipment={group:S.g,colliders:S.c,obstacles:S.o,floors:S.f};

        // ---- FROST RIDGE: add cabins, bunker, fuel tanks and a radio mast to the snow props ----
        var F=mapExtras.frost, FM=M0(F.group,F.colliders,F.obstacles), logs=new THREE.MeshStandardMaterial({color:0x6a4a32,roughness:0.95}), snowRoof=new THREE.MeshStandardMaterial({color:0xeef3f6,roughness:1});
        building(FM,-21,-6,6,5,3.4,logs,snowRoof,{e:[[2.5,2]],n:[[3,2]]});
        building(FM,-24,10,6,5,3.4,logs,snowRoof,{e:[[2.5,2]]});
        bx(FM,5,1.3,2.4,std(0x8d969c),0,-7);
        cyl(FM,1.5,3,std(0xb9c2c8,0.5,0.5),23,3); cyl(FM,1.5,3,std(0xb9c2c8,0.5,0.5),23,10);
        cyl(FM,0.35,9,darkMat,-6,-24); exBarrel(FM,21,-8); exBarrel(FM,-12,-18); lampPost(FM,-12,21,4,0.4,'frost'); lampPost(FM,12,-22,4,2.2,'frost'); bx(FM,2.4,2.0,5.5,std(0x55634c,0.6,0.3),8,17); bx(FM,2.5,0.5,5.6,snowRoof,8,17,2.0,false);
        var pond=new THREE.Mesh(new THREE.CircleGeometry(6.5,28), new THREE.MeshStandardMaterial({color:0xa8d4e8,roughness:0.08,metalness:0.7}));
        pond.rotation.x=-Math.PI/2; pond.position.set(4,0.02,-14); FM.g.add(pond);           // frozen pond — walkable ice sheen
        // mountain range horizon — rock body + snow cap, varied peaks overlapping into a ridge
        var mRock=new THREE.MeshStandardMaterial({color:0x8d979e,roughness:1}), mSnow=new THREE.MeshStandardMaterial({color:0xe6edf3,roughness:0.95});
        var skirt=new THREE.Mesh(new THREE.CircleGeometry(140,40), new THREE.MeshStandardMaterial({color:0xdde6ec,roughness:1}));
        skirt.rotation.x=-Math.PI/2; skirt.position.y=-0.06; skirt.receiveShadow=true; FM.g.add(skirt); // endless tundra to the horizon
        for(var mi=0;mi<8;mi++){ var ma=mi*0.785+0.3, mrad=86+((mi*13)%17), mh=16+((mi*19)%22), mr=14+((mi*11)%12);
          var mm=new THREE.Mesh(new THREE.ConeGeometry(mr,mh,8), mRock); mm.position.set(Math.cos(ma)*mrad,mh*0.34,Math.sin(ma)*mrad); mm.rotation.y=Math.random()*3; FM.g.add(mm);
          var cap=new THREE.Mesh(new THREE.ConeGeometry(mr*0.62,mh*0.42,8), mSnow); cap.position.set(mm.position.x,mh*0.34+mh*0.29,mm.position.z); cap.rotation.y=mm.rotation.y; FM.g.add(cap); }
        [[-14,3],[6,-2],[20,14],[-4,-20]].forEach(function(b2){ var bk=new THREE.Mesh(new THREE.DodecahedronGeometry(1.4,0), new THREE.MeshStandardMaterial({color:0xd6dee4,roughness:0.95})); bk.position.set(b2[0],0.62,b2[1]); bk.scale.set(1.4,0.75,1.1); bk.rotation.y=Math.random()*3; bk.castShadow=true; FM.g.add(bk); FM.c.push({x:b2[0],z:b2[1],hw:1.4,hd:1.0,bot:0,top:1.2}); FM.o.push(bk); }); // snow boulders
        // ridge edge — snow-bank parapets, then the ground falls away to white slopes
        var bankM=new THREE.MeshStandardMaterial({color:0xe4ecf1,roughness:1});
        wall(FM,-24,-28,24,-28,1.5,1.2,bankM); wall(FM,-24,28,24,28,1.5,1.2,bankM);
        wall(FM,-24,-28,-24,28,1.5,1.2,bankM); wall(FM,24,-28,24,28,1.5,1.2,bankM);
        var slopeM=new THREE.MeshStandardMaterial({color:0xd8e2ea,roughness:1});
        [[-36,0],[36,0],[0,-40],[0,40]].forEach(function(s2){ var sl2=new THREE.Mesh(new THREE.SphereGeometry(20,14,10), slopeM); sl2.scale.set(1.7,0.5,2.4); sl2.position.set(s2[0],-6,s2[1]); FM.g.add(sl2); });
        // ---- Frozen Outpost detail pass: radar dish, lab console, icicles, furnished cabins ----
        var dish=new THREE.Mesh(new THREE.SphereGeometry(1.4,12,8,0,6.3,0,1.1),new THREE.MeshStandardMaterial({color:0xd8dee4,roughness:0.5,metalness:0.4,side:THREE.DoubleSide}));
        dish.position.set(-6,9.6,-24); dish.rotation.x=-0.9; dish.rotation.z=0.5; FM.g.add(dish);
        MAPANIM.push({map:'frost',fn:function(dt,t){ dish.rotation.y=Math.sin(t*0.4)*0.9; }});
        furnish(FM,-21,-6,6,5,std(0x7d868c)); furnish(FM,-24,10,6,5,std(0x79828a));
        var conM=new THREE.MeshStandardMaterial({color:0x2e3a42,roughness:0.5,metalness:0.5});
        bx(FM,2.4,1.0,0.7,conM,0,-10.5); bx(FM,0.5,0.7,1.6,conM,4.4,-8.5); // lab consoles
        var blink=new THREE.Mesh(new THREE.BoxGeometry(0.14,0.14,0.14),new THREE.MeshStandardMaterial({color:0x33ff66,emissive:0x22cc44,roughness:0.4}));
        blink.position.set(0.9,1.15,-10.5); FM.g.add(blink);
        MAPANIM.push({map:'frost',fn:function(dt,t){ blink.material.emissiveIntensity=0.5+Math.abs(Math.sin(t*3.5))*0.8; }});
        [[-21,-8.8],[-24,7.2]].forEach(function(p){ for(var ic=0;ic<5;ic++){ var icm=new THREE.Mesh(new THREE.ConeGeometry(0.05+Math.random()*0.05,0.4+Math.random()*0.5,5),new THREE.MeshStandardMaterial({color:0xcfe4f0,roughness:0.15,transparent:true,opacity:0.85})); icm.position.set(p[0]-2+ic*1.0,3.3,p[1]); icm.rotation.x=Math.PI; FM.g.add(icm); } }); // icicles under eaves
        bx(FM,0.24,0.24,6.5,darkMat,23,6.5,0.5,false); cyl(FM,0.15,0.5,darkMat,23,3.4,0,false); cyl(FM,0.15,0.5,darkMat,23,9.6,0,false); // fuel pipe run between tanks
        // watch platform + stairs — the outpost's overlook
        bx(FM,3.2,2.6,3.2,darkMat,14,-14);
        bx(FM,3.2,0.7,0.2,darkMat,14,-15.7,2.6); bx(FM,0.2,0.7,3.2,darkMat,12.3,-14,2.6);
        stairs(FM,14,-9.8,0,-1,4.4,1.2,2.6,std(0x9aa4ac));
        // pines around the outpost — stylized conifers read correctly in snow
        putVeg(FM,'pine_a',-27,-20.5,{sc:0.72,ry:0.5,c:[0.4,0.4,2.6],o:true});
        putVeg(FM,'pine_b',26.5,21.5,{sc:0.8,ry:2.4,c:[0.4,0.4,2.6],o:true});
        putVeg(FM,'pine_c',-26.5,25,{sc:0.65,ry:4.4,c:[0.4,0.4,2.6],o:true});
        putVeg(FM,'pine_a',27,-24.5,{sc:0.6,ry:5.5,c:[0.4,0.4,2.6],o:true});
        mapExtras.frost.floors=FM.f;

        // ---- TEST SITE (Nuketown-style): a full 1950s suburb block — two-story pastel houses on both
        //   curbs, a diner + gas pumps, back yards with garage sheds and fence lanes, wrecks on the drag ----
        var N=L(), trimW=std(0xf0ece0), woodN=std(0x6b4a2e), roofN=std(0x8a5a3a);
        function nukeHouse(cx,cz,mat){
          var sgn=cz<0?1:-1, doors={}; doors[sgn>0?'s':'n']=[[4,2.2]]; doors[sgn>0?'n':'s']=[[4,1.7]]; doors.e=[[3.5,1.4,1.1]];
          building(N,cx,cz,8,7,2.7,mat,roofN,doors);
          uwall(N,cx-4,cz+sgn*3.5,cx+4,cz+sgn*3.5,2.7,2.6,0.4,mat,[[2,1.6],[6,1.6]]); // street face — twin upstairs windows
          uwall(N,cx-4,cz-sgn*3.5,cx+4,cz-sgn*3.5,2.7,2.6,0.4,mat,[[4,1.6]]);
          uwall(N,cx-4,cz-3.3,cx-4,cz+3.3,2.7,2.6,0.4,mat,[[3.3,1.3]]);
          uwall(N,cx+4,cz-3.3,cx+4,cz+3.3,2.7,2.6,0.4,mat,[[3.3,1.3]]);
          bx(N,8.6,0.3,7.6,roofN,cx,cz,5.35,false); // roof cap
          bx(N,0.7,1.3,0.7,darkMat,cx-2.5,cz-sgn*1.8,5.6,false); // chimney
          bx(N,7.3,0.15,6.3,woodN,cx,cz,2.55,false); roofFloor(N,cx,cz,7.3,6.3,2.7); // upstairs floor — a real second story
          stairs(N,cx-2.6,cz+sgn*2.4,0,-sgn,4.1,1.1,2.7,woodN); // interior stair to the top floor
          furnish(N,cx,cz,8,7,std(0xb09a78));
        }
        // four lots on the drag — mirrored pairs, believable asymmetry via palette + set-back
        nukeHouse(-10,-8.5,std(0xd8c9a0)); nukeHouse(10,8.5,std(0x9fc4d8));
        nukeHouse(-24,-9,std(0xa8c8a0)); nukeHouse(24,9,std(0xd8a898));
        // the school bus — mid-lane wall + a burnt sedan wreck pressing it from the west
        bx(N,2.4,2.6,7.2,std(0xc9b23a),0,0); bx(N,2.5,0.8,7.3,std(0xf0ece0),0,0,1.7,false);
        wreck(N,-7.2,0.9,0.35,0x8a3a2a,'sedan'); wreck(N,17,-1.1,-0.2,0x3a5a6a,'sedan');
        // parked suburb traffic — real GLB vehicles alongside the burnt hulks
        vehProp(N,'car_1',-11.5,4.4,{ry:1.62,len:4.2});
        vehProp(N,'car_4',9.6,7.2,{ry:-0.15,len:3.7});
        vehProp(N,'car_5',-24.5,12.5,{ry:1.55,len:5.6});
        putProp(N,'street_lamp_02',-15.5,-3.8,{ry:0,c:[0.2,0.2,3.8],o:true});
        putProp(N,'street_lamp_02',15.5,-3.8,{ry:Math.PI,c:[0.2,0.2,3.8],o:true});
        putProp(N,'planter_box_01',-8.8,11.5,{ry:0.05,auto:1});
        putProp(N,'planter_box_02',8.5,11.8,{ry:-0.1,auto:1});
        putProp(N,'painted_wooden_bench',-2.5,14.2,{ry:Math.PI,auto:1});
        putProp(N,'compost_bags',-19.5,-9.5,{ry:0.7,auto:1});   // sandbag line on the drag
        vehicle(N,-15,-0.8,0.18,0xa84a3a); vehicle(N,15,0.8,-0.22,0x4a7a9a); // pastel sedans flanking the bus
        // diner + gas pumps on the south-east corner lot — the block's landmark building
        shopfront(N,18.5,17.5,9,5,std(0xe8e0cc),'n','ROUTE 66 DINER',{awC:'a8402e',signBg:'#7a2a20',signFg:'#ffe8c0'});
        bx(N,0.5,1.1,0.4,std(0xb83a2a),15.6,13.2); bx(N,0.5,1.1,0.4,std(0xb83a2a),17.4,13.2); // gas pumps
        bx(N,2.6,0.15,1.2,std(0xd8d0c0),16.5,13.2,0,false); // pump island
        sign(N,'GAS',16.5,4.4,13.0,2.2,0,'#1a3a5a','#ffe8c0'); cyl(N,0.16,4.6,darkMat,16.5,13.0,0,false);
        // driveways: gravel aprons in the fence gaps + curbside mailboxes
        var gravN=std(0xb8a888);
        [[-10,-3.0],[-24,-3.0],[10,3.0],[24,3.0],[18.5,3.0]].forEach(function(p){ bx(N,3.2,0.06,6.5,gravN,p[0],p[1]+(p[1]<0?-0.6:0.6),0,false); });
        [[-5.8,-4.3],[5.8,4.3],[28.5,4.3]].forEach(function(p){ cyl(N,0.05,0.9,darkMat,p[0],p[1]); bx(N,0.5,0.3,0.3,std(0x3a6ab2),p[0],p[1],0.95,false); });
        // white picket fences — front-yard cover lines with driveway gaps, now the full block
        wall(N,-28.5,3.5,-5,3.5,1.0,0.15,trimW,[[7,2.4],[15.5,2.4]]); wall(N,5,3.5,28.5,3.5,1.0,0.15,trimW,[[7,2.4],[15.5,2.4]]);
        wall(N,-28.5,-3.5,-5,-3.5,1.0,0.15,trimW,[[7,2.4],[15.5,2.4]]); wall(N,5,-3.5,28.5,-3.5,1.0,0.15,trimW,[[7,2.4],[15.5,2.4]]);
        // back yards: garage sheds + fence lines create the alley lanes behind each house row
        building(N,-4,-18.5,5,3.4,2.6,std(0xc8b890),roofN,{s:[[2.5,1.9]]}); furnish(N,-4,-18.5,5,3.4,std(0xa89070));
        building(N,16,18.5,5,3.4,2.6,std(0xb8c8b0),roofN,{n:[[2.5,1.9]]}); furnish(N,16,18.5,5,3.4,std(0x98a890));
        wall(N,-28,-14.2,-17,-14.2,1.3,0.15,fenceMat()); wall(N,-12,-14.2,-3,-14.2,1.3,0.15,fenceMat());
        wall(N,3,14.2,12,14.2,1.3,0.15,fenceMat()); wall(N,17,14.2,28,14.2,1.3,0.15,fenceMat());
        wreck(N,-21,18.5,1.1,0x5a6a4a,'pickup'); // yard wreck in the north back lane
        function fenceMat(){ return std(0xd8ccb0); }
        // backyard crates + telephone poles along the street
        bx(N,1.5,1.5,1.5,crateMat,-10,-16); bx(N,1.2,1.2,1.2,crateMat,12,15.5); exBarrel(N,-17,10); exBarrel(N,17,-10);
        pole(N,-16,4.7); pole(N,-6,4.7); pole(N,6,-4.7); pole(N,16,-4.7); pole(N,-28,-4.7); pole(N,28,4.7);
        // water-tower landmark in the north-west yard
        [[-18.6,-15.6],[-16.6,-15.6],[-18.6,-13.6],[-16.6,-13.6]].forEach(function(p){ cyl(N,0.14,6.4,darkMat,p[0],p[1],0,false); });
        cyl(N,1.9,2.4,std(0x9a4a3a),-17.6,-14.6,6.4,false);
        // west corner: a burnt prairie school bus — second mid-map wall further down the drag
        wreck(N,-27.5,-0.5,1.62,0x9a8a3a,'bus');
        // perimeter privacy fence — the test site's closed edge + desert horizon (grown to the new block)
        var fenceM=std(0xd8ccb0);
        wall(N,-32.5,-28.5,32.5,-28.5,2.6,0.25,fenceM); wall(N,-32.5,28.5,32.5,28.5,2.6,0.25,fenceM);
        wall(N,-32.5,-28.5,-32.5,28.5,2.6,0.25,fenceM); wall(N,32.5,-28.5,32.5,28.5,2.6,0.25,fenceM);
        var rockN=new THREE.MeshStandardMaterial({color:0xb0805a,roughness:1});
        for(var mn=0;mn<6;mn++){ var me2=new THREE.Mesh(new THREE.CylinderGeometry(10+mn*3,15+mn*3,5+mn*2,9),rockN); var an=mn*1.1+0.5; me2.position.set(Math.cos(an)*72,2,Math.sin(an)*72); N.g.add(me2); }
        var duneN=new THREE.MeshStandardMaterial({color:0xd0b184,roughness:1});
        for(var dn2=0;dn2<9;dn2++){ var du2=new THREE.Mesh(new THREE.SphereGeometry(11+Math.random()*7,10,7),duneN); du2.scale.y=0.15; du2.position.set(Math.cos(dn2*0.7)*46,0,Math.sin(dn2*0.7)*46); N.g.add(du2); }
        // second suburb street on the horizon — the test town continues past the fence line
        [['bld_a',-47,-32,11,0.9],['bld_e',-49,8,10,1.4],['bld_n',-46,34,10,1.9],
         ['bld_t',47,-28,11,2.4],['bld_b',49,10,10,0.3],['bld_c',46,36,10,5.2],
         ['bld_i',-30,-48,10,1.1],['bld_p',24,-49,11,5.8]].forEach(function(t){
          putVeg(N,t[0],t[1],t[2],{sc:t[3],ry:t[4],bldg:1}); });
        for(var nr=-1;nr<=1;nr++) putVeg(N,'road_straight',nr*16,-45,{sc:12,ry:0,y:0.02,bldg:1});
        mapExtras.nuke={group:N.g,colliders:N.c,obstacles:N.o,floors:N.f};

        // ---- REFINERY (Rust-style): central derrick tower with climbable decks, pipe runs, tank farm ----
        var R=L(), rustM=std(0x8a5a30,0.7,0.35), pipeM=std(0x6a6f74,0.5,0.6), tankM=std(0x7a4a28,0.8,0.2), concR=std(0x8a8678);
        [[-2.4,-2.4],[2.4,-2.4],[-2.4,2.4],[2.4,2.4]].forEach(function(p){ cyl(R,0.2,7.8,pipeM,p[0],p[1]); }); // lattice legs
        bx(R,0.3,7.8,0.3,pipeM,0,-2.4,0,false); bx(R,0.3,7.8,0.3,pipeM,0,2.4,0,false); bx(R,0.3,7.8,0.3,pipeM,-2.4,0,0,false); bx(R,0.3,7.8,0.3,pipeM,2.4,0,0,false);
        bx(R,5.8,0.32,5.8,rustM,0,0,3.4,false); roofFloor(R,0,0,5.8,5.8,3.55); // mid deck
        bx(R,5.8,0.6,0.16,rustM,0,-2.82,3.55); bx(R,0.16,0.6,5.8,rustM,-2.82,0,3.55); bx(R,0.16,0.6,5.8,rustM,2.82,0,3.55); // mid rails — ghost below, solid on deck
        bx(R,3.4,0.3,3.4,rustM,0,0,6.3,false); roofFloor(R,0,0,3.4,3.4,6.45); // crow's nest
        bx(R,3.4,0.55,0.16,rustM,0,-1.62,6.45); bx(R,0.16,0.55,3.4,rustM,-1.62,0,6.45);
        stairs(R,-8,0,1,0,5.1,1.3,3.55,rustM); // west stair up to the mid deck
        R.f.push({x:0,z:-2.2,hw:2.2,hd:0.55,ax:'x',y0:3.55,y1:6.45}); // switchback on the mid deck up to the nest
        for(var st2=0;st2<7;st2++) bx(R,0.62,0.12,1.0,rustM,-1.95+st2*0.63,-2.2,3.6+st2*0.41,false); // switchback treads
        cyl(R,2.6,4.4,tankM,-17,-13); cyl(R,2.6,4.4,tankM,-17,-5.5); cyl(R,2.2,3.6,tankM,18,-14); cyl(R,2.2,3.6,tankM,18,-7); // tank farm
        pipe(R,-17,-13,-17,-5.5,4.55,pipeM); pipe(R,-16,-5.0,-4,-1.5,4.7,pipeM); pipe(R,18,-14,18,-7,3.9,pipeM); pipe(R,3.5,2.2,16,7,3.3,pipeM); // overhead runs into the tower
        building(R,-18,12,7,6,3.4,concR,std(0x6a5a48),{e:[[3,2.4]],s:[[3.5,1.4,1.1]]}); furnish(R,-18,12,7,6,std(0x8a8070)); // control shed
        cont(R,9,-14,false,2); cont(R,13,10,true,1,0); cont(R,-9,-18,false,3);
        exBarrel(R,7,-9); exBarrel(R,8.1,-9.4); exBarrel(R,-13,2); exBarrel(R,15,3); exBarrel(R,-6,17);
        bx(R,3,1.1,0.6,concR,-6,9); bx(R,0.6,1.1,3,concR,6,14); bx(R,2.2,1.6,2.2,crateMat,-14,6); vehicle(R,12,16,0.4,0x7a4a28);
        var whR=mapWallMat('cont');
        wall(R,-25,-24,25,-24,3.4,1.0,whR); wall(R,-25,24,25,24,3.4,1.0,whR); wall(R,-25,-24,-25,24,3.4,1.0,whR); wall(R,25,-24,25,24,3.4,1.0,whR); // corrugated yard fence
        var duneR=new THREE.MeshStandardMaterial({color:0xc4a878,roughness:1});
        for(var dn3=0;dn3<7;dn3++){ var du3=new THREE.Mesh(new THREE.SphereGeometry(13+Math.random()*8,10,7),duneR); du3.scale.y=0.14; du3.position.set(Math.cos(dn3*0.9)*50,0,Math.sin(dn3*0.9)*50); R.g.add(du3); }
        bx(R,4,6,4,tankM,52,-32,0,false); bx(R,4,6,4,tankM,58,-24,0,false); // distant tank farm silhouette
        var pjT=new THREE.Mesh(new THREE.ConeGeometry(1.5,5.5,4),rustM); pjT.position.set(46,2.75,-36); R.g.add(pjT);
        var pjArm=bx(R,6,0.5,0.5,rustM,46,-36,5.2,false); MAPANIM.push({map:'rust',fn:function(dt,t){ pjArm.rotation.z=Math.sin(t*1.2)*0.18; pjArm.position.y=5.2+Math.sin(t*1.2)*0.4; }}); // nodding pumpjack
        // dead trees on the scrapyard fringes
        putVeg(R,'dead_b',26.2,-14,{sc:0.58,ry:1.6,c:[0.4,0.4,2.6],o:true});
        putVeg(R,'dead_a',-26.2,10,{sc:0.52,ry:4.2,c:[0.4,0.4,2.6],o:true});
        // ---- COD lane pass: pipe racks + barrels fill the dead corners so flanks stay covered ----
        cont(R,-16,18,false,0); cont(R,18,18,true,2);
        bx(R,4.5,1.0,0.6,concR,-2,-16); bx(R,0.6,1.0,4.5,concR,-18,2);
        exBarrel(R,-19,-17); exBarrel(R,17,12);
        // ---- rebuild pass: two-story ops building overlooking the derrick + a torched hauler on the pad ----
        storyBldg(R,-7,19,6,5,2,concR,std(0x6a5a48),{n:[[2.6,2.0]],e:[[2.4,1.3,1.1]]},{stair:['n'],flH:3.2,ac:true});
        sign(R,'OPERATIONS',-7,4.4,16.3,3.8,Math.PI,'#3a2a1a','#ffd28a');
        wreck(R,10,-19.5,0.9,0x5a4a28,'sedan'); wreck(R,-14,-20,-0.7,0x6a3a22,'sedan');
        vehProp(R,'truck_0',4.5,-15.5,{ry:0.55,len:6.5});       // refinery hauler still idling
        putProp(R,'propane_tank',-18.5,-9.5,{ry:0.3,auto:1});
        putProp(R,'small_lpg_tank',-17.6,-8.4,{ry:1.9,auto:1});
        putProp(R,'portable_generator',12.5,-11,{ry:-0.4,auto:1});
        putProp(R,'portable_welding_cart',-11.5,12.5,{ry:2.4,auto:1});
        putProp(R,'metal_tool_chest',-10.2,13.6,{ry:-1.1,auto:1});
        putProp(R,'utility_box_02',20.5,-4.5,{ry:-Math.PI/2,auto:1});
        lampPost(R,2,-21,4.4,1.1,'rust'); pole(R,-22,20);
        mapExtras.rust={group:R.g,colliders:R.c,obstacles:R.o,floors:R.f};

        // ---- HILLSIDE VILLA (Raid-style): whitewashed mansion wings, courtyard pool, circular drive, gardens ----
        var V=L(), stuc=std(0xe8e0d0), stuc2=std(0xdccfb8), terra=std(0xb56a42), hedgeM=std(0x3a5a28), stoneV=std(0x9a9488);
        building(V,-11,-16,11,7,3.5,stuc,terra,{s:[[5.5,2.6]],e:[[3,1.4,1.1]],w:[[3,1.4,1.1]]});
        building(V,9,-16,9,7,3.5,stuc2,terra,{s:[[4.5,2.6]],e:[[3,1.4,1.1]],w:[[3,1.4,1.1]]});
        furnish(V,-11,-16,11,7,std(0xa89878)); furnish(V,9,-16,9,7,std(0xb8a888));
        roofFloor(V,-11,-16,11,7,3.78); // west-wing roof terrace — stair hugs the south face
        stairs(V,-11,-7.3,0,-1,4.6,1.2,3.78,terra);
        bx(V,11,0.6,0.25,stuc2,-11,-19.6,3.78); bx(V,0.25,0.6,7,stuc2,-16.6,-16,3.78); bx(V,0.25,0.6,7,stuc2,-5.4,-16,3.78); // parapet
        satDish(V,-9,-18.5,3.78);
        // courtyard pool — sunken-blue plane with ankle walls you can vault into
        var pool=new THREE.Mesh(new THREE.PlaneGeometry(10,6),new THREE.MeshStandardMaterial({color:0x2a7aa8,roughness:0.15,metalness:0.4})); pool.rotation.x=-Math.PI/2; pool.position.set(0,0.06,5); V.g.add(pool);
        MAPANIM.push({map:'raid',fn:function(dt,t){ pool.position.y=0.06+Math.sin(t*0.8)*0.02; }});
        bx(V,10.6,0.5,0.3,stoneV,0,1.8); bx(V,10.6,0.5,0.3,stoneV,0,8.2); bx(V,0.3,0.5,6.4,stoneV,-5.15,5); bx(V,0.3,0.5,6.4,stoneV,5.15,5);
        [[-4.2,9.5],[4.2,9.5]].forEach(function(p){ bx(V,1.8,0.35,0.6,stuc2,p[0],p[1],0,false); cyl(V,0.06,2.2,darkMat,p[0]+0.9,p[1]+0.4,0,false); var um=new THREE.Mesh(new THREE.ConeGeometry(1.1,0.5,8),new THREE.MeshStandardMaterial({color:0xc9533a,roughness:0.8,side:THREE.DoubleSide})); um.position.set(p[0]+0.9,2.4,p[1]+0.4); V.g.add(um); }); // loungers + parasols
        // circular drive + fountain at the south approach
        var drive=new THREE.Mesh(new THREE.CylinderGeometry(7.5,7.5,0.04,24),new THREE.MeshStandardMaterial({color:0xa8a298,roughness:0.9})); drive.position.set(0,0.02,15); V.g.add(drive);
        cyl(V,1.8,0.5,stoneV,0,15); cyl(V,0.5,1.6,stoneV,0,15,0,false); var fnt=new THREE.Mesh(new THREE.ConeGeometry(0.5,1.2,8),terra); fnt.position.set(0,2.4,15); V.g.add(fnt);
        // hedges + cypress trees — sculpted garden cover
        [[-14,4,4,0.9],[14,4,4,0.9],[-14,10,0.9,4],[14,10,0.9,4],[-9,20,5,0.9],[9,20,5,0.9]].forEach(function(h2){ bx(V,h2[2],1.1,h2[3],hedgeM,h2[0],h2[1]); });
        [[-20,-8],[20,-8],[-20,14],[20,14]].forEach(function(p){ cyl(V,0.16,1.2,stuc2,p[0],p[1]); var cy=new THREE.Mesh(new THREE.ConeGeometry(0.8,4.6,8),new THREE.MeshStandardMaterial({color:0x2a4a20,roughness:1})); cy.position.set(p[0],3.4,p[1]); cy.castShadow=true; V.g.add(cy); V.o.push(cy); });
        building(V,20,16,6,5,3.0,stuc2,terra,{w:[[2.5,2]],n:[[2,1.3,1.1]]}); furnish(V,20,16,6,5,std(0xa89070)); // guest house
        vehicle(V,-14,17,0.3,0x4a4a52); // sedan in the drive
        var villaWall=std(0xe0d4bc);
        wall(V,-27,-25,27,-25,2.9,0.5,villaWall); wall(V,-27,25,27,25,2.9,0.5,villaWall,[[13.5,3.2]]); wall(V,-27,-25,-27,25,2.9,0.5,villaWall); wall(V,27,-25,27,25,2.9,0.5,villaWall); // estate walls, south gate
        var hillM=new THREE.MeshStandardMaterial({color:0x7a9a58,roughness:1});
        for(var hn=0;hn<6;hn++){ var hm=new THREE.Mesh(new THREE.SphereGeometry(16+Math.random()*8,10,7),hillM); hm.scale.y=0.28; hm.position.set(Math.cos(hn*1.05)*52,0,Math.sin(hn*1.05)*52); V.g.add(hm); } // rolling hills
        // ---- COD lane pass: the lawn gets garden lanes — hedgerow corridors and stone planters
        //   break the open grass into three approaches on the villa; pool house anchors west ----
        bx(V,0.9,1.1,7,hedgeM,-8,0); bx(V,0.9,1.1,7,hedgeM,8,-1);
        bx(V,6,1.1,0.9,hedgeM,-3,-6); bx(V,5,1.1,0.9,hedgeM,4,-6);
        bx(V,3.2,1.0,0.9,stoneV,-7,11); bx(V,3.2,1.0,0.9,stoneV,7,11);
        building(V,-19,9,5,4,3.0,stuc2,terra,{e:[[2.4,2]],n:[[2,1.3,1.1]]}); furnish(V,-19,9,5,4,std(0xa89070));
        putProp(V,'covered_car',-4,16.5,{ry:0.35,auto:1});
        putProp(V,'plastic_crate_02',12,3,{ry:0.9,auto:1});
        [[-13,-2],[13,2]].forEach(function(p){ var pl=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.7,0.8,14),stoneV); pl.position.set(p[0],0.4,p[1]); pl.castShadow=true; V.g.add(pl); V.c.push({x:p[0],z:p[1],hw:0.9,hd:0.9,bot:0,top:0.8}); V.o.push(pl); var pb=new THREE.Mesh(new THREE.ConeGeometry(0.65,1.4,8),hedgeM); pb.position.set(p[0],1.5,p[1]); V.g.add(pb); }); // planter urns — mirrored cover
        // ---- rebuild pass: a torched stretch limo on the drive + a second-story guest wing
        //   with an outside stair — the estate's third power position ----
        wreck(V,5,14.2,0.35,0x1e1e24,'bus'); wreck(V,-21,20,-0.9,0x7a3a2a,'sedan');
        vehProp(V,'car_4',-8.5,16.5,{ry:0.4,len:3.7});          // estate runabout by the gate
        vehProp(V,'car_1',17.5,19.5,{ry:-1.2,len:4.2});
        putProp(V,'planter_box_02',-12.5,14.5,{ry:0.2,auto:1}); // estate planters flanking the drive
        putProp(V,'planter_box_02',-12.5,18.5,{ry:0.2,auto:1});
        putProp(V,'vintage_suitcase',6.8,11.2,{ry:1.1,auto:1}); // abandoned luggage at the checkpoint
        storyBldg(V,22,7,6,5,2,stuc2,terra,{w:[[2.4,2]],n:[[2,1.3,1.1]]},{stair:['s'],flH:3.1,ac:false});
        mapExtras.raid={group:V.g,colliders:V.c,obstacles:V.o,floors:V.f};

        // ---- RADAR DOME (Dome-style): geodesic dome over an enterable pavilion, catwalk platform, bunkers ----
        var DM=L(), concD=std(0x9aa0a4), domeM=new THREE.MeshStandardMaterial({color:0xe8e4da,roughness:0.55,metalness:0.15});
        // pavilion under the dome — south door, window slits, consoles inside
        wall(DM,-5,-5,5,-5,2.4,0.5,concD,[[2.5,1.6,1.2]]); wall(DM,-5,5,5,5,2.4,0.5,concD,[[5,2.4]]);
        wall(DM,-5,-5,-5,5,2.4,0.5,concD,[[5,1.6,1.2]]); wall(DM,5,-5,5,5,2.4,0.5,concD,[[5,1.6,1.2]]);
        var domeCap=new THREE.Mesh(new THREE.SphereGeometry(5.6,18,10,0,6.29,0,1.35),domeM); domeCap.position.set(0,2.3,0); domeCap.castShadow=true; DM.g.add(domeCap);
        bx(DM,2.4,0.9,0.9,darkMat,0,-2); bx(DM,1.2,1.4,0.5,darkMat,-3,1); bx(DM,1.2,1.4,0.5,darkMat,3,1); // radar consoles
        var blk=new THREE.Mesh(new THREE.SphereGeometry(0.09,8,6),new THREE.MeshBasicMaterial({color:0xff4030})); blk.position.set(0,1.6,-2); DM.g.add(blk);
        MAPANIM.push({map:'dome',fn:function(dt,t){ blk.material.color.setHex(Math.sin(t*4)>0?0xff4030:0x401410); domeCap.rotation.y=t*0.05; }});
        // radar platform NE — stairs to a railed deck overlooking the dome
        bx(DM,4,2.5,3,darkMat,16,8); bx(DM,4,0.6,0.2,darkMat,16,6.4,2.5); bx(DM,0.2,0.6,3,darkMat,14,8,2.5); bx(DM,0.2,0.6,3,darkMat,18,8,2.5);
        stairs(DM,16,11.6,0,-1,4.4,1.2,2.5,concD);
        cyl(DM,0.12,9,darkMat,16,8,2.5,false); bx(DM,2.2,0.08,0.08,darkMat,16,8,10.4,false); // mast on the deck
        // comms bunkers + roof access on the west one
        building(DM,-16,-8,8,6,3.4,concD,std(0x6a7078),{e:[[3,2.4]],s:[[2,1.3,1.1]]}); furnish(DM,-16,-8,8,6,std(0x88909a));
        roofFloor(DM,-16,-8,8,6,3.68); stairs(DM,-19.6,-2.6,0,-1,4.4,1.2,3.68,concD);
        building(DM,-14,12,6,5,3.0,concD,std(0x6a7078),{s:[[3,2.2]]});
        // antenna masts, cable spools, crates
        [[-8,-18],[10,-16]].forEach(function(p){ cyl(DM,0.14,10,darkMat,p[0],p[1]); bx(DM,2.6,0.08,0.08,darkMat,p[0],p[1],8.6,false); bx(DM,0.08,0.08,2.6,darkMat,p[0],p[1],7.8,false); });
        [[8,14],[9.6,15.2]].forEach(function(p){ var sp=new THREE.Mesh(new THREE.CylinderGeometry(0.9,0.9,0.7,14),new THREE.MeshStandardMaterial({color:0x6a5a42,roughness:0.9})); sp.rotation.z=Math.PI/2; sp.position.set(p[0],0.9,p[1]); DM.g.add(sp); DM.c.push({x:p[0],z:p[1],hw:0.9,hd:0.9,bot:0,top:1.8}); DM.o.push(sp); });
        bx(DM,1.6,1.6,1.6,crateMat,12,-2); bx(DM,1.3,1.3,1.3,crateMat,13.5,-0.8); exBarrel(DM,-8,4); exBarrel(DM,7,-8);
        bx(DM,2.6,1.05,0.5,concD,-4,16); bx(DM,0.5,1.05,2.6,concD,4,-18);
        wall(DM,-24,-24,24,-24,2.8,0.8,wallMat); wall(DM,-24,24,24,24,2.8,0.8,wallMat); wall(DM,-24,-24,-24,24,2.8,0.8,wallMat); wall(DM,24,-24,24,24,2.8,0.8,wallMat); // blast walls
        var rockDm=new THREE.MeshStandardMaterial({color:0x8a8578,roughness:1});
        for(var hn2=0;hn2<6;hn2++){ var hm2=new THREE.Mesh(new THREE.ConeGeometry(9+Math.random()*5,7+Math.random()*4,7),rockDm); hm2.position.set(Math.cos(hn2*1.1+0.4)*46,2.5,Math.sin(hn2*1.1+0.4)*46); DM.g.add(hm2); } // hilltop ring
        var farDome=new THREE.Mesh(new THREE.SphereGeometry(7,14,8,0,6.29,0,1.35),domeM); farDome.position.set(-42,0,34); DM.g.add(farDome); // sister dome on the horizon
        // ---- COD lane pass: equipment shelters and barriers fill the bare apron — the dome is the
        //   centre anchor, the additions make the west/south/east approaches real lanes ----
        cont(DM,17,-6,false,2); cont(DM,-18,-16,true,1); cont(DM,-19,17,false,0);
        building(DM,14.5,17,6,5,3.0,concD,std(0x6a7078),{w:[[2.6,2.2]],n:[[2,1.3,1.1]]}); furnish(DM,14.5,17,6,5,std(0x88909a)); // generator shed SE
        bx(DM,4.5,1.0,0.6,concD,-8,2); bx(DM,4.5,1.0,0.6,concD,8,-4);
        bx(DM,0.6,1.0,4.5,concD,-13,-2); bx(DM,0.6,1.0,4.5,concD,14,4);
        putProp(DM,'plastic_crate_02',-6,-13,{ry:0.5,auto:1});
        putProp(DM,'plastic_crate_03',7,8,{ry:1.8,auto:1});
        exBarrel(DM,-15,2); exBarrel(DM,16,-14);
        // ---- rebuild pass: two-story ops barracks south-west (enterable, stair to the windowed floor)
        //   and a torched jeep hulk on the east approach ----
        storyBldg(DM,-6,17,7,5,2,concD,std(0x6a7078),{n:[[3.4,2.0]],s:[[2.2,1.3,1.1]]},{stair:['w'],flH:3.1});
        sign(DM,'BARRACKS 04',-6,4.35,14.35,3.6,Math.PI,'#2a343c','#cfe4f0');
        wreck(DM,19,-11,0.35,0x4a5240,'sedan'); pole(DM,-20,-20); pole(DM,20,20);
        vehProp(DM,'truck_0',12.5,-14.5,{ry:-0.35,len:6.5});    // radar-site supply truck
        vehProp(DM,'car_5',-17.5,13.8,{ry:1.9,len:5.6});        // comms van by the mast
        putProp(DM,'portable_generator',-13.5,-16.5,{ry:0.6,auto:1});
        putProp(DM,'portable_searchlight',8.5,15.5,{ry:-0.7,auto:1});
        putProp(DM,'medical_box',-3.5,18.5,{ry:0.9,auto:1});
        putProp(DM,'old_military_crate',14.8,8.5,{ry:1.4,auto:1});
        putProp(DM,'wooden_military_crate',15.6,7.2,{ry:0.2,auto:1});
        mapExtras.dome={group:DM.g,colliders:DM.c,obstacles:DM.o,floors:DM.f};

        // ---- THE VALLEY (Verdansk-lite royale): village block, crop fields, barn loft, hilltop radar site ----
        var VL=L(), barnM=std(0x9a5a3a), farmW=std(0xd8cfbc), cropM=std(0x5a7a30), dirtM=std(0x8a7355), hayM=std(0xc4a84e);
        var road=new THREE.Mesh(new THREE.PlaneGeometry(140,7),new THREE.MeshStandardMaterial({color:0x9a8468,roughness:1}));
        road.rotation.x=-Math.PI/2; road.rotation.z=-0.5; road.position.set(-4,0.03,-2); VL.g.add(road); // dirt road cutting the valley SW→NE
        // village block NW — four cottages on a lane
        building(VL,-44,-32,7,6,3.2,farmW,std(0x7a5a42),{e:[[3,2.2]],s:[[3,1.3,1.1]]}); furnish(VL,-44,-32,7,6);
        building(VL,-30,-30,6,5,3.0,farmW,std(0x7a5a42),{w:[[2.5,2]],n:[[2,1.3,1.1]]}); furnish(VL,-30,-30,6,5);
        building(VL,-45,-44,6,6,3.4,farmW,std(0x7a5a42),{e:[[3,2.2]],n:[[3,1.3,1.1]]});
        building(VL,-31,-45,7,5,3.0,farmW,std(0x7a5a42),{w:[[3,2.2]],s:[[3.5,1.3,1.1]]}); furnish(VL,-31,-45,7,5);
        cyl(VL,1.6,7.2,farmW,-52,-38); var siloCap=new THREE.Mesh(new THREE.ConeGeometry(1.8,1.6,12),barnM); siloCap.position.set(-52,7.9,-38); VL.g.add(siloCap); // grain silo landmark
        exBarrel(VL,-37,-38); bx(VL,1.4,1.4,1.4,crateMat,-26,-38); vehicle(VL,-24,-33,1.5,0x5a6a4a);
        // red barn centre-north — open interior, hay loft over the back half
        building(VL,-8,-18,10,8,4.4,barnM,std(0x6a4432),{s:[[5,3.6]],e:[[4,2.2]]});
        bx(VL,9.5,0.2,3.6,dirtM,-8,-20.4,2.5,false); roofFloor(VL,-8,-20.4,9.5,3.6,2.65); // hay loft
        stairs(VL,-8,-16.9,0,-1,3.0,1.1,2.65,barnM); // ladder-stair to the loft
        bx(VL,1.2,1.1,1.2,hayM,-11,-21); bx(VL,1.2,1.1,1.2,hayM,-6,-21.5); bx(VL,1.1,1.0,1.1,hayM,-9,-19,2.65,false);
        vehicle(VL,-16,-13,0.9,0x8a4a30); // tractor out front
        // hilltop radar site NE — flat knoll you ramp up, bunker + mast on top
        var knoll=new THREE.Mesh(new THREE.CylinderGeometry(10.5,16,3,14),dirtM); knoll.position.set(38,1.5,-34); VL.g.add(knoll);
        VL.c.push({x:38,z:-34,hw:10.5,hd:10.5,bot:0,top:3,ns:true}); VL.o.push(knoll); // steep sides — ramp or nothing
        roofFloor(VL,38,-30,18,10,3.02); roofFloor(VL,38,-36,16,9,3.02); // walkable flat top
        stairs(VL,38,-20.5,0,-1,4.8,1.6,3.02,dirtM); // dirt ramp up the south face
        building(VL,39,-36,6,5,2.8,farmW,std(0x5a6068),{s:[[3,2.2]]});
        cyl(VL,0.14,9,darkMat,43,-38,3,false); bx(VL,2.4,0.08,0.08,darkMat,43,-38,10.6,false);
        var dish2=new THREE.Mesh(new THREE.SphereGeometry(0.9,10,6,0,6.3,0,1.2),new THREE.MeshStandardMaterial({color:0xc8ccd0,roughness:0.6,metalness:0.4,side:THREE.DoubleSide})); dish2.position.set(41,4.6,-36); dish2.rotation.x=-0.7; VL.g.add(dish2);
        MAPANIM.push({map:'valley',fn:function(dt,t){ dish2.rotation.y=t*0.5; }});
        bx(VL,2.4,1.1,1.4,darkMat,34,-37,3); bx(VL,1.4,1.4,1.4,crateMat,36,-32,3); // generator + crate on the knoll
        [[31,-27],[45,-27],[31,-41],[45,-41]].forEach(function(p){ bx(VL,2.2,0.85,0.45,dirtM,p[0],p[1],3); }); // sandbags ring the top
        // crop fields — low row cover you can crouch behind or vault
        [[-8,14,30],[-8,19,30],[-8,24,30],[16,12,24],[16,17,24],[16,22,24],[-34,8,20],[-34,13,20]].forEach(function(rw){ bx(VL,rw[2],0.7,1.4,cropM,rw[0],rw[1]); });
        [[-34,28],[40,-8],[44,-4],[-52,16],[52,30]].forEach(function(p){ cyl(VL,0.9,1.1,hayM,p[0],p[1]); }); // hay bales
        // hedgerow field dividers + stone wall
        bx(VL,30,1.5,0.9,std(0x3a5a28),-24,4); bx(VL,0.9,1.5,26,std(0x3a5a28),6,-8); bx(VL,22,0.9,0.6,std(0x9a9488),-34,-14);
        // pond SE with reed rim
        var pond=new THREE.Mesh(new THREE.PlaneGeometry(14,10),new THREE.MeshStandardMaterial({color:0x2a6a8a,roughness:0.15,metalness:0.35})); pond.rotation.x=-Math.PI/2; pond.position.set(42,0.05,34); VL.g.add(pond);
        MAPANIM.push({map:'valley',fn:function(dt,t){ pond.position.y=0.05+Math.sin(t*0.7)*0.02; }});
        [[36,30],[48,38],[35,37]].forEach(function(p){ cyl(VL,0.3,1.1,std(0x4a6a38),p[0],p[1],0,false); });
        // windmill SE — rotating blades landmark
        var wt2=new THREE.Mesh(new THREE.CylinderGeometry(0.8,1.7,9.5,6),farmW); wt2.position.set(20,4.75,40); VL.g.add(wt2); VL.c.push({x:20,z:40,hw:1.7,hd:1.7,bot:0,top:9.5,ns:true}); VL.o.push(wt2);
        var blades=new THREE.Group(); blades.position.set(20,9.2,38.6); VL.g.add(blades);
        for(var bl=0;bl<4;bl++){ var ph2=new THREE.Group(); ph2.rotation.z=bl*Math.PI/2; var bm2=new THREE.Mesh(new THREE.BoxGeometry(0.18,3.6,1.2),dirtM); bm2.position.y=1.8; ph2.add(bm2); blades.add(ph2); }
        MAPANIM.push({map:'valley',fn:function(dt,t){ blades.rotation.z=t*0.45; }});
        // scattered trees + a copse west
        // stylized GLB trees across the valley — replaces trunk+sphere primitives
        [['tree_a',-14,-40,0.75,0.4],['tree_c',4,-34,0.7,2.2],['tree_b',-56,-14,0.85,3.6],['tree_d',14,34,0.68,1.4],
         ['tree_a',-20,42,0.8,5.1],['tree_c',52,10,0.74,0.9],['tree_b',-48,48,0.78,4.4],['tree_d',10,52,0.72,2.8]].forEach(function(p){
          putVeg(VL,p[0],p[1],p[2],{sc:p[3],ry:p[4],c:[0.4,0.4,2.6],o:true}); });
        putVeg(VL,'bush',-30,-52,{sc:1.2,ry:1.1}); putVeg(VL,'bush',34,44,{sc:1.4,ry:3.3}); putVeg(VL,'bush_flowers',-8,58,{sc:1.1,ry:0.2});
        // perimeter — tall hedgerows on the bounds, rolling hills and farm silhouettes outside
        var hedgeP=std(0x44582e);
        wall(VL,-64,-64,64,-64,2.6,1.2,hedgeP); wall(VL,-64,64,64,64,2.6,1.2,hedgeP); wall(VL,-64,-64,-64,64,2.6,1.2,hedgeP); wall(VL,64,-64,64,64,2.6,1.2,hedgeP);
        var hillV=new THREE.MeshStandardMaterial({color:0x6a8a48,roughness:1});
        for(var hv=0;hv<10;hv++){ var hm3=new THREE.Mesh(new THREE.SphereGeometry(18+Math.random()*10,10,7),hillV); hm3.scale.y=0.3; hm3.position.set(Math.cos(hv*0.63)*88,0,Math.sin(hv*0.63)*88); VL.g.add(hm3); }
        bx(VL,8,5,8,barnM,80,-60,0,false); bx(VL,8,5,8,barnM,-78,55,0,false); // distant barns
        mapExtras.valley={group:VL.g,colliders:VL.c,obstacles:VL.o,floors:VL.f};

        // ---- REGION ZERO (battle royale region): 240×240m, seven named POIs linked by dirt roads ----
        var RG=L(), rgW=std(0xb8b0a0), rgWood=std(0x6b5236), rgSteel=std(0x6a7076,.5,.35), rgRock=std(0x8a8478), rgDirt=std(0x8a7355), rgCrop=std(0x5a7a30);
        // two dirt roads crossing at Checkpoint — visual lanes
        function rroad(x1,z1,x2,z2,w){ var len=Math.hypot(x2-x1,z2-z1); var m=new THREE.Mesh(new THREE.PlaneGeometry(len,w),new THREE.MeshStandardMaterial({color:0x9a8468,roughness:1})); m.rotation.x=-Math.PI/2; m.rotation.z=-Math.atan2(z2-z1,x2-x1); m.position.set((x1+x2)/2,0.03,(z1+z2)/2); m.receiveShadow=true; RG.g.add(m); }
        rroad(-74,-60,62,-58,7);  // N road: Depot → Lumber Mill → Radar Hill
        rroad(-64,28,84,36,7);    // W road: Village → Checkpoint → Quarry
        rroad(2,2,6,86,7);        // S road: Checkpoint → Airfield
        // POI 1 — CHECKPOINT (0,0): concrete island + guard tower, the zone's natural convergence
        [[0,-6,10,0.9],[0,6,10,0.9],[-6,0,0.9,10],[6,0,0.9,10]].forEach(function(p){ bx(RG,p[2],1.3,p[3],rgRock,p[0],p[1]); });
        bx(RG,2.6,0.3,2.6,darkMat,0,0,3,false); roofFloor(RG,0,0,2.6,2.6,3.02); // tower deck
        [[-1.15,-1.15],[1.15,-1.15],[-1.15,1.15],[1.15,1.15]].forEach(function(p){ cyl(RG,0.09,3,darkMat,p[0],p[1]); });
        bx(RG,2.9,0.5,0.2,darkMat,0,-1.25,3.3,false); bx(RG,0.2,0.5,2.9,darkMat,-1.25,0,3.3,false);
        stairs(RG,0,2.6,0,-1,3.4,1.1,3.02,darkMat);
        bx(RG,2.8,0.24,2.8,rgWood,0,0,4.4,false); // tower roof
        bx(RG,1.6,0.8,0.5,rgDirt,-4,-4); bx(RG,1.6,0.8,0.5,rgDirt,4.4,4); exBarrel(RG,-4.4,3.6); bx(RG,1.2,1.1,1.2,crateMat,3.8,-3.8);
        lampPost(RG,-7,-7,4.2,0,'region'); lampPost(RG,7,7,4.2,2,'region');
        // POI 2 — THE DEPOT (-72,-62): warehouse pair + container yard + tank farm
        building(RG,-80,-62,16,11,5.2,rgSteel,std(0x4a5058),{e:[[3,4.2]],s:[[8,3.4]]}); furnish(RG,-80,-62,16,11);
        building(RG,-62,-74,13,9,4.6,rgSteel,std(0x4a5058),{s:[[5,4.0]],w:[[4,2.4]]}); furnish(RG,-62,-74,13,9);
        cont(RG,-74,-48,false,0); cont(RG,-66,-48,false,1,2); cont(RG,-58,-48,true,3); contOpen(RG,-86,-52,false,1);
        cyl(RG,1.5,2.8,rgSteel,-90,-70); cyl(RG,1.5,2.8,rgSteel,-90,-65.5); cyl(RG,1.2,2.2,std(0x8a4a30),-90,-61.5);
        bx(RG,1.3,1.2,1.3,crateMat,-70,-55); bx(RG,1.2,1.0,1.2,crateMat,-68.4,-55.4); exBarrel(RG,-56,-68);
        wall(RG,-90,-80,-52,-80,2,0.5,rgRock,[[18,3]]); wall(RG,-90,-80,-90,-46,2,0.5,rgRock,[[16,3]]);
        // POI 3 — GREYWATER VILLAGE (-62,28): five cottages + chapel on a lane
        building(RG,-70,20,7,6,3.2,rgW,std(0x7a5a42),{e:[[3,2.2]],s:[[3,1.3,1.1]]}); furnish(RG,-70,20,7,6);
        building(RG,-56,20,6,5,3.0,rgW,std(0x7a5a42),{w:[[2.5,2]],n:[[2,1.3,1.1]]});
        building(RG,-72,34,6,6,3.4,rgW,std(0x7a5a42),{e:[[3,2.2]],n:[[3,1.3,1.1]]}); furnish(RG,-72,34,6,6);
        building(RG,-56,34,7,5,3.0,rgW,std(0x7a5a42),{w:[[3,2.2]],s:[[3.5,1.3,1.1]]}); furnish(RG,-56,34,7,5);
        building(RG,-64,44,7,9,4.6,rgW,std(0x5a4a3a),{s:[[3,2.6]]}); bx(RG,0.5,2.2,0.5,rgW,-64,44,4.6,false); // chapel + steeple
        cyl(RG,1.0,1.1,rgRock,-63,27); // village well
        wall(RG,-78,16,-50,16,1.1,0.35,std(0x4a6a34)); wall(RG,-78,42,-52,42,1.1,0.35,std(0x4a6a34)); // hedge lanes
        // POI 4 — RADAR HILL (68,-68): big knoll, dome bunker, mast — the power position
        var knoll2=new THREE.Mesh(new THREE.CylinderGeometry(13,19,4.5,16),rgDirt); knoll2.position.set(68,2.25,-68); RG.g.add(knoll2);
        RG.c.push({x:68,z:-68,hw:13,hd:13,bot:0,top:4.5,ns:true}); RG.o.push(knoll2);
        roofFloor(RG,68,-64,22,12,4.52); roofFloor(RG,68,-72,20,11,4.52);
        stairs(RG,68,-52,0,-1,6.4,1.8,4.52,rgDirt);
        building(RG,68,-70,9,7,3.4,rgRock,std(0x5a6068),{s:[[3.4,2.4]]});
        var domeM=new THREE.Mesh(new THREE.SphereGeometry(3.6,14,8,0,6.3,0,1.35),new THREE.MeshStandardMaterial({color:0xd8dde2,roughness:0.55,metalness:0.25})); domeM.position.set(68,3.6,-74); RG.g.add(domeM);
        cyl(RG,0.14,10,darkMat,74,-72,4.5,false); bx(RG,2.6,0.08,0.08,darkMat,74,-72,13.8,false);
        var dish3=new THREE.Mesh(new THREE.SphereGeometry(1.0,10,6,0,6.3,0,1.2),new THREE.MeshStandardMaterial({color:0xc8ccd0,roughness:0.6,metalness:0.4,side:THREE.DoubleSide})); dish3.position.set(72,6.2,-70); dish3.rotation.x=-0.7; RG.g.add(dish3);
        MAPANIM.push({map:'region',fn:function(dt,t){ dish3.rotation.y=t*0.5; }});
        bx(RG,2.6,1.2,1.5,darkMat,63,-73,4.5); bx(RG,1.4,1.4,1.4,crateMat,64,-65,4.5);
        [[58,-60],[78,-60],[58,-76],[78,-76]].forEach(function(p){ bx(RG,2.4,0.9,0.5,rgDirt,p[0],p[1],4.5); });
        // POI 5 — LUMBER MILL (16,-64): open saw shed, log stacks, gantry
        [[-4.5,-3.5],[4.5,-3.5],[-4.5,3.5],[4.5,3.5],[-4.5,0],[4.5,0]].forEach(function(p){ cyl(RG,0.16,4.4,rgWood,16+p[0],-64+p[1]); });
        bx(RG,11,0.3,9,std(0x7a4a34),16,-64,4.4,false); // saw shed roof
        bx(RG,3.2,0.9,1.1,rgWood,16,-64); bx(RG,0.9,1.3,0.9,rgWood,14.6,-62.6); // saw tables
        [[10,-70],[12,-71],[11,-68.6],[22,-70],[24,-70.8]].forEach(function(p,i){ var lg=cyl(RG,0.42,5.6,rgWood,p[0],p[1],0.42*(i%2),false); lg.rotation.z=Math.PI/2; });
        bx(RG,4.5,1.2,2.2,rgWood,20,-58); bx(RG,4.2,1.0,2.0,rgWood,24,-59.5);
        cyl(RG,0.2,6,rgSteel,8,-56); cyl(RG,0.2,6,rgSteel,26,-56); bx(RG,18.5,0.5,0.5,rgSteel,17,-56,6,false); // gantry beam
        exBarrel(RG,22,-66); bx(RG,1.3,1.1,1.3,crateMat,12,-58);
        // POI 6 — AIRFIELD (6,88): runway, hangar, tower, parked transport
        var runway=new THREE.Mesh(new THREE.PlaneGeometry(96,11),new THREE.MeshStandardMaterial({color:0x3c4044,roughness:0.95})); runway.rotation.x=-Math.PI/2; runway.position.set(-4,0.035,96); RG.g.add(runway);
        for(var rmi=0;rmi<10;rmi++){ var stripe=new THREE.Mesh(new THREE.PlaneGeometry(4,0.7),new THREE.MeshBasicMaterial({color:0xd8d8d0})); stripe.rotation.x=-Math.PI/2; stripe.position.set(-44+rmi*9.5,0.045,96); RG.g.add(stripe); }
        building(RG,26,80,15,11,5.0,rgSteel,std(0x4a5058),{w:[[4,6.5]]}); // hangar — 6.5m mouth west
        bx(RG,4.4,0.5,9,rgWood,26,80,0,false); bx(RG,3,1.4,2.4,crateMat,23,78); bx(RG,1.2,1.0,1.2,crateMat,29,82.5);
        building(RG,-20,76,4.5,4.5,5.2,rgRock,std(0x5a6068),{e:[[2,1.6]]}); // control tower base
        bx(RG,3.6,2.0,3.6,rgSteel,-20,76,5.2,false); roofFloor(RG,-20,76,4.2,4.2,5.22); // cab level
        stairs(RG,-16.6,79.5,0,-1,6.0,1.2,5.22,rgSteel); // external stair up
        var planeG=new THREE.Group(); planeG.position.set(-30,0,97); planeG.rotation.y=0.06; RG.g.add(planeG);
        var fus=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.0,17,10),rgSteel); fus.rotation.z=Math.PI/2; fus.position.y=1.7; planeG.add(fus);
        var wing=new THREE.Mesh(new THREE.BoxGeometry(3.2,0.28,15,1),rgSteel); wing.position.set(-0.5,2.1,0); planeG.add(wing);
        var tail2=new THREE.Mesh(new THREE.BoxGeometry(0.24,2.6,2.8),rgSteel); tail2.position.set(-8.2,3.2,0); planeG.add(tail2);
        RG.c.push({x:-30,z:97,hw:9,hd:4,bot:0,top:2.8}); RG.o.push(planeG);
        [[-12,84],[-9,86],[44,90],[47,92]].forEach(function(p){ cyl(RG,0.55,1.0,std(0x8a4a30),p[0],p[1]); }); // fuel drums
        vehicle(RG,14,72,0.8,0x5a6a4a); vehicle(RG,-44,88,1.6,0x6a7a8a);
        // POI 7 — QUARRY (86,36): rock-walled pit, excavator, crusher
        wall(RG,76,26,96,26,5,2.2,rgRock); wall(RG,96,26,96,46,5,2.2,rgRock,[[14,5]]); wall(RG,76,46,96,46,5,2.2,rgRock); // U-pit opening west
        bx(RG,3.2,1.9,2.6,rgSteel,88,40); var exArm=new THREE.Mesh(new THREE.BoxGeometry(6,0.5,0.7),rgSteel); exArm.position.set(84,3.4,40); exArm.rotation.z=-0.55; RG.g.add(exArm);
        bx(RG,2.4,2.6,1.4,rgSteel,90,32); cyl(RG,0.9,1.6,rgSteel,90,32,2.6,false); // crusher + drum
        [[80,42],[83,44],[86,30],[79,33]].forEach(function(p){ var b=new THREE.Mesh(new THREE.SphereGeometry(1.6+Math.random()*1.2,8,6),rgRock); b.position.set(p[0],0.6,p[1]); b.scale.y=0.6; RG.g.add(b); RG.c.push({x:p[0],z:p[1],hw:1.5,hd:1.5,bot:0,top:1.2}); });
        // river along the west edge — wadeable, reeds, feeds the valley pond look
        var river=new THREE.Mesh(new THREE.PlaneGeometry(9,150),new THREE.MeshStandardMaterial({color:0x2a6a8a,roughness:0.15,metalness:0.35})); river.rotation.x=-Math.PI/2; river.rotation.z=0.12; river.position.set(-102,0.04,10); RG.g.add(river);
        MAPANIM.push({map:'region',fn:function(dt,t){ river.position.y=0.04+Math.sin(t*0.6)*0.02; }});
        [[-98,-40],[-105,12],[-99,52],[-104,-76]].forEach(function(p){ cyl(RG,0.3,1.1,std(0x4a6a38),p[0],p[1],0,false); });
        // fields, rocks and trees between POIs — travel cover, not empty space
        [[-30,-20,26],[-30,-15,26],[36,-14,24],[36,-19,24],[-20,54,30],[-20,59,30],[40,58,26],[40,63,26]].forEach(function(rw){ bx(RG,rw[2],0.7,1.4,rgCrop,rw[0],rw[1]); });
        [[-34,-40],[30,30],[-40,64],[52,-30],[-8,-92],[70,8],[-46,-28],[58,58]].forEach(function(p){ var rk=new THREE.Mesh(new THREE.SphereGeometry(2.2+Math.random()*1.6,8,6),rgRock); rk.position.set(p[0],0.5,p[1]); rk.scale.y=0.55; RG.g.add(rk); RG.c.push({x:p[0],z:p[1],hw:2,hd:2,bot:0,top:1.4}); });
        var rgTreeM=new THREE.MeshStandardMaterial({color:0x4a6a2e,roughness:1});
        [[-24,-76],[42,-44],[-44,-8],[20,20],[-88,10],[96,64],[34,-88],[-14,-34],[80,-24],[-58,-44],[54,84],[-34,90],[96,-44],[12,44]].forEach(function(p){
          cyl(RG,0.22,2.8,std(0x6b5236),p[0],p[1]); var tr=new THREE.Mesh(new THREE.SphereGeometry(2.4+Math.random(),8,6),rgTreeM); tr.position.set(p[0],4.5,p[1]); tr.scale.y=1.35; tr.castShadow=true; RG.g.add(tr); });
        // perimeter — pine forest ring + rolling hills outside
        for(var pi=0;pi<40;pi++){ var ang=pi/40*6.283, px=Math.cos(ang)*117, pz=Math.sin(ang)*117;
          cyl(RG,0.26,3.4,std(0x4a3a28),px,pz); var pm2=new THREE.Mesh(new THREE.ConeGeometry(1.9,4.6,7),std(0x3a5228)); pm2.position.set(px,5.4,pz); RG.g.add(pm2); }
        var hillM2=new THREE.MeshStandardMaterial({color:0x6a8a48,roughness:1});
        for(var hv2=0;hv2<12;hv2++){ var hm4=new THREE.Mesh(new THREE.SphereGeometry(26+Math.random()*14,10,7),hillM2); hm4.scale.y=0.28; hm4.position.set(Math.cos(hv2*0.52)*165,0,Math.sin(hv2*0.52)*165); RG.g.add(hm4); }
        // POI names for the minimap
        var rgPois=[{x:0,z:0,name:'CHECKPOINT'},{x:-72,z:-62,name:'DEPOT'},{x:-62,z:28,name:'VILLAGE'},{x:68,z:-68,name:'RADAR HILL'},{x:16,z:-64,name:'LUMBER MILL'},{x:6,z:88,name:'AIRFIELD'},{x:86,z:36,name:'QUARRY'}];
        mapExtras.region={group:RG.g,colliders:RG.c,obstacles:RG.o,floors:RG.f,pois:rgPois};
      })();
      function setMapExtras(key){
        for(var k in mapExtras) mapExtras[k].group.visible = (k===key);
        colliders.length=0; obstacles.length=0; floors.length=0;
        if(key==='yard'){ baseColliders.forEach(function(c){ colliders.push(c); }); baseObstacles.forEach(function(m){ obstacles.push(m); }); } // square range keeps the concrete shell
        var ex=mapExtras[key];
        if(ex){ ex.colliders.forEach(function(c){ colliders.push(c); }); ex.obstacles.forEach(function(m){ obstacles.push(m); }); if(ex.floors) ex.floors.forEach(function(f){ floors.push(f); });
          if(!ex.autoW){ ex.autoW=true; var w=(ex.wps||[]).slice();
            var bb=(MAPCFG[key]&&MAPCFG[key].bounds)||[-30,-30,30,30];
            for(var gx=bb[0]+4;gx<=bb[2]-4;gx+=6) for(var gz=bb[1]+4;gz<=bb[3]-4;gz+=6){ var ok=true; for(var i=0;i<colliders.length;i++){ var c=colliders[i]; if(Math.abs(gx-c.x)<c.hw+0.9 && Math.abs(gz-c.z)<c.hd+0.9){ ok=false; break; } } if(ok) w.push({x:gx,z:gz}); }
            ex.wps=w; } }
      }

      /* ================= Gun viewmodel — STANDARD 3D rifle (rebuilds per weapon) ================= */
      var gun = new THREE.Group();
      var gunMat = new THREE.MeshStandardMaterial({color:0x22262a, roughness:0.42, metalness:0.34, bumpMap:metalBump(), bumpScale:0.06, envMapIntensity:0.85});
      var gunMat2= new THREE.MeshStandardMaterial({color:0x33383e, roughness:0.5, metalness:0.3, envMapIntensity:0.7});
      var gripMat= new THREE.MeshStandardMaterial({color:0x232527, roughness:0.82, metalness:0.06, envMapIntensity:0.7});
      var brassMat=new THREE.MeshStandardMaterial({color:0xc9a227, roughness:0.3, metalness:0.9, envMapIntensity:1.3});
      var gloveMat=new THREE.MeshStandardMaterial({color:0x33302a, roughness:0.88, envMapIntensity:0.6});
      var skinMat2=new THREE.MeshStandardMaterial({color:0x8a5f3d, roughness:0.65});
      pbrInto(gunMat,'metalplate',0.7,0.7,true,true); // machined-steel micro relief; w.col tint still applies
      var flash, flashLight, muzzleZ=-1.25;
      var flashTex=(function(){ var cc=mkCanvas(128,128), c=cc[0], g=cc[1]; g.translate(64,64); var rg=g.createRadialGradient(0,0,2,0,0,62); rg.addColorStop(0,'rgba(255,255,240,1)'); rg.addColorStop(0.25,'rgba(255,196,90,0.95)'); rg.addColorStop(0.6,'rgba(255,120,30,0.45)'); rg.addColorStop(1,'rgba(255,80,10,0)'); g.fillStyle=rg; g.fillRect(-64,-64,128,128); g.fillStyle='rgba(255,220,150,0.95)'; for(var fi=0;fi<4;fi++){ g.save(); g.rotate(fi*Math.PI/2+0.4); g.beginPath(); g.moveTo(0,-6); g.lineTo(58,0); g.lineTo(0,6); g.closePath(); g.fill(); g.restore(); } var t=new THREE.CanvasTexture(c); return t; })();
      /* real weapon models (Quaternius CC0, assets/models/weapons/) — the GLB clone
         attaches into the gun group so sway/ADS/reload animation rides along for free;
         the procedural body is the instant fallback and hides when the GLB lands */
      var GUN_GLB={m4:'rifle',smg:'smg',sniper:'sniper',shotgun:'shotgun',pistol:'pistol',revolver:'revolver'};
      function gunGLB(wkey,w,keep){
        var id=GUN_GLB[wkey]; if(!id) return;
        var gen=(gun.userData.glbGen=(gun.userData.glbGen||0)+1); // only the latest build may attach
        kitProp('weapons/'+id+'.glb',function(src){
          if(gun.userData.glbW!==wkey||gen!==gun.userData.glbGen||gun.userData.glb) return; // rebuilt meanwhile / already attached
          var gm=src.clone(true);
          var bb=new THREE.Box3().setFromObject(gm), sz=new THREE.Vector3(); bb.getSize(sz);
          gm.rotation.y=Math.PI/2;                      // Quaternius guns face +X — swing muzzle to -Z
          var want=(wkey==='pistol')?0.50:(wkey==='revolver')?0.62:0.76+w.len*0.70;
          gm.scale.setScalar(want/Math.max(sz.x,0.001));
          var bb2=new THREE.Box3().setFromObject(gm);
          gm.position.set(-(bb2.min.x+bb2.max.x)/2, -(bb2.min.y+bb2.max.y)/2-0.01, 0.22-bb2.max.z);
          gm.traverse(function(m){ if(m.isMesh){ m.castShadow=false; m.frustumCulled=false; } });
          gun.add(gm); gun.userData.glb=gm;
          gun.children.forEach(function(c){ if(keep.indexOf(c)<0&&c!==gm) c.visible=false; });
          // seat the gloved hands on the GLB's real grip points (fractions of its z-length; stock end sits at +0.22)
          var _gl=bb2.max.z-bb2.min.z, _pis=(wkey==='pistol'||wkey==='revolver');
          if(gun.userData.handR){ gun.userData.handR.position.set(_pis?0.045:0.012, _pis?-0.055:-0.125, 0.22-_gl*(_pis?0.05:0.16)); gun.userData.handR.rotation.z=_pis?-0.45:0; }
          if(gun.userData.handL){ gun.userData.handL.position.set(0,-0.115,0.22-_gl*0.60); gun.userData.hl=gun.userData.handL.position.clone(); }
          // stop the reload anim from re-showing/moving hidden procedural parts
          gun.userData.mag=gun.userData.bolt=gun.userData.pump=null;
          muzzleZ=0.22-want;                            // emit flash/tracers from the real muzzle
          if(flash){ flash.position.set(0,0.015,muzzleZ-0.08); if(gun.userData.flash2) gun.userData.flash2.position.copy(flash.position); }
          if(flashLight) flashLight.position.set(0,0,muzzleZ);
          try{ applySkin(); }catch(e){}
        });
      }
      function buildGun(wkey){
        while(gun.children.length) gun.remove(gun.children[0]);
        var w=WEAPONS[wkey], GU=gun.userData; GU.mag=GU.handL=GU.handR=GU.bolt=GU.pump=null; GU.glbW=wkey; GU.glb=null;
        gunMat.color.setHex(w.col);
        function gbox(wd,h,d,mat,x,y,z,rx){ var m=new THREE.Mesh(new THREE.BoxGeometry(wd,h,d),mat); m.position.set(x,y,z); if(rx) m.rotation.x=rx; m.castShadow=false; gun.add(m); return m; }
        function gcyl(rt,rb,hh,mat,x,y,z,axis){ var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,hh,16),mat); if(axis==='z') m.rotation.x=Math.PI/2; if(axis==='x') m.rotation.z=Math.PI/2; m.position.set(x,y,z); gun.add(m); return m; }
        function mkFlash(){
          flash = new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.5), new THREE.MeshBasicMaterial({map:flashTex, transparent:true, opacity:0, blending:THREE.AdditiveBlending, depthWrite:false, side:THREE.DoubleSide}));
          flash.position.set(0,0.015,muzzleZ-0.08); gun.add(flash);
          var f2=new THREE.Mesh(new THREE.PlaneGeometry(0.38,0.38), flash.material); f2.rotation.z=Math.PI/3; f2.position.copy(flash.position); gun.add(f2); gun.userData.flash2=f2;
          flashLight = new THREE.PointLight(0xffb050, 0, 11); flashLight.position.set(0,0,muzzleZ); gun.add(flashLight);
        }
        var L=w.len;
        // === COMPACT PISTOL — slide, frame, grip, trigger guard ===
        if(wkey==='pistol'||wkey==='revolver'){
          gbox(0.055,0.07,0.34, gunMat, 0,0.02,-0.10);                    // slide
          gbox(0.05,0.05,0.30, gunMat2, 0,-0.015,-0.10);                 // frame under slide
          gcyl(0.014,0.014,0.10, gunMat, 0,0.02,-0.30,'z');              // barrel stub
          muzzleZ=-0.36;
          var pg=gbox(0.055,0.17,0.085, gripMat, 0,-0.115,0.02); pg.rotation.x=0.24; // grip
          gbox(0.014,0.05,0.014, gunMat2, 0,-0.06,-0.09);                // trigger
          gbox(0.05,0.02,0.10, gunMat2, 0,-0.04,-0.06);                  // trigger guard top
          gbox(0.06,0.025,0.06, gunMat2, 0,-0.205,0.045);                // mag base plate
          gbox(0.012,0.028,0.012, gunMat, 0,0.062,-0.24);                // front post
          gbox(0.03,0.02,0.012, gunMat, 0,0.062,0.02);                   // rear sight
          GU.mag=gbox(0.045,0.14,0.07, gunMat2, 0,-0.12,0.015); GU.magY=GU.mag.position.y;
          GU.bolt=gbox(0.055,0.02,0.06, gunMat2, 0,0.058,-0.16); GU.boltZ=GU.bolt.position.z;
          GU.handR=hand(0.01,-0.155,0.065, 0.35);
          mkFlash();
          gun.scale.setScalar(1); // w.scale=0.55 was never applied pre-GLB; pin 1 so a prior weapon's scale can't leak in
          gunGLB(wkey,w,[flash,gun.userData.flash2,flashLight,GU.handR]);
          return;
        }
        // === STANDARD 3D RIFLE — textbook FPS viewmodel proportions ===
        // Receiver (standard box), top rail, handguard, barrel, muzzle — nothing exotic
        gbox(0.09,0.13,0.56, gunMat, 0,0,-0.18);                       // receiver
        gbox(0.05,0.025,0.52, gunMat2, 0,0.078,-0.18);                 // picatinny rail
        gbox(0.08,0.09,L*0.38, gunMat2, 0,0.01,-0.22-L*0.28);          // handguard
        gcyl(0.016,0.016,L*0.32, gunMat, 0,0.015,-0.48-L*0.55,'z');    // barrel
        muzzleZ=-0.52-L*0.70;
        gcyl(0.026,0.026,0.11, gunMat2, 0,0.015,muzzleZ+0.04,'z');     // muzzle brake
        gbox(0.04,0.06,0.06, gunMat, 0,0.028,-0.52-L*0.40);            // gas block / front post base
        gbox(0.012,0.04,0.012, gunMat, 0,0.075,-0.52-L*0.40);          // front post
        // Stock, grip, magazine — standard shapes
        gbox(0.07,0.11,0.27, gunMat, 0,-0.005,0.22);                   // stock
        gbox(0.065,0.04,0.05, gripMat, 0,-0.02,0.36);                  // butt pad
        var grip=gbox(0.06,0.19,0.09, gripMat, 0,-0.145,0.04); grip.rotation.x=0.32; // pistol grip
        gbox(0.016,0.06,0.016, gunMat2, 0,-0.095,-0.055);              // trigger
        var magLen=wkey==='smg'?0.30:0.23;
        var mag=gbox(0.055,magLen,0.08, gunMat2, 0,-0.15-magLen*0.30,-0.17); mag.rotation.x=0.12; GU.mag=mag; GU.magY=mag.position.y; // magazine
        var bolt=gbox(0.03,0.026,0.05, gunMat2, 0.058,0.03,-0.06); GU.bolt=bolt; GU.boltZ=bolt.position.z; // charging handle
        // Per-weapon standard furniture only
        if(wkey==='shotgun'){ GU.pump=gbox(0.065,0.05,0.40, gripMat, 0,-0.05,-0.60); GU.pumpZ=GU.pump.position.z; }        // pump
        else if(wkey!=='sniper'){ var fg=gbox(0.048,0.12,0.05, gripMat, 0,-0.095,-0.50); fg.rotation.x=0.12; } // foregrip
        // Sight — standard red-dot, or standard scope for the sniper
        if(wkey==='sniper'){
          gbox(0.05,0.04,0.10, gunMat2, 0,0.10,-0.18);
          gcyl(0.038,0.042,0.22, gunMat, 0,0.145,-0.22,'z');           // scope tube
          gcyl(0.028,0.028,0.03, new THREE.MeshStandardMaterial({color:0x7fb8cc, roughness:0.1, metalness:0.3}), 0,0.145,-0.34,'z'); // lens
        } else {
          gbox(0.052,0.08,0.13, gunMat2, 0,0.12,-0.20);                // red-dot housing
          var glass=new THREE.Mesh(new THREE.PlaneGeometry(0.036,0.048), new THREE.MeshBasicMaterial({color:0x9fd8ee, transparent:true, opacity:0.32, side:THREE.DoubleSide})); glass.position.set(0,0.13,-0.265); gun.add(glass);
          var dot=new THREE.Mesh(new THREE.SphereGeometry(0.0055,8,8), new THREE.MeshBasicMaterial({color:0xff2a1a})); dot.position.set(0,0.13,-0.24); gun.add(dot);
        }
        // Standard gloved hands — simple sphere palm + capsule fingers, same for every gun
        function hand(x,y,z,rx){
          var hg=new THREE.Group();
          var palm=new THREE.Mesh(new THREE.SphereGeometry(0.05,12,10), gloveMat); palm.scale.set(1,0.72,1.2); hg.add(palm);
          for(var fi2=0;fi2<4;fi2++){ var fin=new THREE.Mesh(new THREE.CapsuleGeometry(0.012,0.032,2,8), gloveMat); fin.position.set(-0.028+fi2*0.019,-0.042,0.026); fin.rotation.x=1.15; hg.add(fin); }
          var cuff=new THREE.Mesh(new THREE.CylinderGeometry(0.052,0.057,0.08,12), new THREE.MeshStandardMaterial({map:camoTexture(), roughness:0.95})); cuff.position.set(0,0.015,0.095); cuff.rotation.x=Math.PI/2.3; hg.add(cuff);
          hg.position.set(x,y,z); hg.rotation.set(rx||0,0,0); gun.add(hg); return hg;
        }
        var hr=hand(0.005,-0.185,0.05, 0.3); GU.handR=hr;
        var hl=(wkey==='shotgun')? hand(0,-0.08,-0.60, 0) : hand(0,-0.14,-0.50, 0.15); GU.handL=hl; GU.hl=hl.position.clone();
        mkFlash();
        gun.scale.setScalar(w.scale);
        gunGLB(wkey,w,[flash,gun.userData.flash2,flashLight,hr,hl]);
        try{ applySkin(); }catch(e){} // re-assert equipped skin — SKINS/LO aren't initialized on the very first buildGun call
      }
      buildGun('m4');
      gun.position.set(0.26,-0.24,-0.45);
      camera.add(gun); scene.add(camera);
      // viewmodel fill light — small warm point light riding with the camera so the gun
      // always reads its material (sun angle alone leaves the receiver in its own shadow)
      var vmLight=new THREE.PointLight(0xfff0dd, 0.55, 1.6, 1.8); vmLight.position.set(0.15,0.28,0.1); camera.add(vmLight);

      /* ================= Weapon skins — procedural wraps, unlocked by career level ================= */
      // A skin is a generated canvas texture applied over the shared gun materials plus a
      // metal/roughness tweak — no extra models needed. DEATHBOX sells these as mints; ours
      // are career-rank unlocks.
      var SKINS=[
        {id:'issue',   name:'STANDARD ISSUE', rar:'ISSUE',     lvl:1},
        {id:'desert',  name:'DESERT DIGITAL', rar:'COMMON',    lvl:4,  kind:'pixel',  pal:['#8a744e','#b09a6e','#cbbc90','#6e5c3c']},
        {id:'woodland',name:'WOODLAND',       rar:'COMMON',    lvl:6,  kind:'blotch', pal:['#3d4a2a','#5a6b3a','#2a331e','#70804c']},
        {id:'arctic',  name:'ARCTIC OPS',     rar:'RARE',      lvl:9,  kind:'pixel',  pal:['#b8bec6','#e8ecf0','#8a929c','#cdd3da']},
        {id:'tiger',   name:'RED TIGER',      rar:'RARE',      lvl:12, kind:'stripe', pal:['#7a1a12','#3a0f0c','#b03424','#57180e']},
        {id:'hazard',  name:'HAZARD',         rar:'RARE',      lvl:14, kind:'hazard', pal:['#e07818','#1c1c1e']},
        {id:'carbon',  name:'CARBON WEAVE',   rar:'EPIC',      lvl:16, kind:'weave',  pal:['#14161a','#2a2e36','#0c0e12','#1e222a']},
        {id:'gold',    name:'GOLD PLATE',     rar:'LEGENDARY', lvl:20, kind:'plate',  pal:['#c89828','#f0d060','#8a6818','#e8bc40'], metal:0.92, rough:0.24}
      ];
      var _skinTexC={};
      function skinCanvas(s){
        var cc=mkCanvas(128,128), c=cc[0], g=cc[1], pal=s.pal, i;
        g.fillStyle=pal[0]; g.fillRect(0,0,128,128);
        if(s.kind==='pixel'){ for(i=0;i<700;i++){ g.fillStyle=pal[1+((Math.random()*(pal.length-1))|0)]; g.fillRect((Math.random()*32|0)*4,(Math.random()*32|0)*4,4,4); } }
        else if(s.kind==='blotch'){ for(i=0;i<46;i++){ g.fillStyle=pal[1+((Math.random()*(pal.length-1))|0)]; g.beginPath(); g.ellipse(Math.random()*128,Math.random()*128,8+Math.random()*20,4+Math.random()*10,Math.random()*3.2,0,6.29); g.fill(); } }
        else if(s.kind==='stripe'){ g.lineCap='round'; for(i=0;i<26;i++){ g.strokeStyle=pal[1+((Math.random()*(pal.length-1))|0)]; g.lineWidth=2+Math.random()*5; g.beginPath(); var sx=Math.random()*128,sy=Math.random()*128; g.moveTo(sx,sy); g.quadraticCurveTo(sx+14-Math.random()*28,sy+18,sx+6-Math.random()*12,sy+34+Math.random()*16); g.stroke(); } }
        else if(s.kind==='hazard'){ g.save(); g.rotate(-0.6); g.fillStyle=pal[1]; for(i=-4;i<12;i++) g.fillRect(i*22,-40,11,220); g.restore(); }
        else if(s.kind==='weave'){ for(var y2=0;y2<64;y2++) for(var x2=0;x2<64;x2++){ g.fillStyle=pal[((x2+y2)%2===0)?1:2]; g.fillRect(x2*2,y2*2,2,2); } for(i=0;i<24;i++){ g.fillStyle=pal[3]; g.fillRect(Math.random()*128,Math.random()*128,3,3); } }
        else if(s.kind==='plate'){ for(i=0;i<340;i++){ g.fillStyle=pal[1+((Math.random()*(pal.length-1))|0)]; g.globalAlpha=0.25+Math.random()*0.3; g.fillRect(Math.random()*128,Math.random()*128,2+Math.random()*7,1+Math.random()*3); } g.globalAlpha=1; }
        // edge wear — a few scratches so the wrap reads as used metal, not flat print
        g.strokeStyle='rgba(200,200,200,0.16)'; g.lineWidth=1;
        for(i=0;i<14;i++){ g.beginPath(); var ex=Math.random()*128,ey=Math.random()*128; g.moveTo(ex,ey); g.lineTo(ex+8-Math.random()*16,ey+3-Math.random()*6); g.stroke(); }
        return c;
      }
      function skinTexOf(s){ if(!s.pal) return null; if(!_skinTexC[s.id]){ var t=new THREE.CanvasTexture(skinCanvas(s)); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(2,2); _skinTexC[s.id]=t; } return _skinTexC[s.id]; }
      function curSkin(){ for(var i=0;i<SKINS.length;i++) if(SKINS[i].id===LO.skin) return SKINS[i]; return SKINS[0]; }
      function applySkin(){
        var s=curSkin(), tex=skinTexOf(s);
        gunMat.map=tex||null; gunMat.color.setHex(tex?0xffffff:curW().col);
        gunMat.metalness=(s.metal!==undefined)?s.metal:0.34; gunMat.roughness=(s.rough!==undefined)?s.rough:0.42; gunMat.needsUpdate=true;
        gunMat2.map=tex||null; gunMat2.color.setHex(tex?0xcccccc:0x33383e);
        gunMat2.metalness=(s.metal!==undefined)?s.metal*0.85:0.3; gunMat2.roughness=(s.rough!==undefined)?Math.min(0.9,s.rough+0.18):0.5; gunMat2.needsUpdate=true;
        // tint the TPS body's gun to match — the model you see in third person wears your skin
        try{ if(tpsBot&&tpsBot.mesh.userData.gun) tintGunMesh(tpsBot.mesh.userData.gun, s.pal? s.pal[1] : null); }catch(e){}
        try{ if(gun.userData.glb) tintGunMesh(gun.userData.glb, s.pal? s.pal[1] : null); }catch(e){}
      }
      // tint a GLB gun (bots / TPS body) — clones each material once, multiplies its color.
      // hex=null restores the gun's original tint record.
      function tintGunMesh(node, hex){
        if(!node) return;
        node.traverse(function(m){
          if(!m.isMesh) return;
          var ms=Array.isArray(m.material)?m.material:[m.material];
          var out=ms.map(function(mt){
            if(!mt||!mt.color) return mt;
            if(!mt.userData._skinBase){ var c=mt.clone(); c.userData._skinBase=c.color.getHex(); mt=c; }
            mt.color.setHex(hex? mulHex(mt.userData._skinBase,hex) : mt.userData._skinBase);
            return mt;
          });
          m.material=Array.isArray(m.material)?out:out[0];
        });
      }
      function mulHex(a,b){ var ca=new THREE.Color(a), cb=new THREE.Color(b); return ca.multiply(cb).lerp(cb,0.25).getHex(); }

      /* ================= Bots — STANDARD 3D soldiers (textbook humanoid, 1.80 m) ================= */
      var camoTexShared=camoTexture();
      var botBodyMat = new THREE.MeshStandardMaterial({map:camoTexShared, roughness:0.92, metalness:0.02});
      var botDarkMat = new THREE.MeshStandardMaterial({color:0x2c2f33, roughness:0.82, metalness:0.12});
      var botVestMat = new THREE.MeshStandardMaterial({color:0x2f3538, roughness:0.85});
      var botHeadMat = new THREE.MeshStandardMaterial({color:0x9a6b42, roughness:0.62, metalness:0});
      var botVisorMat= new THREE.MeshStandardMaterial({color:0x9fd8ee, roughness:0.2, metalness:0.4});
      var botBootMat = new THREE.MeshStandardMaterial({color:0x1e1a16, roughness:0.9});
      var BOT_TINTS=[0xffffff,0xc2c9a4,0xcfc0a0,0xa9bacb,0xc7b0a8,0x9fae8e];
      function makeBotMesh(){
        var g=new THREE.Group();
        var bodyMat=botBodyMat.clone(); bodyMat.color.set(BOT_TINTS[(Math.random()*BOT_TINTS.length)|0]); // per-bot camo tint — squads read as individuals
        var vestMat=botVestMat.clone(); vestMat.color.offsetHSL((Math.random()-0.5)*0.05,0,(Math.random()-0.5)*0.16);
        var headMat=botHeadMat.clone(); headMat.color.offsetHSL((Math.random()-0.5)*0.03,(Math.random()-0.5)*0.12,(Math.random()-0.5)*0.12); // skin tone variety
        var ownMats=[bodyMat,vestMat,headMat]; // per-bot clones — disposable when the bot is removed (shared mats like botDarkMat are not)
        function B(w,h,d){ return new THREE.BoxGeometry(w,h,d); }
        function CAP(r,len){ return new THREE.CapsuleGeometry(r,len,4,12); }
        function add(geo,mat,parent,x,y,z){ var m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.castShadow=true; (parent||g).add(m); return m; }
        // ===== STANDARD HUMANOID — 1.80 m, game-engine template proportions =====
        // Legs: hip pivot at 0.90 m. Thigh 0.45, shin 0.45, standard boot box.
        function makeLeg(side){
          var hip=new THREE.Group(); hip.position.set(0.13*side,0.90,0); g.add(hip);
          add(CAP(0.085,0.26), bodyMat, hip, 0,-0.21,0);                 // thigh
          var shin=new THREE.Group(); shin.position.y=-0.44; hip.add(shin);
          add(CAP(0.068,0.24), bodyMat, shin, 0,-0.19,0);                // shin
          add(new THREE.SphereGeometry(0.075,10,8), botDarkMat, shin, 0,-0.01,0.04); // knee pad
          add(B(0.12,0.09,0.29), botBootMat, shin, 0,-0.415,0.05);          // boot
          hip.userData.shin=shin; return hip;
        }
        var legL=makeLeg(-1), legR=makeLeg(1);
        // Pelvis + torso: standard boxes, vest is a slightly larger box shell
        var pelvis=add(CAP(0.18,0.12), bodyMat, g, 0,0.97,0); pelvis.scale.set(1.2,0.65,0.8);
        var torso=add(B(0.52,0.58,0.28), bodyMat, g, 0,1.30,0);          // torso (hit-flash target)
        add(B(0.54,0.42,0.32), vestMat, g, 0,1.32,0);                    // plate vest shell
        add(B(0.36,0.40,0.14), botDarkMat, g, 0,1.32,-0.24);                // backpack
        [-0.14,0,0.14].forEach(function(px){ add(B(0.10,0.15,0.05), botDarkMat, g, px,1.22,0.185); }); // mag pouches
        add(B(0.54,0.07,0.30), botDarkMat, g, 0,1.02,0);                    // belt
        // Arms: shoulder pivot at 1.52 m, upper arm + elbow + forearm — standard pose holding rifle
        function makeArm(side){
          var sh=new THREE.Group(); sh.position.set(0.33*side,1.52,0); g.add(sh);
          add(new THREE.SphereGeometry(0.085,10,8), bodyMat, sh, 0,0,0); // shoulder
          add(CAP(0.065,0.20), bodyMat, sh, 0,-0.15,0);                  // upper arm
          var el2=new THREE.Group(); el2.position.y=-0.30; sh.add(el2);
          add(CAP(0.055,0.18), bodyMat, el2, 0,-0.13,0);                 // forearm
          add(new THREE.SphereGeometry(0.055,10,8), botDarkMat, el2, 0,-0.28,0); // glove/hand
          sh.userData.elbow=el2; return sh;
        }
        var armL=makeArm(-1), armR=makeArm(1);
        armL.rotation.set(-0.95,0,0.35); armL.userData.elbow.rotation.x=-0.55;
        armR.rotation.set(-0.80,0,-0.50); armR.userData.elbow.rotation.x=-0.95;
        // Team colour band — flat red box on each upper arm (standard team marker, no glow)
        [armL,armR].forEach(function(a){ var bm=new THREE.MeshStandardMaterial({color:0xb03024, roughness:0.7}); ownMats.push(bm); add(B(0.16,0.09,0.16), bm, a, 0,-0.14,0); });
        // Head group at 1.68 m: standard sphere head + helmet half-sphere + flat visor box
        var headG=new THREE.Group(); headG.position.set(0,1.70,0); g.add(headG);
        var head=add(new THREE.SphereGeometry(0.155,18,14), headMat, headG, 0,0,0);
        add(new THREE.SphereGeometry(0.172,18,12,0,Math.PI*2,0,Math.PI*0.55), botDarkMat, headG, 0,0.03,0); // helmet
        add(new THREE.CylinderGeometry(0.18,0.19,0.025,18), botDarkMat, headG, 0,0.055,0); // helmet brim
        add(B(0.23,0.07,0.04), botVisorMat, headG, 0,0.01,0.135);           // visor / goggles
        add(B(0.05,0.10,0.08), botDarkMat, g, -0.165,1.70,0); add(B(0.05,0.10,0.08), botDarkMat, g, 0.165,1.70,0); // headset
        // Standard rifle in hands: receiver box + magazine + stock + barrel cylinder + sight box
        var rifle=new THREE.Group(); rifle.position.set(0.08,1.18,0.34); rifle.rotation.set(0.06,-0.12,0); g.add(rifle);
        function rb(w,h,d,mat,x,y,z){ var m=new THREE.Mesh(B(w,h,d),mat); m.position.set(x,y,z); m.castShadow=true; rifle.add(m); return m; }
        rb(0.07,0.11,0.52, botDarkMat, 0,0,0); rb(0.05,0.19,0.08, botDarkMat, 0,-0.12,-0.05); rb(0.06,0.09,0.20, botDarkMat, 0,-0.01,0.20);
        var rbar=new THREE.Mesh(new THREE.CylinderGeometry(0.016,0.016,0.34,10), botDarkMat); rbar.rotation.x=Math.PI/2; rbar.position.set(0,0.02,0.42); rifle.add(rbar);
        rb(0.05,0.07,0.10, botDarkMat, 0,0.10,0.02);
        // Health bar (billboarded planes — unchanged interface)
        var barBg=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.11), new THREE.MeshBasicMaterial({color:0x101010, transparent:true, opacity:0.85, depthWrite:false}));
        barBg.position.set(0,2.06,0); g.add(barBg);
        var barFg=new THREE.Mesh(new THREE.PlaneGeometry(0.84,0.07), new THREE.MeshBasicMaterial({color:0xe0523a, depthWrite:false}));
        barFg.position.set(0,2.06,0.01); g.add(barFg);
        g.userData={legL:legL,legR:legR,torso:torso,head:head,barBg:barBg,barFg:barFg,gun:rifle,armL:armL,armR:armR,headG:headG,shinL:legL.userData.shin,shinR:legR.userData.shin,bodyMat:bodyMat,ownMats:ownMats};
        return g;
      }
      /* ===== Rigged soldier model: CC0 "Character Soldier" by Quaternius (assets/models/soldier.glb).
         Bots use makeBotMesh() until it has loaded, or if it fails to load. ===== */
      var SOLDIER={gltf:null, clips:{}, guns:['AK','SMG','Shotgun','Sniper'], loading:false};
      var SOL_EXTRA=[
        {url:'assets/models/soldier_swat.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/soldier_green.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_punk.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_casual.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_hoodie.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_worker.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_farmer.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_suit.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_adventurer.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_beach.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_king.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true},
        {url:'assets/models/char_astronaut.glb', dst:{gltf:null, clips:{}, loading:false}, needGun:true}];
      // per-rig clip names — soldier.glb and the SWAT/green variants name their clips differently
      var SOL_CLIPMAP={base:{legsRun:'Run_Gun',legsIdle:'Idle',armsRun:'Run_Gun',armsIdle:'Idle',armsAim:'Idle_Shoot',death:'Death',hit:'HitReact'},
                       alt:{legsRun:'Run',legsIdle:'Idle',armsRun:'Run_Shoot',armsIdle:'Idle',armsAim:'Idle_Gun_Pointing',armsPoint:'Idle_Gun',armsFire:'Idle_Gun_Shoot',wave:'Wave',roll:'Roll',death:'Death',hit:'HitRecieve',legsL:'Run_Left',legsR:'Run_Right',legsB:'Run_Back',legsW:'Walk'}};
      function loadSoldierRig(url, dst, map, needGun){ try{
        if(!THREE.GLTFLoader || !THREE.SkeletonUtils || dst.loading || dst.gltf) return; dst.loading=true;
        new THREE.GLTFLoader().load(url, function(gl){
          var C=dst.clips; gl.animations.forEach(function(c){ C[c.name.split('|').pop()]=c; });
          // split clips so legs (run/idle) and arms (aim/low-ready) animate independently
          var UP=/^(Abdomen|Torso|Chest|Neck|Head|Shoulder|UpperArm|LowerArm|Wrist|Hand|Pinky|Middle|Index|Thumb)/;
          function part(c,up){ return c?new THREE.AnimationClip(c.name+(up?'_U':'_L'), c.duration, c.tracks.filter(function(t){ return UP.test(t.name.split('.')[0])===up; })):null; }
          dst.parts={legsRun:part(C[map.legsRun],false), legsIdle:part(C[map.legsIdle],false),
                     legsL:part(C[map.legsL],false), legsR:part(C[map.legsR],false), legsB:part(C[map.legsB],false), legsW:part(C[map.legsW],false),
                     armsRun:part(C[map.armsRun],true), armsIdle:part(C[map.armsIdle],true), armsAim:part(C[map.armsAim],true),
                     armsPoint:part(C[map.armsPoint],true), armsFire:part(C[map.armsFire],true), armsWave:part(C[map.wave],true)};
          if(!dst.parts.legsRun||!dst.parts.armsAim){ dst.loading=false; console.warn('Soldier rig '+url+' missing expected clips — skipped.'); return; }
          dst.hitClip=C[map.hit]||null; dst.deathClip=C[map.death]||null;
          dst.needGun=needGun; dst.gltf=gl;
          if(needGun) return; // no embedded weapons — OPB rifle bolts to Wrist.R at build time
          // per-gun barrel axis and muzzle point (gun-local), measured in the aim pose, so bots can steer the real barrel onto the target
          var aimC=C[map.armsAim]; if(!aimC) return;
          var tmp=THREE.SkeletonUtils.clone(gl.scene), tm=new THREE.AnimationMixer(tmp); tm.clipAction(aimC).play(); tm.update(0.01); tmp.updateMatrixWorld(true);
          dst.gunInfo={};
          dst.guns=dst.guns.filter(function(n){ return gl.scene.getObjectByName(n); });
          dst.guns.forEach(function(name){
            var gn=tmp.getObjectByName(name); if(!gn) return;
            var bb=new THREE.Box3(), inv=gn.matrixWorld.clone().invert(), mtx=new THREE.Matrix4();
            gn.traverse(function(o){ if(!o.isMesh) return; if(!o.geometry.boundingBox) o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox.clone().applyMatrix4(mtx.multiplyMatrices(inv,o.matrixWorld))); });
            var sz=bb.getSize(new THREE.Vector3()), axis=new THREE.Vector3();
            if(sz.x>=sz.y&&sz.x>=sz.z) axis.set(1,0,0); else if(sz.y>=sz.z) axis.set(0,1,0); else axis.set(0,0,1);
            if(axis.clone().applyQuaternion(gn.getWorldQuaternion(new THREE.Quaternion())).z<0) axis.negate();
            dst.gunInfo[name]={axis:axis, muzzle:bb.getCenter(new THREE.Vector3()).addScaledVector(axis,axis.dot(sz)*Math.sign(axis.x+axis.y+axis.z)*0.5)};
          });
        }, undefined, function(err){ dst.loading=false; console.warn('Soldier model failed to load, using built-in bots.', err); });
      }catch(e){} }
      function loadQuaterniusSoldier(){
        // staggered — 13 GLB parses in one burst froze the boot; one every ~150ms keeps frames alive
        loadSoldierRig('assets/models/soldier.glb', SOLDIER, SOL_CLIPMAP.base, false);
        var _qi=0; (function _qnext(){ if(_qi>=SOL_EXTRA.length) return;
          loadSoldierRig(SOL_EXTRA[_qi].url, SOL_EXTRA[_qi].dst, SOL_CLIPMAP.alt, true); _qi++;
          setTimeout(_qnext,150); })();
      }
      function pickSolRig(){ var r=[SOLDIER]; SOL_EXTRA.forEach(function(d){ r.push(d.dst); }); r=r.filter(function(x){ return x.gltf; }); return r.length?r[(Math.random()*r.length)|0]:null; }
      function makeModelBot(rig){
        rig=rig||SOLDIER;
        var g=new THREE.Group();
        var m=THREE.SkeletonUtils.clone(rig.gltf.scene); g.add(m);
        var mixer=new THREE.AnimationMixer(m), P=rig.parts, acts={};
        for(var k in P) if(P[k]) acts[k]=mixer.clipAction(P[k]);
        acts.hit=rig.hitClip?mixer.clipAction(rig.hitClip):null; acts.death=rig.deathClip?mixer.clipAction(rig.deathClip):null;
        if(acts.hit) acts.hit.setLoop(THREE.LoopOnce,1);
        if(acts.death){ acts.death.setLoop(THREE.LoopOnce,1); acts.death.clampWhenFinished=true; }
        if(rig.clips && rig.clips['Roll']){ acts.roll=mixer.clipAction(rig.clips['Roll']); acts.roll.setLoop(THREE.LoopOnce,1); acts.roll.clampWhenFinished=true; } // full-body — the slide dive
        if(acts.legsRun) acts.legsRun.play(); if(acts.armsRun) acts.armsRun.play(); mixer.update(Math.random()*0.7);
        // normalize by BONE span after a mixer tick — raw geometry bounds lie when the armature carries its own scale
        m.updateMatrixWorld(true);
        var _hb=m.getObjectByName('Head')||m.getObjectByName('Neck'), _fb=m.getObjectByName('Foot.L')||m.getObjectByName('PT.L');
        var _mh=_hb?(_hb.getWorldPosition(new THREE.Vector3()).y-(_fb?Math.min(0.2,_fb.getWorldPosition(new THREE.Vector3()).y):0)):0;
        rig._h=+_mh.toFixed(2); m.scale.setScalar(_mh>0.3&&_mh<20?1.75/_mh:0.84); m.updateMatrixWorld(true);
        var bones={}; m.traverse(function(o){ if(o.isBone){ var bn=o.name.replace(/[\s._-]/g,'').replace(/^Hand([LR])$/,'Wrist$1');
          if(/^(Abdomen|Torso|Neck|Index1R|Hips|Shoulder[LR]|UpperArm[LR]|LowerArm[LR]|Wrist[LR])$/.test(bn)&&!bones[bn]) bones[bn]=o; } });
        var gun=null, gunName=null;
        if(rig.needGun){
          var wrist=bones.WristR||m.getObjectByName('Wrist.R')||m.getObjectByName('WristR');
          var holder=new THREE.Group(); g.add(holder); // code-driven gun mount — same architecture as the OPB gunHolder
          if(wrist&&OPB.guns.rifle){ gun=OPB.guns.rifle.clone(true);
            holder.add(gun); g.updateMatrixWorld(true);
            var _gb=new THREE.Box3().setFromObject(gun).getSize(new THREE.Vector3()), _gl=Math.max(_gb.x,_gb.y,_gb.z);
            if(_gl>0.01) gun.scale.setScalar(0.95/_gl); // absolute: rifle lands ~0.95m no matter what the armature carries
            gunName='AK'; }
        } else {
          gunName=rig.guns[(Math.random()*rig.guns.length)|0];
          var ak=m.getObjectByName('AK'), hand=ak&&ak.parent;
          if(hand) hand.children.slice().forEach(function(c){ if(c.isBone) return; if(c.name===gunName) gun=c; else hand.remove(c); });
        }
        var flashMats=[], matCache={};
        m.traverse(function(o){
          if(!o.isMesh) return; o.castShadow=true; o.frustumCulled=false;
          var list=(Array.isArray(o.material)?o.material:[o.material]).map(function(mt){
            if(!matCache[mt.uuid]){ var c=mt.clone(); if(c.color) c.color.offsetHSL((Math.random()-0.5)*0.045,(Math.random()-0.5)*0.1,(Math.random()-0.5)*0.13); if(!c.emissive) c.emissive=new THREE.Color(0); matCache[mt.uuid]=c; flashMats.push(c); }
            return matCache[mt.uuid];
          });
          o.material=Array.isArray(o.material)?list:list[0];
        });
        var barBg=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.11), new THREE.MeshBasicMaterial({color:0x101010, transparent:true, opacity:0.85, depthWrite:false}));
        barBg.position.set(0,2.06,0); g.add(barBg);
        var barFg=new THREE.Mesh(new THREE.PlaneGeometry(0.84,0.07), new THREE.MeshBasicMaterial({color:0xe0523a, depthWrite:false}));
        barFg.position.set(0,2.06,0.01); g.add(barFg);
        g.userData={model:true, mixer:mixer, acts:acts, legs:'legsRun', arms:'armsRun', bones:bones, gun:gun, gi:(rig.needGun? {axis:new THREE.Vector3(1,0,0), muzzle:(OPB.gi.rifle?OPB.gi.rifle.muzzle.clone():new THREE.Vector3(0.9,0,0))} : rig.gunInfo[gunName]), gunName:gunName, baseA:null, baseT:null, tw:0, tp:0, aimErr:0, recoil:0, flashMats:flashMats, flashOn:false, barBg:barBg, barFg:barFg};
        if(rig.needGun){ g.userData.wrist=wrist; g.userData.kind='rifle'; g.userData.holder=holder; }
        return g;
      }
      function wrapA(a){ while(a>Math.PI) a-=Math.PI*2; while(a<-Math.PI) a+=Math.PI*2; return a; }
      function turnTo(cur,tgt,step){ var d=wrapA(tgt-cur); return cur+Math.max(-step,Math.min(step,d)); }
      var _v5=new THREE.Vector3(), _v6=new THREE.Vector3(), _bq=new THREE.Quaternion(), _bq2=new THREE.Quaternion(), _bax=new THREE.Vector3(), _UPY=new THREE.Vector3(0,1,0), _tqg=new THREE.Quaternion(), _IDQ=new THREE.Quaternion();
      function rotBoneWorld(bone,ax,ang){ if(!bone||!ang) return; bone.parent.getWorldQuaternion(_bq); _bax.copy(ax).applyQuaternion(_bq.invert()).normalize(); _bq2.setFromAxisAngle(_bax,ang); bone.quaternion.premultiply(_bq2); bone.updateMatrix(); }
      function setBotAct(u,slot,name){ if(u[slot]===name||!u.acts[name]) return; var a=u.acts[name], o=u.acts[u[slot]]; a.reset().play(); if(o){ if(name==='armsRun'||slot==='legs') a.time=o.time%a.getClip().duration; o.crossFadeTo(a,0.22,false); } u[slot]=name; }
      /* shared clip-driver for Quaternius rigs — bots call it per-frame, tpsDrive calls it
         when YOUR body is a model rig: legs take the travel clip, spine aims the barrel at BT */
      function modelPose(b,u,dt,mvx,mvz,toPlayer){
          var spd=Math.hypot(mvx,mvz), moving=spd>0.05, toYaw=Math.atan2(toPlayer.x,toPlayer.z), back=false;
          // legs face the travel direction (or backpedal); upper body twists to aim at the player when engaged
          var legYaw=moving?Math.atan2(mvx,mvz):(b.canSee?toYaw:b.bodyYaw);
          if(moving && Math.abs(wrapA(legYaw-toYaw))>1.8 && b.canSee){ legYaw=wrapA(legYaw+Math.PI); back=true; }
          b.bodyYaw=wrapA(turnTo(b.bodyYaw, legYaw, dt*7));
          b.aimYaw=wrapA(turnTo(b.aimYaw, (b.canSee||b.lkpT>0)?toYaw:b.bodyYaw, dt*(b.canSee?8:5)));
          b.mesh.rotation.y=b.bodyYaw;
          var legA='legsRun';
          if(moving && u.acts.legsL){ var dA=wrapA(Math.atan2(mvx,mvz)-b.bodyYaw), aA=Math.abs(dA);
            if(spd<0.4 && u.acts.legsW) legA='legsW';               // creep = walk clip; spd is normalized — 0.4 ≈ a shuffle, not 1.25 (=always walk)
            else if(aA>2.35) legA=u.acts.legsB?'legsB':'legsRun';   // real backpedal clip — kills the negative-timescale moonwalk
            else if(aA>0.55) legA=dA>0?'legsL':'legsR';             // strafing: sidestep clip, not a forward run
          }
          var sliding=b.slideT>0&&u.acts.roll;
          setBotAct(u,'legs', sliding?'roll':(moving?legA:'legsIdle'));
          // posture machine — never one rigid pose: shouldered aim when engaging, firing pose mid-burst,
          // the Wave point gesture when signaling, low-ready when tracking a contact, carry while moving, idle when calm
          var _arming=(b.canSee||b.lkpT>0)&&G.countdown<=0;
          var armA=sliding?'roll'
            :_arming?(u.acts.armsFire&&(b.burst>0||b.firing||u.recoil>0.4)?'armsFire':'armsAim')
            :b.signalT>0&&u.acts.armsWave?'armsWave'
            :moving?'armsRun'
            :b.tgt&&u.acts.armsPoint?'armsPoint'
            :'armsIdle';
          setBotAct(u,'arms',armA);
          var rs=Math.max(0.55, b.speed*spd/3.4), la=u.acts[u.legs];
          if(la&&u.legs!=='roll') la.timeScale=(u.legs==='legsRun'&&back)?-rs:rs; if(u.acts.armsRun) u.acts.armsRun.timeScale=rs;
          if(u.acts.armsAim){ u.acts.armsAim.timeScale=0; u.acts.armsAim.time=u.acts.armsAim.getClip().duration*0.35; } // hold mid-clip — frame 0 is a transition-in pose
          if(u.acts.armsFire) u.acts.armsFire.timeScale=0.12;                          // firing pose breathes slowly while held
          // crouch — no clip in the pack, so sink the body and fold the torso forward
          u.crW=(u.crW||0)+(((b.crouchT>0||b.crouchHold>0)?1:0)-(u.crW||0))*Math.min(1,dt*8);
          // the mixer only writes a bone when its animated value changes, so undo last frame's spine twist first
          if(u.baseA){ u.bones.Abdomen.quaternion.copy(u.baseA); u.bones.Torso.quaternion.copy(u.baseT); }
          u.mixer.update(dt);
          u.baseA=(u.baseA||new THREE.Quaternion()).copy(u.bones.Abdomen.quaternion); u.baseT=(u.baseT||new THREE.Quaternion()).copy(u.bones.Torso.quaternion);
          b.mesh.position.copy(b.pos); b.mesh.position.y-=0.3*u.crW;
          // anim LOD — rigs past ~26m are a dozen pixels tall: skip the aim solver + IK, keep the clips
          var _fdx=b.pos.x-player.pos.x, _fdz=b.pos.z-player.pos.z;
          if(_fdx*_fdx+_fdz*_fdz>680) return;
          // aim solve — OPB formulation: target in mesh-local, rate-limited torso twist.
          var needY=0, needP=0, eng=u.arms==='armsAim';
          if(eng){ var tl=b.mesh.worldToLocal(_v5.set(BT.x,1.3+BT.y,BT.z)), R=Math.max(0.8,Math.hypot(tl.x,tl.z));
            needY=Math.max(-1.3,Math.min(1.3,Math.atan2(tl.x,tl.z)+Math.asin(Math.min(0.9,0.13/R))));
            needP=Math.max(-0.9,Math.min(0.9,Math.atan2(tl.y-1.45,R))); }
          u.tw+=Math.max(-dt*12,Math.min(dt*12,needY-u.tw)); u.tp+=Math.max(-dt*6,Math.min(dt*6,needP-u.tp));
          u.aimErr=Math.max(Math.abs(needY-u.tw),Math.abs(needP-u.tp));
          rotBoneWorld(u.bones.Abdomen,_UPY,u.tw*0.45); rotBoneWorld(u.bones.Torso,_UPY,u.tw*0.55);
          if(u.recoil>0) u.recoil=Math.max(0,u.recoil-dt*9);
          var pit=u.tp+u.recoil*0.14+u.crW*0.15, py=b.bodyYaw+u.tw; _v4.set(Math.cos(py),0,-Math.sin(py)); rotBoneWorld(u.bones.Torso,_v4,-pit);
          // gun holder — same architecture as the OPB rig: the WEAPON is authoritative
          // (position + orientation computed every frame in mesh-local space) and BOTH
          // hands IK onto it. The fist follows the gun, never the other way around —
          // wrist-bolted guns fought the clips and read "not holding" no matter the seat.
          if(!u.gun&&u.holder&&OPB.guns.rifle){ // built bare-handed before the rifle landed — arm it now
            u.gun=OPB.guns.rifle.clone(); u.holder.add(u.gun); b.mesh.updateMatrixWorld(true);
            var _gb4=new THREE.Box3().setFromObject(u.gun).getSize(new THREE.Vector3()), _gl4=Math.max(_gb4.x,_gb4.y,_gb4.z);
            if(_gl4>0.01) u.gun.scale.setScalar(0.95/_gl4);
            if(!u.gi) u.gi={axis:new THREE.Vector3(1,0,0), muzzle:(OPB.gi.rifle?OPB.gi.rifle.muzzle.clone():new THREE.Vector3(0.9,0,0))}; }
          if(u.gun&&u.holder&&u.bones.WristR){
            u.aimW=(u.aimW||0)+((_arming?1:0)-(u.aimW||0))*Math.min(1,dt*6);
            u.spW=(u.spW||0)+(((moving&&(b.sprinting||b.speed*spd>3.9))?1:0)-(u.spW||0))*Math.min(1,dt*6);
            var _aw=u.aimW, _ca2=Math.cos(u.tp);
            var F=_v4.set(Math.sin(u.tw)*_ca2,Math.sin(u.tp),Math.cos(u.tw)*_ca2);                // aim dir, mesh-local
            var _tl2=0.45, _pl=-0.55;
            var Fl=_v5.set(Math.sin(_tl2)*Math.cos(_pl),Math.sin(_pl),Math.cos(_tl2)*Math.cos(_pl)); // low-ready carry
            F.lerp(Fl,1-_aw).lerp(_v6.set(0.6,0.45,0.66).normalize(),(u.spW||0)*(1-_aw)).normalize();
            F.y+=0.12*u.recoil; F.normalize();
            var S=_v5.set(-0.13,1.47,0.08).lerp(_v6.set(-0.16,1.36,0.1),1-_aw).lerp(_v1.set(-0.12,1.34,0.13),(u.spW||0)*(1-_aw));
            S.addScaledVector(F,-0.05*u.recoil);
            var U=_v6.set(-0.25*(1-_aw),1,0); U.addScaledVector(F,-U.dot(F)).normalize();
            var Z=_v1.copy(U).negate(), Y=_v2.copy(Z).cross(F);
            u.holder.quaternion.setFromRotationMatrix(_om.makeBasis(F,Y,Z));
            var grip=S.clone().addScaledVector(F,(OPB.STOCK[u.kind]||0.24));
            u.holder.position.copy(grip);
            b.mesh.updateMatrixWorld(true);
            // right hand always grips the weapon — ramp the target from the wrist so it slides in
            u.rhW=(u.rhW||0)+(1-(u.rhW||0))*Math.min(1,dt*8);
            var rT=b.mesh.localToWorld(grip.clone().addScaledVector(Z,0.05));
            if(u.rhW<0.98) rT.lerp(u.bones.WristR.getWorldPosition(new THREE.Vector3()),1-u.rhW);
            opIK(u.bones.UpperArmR,u.bones.LowerArmR,u.bones.WristR,rT,b.mesh.localToWorld(rotYv(_v6.set(-0.6,0.7,-0.3),u.tw)));
            // support hand on the handguard in aim postures; free in relaxed carry
            var _lhOn=(armA==='armsAim'||armA==='armsFire'||armA==='armsPoint')&&u.bones.UpperArmL;
            u.lhW=(u.lhW||0)+((_lhOn?1:0)-(u.lhW||0))*Math.min(1,dt*7);
            if(u.lhW>0.03&&u.bones.UpperArmL){
              var lT=b.mesh.localToWorld(grip.clone().addScaledVector(F,(OPB.LHAND[u.kind]||0.18)).addScaledVector(Z,0.035));
              // procedural reload — the support hand leaves the handguard, cycles to the chest and returns
              if(b.reloadT>0){ var rph=1-Math.min(1,b.reloadT/2.2), rsw=Math.sin(Math.min(1,rph*1.35)*Math.PI);
                lT.lerp(b.mesh.localToWorld(grip.clone().addScaledVector(F,0.02).addScaledVector(Z,0.28-0.18*Math.sin(rph*Math.PI*2.4))),rsw*0.85); }
              if(u.lhW<0.98) lT.lerp(u.bones.WristL.getWorldPosition(new THREE.Vector3()),1-u.lhW);
              var _ua=u.bones.UpperArmL,_fa=u.bones.LowerArmL,_wr=u.bones.WristL,_rk=1;
              var _S2=_ua.getWorldPosition(_v6), _E2=_fa.getWorldPosition(_v1), _W2=_wr.getWorldPosition(_v2);
              var _armL=_S2.distanceTo(_E2)+_E2.distanceTo(_W2);
              _rk=Math.min(1,Math.max(0,(1.08-_S2.distanceTo(lT)/Math.max(0.01,_armL))/0.28)); // reach fade — no locked-straight arms
              var _q1=u._q1||(u._q1=new THREE.Quaternion()), _q2=u._q2||(u._q2=new THREE.Quaternion());
              _q1.copy(_ua.quaternion); _q2.copy(_fa.quaternion);
              opIK(_ua,_fa,_wr,lT,b.mesh.localToWorld(rotYv(_v6.set(0.6,0.5+0.3*_aw,0.25*_aw),u.tw)));
              _ua.quaternion.copy(_q1.slerp(_ua.quaternion,u.lhW*_rk));
              _fa.quaternion.copy(_q2.slerp(_fa.quaternion,u.lhW*_rk)); }
          }
      }
      var spawnPoints=[];
      [[-24,-24],[24,-24],[-24,24],[24,24],[0,-25],[0,25],[-25,0],[25,0],[-18,20],[18,-20],[-12,26],[12,26],[-12,-26],[12,-26]]
        .forEach(function(p){ spawnPoints.push(new THREE.Vector3(p[0],0,p[1])); });
      var spawnBase=spawnPoints.map(function(p){ return p.clone(); }); // originals — applyMap re-clamps them per-map

      var bots=[];
      var BOT_NAMES=['Viper','Ghost','Raptor','Nomad','Havoc','Sable','Onyx','Blitz','Falcon','Rogue'];
      var DIFFS={ recruit:{hp:0.72,spd:0.85,acc:0.65,dmg:0.65,label:'RECRUIT'}, regular:{hp:1,spd:1,acc:1,dmg:1,label:'REGULAR'}, veteran:{hp:1.32,spd:1.12,acc:1.3,dmg:1.35,label:'VETERAN'}, hardened:{hp:1.6,spd:1.2,acc:1.6,dmg:1.8,label:'HARDENED'} };
      var pickDiff='regular';
      function diff(){ return DIFFS[G.diff||pickDiff]||DIFFS.regular; }
      // adaptive layer on top of the picked tier — heat (+1 kill / −1 death, drifting to 0)
      // nudges bot aim & damage between 0.8x and 1.4x so a stomp sharpens them and a rough run eases off
      function adpt(){ var a=Math.max(0.8,Math.min(1.4,1+(G.heat||0)*0.04)); return G.mp?Math.max(0.9,Math.min(1.1,a)):a; } // MP clamps the swing — the host's heat must not make the horde aim better at every guest
      /* ===== Main battlefield soldier: CC0 "Soldier (rigged)" by Grab3D (assets/models/operator/soldier_bot.glb).
         One shared body; gear (masks, hoods, NVGs, gas masks, headsets) and map camo tell soldiers apart.
         The model only ships walk/run clips, so rifle pose, aiming, crouch, slide and death are procedural. ===== */
      var OPB={gltf:null, guns:{}, gi:{}, n:0, kinds:['rifle','smg','shotgun','sniper'],
        STOCK:{rifle:0.24,smg:0.2,shotgun:0.26,sniper:0.26}, LHAND:{rifle:0.18,smg:0.13,shotgun:0.2,sniper:0.2},
        CAMO:{yard:[1,1,1],docks:[0.74,0.8,0.9],dust:[1.18,1.02,0.74],shipment:[0.9,0.88,0.84],frost:[1.5,1.55,1.65]},
        GEAR:[['mask','headset'],['gasmask'],['nvg','mask'],['hood','mask'],['shemagh','goggles'],['headset','goggles'],['nvg','headset'],['hood','gasmask'],['shemagh','headset']]};
      OPB.ready=function(){ return !!(OPB.gltf && OPB.n===OPB.kinds.length); };
      function loadOpPack(){ // retryable — a failed GLB (iOS memory kill mid-parse) used to strand OPB forever
        try{ if(!THREE.GLTFLoader || !THREE.SkeletonUtils || OPB._inf) return; OPB._inf=true;
          var _pend=1+OPB.kinds.length, _opL=new THREE.GLTFLoader();
          function _fin(){ if(--_pend<=0) OPB._inf=false; }
          if(OPB.gltf) _fin();
          else _opL.load('assets/models/operator/soldier_bot.glb', function(gl){ OPB.clips={}; gl.animations.forEach(function(c){ OPB.clips[c.name]=c; }); OPB.gltf=gl; _fin(); },
            undefined, function(e){ console.warn('Soldier body failed to load, using fallback bots.', e); OPB.failed=true; loadQuaterniusSoldier(); _fin(); });
          OPB.kinds.forEach(function(k){ if(OPB.guns[k]) return _fin();
            _opL.load('assets/models/operator/weapon_'+k+'.glb', function(gl){
              var s=gl.scene; s.updateMatrixWorld(true); var bb=new THREE.Box3().setFromObject(s), v=new THREE.Vector3(), sum=new THREE.Vector3(), c=0;
              s.traverse(function(o){ if(!o.isMesh) return; o.castShadow=true; var p=o.geometry.attributes.position;
                for(var i=0;i<p.count;i++){ v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld); if(v.x>bb.max.x-0.03){ sum.add(v); c++; } } });
              OPB.guns[k]=s; OPB.gi[k]={muzzle:c?sum.divideScalar(c):new THREE.Vector3(bb.max.x,0,0)}; OPB.n++; _fin();
            }, undefined, function(e){ console.warn('Weapon model failed to load.', e); if(!OPB.failed){ OPB.failed=true; loadQuaterniusSoldier(); } _fin(); }); });
        }catch(e){ OPB._inf=false; }
      }
      function opKick(){ if(OPB.ready()) return; var n=performance.now(); if(n-(OPB._rt||0)>4000){ OPB._rt=n; loadOpPack(); loadQuaterniusSoldier(); } }
      loadOpPack();
      loadQuaterniusSoldier();
      var _gearM=null;
      function opGearMats(){
        if(_gearM) return _gearM;
        var M=function(c,r,m,e){ var x=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m||0}); if(e){ x.emissive=new THREE.Color(e); x.emissiveIntensity=1.4; } return x; };
        _gearM={knit:M(0x1a1b1d,0.95), rubber:M(0x25282a,0.7), olive:M(0x4b5235,0.8), lens:M(0x0d1012,0.15,0.6), glow:M(0x0a2a12,0.3,0.2,0x2bff66),
          amber:M(0x7a4612,0.12,0.5), tan:M(0xb19c74,0.95), metal:M(0x2d3033,0.45,0.6),
          hood:[M(0x2f3428,0.95),M(0x1c1e21,0.95),M(0x6b5f48,0.95),M(0x474c52,0.95)]};
        [_gearM.knit,_gearM.tan,_gearM.amber].concat(_gearM.hood).forEach(function(m){ m.side=THREE.DoubleSide; });
        return _gearM;
      }
      // gear is modelled in the body's rest space (feet at origin, facing +Z) and then parented to a bone
      function opGear(kind){
        var M=opGearMats(), grp=new THREE.Group(), PI=Math.PI;
        function add(geo,mat,x,y,z,rx,ry,rz,sx,sy,sz){ var m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); m.rotation.set(rx||0,ry||0,rz||0); if(sx) m.scale.set(sx,sy,sz); grp.add(m); return m; }
        if(kind==='mask'||kind==='shemagh') add(new THREE.SphereGeometry(0.118,16,10,0,PI*2,1.45,1.3), kind==='mask'?M.knit:M.tan, 0,1.645,0.035, 0,0,0, 1.04,1.15,1.16);
        if(kind==='shemagh') add(new THREE.TorusGeometry(0.1,0.045,8,18), M.tan, 0,1.5,0.01, PI/2,0,0, 1,1.15,1);
        if(kind==='headset'){ [-1,1].forEach(function(s){ add(new THREE.CylinderGeometry(0.05,0.05,0.04,14), M.olive, s*0.13,1.635,0.0, 0,0,PI/2); });
          add(new THREE.BoxGeometry(0.012,0.012,0.13), M.rubber, -0.115,1.6,0.08, 0,0.5,0); }
        if(kind==='gasmask'){
          add(new THREE.SphereGeometry(0.12,16,10,PI/2-1.15,2.3,1.0,1.55), M.rubber, 0,1.64,0.04, 0,0,0, 1.04,1.1,1.2);
          [-1,1].forEach(function(s){ add(new THREE.CylinderGeometry(0.032,0.032,0.014,16), M.lens, s*0.045,1.676,0.172, PI/2,0,0); });
          add(new THREE.CylinderGeometry(0.036,0.03,0.06,12), M.rubber, 0,1.595,0.19, PI/2,0,0);
          add(new THREE.CylinderGeometry(0.046,0.046,0.06,14), M.olive, 0.08,1.585,0.165, PI/2,0.7,0); }
        if(kind==='nvg'){
          add(new THREE.BoxGeometry(0.05,0.035,0.03), M.metal, 0,1.77,0.165);
          add(new THREE.BoxGeometry(0.03,0.07,0.02), M.metal, 0,1.73,0.19);
          [-0.057,-0.02,0.02,0.057].forEach(function(x){ add(new THREE.CylinderGeometry(0.017,0.017,0.075,10), M.metal, x,1.69,0.222, PI/2,0,0);
            add(new THREE.CylinderGeometry(0.014,0.014,0.006,10), M.glow, x,1.69,0.261, PI/2,0,0); }); }
        if(kind==='hood'){ var hm=M.hood[(Math.random()*M.hood.length)|0];
          add(new THREE.SphereGeometry(0.165,18,12,PI/2+0.95,PI*2-1.9,0,1.95), hm, 0,1.67,-0.005, 0,0,0, 1.06,1.06,1.12);
          add(new THREE.CylinderGeometry(0.15,0.24,0.18,16,1,true,1.1,PI*2-2.2), hm, 0,1.46,-0.01); }
        if(kind==='goggles'){ add(new THREE.CylinderGeometry(0.15,0.15,0.045,18,1,true,-0.75,1.5), M.amber, 0,1.74,0.025);
          add(new THREE.TorusGeometry(0.148,0.008,6,24), M.rubber, 0,1.74,0.02, PI/2,0,0); }
        if(kind==='pack'){ add(new THREE.BoxGeometry(0.25,0.32,0.13), M.olive, 0,1.22,-0.21).castShadow=true;
          add(new THREE.CylinderGeometry(0.005,0.005,0.5,5), M.rubber, 0.09,1.55,-0.23); }
        var _geos=[]; grp.traverse(function(o){ if(o.geometry) _geos.push(o.geometry); }); grp.userData.geos=_geos; // per-bot gear geos — removeBotMesh disposes them (shared GLB geo must never be disposed)
        return grp;
      }
      function makeOpBot(){
        var g=new THREE.Group(), m=THREE.SkeletonUtils.clone(OPB.gltf.scene); g.add(m);
        var cam=OPB.CAMO[G.map]||OPB.CAMO.yard, j=0.93+Math.random()*0.12, flashMats=[], matCache={};
        m.traverse(function(o){
          if(!o.isMesh) return; o.castShadow=true; o.frustumCulled=false;
          var list=(Array.isArray(o.material)?o.material:[o.material]).map(function(mt){
            if(!matCache[mt.uuid]){ var c=mt.clone(); c.color.setRGB(cam[0]*j,cam[1]*j,cam[2]*j); if(!c.emissive) c.emissive=new THREE.Color(0); matCache[mt.uuid]=c; flashMats.push(c); }
            return matCache[mt.uuid]; });
          o.material=Array.isArray(o.material)?list:list[0];
        });
        var B={}, rest={};
        m.traverse(function(o){ if(o.isBone){ B[o.name]=o; rest[o.name]=o.quaternion.clone(); } });
        g.updateMatrixWorld(true);
        OPB.GEAR[(Math.random()*OPB.GEAR.length)|0].forEach(function(k){ B.Head.attach(opGear(k)); });
        if(Math.random()<0.45) B.Spine01.attach(opGear('pack'));
        var mixer=new THREE.AnimationMixer(m), acts={walk:mixer.clipAction(OPB.clips.walk), run:mixer.clipAction(OPB.clips.run)};
        acts.walk.play().setEffectiveWeight(0); acts.run.play().setEffectiveWeight(0); acts.walk.time=Math.random(); acts.run.time=Math.random()*0.6;
        var r=Math.random(), kind=r<0.4?'rifle':r<0.7?'smg':r<0.85?'shotgun':'sniper';
        var gunHolder=new THREE.Group(), gun=OPB.guns[kind].clone(); gunHolder.add(gun); g.add(gunHolder);
        // operator variety — some hostiles carry wrapped guns, like DEATHBOX's minted loadouts
        if(Math.random()<0.42){ var _bs=SKINS[1+((Math.random()*(SKINS.length-1))|0)]; if(_bs&&_bs.pal) tintGunMesh(gun,_bs.pal[1]); }
        var barBg=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.11), new THREE.MeshBasicMaterial({color:0x101010, transparent:true, opacity:0.85, depthWrite:false}));
        barBg.position.set(0,2.06,0); g.add(barBg);
        var barFg=new THREE.Mesh(new THREE.PlaneGeometry(0.84,0.07), new THREE.MeshBasicMaterial({color:0xe0523a, depthWrite:false}));
        barFg.position.set(0,2.06,0.01); g.add(barFg);
        g.userData={model:true, op:true, body:m, mixer:mixer, acts:acts, B:B, rest:rest, gunHolder:gunHolder, gun:gun, kind:kind, gi:OPB.gi[kind],
          tw:0, tp:0, aimW:0, sprW:0, crW:0, slW:0, recoil:0, hit:0, aimErr:9, flashMats:flashMats, flashOn:false, barBg:barBg, barFg:barFg};
        return g;
      }
      function removeBotMesh(b){ scene.remove(b.mesh); var u=b.mesh.userData;
        if(b._psh){ scene.remove(b._psh); b._psh.material.dispose(); b._psh=null; } // spawn-prot shimmer — leaks a floating sprite otherwise
        if(b._dwn){ scene.remove(b._dwn); b._dwn.material.dispose(); b._dwn=null; } // DBNO beacon — same leak shape
        if(u.op && u.gunHolder.parent===scene) scene.remove(u.gunHolder);
        if(u.flashMats) u.flashMats.forEach(function(m){ m.dispose(); });      // per-bot material clones — dead bots were leaking GPU memory every death
        if(u.mark){ if(u.mark.geometry) u.mark.geometry.dispose(); if(u.mark.material) u.mark.material.dispose(); }
        if(u.barBg){ u.barBg.geometry.dispose(); u.barBg.material.dispose(); }
        if(u.barFg){ u.barFg.geometry.dispose(); u.barFg.material.dispose(); }
        if(u.ownMats) u.ownMats.forEach(function(m){ m.dispose(); });
        if(u.op||u.model){ // GLB rigs share geometry across clones — only per-bot gear attachments are safe to dispose
          b.mesh.traverse(function(o){ if(o.userData&&o.userData.geos){ o.userData.geos.forEach(function(g){ g.dispose(); }); o.userData.geos=null; } });
        } else { // primitive rig — every geometry is unique to this bot
          b.mesh.traverse(function(o){ if(o.geometry) o.geometry.dispose(); });
        } }
      /* ---- TPS player rig — a real operator model that only exists in third person.
         Driven through the same opPose IK the bots use, aimed at the camera's point ---- */
      var tpsBot=null, _tF=new THREE.Vector3(), _tR=new THREE.Vector3(), _tA=new THREE.Vector3(), _tB=new THREE.Vector3(), _tP=new THREE.Vector3();
      var TPS_GUN={m4:'rifle',smg:'smg',sniper:'sniper',shotgun:'shotgun',pistol:'smg',revolver:'smg'}; // OPB has no pistol model — compact smg reads closest one-handed
      function tpsRigFor(wantChar){
        if(wantChar==='soldier') return SOLDIER.gltf?SOLDIER:null;
        for(var ci=0;ci<SOL_EXTRA.length;ci++){ var d2=SOL_EXTRA[ci]; if(d2.url.indexOf(wantChar)>-1 && d2.dst.gltf) return d2.dst; }
        return null;
      }
      function tpsEnsure(){
        var wantChar=LO.char||'op';
        if(tpsBot && tpsBot.charId!==wantChar){ // picker changed — rebuild, but only once the wanted body can actually be made; keep showing the fallback until it lands
          if(wantChar==='op' ? OPB.ready() : tpsRigFor(wantChar)){ scene.remove(tpsBot.mesh); tpsBot=null; }
          else return tpsBot;
        }
        if(tpsBot) return tpsBot;
        if(wantChar!=='op'){
          var rig=tpsRigFor(wantChar);
          if(rig){
            var mg=makeModelBot(rig), mu=mg.userData;
            mu.barBg.visible=mu.barFg.visible=false;
            scene.add(mg);
            tpsBot={mesh:mg,charId:wantChar,pos:new THREE.Vector3(),bodyYaw:0,aimYaw:0,speed:1,role:0.5,canSee:true,lkpT:0,
              slideT:0,slX:0,slZ:0,crouchT:0,crouchHold:0,cover:null,coverCd:0,sprinting:false,
              hitFlash:0,lastHit:null,reloadT:0,signalT:0,aimErr:0,tgt:null,dead:false,team:0,name:'You'};
            return tpsBot;
          } // rig still loading — fall through to the operator until it lands
        }
        if(!OPB.ready()){ opKick(); return null; } // rigs still landing or a GLB parse died — retry on a slow tick
        var g=makeOpBot(), u=g.userData;
        u.barBg.visible=false; u.barFg.visible=false; if(u.mark) u.mark.visible=false;
        scene.add(g);
        tpsBot={mesh:g,charId:'op',pos:new THREE.Vector3(),bodyYaw:0,speed:1,role:0.5,canSee:true,
          slideT:0,slX:0,slZ:0,crouchT:0,crouchHold:0,cover:null,coverCd:0,sprinting:false,
          hitFlash:0,lastHit:null,reloadT:0,signalT:0,aimErr:0,aimYaw:0,tgt:null,dead:false,team:0,name:'You',kind:u.kind};
        return tpsBot;
      }
      function tpsDrive(dt,mvx,mvz,spr){
        var pb=tpsEnsure(); if(!pb) return;
        var u=pb.mesh.userData;
        pb.mesh.visible = G.respawnT<=0 && !G.spect && !G._hideBody;
        // aim where the camera actually looks — opPose aims the torso/weapon at BT
        camera.getWorldDirection(_tF);
        BT.x=camera.position.x+_tF.x*26; BT.y=camera.position.y+_tF.y*26; BT.z=camera.position.z+_tF.z*26;
        pb.pos.set(player.pos.x,player.y,player.pos.z);
        pb.sprinting=!!spr; pb.crouchT=G.crouch?1:0; pb.crouchHold=0;
        pb.slideT=G.slideT||0; if(pb.slideT>0){ pb.slX=-Math.sin(player.yaw); pb.slZ=-Math.cos(player.yaw); }
        pb.reloadT=G.reloading||0; pb.hitFlash=0; pb.cover=null; pb.coverCd=0; pb.tgt=BT; pb.signalT=0; pb.canSee=true; pb.firing=G.firing;
        if(G.firing&&u.recoil!=null) u.recoil=1;
        var want=TPS_GUN[G.weapon]||'rifle';
        if(u.model && !u.op){ // OPB rigs are model:true too — only Quaternius rigs take the clip path
          // retro-attach: body built before OPB.guns.rifle landed stays bare forever without this
          if(u.holder && !u.gun && OPB.guns[want]){ u.gun=OPB.guns[want].clone();
            u.holder.add(u.gun); pb.mesh.updateMatrixWorld(true);
            var _gb3=new THREE.Box3().setFromObject(u.gun).getSize(new THREE.Vector3()), _gl3=Math.max(_gb3.x,_gb3.y,_gb3.z);
            if(_gl3>0.01) u.gun.scale.setScalar(0.95/_gl3);
            u.kind=want; u.gi={axis:new THREE.Vector3(1,0,0), muzzle:OPB.gi[want].muzzle.clone()};
            var cs3=curSkin(); if(cs3.pal) tintGunMesh(u.gun,cs3.pal[1]); }
          // holder-mounted rigs swap the gun to match what you're actually holding
          if(u.holder && u.kind!==want && OPB.guns[want]){ var _og=u.gun; u.holder.clear(); u.gun=OPB.guns[want].clone();
            if(_og) u.gun.scale.copy(_og.scale);
            u.holder.add(u.gun); u.kind=want; u.gi={axis:new THREE.Vector3(1,0,0), muzzle:(OPB.gi[want].muzzle?OPB.gi[want].muzzle.clone():new THREE.Vector3(0.9,0,0))}; var cs2=curSkin(); if(cs2.pal) tintGunMesh(u.gun,cs2.pal[1]); }
          _tP.set(BT.x-pb.pos.x,0,BT.z-pb.pos.z).normalize();
          modelPose(pb,u,dt,mvx,mvz,_tP);
        } else {
          if(u.kind!==want && OPB.guns[want]){ u.gunHolder.clear(); u.gun=OPB.guns[want].clone(); u.gunHolder.add(u.gun); u.kind=want; u.gi=OPB.gi[want]; var _cs=curSkin(); if(_cs.pal) tintGunMesh(u.gun,_cs.pal[1]); }
          opPose(pb,u,dt,mvx,mvz,1);
        }
      }
      var _o1=new THREE.Vector3(), _o2=new THREE.Vector3(), _o3=new THREE.Vector3(), _o4=new THREE.Vector3(), _o5=new THREE.Vector3(), _o6=new THREE.Vector3(), _o7=new THREE.Vector3(),
          _oq=new THREE.Quaternion(), _oq2=new THREE.Quaternion(), _oq3=new THREE.Quaternion(), _om=new THREE.Matrix4(), _opMv={x:0,z:0,k:1};
      function opRotW(bone,q){ bone.parent.getWorldQuaternion(_oq2); bone.getWorldQuaternion(_oq3); bone.quaternion.copy(_oq2.invert().multiply(q).multiply(_oq3)); bone.updateMatrixWorld(true); }
      function opTurn(bone,axis,ang){ if(bone && ang) opRotW(bone,_oq.setFromAxisAngle(axis,ang)); }
      function opIK(b1,b2,b3,T,pole){
        var S=b1.getWorldPosition(_o4), E=b2.getWorldPosition(_o5), W=b3.getWorldPosition(_o6);
        var a=S.distanceTo(E), c=E.distanceTo(W), d=Math.min(S.distanceTo(T),a+c-1e-3), n=_o7.copy(T).sub(S).normalize();
        var x=(a*a-c*c+d*d)/(2*d), h=Math.sqrt(Math.max(0,a*a-x*x)), p=pole.clone().sub(S);
        p.addScaledVector(n,-p.dot(n)).normalize();
        var E2=S.clone().addScaledVector(n,x).addScaledVector(p,h);
        opRotW(b1,_oq.setFromUnitVectors(E.sub(S).normalize(), E2.sub(S).normalize()));
        E=b2.getWorldPosition(_o5); W=b3.getWorldPosition(_o6);
        opRotW(b2,_oq.setFromUnitVectors(W.sub(E).normalize(), T.clone().sub(E).normalize()));
      }
      function rotYv(v,a){ var c=Math.cos(a), s=Math.sin(a), x=v.x; v.x=x*c+v.z*s; v.z=-x*s+v.z*c; return v; }
      // COD-style movement: sprint between fights, slide into them, ADS-walk strafe while engaged, drop to a crouch to fire
      var BT={x:0,z:0,y:0}, botSeq=0;
      function teamMode(){ return G.mode==='tdm'||G.mode==='dom'||G.mode==='hardpoint'||G.mode==='kc'||G.mode==='ctf'||G.mode==='infected'; }
      function ffaLike(){ return G.mode==='ffa'||G.mode==='gungame'||G.mode==='royale'; }
      function botsFight(){ return teamMode()||ffaLike()||(G.mp&&NET.mode==='coop'); } // co-op: the horde hunts remote squadmates too, not just the host
      // what a bot works toward when it has nobody to shoot: flags, the hill, or the zone centre
      function botObjective(b){
        if(G.mode==='dom'){ var mine=b.team===0?'b':'r', best=null, bd=1e9; DOM_POINTS.forEach(function(pt){ if(pt.owner===mine) return; var d=Math.hypot(pt.x-b.pos.x,pt.z-b.pos.z)+(b.role*20*((pt.id.charCodeAt(0)+b.team)%3)); if(d<bd){ bd=d; best=pt; } }); return best; }
        if(G.mode==='hardpoint') return HP_ZONES[G.hpIdx];
        if(G.mode==='royale'){ if(b.gulager) return {x:player.pos.x,z:player.pos.z}; return {x:G.zoneCx||0,z:G.zoneCz||0}; }
        if(G.mode==='ctf'&&CTF){ var mine=b.team===0?CTF.b:CTF.r, theirs=b.team===0?CTF.r:CTF.b;
          if(theirs.carrier===b) return {x:mine.hx,z:mine.hz};
          if(mine.dropped) return {x:mine.x,z:mine.z};
          if(theirs.carrier) return {x:theirs.x,z:theirs.z};
          return b.role>0.35? {x:theirs.x,z:theirs.z} : {x:mine.hx,z:mine.hz}; }
        if(G.mode==='kc'&&kcTags.length){ // hunt tags — confirm enemy drops, deny ours; slight bias to scoring
          var tg=null,td=1e9; for(var ti=0;ti<kcTags.length;ti++){ var t3=kcTags[ti];
            var d3=Math.hypot(t3.x-b.pos.x,t3.z-b.pos.z)+(t3.f===(b.team===0)?8:-8);
            if(d3<td){ td=d3; tg=t3; } }
          if(tg) return {x:tg.x,z:tg.z}; }
        return null;
      }
      var _ptE=new THREE.Vector3(), _ptT=new THREE.Vector3();
      function pickTarget(b){
        var best=null, bs=1e9; _ptE.set(b.pos.x,1.45+(b.pos.y||0),b.pos.z);
        function consider(c,p){ var d=Math.hypot(p.x-b.pos.x,p.z-b.pos.z), sc=d; if(d<SIGHT){ _ptT.set(p.x,1.35+(p.y||0),p.z); if(!lineBlocked(_ptE,_ptT)) sc-=100; }
          if(b.team===0 && c.markedT>0) sc-=140; // squad converges on your ping
          if(sc<bs){ bs=sc; best=c; } }
        if(b.team!==0 && G.respawnT<=0) consider(player,player.pos);
        if(botsFight()) for(var i=0;i<bots.length;i++){ var o=bots[i]; if(o!==b && !o.dead && o.team!==b.team) consider(o,o.pos); }
        return best;
      }
      function botHurtBot(v,dmg,k){ if(!v || v.dead) return;
        if(v.np&&G.mp&&NET.open){ NET.send({t:'hit',id:v.id,bot:(k&&k._mpId)||0,dmg:Math.round(dmg),head:0}); return; } // host bot's round lands on a remote human — their client owns the HP
        if(k){ v._mpKillerId=k.np?k.id:(k._mpId||(k.id!=null?k.id:(k.team===0?NET.id:0))); // remember who did it — the death sweep needs wire ids; a friendly non-rig killer is the host's own killstreak
          v._mpKillerS=k.np?(k._pinfo?k._pinfo.team:null):(k._mpSide!=null?k._mpSide:(k._mpS!=null?k._mpS:(k.team!=null?(k.team===0?NET.team:1-NET.team):null))); v._mpKillerT=performance.now(); }
        v.hp-=dmg; v.hitFlash=0.12; v.lastHit={x:k.pos.x,z:k.pos.z,head:Math.random()<0.15,boom:false};
        if(k.np&&!v.dead&&(v.tgt===player||!v.tgt)&&Math.random()<0.65){ v.tgt=k; v.tgtT=0.9; } // a remote squadmate's rounds pull aggro — don't just keep hunting the host
        if(v.hp<=0) botKilledBy(v,k); }
      function botKilledBy(v,k){
        v.dead=true; v.fallT=0.55; var mk=v.mesh.userData.mark; if(mk) mk.visible=false;
        // assist: an ally finished a bot you meaningfully damaged within the last 10s
        if((teamMode()? (k.team===0 && v.team!==0) : true) && (v.pDmg||0)>=35 && performance.now()-(v.pDmgT||0)<10000){
          G.score+=25; feedMsg('<b>ASSIST</b> on <em>'+(v.name||'Fighter')+'</em> +25'); sHit();
          var sc=document.getElementById('score'); if(sc) sc.textContent=G.score;
        }
        v.pDmg=0;
        dropBotLoot(v); v._kitDrop=Math.random()<0.34; if(v._kitDrop) dropMedkitAt(v.pos.x,v.pos.z);
        function nm(x){ return x.team===0?'<b style="color:#7cc4ff">'+x.name+'</b>':'<em>'+x.name+'</em>'; }
        killfeed(nm(k)+' <b>▸</b> '+nm(v));
        // squad radio chatter — allies call their shots, losses get called out (throttled)
        var _chn=performance.now();
        if(_chn-(G.chatT||0)>5200){ G.chatT=_chn;
          if(k.team===0 && Math.random()<0.3){ var cl=['Target down','Tango eliminated','Got him','Scratch one','Clear','Hostile neutralized','Dropped him'];
            feedMsg('<i style="color:#7cc4ff">▸ '+k.name+': "'+cl[(Math.random()*cl.length)|0]+'"</i>'); sRadio('ack'); }
          else if(v.team===0 && Math.random()<0.4){ var dl=['Man down!','We lost '+v.name,'They got '+v.name,'Taking casualties'];
            feedMsg('<i style="color:#ffb06a">▸ '+dl[(Math.random()*dl.length)|0]+'</i>'); sRadio('warn'); } }
        if(G.mode==='ctf') ctfDropCarrier(v);
        if(G.mode==='royale'){ updateObjHUD(); if(aliveBots()===0){ endGame(!G.spect); } else if(G.spect&&aliveBots()===1){ endGame(false); } else feedMsg('<b>'+aliveBots()+'</b> fighters left'); return; }
        if(G.mode==='infected'){ if(v.team===0){ feedMsg('<em>'+(v.name||'Fighter')+'</em> was <b>infected</b> — the horde grows'); updateObjHUD(); } var _midI=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midI) spawnBot(Math.max(1,G.wave),1); },1800); return; }
        if(G.mode==='ops'){ updateObjHUD(); return; } // mission stages own their spawns
        if(G.mode==='kc') dropTag(v.pos.x,v.pos.z,v.team===0);
        else if(G.mode==='tdm'){ if(k.team===0) G.teamKills++; else G.enemyKills++; if(G.teamKills>=40){ if(!G.mp) endGame(true); else if(NET.mode!=='coop'&&mpIsHost()) mpEndMatch(NET.team); return; } if(G.enemyKills>=40){ if(!G.mp) endGame(false); else if(NET.mode!=='coop'&&mpIsHost()) mpEndMatch(1-NET.team); return; } }
        else if(G.mode==='ffa'){ k.kills=(k.kills||0)+1; G.enemyKills=Math.max(G.enemyKills,k.kills); updateObjHUD(); if(G.enemyKills>=30){ endGame(false); return; } }
        if(G.mode==='waves') checkWave(); // guest frags arrive through botHurtBot — without this the wave stalls when a remote player lands the last kill
        if(!G.mp){ var tm=v.team, _midK=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midK) spawnBot(Math.max(1,G.wave), teamMode()?tm:undefined); }, 2500); } // MP: fill respawns through mpBotFill so side counts can't drift
      }
      var _thB=-1,_thR=-1;
      function updTeamHUD(){
        var bl=G.mode==='hardpoint'?G.hpPoints:G.teamKills, rd=G.mode==='hardpoint'?(G.hpRed||0):G.enemyKills;
        if(bl!==_thB){ _thB=bl; var tb=document.getElementById('teamBlueNum'); if(tb) tb.textContent=bl; }
        if(rd!==_thR){ _thR=rd; var tr=document.getElementById('teamRedNum'); if(tr) tr.textContent=rd; }
        var _cb=G.mode==='tdm'&&(G.enemyKills-G.teamKills)>=15; // rubber-band — down 15+ in TDM, your shots hit 15% harder until you close it
        if(_cb!==G._cbOn){ G._cbOn=_cb; if(_cb&&G.state==='playing'){ centerMessage('COMEBACK PROTOCOL — DAMAGE +15%',1500); feedMsg('<b>COMEBACK PROTOCOL</b> online — +15% damage until the gap closes'); sRadio('obj'); } else if(!_cb&&G.state==='playing'){ feedMsg('<em>Comeback protocol</em> off — gap closed'); } }
      }
      function opMove(b,u,dist,tp,dt){
        var R=_opMv; R.x=R.z=0; R.k=1;
        var eng=b.canSee && G.countdown<=0;
        if(b.slideT>0){ b.slideT-=dt; R.x=b.slX; R.z=b.slZ; R.k=2.0*Math.max(0.12,b.slideT/0.8); if(u.op)b.crouchT=1; b.sprinting=false; return R; }
        if(b.crouchHold>0){ b.crouchHold-=dt; b.crouchT=1; b.sprinting=false; if(!eng) b.crouchHold=Math.min(b.crouchHold,0.25); if(b.role>0.4){ R.x=-tp.z*b.strafeDir*0.5; R.z=tp.x*b.strafeDir*0.5; R.k=0.55; } return R; }
        b.crouchT=0;
        if(b.cover && opCover(b,dist,dt,R)) return R;
        if(eng && !b.cover && dist>7 && b.coverCd<=0 && !((G.mode==='dom'||G.mode==='hardpoint') && b.role>0.3) && Math.random()<dt*0.6) b.cover=findCover(b);
        // under fire / reloading / hurt — break contact into cover even at mid range
        else if(!b.cover && b.coverCd<=0 && b.tgt && dist>4 && dist<26
          && ((b.hitFlash>0.05 && !b.canSee) || b.reloadT>0 || b.hp<b.maxHp*0.45)
          && Math.random()<dt*(b.hp<b.maxHp*0.25?5.5:2.4)) b.cover=findCover(b); // critically hurt → near-instant cover break; moderate wounds still trade a few shots first
        b.coverCd=(b.coverCd||0)-dt;
        if(!eng){
          var gd=botGoalDir(b,tp,dt), gx=gd.x, gz=gd.z;
          R.x=gx; R.z=gz; b.sprinting=(gx!==0||gz!==0) && (dist>6 || !b.tgt); R.k=b.sprinting?1.45:1;
          if(b.sprinting && dist<14 && (u.op||(u.acts&&u.acts.roll)) && Math.random()<dt*0.7){ b.slideT=0.8; b.slX=gx; b.slZ=gz; }
          return R;
        }
        b.sprinting=false;
        b.strafeT-=dt;
        if(b.strafeT<=0){ b.strafeDir*=-1; b.strafeT=0.9+Math.random()*1.8; b.juke=(Math.random()-0.5)*1.3; if(dist>8 && Math.random()<0.35){ b.crouchHold=1.0+Math.random()*1.5; return R; } }
        R.x=-tp.z*b.strafeDir*0.75+tp.x*(b.juke||0); R.z=tp.x*b.strafeDir*0.75+tp.z*(b.juke||0);
        var obj=(G.mode==='dom'||G.mode==='hardpoint') && b.role>0.3 ? botObjective(b) : null;
        if(obj && Math.hypot(obj.x-b.pos.x,obj.z-b.pos.z)>2.5){ var og=botGoalDir(b,tp,dt); R.x=R.x*0.4+og.x*0.85; R.z=R.z*0.4+og.z*0.85; R.k=0.62; return R; } // push the objective while trading shots
        if(dist>12){ R.x+=tp.x*0.7; R.z+=tp.z*0.7; } else if(dist<5){ R.x-=tp.x*0.7; R.z-=tp.z*0.7; }
        R.k=b.burst>0?0.45:0.62;
        return R;
      }

      var _gDir={x:0,z:0};
      // where to walk when the target isn't visible: dog tags in Kill Confirmed, lane connectors when a wall is in the way
      function botGoalDir(b,tp,dt){
        var ex=mapExtras[G.map], goal=null, tg=G.mode==='kc'?nearestTag(b.pos.x,b.pos.z,14):null;
        if(tg) goal=tg; else if(b.role>0.3 || !b.tgt){ goal=botObjective(b); }
        // squad cohesion — teammates regroup on the player instead of wandering solo
        if(!goal && b.team===0 && G.respawnT<=0){
          var _sd=Math.hypot(player.pos.x-b.pos.x,player.pos.z-b.pos.z);
          var _tf=b.tgt?Math.hypot(b.tgt.pos.x-player.pos.x,b.tgt.pos.z-player.pos.z):0;
          if(_sd>10 || (b.tgt && _tf>22)) goal={x:player.pos.x+Math.sin(b.role*40)*5, z:player.pos.z+Math.cos(b.role*40)*5};
        }
        if(!goal){ if(!b.tgt){ _gDir.x=_gDir.z=0; return _gDir; } goal=BT; }
        var gx=goal.x-b.pos.x, gz=goal.z-b.pos.z, gl=Math.hypot(gx,gz);
        if(gl<(goal===BT?0.6:2.2)){ _gDir.x=_gDir.z=0; b.wp=null; return _gDir; }
        _gDir.x=gx/gl; _gDir.z=gz/gl;
        // flanking — chasing a target it can't see? swing to an offset shoulder instead of walking
        // straight down its sights. Higher-role bots favor the wide swing.
        if(goal===BT && !b.canSee && b.tgt){
          b.flT=(b.flT||0)-dt; if(b.flT<=0){ b.flT=2.2+Math.random()*1.8; b.flS=Math.random()<0.5?-1:1; }
          if(gl>9 && b.role>0.4){
            var _ux=gx/gl, _uz=gz/gl, _sw=4+b.role*6;
            var _fx=goal.x-_uz*b.flS*_sw, _fz=goal.z+_ux*b.flS*_sw;
            var _fxd=_fx-b.pos.x, _fzd=_fz-b.pos.z, _fl=Math.hypot(_fxd,_fzd)||1;
            _gDir.x=_fxd/_fl; _gDir.z=_fzd/_fl; b.wp=null; return _gDir;
          }
        }
        if(ex && ex.wps){ b.wpT=(b.wpT||0)-dt; if(b.wpT<=0){ b.wpT=0.6; b.wp=opRoute(b,ex.wps,goal); } }
        if(b.wp){ var wx=b.wp.x-b.pos.x, wz=b.wp.z-b.pos.z, wd=Math.hypot(wx,wz); if(wd<1.2) b.wp=null; else { _gDir.x=wx/wd; _gDir.z=wz/wd; } }
        return _gDir;
      }
      // pick a nearby box between bot and target: hide spot behind it, peek spot just past its edge
      function findCover(b){
        var px=BT.x, pz=BT.z, best=null, bd=6;
        for(var i=0;i<colliders.length;i++){
          var c=colliders[i], d=Math.hypot(c.x-b.pos.x,c.z-b.pos.z); if(d>=bd || Math.max(c.hw,c.hd)>4) continue;
          var tx=px-c.x, tz=pz-c.z, tl=Math.hypot(tx,tz); if(tl<5) continue; tx/=tl; tz/=tl;
          var ext=Math.abs(tx)*c.hw+Math.abs(tz)*c.hd, lat=Math.abs(tz)*c.hw+Math.abs(tx)*c.hd, side=Math.random()<0.5?-1:1;
          var hx=c.x-tx*(ext+0.8), hz=c.z-tz*(ext+0.8);
          if(hx<BND.x0+0.8||hx>BND.x1-0.8||hz<BND.z0+0.8||hz>BND.z1-0.8) continue;
          best={c:c,hx:hx,hz:hz,px:hx-tz*side*(lat+0.7),pz:hz+tx*side*(lat+0.7),phase:0,t:0,cycles:2+((Math.random()*2)|0)}; bd=d;
        }
        b.coverCd=best?0:2; return best;
      }
      // phase 0: move into cover, 1: crouched behind it, 2: step out and fight
      function opCover(b,dist,dt,R){
        var C=b.cover, c=C.c, tx=BT.x-c.x, tz=BT.z-c.z;
        if(dist<5 || (tx*(C.hx-c.x)+tz*(C.hz-c.z))>0 || b.unstick>0){ b.cover=null; b.coverCd=3; return false; }
        C.t-=dt;
        var gx=C.phase===2?C.px:C.hx, gz=C.phase===2?C.pz:C.hz, dx=gx-b.pos.x, dz=gz-b.pos.z, d=Math.hypot(dx,dz);
        if(d>0.3){ R.x=dx/d; R.z=dz/d; R.k=C.phase===0?1.25:0.7; b.sprinting=C.phase===0 && d>3; }
        else b.sprinting=false;
        if(C.phase===0){ if(d<=0.3 || C.t<-4){ C.phase=1; C.t=0.9+Math.random()*1.1; } }
        else if(C.phase===1){ b.crouchT=1; if(C.t<=0){ C.phase=2; C.t=1.4+Math.random()*1.4; } }
        else if(C.t<=0 && b.burst<=0){ if(--C.cycles<=0){ b.cover=null; b.coverCd=4+Math.random()*3; return false; } C.phase=1; C.t=0.8+Math.random()*1.2; }
        b.peeking=C.phase===2;
        return true;
      }
      // straight line blocked? head for the lane connector that is open from here and shortest to the goal
      function opRoute(b,wps,goal){
        var A=new THREE.Vector3(b.pos.x,1.0,b.pos.z), T=new THREE.Vector3(goal.x,1.0,goal.z);
        if(!lineBlocked(A,T)) return null;
        var list=wps.filter(function(w){ return Math.hypot(w.x-b.pos.x,w.z-b.pos.z)>1.2; }).sort(function(p,q){ return (Math.hypot(p.x-b.pos.x,p.z-b.pos.z)+Math.hypot(goal.x-p.x,goal.z-p.z))-(Math.hypot(q.x-b.pos.x,q.z-b.pos.z)+Math.hypot(goal.x-q.x,goal.z-q.z)); });
        for(var i=0;i<list.length && i<14;i++){ if(!lineBlocked(A,new THREE.Vector3(list[i].x,1.0,list[i].z))) return list[i]; }
        return null;
      }
      function opPose(b,u,dt,mvx,mvz,spdMul){
        var B=u.B, spd=Math.hypot(mvx,mvz)*spdMul*b.speed, moving=spd>0.2;
        var toYaw=Math.atan2(BT.x-b.pos.x, BT.z-b.pos.z), eng=b.canSee && G.countdown<=0 && b.slideT<=0;
        // legs: face travel; when engaged stay within ~45deg of the target (crab-strafe) or backpedal
        var trav=moving?Math.atan2(mvx,mvz):b.bodyYaw, back=false, legYaw=trav;
        if(eng){ var rel=wrapA(trav-toYaw); if(moving && Math.abs(rel)>2.0){ back=true; rel=wrapA(rel+Math.PI); } legYaw=moving?wrapA(toYaw+Math.max(-0.8,Math.min(0.8,rel))):toYaw; }
        if(b.slideT>0) legYaw=Math.atan2(b.slX,b.slZ);
        b.bodyYaw=turnTo(b.bodyYaw,legYaw,dt*(b.sprinting?6:8));
        b.mesh.rotation.y=b.bodyYaw;
        var e=Math.min(1,dt*7);
        u.aimW+=((eng?1:0)-u.aimW)*e*(G.empT>0?0.42:1); u.sprW+=(((b.sprinting||spd>3.9)?1:0)-u.sprW)*Math.min(1,dt*6); // speed, not the sprint key — fast travel runs, slow creeps walk
        u.crW+=((b.crouchT||0)-u.crW)*Math.min(1,dt*9); u.slW+=((b.slideT>0?1:0)-u.slW)*Math.min(1,dt*10);
        if(b.hitFlash>0.08 && !u.hitLatch){ u.hitLatch=true; u.hit=1; u.hitH=(b.lastHit&&b.lastHit.head)?1:0; u.hitS=Math.random()<0.5?-1:1; } else if(b.hitFlash<=0.08) u.hitLatch=false;
        u.hit=Math.max(0,u.hit-dt*5); u.recoil=Math.max(0,u.recoil-dt*9);
        u.rlW=(u.rlW||0)+(((b.reloadT>0)?1:0)-(u.rlW||0))*Math.min(1,dt*8); u.sgW=(u.sgW||0)+(((b.signalT>0)?1:0)-(u.sgW||0))*Math.min(1,dt*8);
        u.aimW*=1-0.85*Math.max(u.rlW,u.sgW*0.6);
        u.lt=(u.lt||Math.random()*9)+dt; if(moving) u.stepPh=(u.stepPh||0)+dt*spd*3.2;
        var legsOn=moving?(1-u.crW):0;
        u.acts.run.setEffectiveWeight(legsOn*u.sprW); u.acts.walk.setEffectiveWeight(legsOn*(1-u.sprW));
        var dir=back?-1:1; u.acts.run.timeScale=dir*Math.max(0.6,spd/4.2); u.acts.walk.timeScale=dir*Math.max(0.5,spd/1.6);
        for(var n in u.rest) B[n].quaternion.copy(u.rest[n]);
        u.mixer.update(dt);
        B.Hips.position.x=0; B.Hips.position.z=0;
        var drop=0.42*u.crW; u.body.position.y=-drop;
        b.mesh.position.copy(b.pos); b.mesh.updateMatrixWorld(true);
        // aim solve: shoulder-mounted barrel line onto the player's chest
        var needY=0, needP=0, sy=1.47-drop;
        if(eng){ var tl=b.mesh.worldToLocal(_o1.set(BT.x,1.3+BT.y,BT.z)), R=Math.max(0.8,Math.hypot(tl.x,tl.z));
          needY=Math.max(-1.3,Math.min(1.3,Math.atan2(tl.x,tl.z)+Math.asin(Math.min(0.9,0.13/R))));
          needP=Math.max(-0.9,Math.min(0.9,Math.atan2(tl.y-sy,R))); }
        u.tw+=Math.max(-dt*10,Math.min(dt*10,needY-u.tw)); u.tp+=Math.max(-dt*6,Math.min(dt*6,needP-u.tp));
        u.aimErr=Math.max(Math.abs(needY-u.tw),Math.abs(needP-u.tp))+(1-u.aimW);
        b.aimYaw=b.bodyYaw+u.tw;
        var tw=u.tw*u.aimW, tp=u.tp*u.aimW, py=b.bodyYaw+tw, side=_o2.set(Math.cos(py),0,-Math.sin(py));
        // legs: squat for crouch, one leg out for the slide
        if(u.crW>0.02){ var cw=u.crW, sl=u.slW;
          var stp=(moving && sl<0.2)?Math.sin(u.stepPh||0):0, sL=Math.max(0,stp)*0.08, sR=Math.max(0,-stp)*0.08;
          var fl=_o3.set(0.18,0.12+sL,0.14+0.5*sl+stp*0.16), fr=_o1.set(-0.18,0.12+sR,-0.2+0.15*sl-stp*0.16);
          var tL=b.mesh.localToWorld(fl).clone(), tR=b.mesh.localToWorld(fr).clone();
          B.LeftFoot.getWorldPosition(_o5); tL.lerp(_o5,1-cw); B.RightFoot.getWorldPosition(_o5); tR.lerp(_o5,1-cw);
          opIK(B.LeftUpLeg,B.LeftLeg,B.LeftFoot,tL,b.mesh.localToWorld(_o6.set(0.3,0.5,1.5)).clone());
          opIK(B.RightUpLeg,B.RightLeg,B.RightFoot,tR,b.mesh.localToWorld(_o6.set(-0.3,0.5,1.5)).clone()); }
        // torso: twist to the aim, pitch with it, lean into sprints, back on slides, flinch on hits
        opTurn(B.Spine02,_UPY,tw*0.3); opTurn(B.Spine01,_UPY,tw*0.3); opTurn(B.Spine,_UPY,tw*0.4);
        side.set(Math.cos(b.bodyYaw+tw),0,-Math.sin(b.bodyYaw+tw));
        opTurn(B.Spine02,side,0.2*u.sprW-0.3*u.slW+0.12*u.crW*(1-u.slW));
        var idle=moving?0:1-u.aimW*0.7, br=Math.sin(u.lt*1.7)*0.025*idle;
        opTurn(B.Spine,side,-tp*0.5-0.25*u.hit*(1-u.hitH)+br);
        opTurn(B.Spine01,_UPY,0.32*u.hit*(u.hitS||1)*(1-u.hitH)+Math.sin(u.lt*0.6)*0.05*idle);
        opTurn(B.Head,side,-tp*0.4+0.12*u.aimW-0.15*u.sprW-0.45*u.hit*u.hitH+0.2*u.rlW);
        opTurn(B.Head,_UPY,Math.sin(u.lt*0.45+b.role*6)*0.45*idle*(1-u.rlW));
        // weapon: aim (shouldered), low ready, or sprint carry (muzzle up)
        var ca=Math.cos(u.tp), F=_o3.set(Math.sin(u.tp*0+u.tw)*ca, Math.sin(u.tp), Math.cos(u.tw)*ca);
        var tl2=0.45, pl=-0.55, Fl=_o5.set(Math.sin(tl2)*Math.cos(pl), Math.sin(pl), Math.cos(tl2)*Math.cos(pl));
        F.lerp(Fl,1-u.aimW).lerp(_o6.set(0.6,0.45,0.66).normalize(),u.sprW*(1-u.aimW)).normalize();
        F.y+=0.12*u.recoil; F.normalize();
        var S=rotYv(_o4.set(-0.13,1.47,0.08),u.tw).lerp(_o5.set(-0.16,1.36,0.1),1-u.aimW).lerp(_o6.set(-0.12,1.34,0.13),u.sprW*(1-u.aimW));
        S.y-=drop; S.addScaledVector(F,-0.05*u.recoil);
        var U=_o5.set(-0.25*(1-u.aimW),1,0); U.addScaledVector(F,-U.dot(F)).normalize();
        var Z=_o6.copy(U).negate(), Y=_o7.copy(Z).cross(F);
        u.gunHolder.quaternion.setFromRotationMatrix(_om.makeBasis(F,Y,Z));
        var grip=S.clone().addScaledVector(F,OPB.STOCK[u.kind]);
        u.gunHolder.position.copy(grip); b.mesh.updateMatrixWorld(true);
        var poleR=rotYv(new THREE.Vector3(-0.6,0.6+0.4*u.aimW,-0.4+0.2*u.aimW),tw), poleL=rotYv(new THREE.Vector3(0.6-0.15*u.aimW,0.5+0.3*u.aimW,0.25*u.aimW),tw);
        poleR.y-=drop; poleL.y-=drop;
        var rT=b.mesh.localToWorld(grip.clone().addScaledVector(Z,0.05)), lT=b.mesh.localToWorld(grip.clone().addScaledVector(F,OPB.LHAND[u.kind]).addScaledVector(Z,0.035));
        if(u.rlW>0.01){ var rp=(2.2-Math.max(0,b.reloadT||0))/2.2, mw=Math.sin(Math.min(1,rp*1.6)*Math.PI)*u.rlW; lT.lerp(b.mesh.localToWorld(grip.clone().addScaledVector(F,0.02).addScaledVector(Z,0.28-0.18*Math.sin(rp*Math.PI*2.4))),mw); }
        if(u.sgW>0.01){ var sx=(b.sigX||b.pos.x)-b.pos.x, sz=(b.sigZ||b.pos.z)-b.pos.z, sd=Math.max(0.1,Math.hypot(sx,sz)); B.LeftArm.getWorldPosition(_o7); lT.lerp(_o7.clone().add(new THREE.Vector3(sx/sd*0.62,0.18+Math.sin(u.lt*9)*0.04,sz/sd*0.62)),u.sgW); poleL.set(0.9,-0.4,0); }
        opIK(B.RightArm,B.RightForeArm,B.RightHand,rT,b.mesh.localToWorld(poleR));
        opIK(B.LeftArm,B.LeftForeArm,B.LeftHand,lT,b.mesh.localToWorld(poleL));
      }
      var _bqSpin=new THREE.Quaternion();
      function opDeath(b,u,dt){
        if(!u.died){
          u.died=true; u.mixer.stopAllAction(); u.barBg.visible=u.barFg.visible=false;
          for(var n in u.rest) u.B[n].quaternion.copy(u.rest[n]);
          scene.attach(u.gunHolder); u.drop={vx:(Math.random()-0.5)*1.6, vy:1.4, vz:(Math.random()-0.5)*1.6, s:(Math.random()-0.5)*9};
          var lh=b.lastHit||{x:b.pos.x-Math.sin(b.bodyYaw),z:b.pos.z-Math.cos(b.bodyYaw)}, a=Math.atan2(b.pos.x-lh.x, b.pos.z-lh.z)-b.bodyYaw+(Math.random()-0.5)*0.5;
          u.dv=lh.boom?'blast':lh.head?'crumple':(Math.random()<0.3?'spin':'fall');
          u.fallAx=new THREE.Vector3(Math.cos(a),0,-Math.sin(a)); u.ft=0; u.dDir=Math.atan2(b.pos.x-lh.x,b.pos.z-lh.z); u.spin=(Math.random()<0.5?-1:1)*(0.8+Math.random()*0.8);
          if(u.dv==='crumple') u.fallAx.set(Math.cos(a+Math.PI),0,-Math.sin(a+Math.PI));
          opTurn(u.B.Head,_UPY,(Math.random()-0.5)*1.2);
        }
        u.ft+=dt;
        var gh=u.gunHolder, d=u.drop;
        if(gh.position.y>0.06){ d.vy-=9.8*dt; gh.position.x+=d.vx*dt; gh.position.z+=d.vz*dt; gh.position.y=Math.max(0.06,gh.position.y+d.vy*dt); gh.rotateZ(d.s*dt); }
        else if(!d.rest){ d.rest=true; gh.rotation.set(-Math.PI/2,Math.random()*6.28,0); gh.position.y=0.05; } // land flat — reads as a dropped weapon, not a floating one
        var k, th;
        if(u.dv==='crumple'){ var kn=Math.min(1,u.ft/0.35); k=Math.max(0,Math.min(1,(u.ft-0.25)/0.55)); th=Math.PI/2*k*k; u.body.quaternion.setFromAxisAngle(u.fallAx,th); u.body.position.y=-0.55*Math.sin(kn*Math.PI*0.5)*(1-k*0.6); }
        else if(u.dv==='blast'){ k=Math.min(1,u.ft/0.45); th=Math.PI/2*Math.min(1,k*1.15); u.body.quaternion.setFromAxisAngle(u.fallAx,th); u.body.position.y=0.35*Math.sin(k*Math.PI); if(u.ft<0.5){ var bs=(1-u.ft/0.5)*4.5*dt; b.mesh.position.x+=Math.sin(u.dDir)*bs; b.mesh.position.z+=Math.cos(u.dDir)*bs; } }
        else { k=Math.min(1,u.ft/0.75); th=Math.PI/2*k*k; u.body.quaternion.setFromAxisAngle(u.fallAx,th); if(u.dv==='spin') u.body.quaternion.premultiply(_bqSpin.setFromAxisAngle(_UPY,u.spin*Math.min(1,u.ft/0.6))); u.body.position.y=-0.25*Math.sin(Math.min(1,u.ft/0.5)*Math.PI*0.5)*(1-k); }
        if(b.fallT<-3.6) b.mesh.position.y=Math.max(-0.4, b.mesh.position.y-dt*0.4);
        return b.fallT<=-4.6;
      }
      var spawnLastUse=[];
      function hostileDist(pt,team){ // min distance from pt to entities hostile to `team` — local player is always team 0 in rig-space, so only non-0 spawns treat the player as hostile
        var nd=1e9;
        for(var i=0;i<bots.length;i++){ var bb=bots[i]; if(bb.dead||bb.team===team) continue; var d=Math.hypot(bb.pos.x-pt.x,bb.pos.z-pt.z); if(d<nd) nd=d; }
        if(team!==0){ var dp=Math.hypot(player.pos.x-pt.x,player.pos.z-pt.z); if(dp<nd) nd=dp; }
        return nd;
      }
      /* Shared spawn scorer — every spawn path (player spawn/respawn, wave/team bots) goes
         through this so nothing lands at a predictable point: distance to hostiles, an 8s
         recency fade on used points, a hard penalty when an enemy is standing on it, and a
         weighted-random pick among the top-3. Determinism was the spawn-camping bug. */
      function pickSpawn(team,half){ // half 'plus'|'minus'|null → restrict to a z-side
        var now=performance.now(), scored=[];
        for(var i=0;i<spawnPoints.length;i++){
          var q=spawnPoints[i];
          if(half==='plus'&&q.z<=0) continue;
          if(half==='minus'&&q.z>=0) continue;
          var nd=hostileDist(q,team), s=Math.min(nd,60);
          var ago=now-(spawnLastUse[i]||-1e9);
          if(ago<8000) s*=Math.max(0,ago/8000);
          if(nd<15) s*=0.15;
          scored.push({i:i,s:s});
        }
        if(!scored.length) return spawnPoints[(Math.random()*spawnPoints.length)|0];
        scored.sort(function(a,b){ return b.s-a.s; });
        var top=scored.slice(0,3), tot=0;
        for(i=0;i<top.length;i++) tot+=Math.max(top[i].s,0.01);
        var r=Math.random()*tot;
        for(i=0;i<top.length;i++){ r-=Math.max(top[i].s,0.01); if(r<=0) break; }
        var pk=top[Math.min(i,top.length-1)];
        spawnLastUse[pk.i]=now;
        return spawnPoints[pk.i];
      }
      function spawnBot(wave, team){
        if(G.mp&&!mpIsHost()) return; // guests never sim — every MP bot lives on the host's client and arrives as a rig
        if(team===undefined) team=ffaLike()? 100+(++botSeq) : 1;
        var sp=null, pool=spawnPoints;
        if(teamMode()){ var _mh=(G.mp&&NET.team===1)?'minus':'plus'; // local team 0 = my side — a team-1 host must flip the z halves or his sims spawn on the wrong side
          sp=pickSpawn(team, team===0?_mh:(_mh==='plus'?'minus':'plus')); }
        else if(G.mode==='royale'){
          // BR drop: fighters land spread out — keep a gap from other live bots so
          // they don't spawn in a huddle and annihilate each other in seconds
          var minD=Math.max(10,Math.min(BND.x1-BND.x0,BND.z1-BND.z0)*0.22);
          pool=spawnPoints.filter(function(s){
            if(G.zoneR>0 && Math.hypot(s.x-G.zoneCx,s.z-G.zoneCz)>G.zoneR*0.92) return false; // don't drop outside the circle
            for(var i2=0;i2<bots.length;i2++){ var ob=bots[i2]; if(!ob.dead && s.distanceTo(ob.pos)<minD) return false; }
            return true;
          });
          if(!pool.length) pool=spawnPoints;
          sp=pool[(Math.random()*pool.length)|0];
        }
        else sp=pickSpawn(team,null);
        sp = sp || spawnPoints[(Math.random()*spawnPoints.length)|0];
        var _sr=pickSolRig();
        if(_sr&&_sr.needGun&&!OPB.guns.rifle) _sr=null; // wrist-attach rigs need the OPB rifle — don't spawn a bare-handed fighter
        opKick(); // OPB still missing? re-issue the GLB loads on a slow tick so bots/TPS self-heal
        var mesh=OPB.ready()? (_sr && Math.random()<0.75 ? makeModelBot(_sr) : makeOpBot()) : (_sr? makeModelBot(_sr) : makeBotMesh()); scene.add(mesh);
        var df=diff();
        var hp = Math.round((100 + (wave-1)*15) * df.hp * (G.hardcore?0.5:1));
        bots.push({
          name:BOT_NAMES[(Math.random()*BOT_NAMES.length)|0],
          mesh:mesh, pos:new THREE.Vector3(sp.x+(Math.random()*3-1.5),0,sp.z+(Math.random()*3-1.5)),
          hp:hp, maxHp:hp, speed:(3.0+Math.random()*0.9+wave*0.12)*df.spd,
          strafeDir: Math.random()<0.5?-1:1, strafeT: 1+Math.random()*2, juke:0, crouchT:0, crouchHold:0, slideT:0, slX:0, slZ:0, sprinting:false,
          shootT: 1+Math.random()*1.4, burst:0, burstT:0,
          bodyYaw:Math.atan2(player.pos.x-sp.x, player.pos.z-sp.z), aimYaw:Math.atan2(player.pos.x-sp.x, player.pos.z-sp.z), canSee:false,
          walkPh: Math.random()*6, dead:false, fallT:0, hitFlash:0, stuckT:0, lastX:0, lastZ:0, unstick:0, unDir:1, team:team, role:Math.random(), kills:0, w:rollWeapon(), rankLv:1+((Math.random()*16)|0), stunT:0
        });
        if(mesh.userData.model){ var gw={AK:'m4',SMG:'smg',Shotgun:'shotgun',Sniper:'sniper'}[mesh.userData.gunName]; if(gw) bots[bots.length-1].w=gw; }
        if(team===0){ var mk=new THREE.Mesh(new THREE.OctahedronGeometry(0.12,0), new THREE.MeshBasicMaterial({color:0x3aa0ff, depthTest:false, transparent:true, opacity:0.9})); mk.scale.y=1.5; mk.position.y=2.3/(mesh.scale.y||1); mk.renderOrder=999; mesh.add(mk); mesh.userData.mark=mk; bots[bots.length-1].name='[SQD] '+bots[bots.length-1].name; }
        mesh.position.copy(bots[bots.length-1].pos);
        try{ puffSmoke(new THREE.Vector3(sp.x,1.0,sp.z),3,0xd8d2c4); burstSparks(new THREE.Vector3(sp.x,0.35,sp.z),0x7ed6ff,5); }catch(e){}
        try{ mpOnBotSpawned(bots[bots.length-1]); }catch(e){} // MP host: give the fresh bot a wire identity
        return bots[bots.length-1];
      }
      // spawn bursts (match start, wave clears, mission waves) drain one rig-clone per frame —
      // 7+ SkeletonUtils.clone calls in a single frame was the battlefield-load freeze
      var spawnQ=[];
      function spawnLater(wave,team,n){ for(var _qi2=0;_qi2<(n||1);_qi2++) spawnQ.push({w:wave,t:team}); }
      function drainSpawnQ(){ if(!spawnQ.length) return; var q=spawnQ.shift(); try{ spawnBot(q.w,q.t); }catch(e){ console.warn('spawn failed', e); } }

      // drifting dust motes for atmosphere — two layers, sun-lit
      var dustPts; (function(){ var n=120, pos=new Float32Array(n*3); for(var i=0;i<n;i++){ pos[i*3]=(Math.random()-0.5)*58; pos[i*3+1]=Math.random()*7+0.2; pos[i*3+2]=(Math.random()-0.5)*58; } var g2=new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pos,3)); dustPts=new THREE.Points(g2, new THREE.PointsMaterial({color:0xffe9c0,size:0.055,transparent:true,opacity:0.55})); scene.add(dustPts); })();
      /* ================= FX pools ================= */
      var tracers=[];
      function tracer(from,to,color){
        if(!from||!to||!isFinite(from.x+from.y+from.z+to.x+to.y+to.z)) return; // never put NaN in a geometry
        var geo=new THREE.BufferGeometry().setFromPoints([from,to]);
        var line=new THREE.Line(geo, new THREE.LineBasicMaterial({color:color, transparent:true, opacity:0.95}));
        scene.add(line); tracers.push({line:line, life:0.08});
        // glowing core dot travelling feel: small additive sprite at impact end
        var dotM=new THREE.Mesh(new THREE.SphereGeometry(0.035,6,6), new THREE.MeshBasicMaterial({color:0xffe2a0}));
        dotM.position.copy(to); scene.add(dotM); tracers.push({line:dotM, life:0.08, isDot:true});
      }
      var sparks=[];
      var sparkGeo=new THREE.SphereGeometry(0.04,6,6);
      function burstSparks(p,color,n){
        for(var i=0;i<(n||6);i++){
          var m=new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({color:color}));
          m.position.copy(p); scene.add(m);
          sparks.push({m:m, v:new THREE.Vector3((Math.random()-0.5)*3.4, Math.random()*2.6, (Math.random()-0.5)*3.4), life:0.32, kind:'spark'});
        }
        puffSmoke(p, Math.min(3, 1+((n||6)/4)|0), color===0xff6a4a?0x8a4a3a:0xb8ab90);
      }
      // soft smoke / dust puffs that expand and fade — impacts and muzzle
      var smokeTex=(function(){ var cc=mkCanvas(64,64), c=cc[0], g=cc[1]; var rg=g.createRadialGradient(32,32,2,32,32,30); rg.addColorStop(0,'rgba(255,255,255,0.85)'); rg.addColorStop(0.6,'rgba(255,255,255,0.35)'); rg.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=rg; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
      function puffSmoke(p, n, tint){
        for(var i=0;i<(n||2);i++){
          var m=new THREE.Mesh(new THREE.PlaneGeometry(0.3,0.3), new THREE.MeshBasicMaterial({map:smokeTex, color:tint||0xcccccc, transparent:true, opacity:0.5, depthWrite:false}));
          m.position.copy(p); m.position.x+=(Math.random()-0.5)*0.14; m.position.y+=(Math.random()-0.5)*0.14; scene.add(m);
          sparks.push({m:m, v:new THREE.Vector3((Math.random()-0.5)*0.7, 0.5+Math.random()*0.6, (Math.random()-0.5)*0.7), life:0.55+Math.random()*0.3, kind:'smoke'});
        }
      }
      // ejecting brass casings from the player's gun
      var shellGeo=new THREE.CylinderGeometry(0.008,0.009,0.032,6);
      function ejectShell(){
        try{
          var m=new THREE.Mesh(shellGeo, brassMat); scene.add(m);
          var wp=new THREE.Vector3(); gun.getWorldPosition(wp);
          var right=new THREE.Vector3(1,0,0).applyQuaternion(camera.quaternion);
          var fwd=new THREE.Vector3(); camera.getWorldDirection(fwd);
          m.position.copy(wp).addScaledVector(right,0.12).addScaledVector(fwd,0.1); m.position.y+=0.02;
          sparks.push({m:m, v:right.clone().multiplyScalar(1.1+Math.random()*0.5).add(new THREE.Vector3(0,1.6+Math.random()*0.5,0)).addScaledVector(fwd,-0.3), life:0.7, kind:'shell', spin:(Math.random()-0.5)*22});
        }catch(e){}
      }

      /* ===== v8 FX: bullet-hit decals, sun glow, drifting embers ===== */
      var decalGeo=new THREE.CircleGeometry(0.085,10);
      var decalBaseMat=new THREE.MeshBasicMaterial({color:0x171208,transparent:true,opacity:0.55,depthWrite:false});
      function addDecal(p){ try{
        var m=new THREE.Mesh(decalGeo, decalBaseMat.clone());
        m.position.copy(p); m.quaternion.copy(camera.quaternion); m.scale.setScalar(0.7+Math.random()*0.9);
        scene.add(m); sparks.push({m:m, v:new THREE.Vector3(), life:5, kind:'decal'});
      }catch(e){} }
      var bloodGeo=new THREE.CircleGeometry(0.42,12);
      function bloodDecal(x,z){ try{
        var m=new THREE.Mesh(bloodGeo, decalBaseMat.clone()); m.material.color.set(0x3d0a06); m.material.opacity=0.5;
        m.rotation.x=-Math.PI/2; m.rotation.z=Math.random()*6.28; m.position.set(x,0.012+Math.random()*0.005,z);
        m.scale.setScalar(0.8+Math.random()*0.9); scene.add(m); sparks.push({m:m, v:new THREE.Vector3(), life:18, kind:'decal'});
      }catch(e){} }
      // wall splatter — irregular blob + drip streaks, cast past the victim onto whatever the
      // bullet would have hit next (crate, wall, drum). DEATHBOX paints every surface.
      var bloodSplatTex=(function(){ var cc=mkCanvas(96,96), g=cc[1];
        g.fillStyle='rgba(70,12,6,0.92)';
        for(var i=0;i<16;i++){ var a=Math.random()*6.28, r=Math.random()*30;
          g.beginPath(); g.arc(48+Math.cos(a)*r,48+Math.sin(a)*r*0.8,4+Math.random()*14,0,6.29); g.fill(); }
        for(i=0;i<7;i++){ var dx=26+Math.random()*44, dy=30+Math.random()*20, len=12+Math.random()*30;
          g.beginPath(); g.moveTo(dx,dy); g.lineTo(dx+2-Math.random()*4,dy+len); g.lineWidth=2.5+Math.random()*2; g.strokeStyle='rgba(60,10,5,0.85)'; g.stroke(); }
        var t=new THREE.CanvasTexture(cc[0]); return t; })();
      var splatGeo=new THREE.PlaneGeometry(0.55,0.55);
      function bloodSplat(origin, dir, tVictim){ try{
        _ray.set(origin,dir); _ray.far=tVictim+5;
        var hs=_ray.intersectObjects(obstacles,false);
        if(!hs.length) return;
        var h=hs[0]; if(h.distance<=tVictim+0.12) return; // the cover was in front of the victim — that's the wall-hit case, not splatter
        var m=new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({map:bloodSplatTex,transparent:true,opacity:0.85,depthWrite:false,side:THREE.DoubleSide}));
        var n=(h.face&&h.face.normal)? h.face.normal.clone().transformDirection(h.object.matrixWorld) : dir.clone().negate();
        m.position.copy(h.point).addScaledVector(n,0.03);
        m.lookAt(h.point.clone().add(n));
        m.rotateZ(Math.random()*6.28); m.scale.setScalar(0.7+Math.random()*1.1);
        scene.add(m); sparks.push({m:m, v:new THREE.Vector3(), life:16, kind:'decal'});
      }catch(e){} }
      var sunGlow=(function(){ var cc=mkCanvas(128,128), c=cc[0], g=cc[1]; var rg=g.createRadialGradient(64,64,2,64,64,62); rg.addColorStop(0,'rgba(255,244,200,1)'); rg.addColorStop(0.3,'rgba(255,220,140,0.5)'); rg.addColorStop(1,'rgba(255,210,120,0)'); g.fillStyle=rg; g.fillRect(0,0,128,128); var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,opacity:0.9,depthWrite:false,fog:false})); sp.scale.set(46,46,1); sp.position.set(64,74,36); scene.add(sp); return sp; })();
      var emberPts=(function(){ var n=70, pos=new Float32Array(n*3); for(var i=0;i<n;i++){ pos[i*3]=(Math.random()-0.5)*56; pos[i*3+1]=Math.random()*6+0.3; pos[i*3+2]=(Math.random()-0.5)*56; } var g2=new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(pos,3)); var pts=new THREE.Points(g2, new THREE.PointsMaterial({color:0xffc98a,size:0.09,transparent:true,opacity:0.5})); scene.add(pts); return pts; })();

      /* ===== battlefield atmosphere — burning wrecks, smoke columns, horizon artillery, war wear ===== */
      var scorchTex=(function(){ var cc=mkCanvas(128,128), g=cc[1];
        g.fillStyle='rgba(22,16,10,0.85)';
        for(var i=0;i<30;i++){ var a=Math.random()*6.28, r=6+Math.random()*46;
          g.beginPath(); g.arc(64+Math.cos(a)*r*0.72,64+Math.sin(a)*r*0.72,3+Math.random()*15,0,6.29); g.fill(); }
        var rg=g.createRadialGradient(64,64,3,64,64,60); rg.addColorStop(0,'rgba(6,4,3,0.9)'); rg.addColorStop(0.55,'rgba(14,10,7,0.4)'); rg.addColorStop(1,'rgba(10,8,5,0)');
        g.fillStyle=rg; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(cc[0]); })();
      var fireTex=(function(){ var cc=mkCanvas(96,96), g=cc[1];
        var rg=g.createRadialGradient(48,58,3,48,50,44);
        rg.addColorStop(0,'rgba(255,238,180,1)'); rg.addColorStop(0.3,'rgba(255,168,60,0.9)');
        rg.addColorStop(0.62,'rgba(255,96,20,0.5)'); rg.addColorStop(1,'rgba(255,60,10,0)');
        g.fillStyle=rg; g.fillRect(0,0,96,96); return new THREE.CanvasTexture(cc[0]); })();
      var artFlashTex=(function(){ var cc=mkCanvas(128,128), g=cc[1];
        var rg=g.createRadialGradient(64,64,2,64,64,62);
        rg.addColorStop(0,'rgba(255,244,214,1)'); rg.addColorStop(0.35,'rgba(255,190,110,0.75)'); rg.addColorStop(1,'rgba(255,140,60,0)');
        g.fillStyle=rg; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(cc[0]); })();
      var WARFX={g:null,fires:[],columns:[],flashes:[],bursts:[],artT:6,trT:5};
      var _imM=new THREE.Matrix4(), _imQ=new THREE.Quaternion(), _imE=new THREE.Euler(), _imS=new THREE.Vector3();
      function instIn(parent,geo,mat,xforms,shadow){ var im=new THREE.InstancedMesh(geo,mat,xforms.length);
        xforms.forEach(function(t,i){ _imE.set(t.rx||0,t.ry||0,t.rz||0); _imQ.setFromEuler(_imE); _imS.setScalar(t.s||1); _imM.compose(new THREE.Vector3(t.x,t.y,t.z),_imQ,_imS); im.setMatrixAt(i,_imM); });
        im.instanceMatrix.needsUpdate=true; im.castShadow=!!shadow; im.receiveShadow=true; parent.add(im); return im; }
      function warSmoke(p,tint,scale,life){ var m=new THREE.Mesh(new THREE.PlaneGeometry(0.3,0.3), new THREE.MeshBasicMaterial({map:smokeTex,color:tint||0x2a241c,transparent:true,opacity:0.55,depthWrite:false}));
        m.position.copy(p); m.position.x+=(Math.random()-0.5)*0.3; m.scale.setScalar(scale||1.6); scene.add(m);
        sparks.push({m:m, v:new THREE.Vector3((Math.random()-0.5)*0.4, 0.8+Math.random()*0.7, (Math.random()-0.5)*0.4), life:life||2.4, kind:'colsmoke'}); }
      function warDress(map,cfg){
        if(WARFX.g){ scene.remove(WARFX.g); WARFX.g=null; }
        WARFX.fires.length=0; WARFX.columns.length=0; WARFX.flashes.length=0; WARFX.bursts.length=0;
        if(!map||!cfg) return; var g=new THREE.Group(); WARFX.g=g;
        var half=Math.min((cfg.size?cfg.size[0]:50)/2, 24), fires=cfg.size&&cfg.size[0]>70?3:2;
        var spots=[], i, a, r;
        for(i=0;i<fires+1;i++){ a=(i/fires)*6.28+Math.random()*1.2; r=half*(0.4+Math.random()*0.45);
          spots.push({x:Math.cos(a)*r, z:Math.sin(a)*r}); }
        // scorch marks + crater blots — the map reads as fought-over before you spawn (soot, not mud, on snow)
        var arctic=(cfg.env==='arctic');
        for(i=0;i<(arctic?8:14);i++){ var m=new THREE.Mesh(new THREE.PlaneGeometry(1,1), new THREE.MeshBasicMaterial({map:scorchTex,color:arctic?0x6a7680:0xffffff,transparent:true,opacity:(arctic?0.3:0.5)+Math.random()*0.22,depthWrite:false}));
          m.rotation.x=-Math.PI/2; m.rotation.z=Math.random()*6.28; var sc2=1.4+Math.random()*2.6; m.scale.setScalar(sc2);
          m.position.set((Math.random()-0.5)*half*1.7,0.02+i*0.0007,(Math.random()-0.5)*half*1.7); g.add(m); }
        // track wear along spawn→mid lanes (skip on fresh snowfall — reads as dirt blotches, not wear)
        if(!arctic) for(i=0;i<3;i++){ var ta=(i/3)*6.28+0.4, tm=new THREE.Mesh(new THREE.PlaneGeometry(half*1.6,0.9),
          new THREE.MeshBasicMaterial({color:0x141008,transparent:true,opacity:0.16,depthWrite:false}));
          tm.rotation.x=-Math.PI/2; tm.rotation.z=-ta; tm.position.set(Math.cos(ta)*half*0.35,0.012,Math.sin(ta)*half*0.35); g.add(tm); }
        // burning wrecks — charred debris + flame sprite + flickering light + smoke column
        var charMat=new THREE.MeshStandardMaterial({color:0x141210,roughness:0.95});
        for(i=0;i<fires;i++){ var sp=spots[i];
          var dk=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.5,0.7), charMat); dk.position.set(sp.x,0.25,sp.z); dk.rotation.y=Math.random()*3; dk.castShadow=true; g.add(dk);
          var dk2=new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.34,0.9,10), charMat); dk2.position.set(sp.x+0.7,0.45,sp.z+0.3); dk2.rotation.z=0.15; dk2.castShadow=true; g.add(dk2);
          colliders.push({x:sp.x,z:sp.z,hw:0.55,hd:0.55,bot:0,top:0.6}); colliders.push({x:sp.x+0.7,z:sp.z+0.3,hw:0.36,hd:0.36,bot:0,top:0.9});
          obstacles.push(dk); obstacles.push(dk2);
          var fl=new THREE.Sprite(new THREE.SpriteMaterial({map:fireTex,transparent:true,opacity:0.9,depthWrite:false}));
          fl.position.set(sp.x,0.85,sp.z); fl.scale.set(1.3,1.6,1); g.add(fl);
          var li=new THREE.PointLight(0xff8030,1.5,10,2); li.position.set(sp.x,1.3,sp.z); g.add(li);
          WARFX.fires.push({x:sp.x,z:sp.z,fl:fl,li:li,smkT:Math.random()}); }
        // extra distant smoke columns — wrecks already burned out
        for(i=fires;i<spots.length;i++){ WARFX.columns.push({x:spots[i].x,z:spots[i].z,smkT:Math.random()}); }
        // ground litter — instanced scatter per env; bare floor is the biggest "fake" tell
        var env=cfg.env||'base', lit=[];
        var rng=function(){ var bb=cfg.bounds||[-half*1.8,-half*1.8,half*1.8,half*1.8]; return {x:bb[0]+Math.random()*(bb[2]-bb[0]), z:bb[1]+Math.random()*(bb[3]-bb[1])}; };
        function xfN(n,gen){ var o=[]; for(var i2=0;i2<n;i2++){ var p=rng(); o.push(gen(p)); } return o; }
        if(env==='farmland'||env==='villa'||env==='region'){
          lit.push({veg:'grass',ph:new THREE.ConeGeometry(0.6,1,5),phc:0x5f6b3a,xf:xfN(70,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.45+Math.random()*0.35};})});
          lit.push({veg:'grass_wispy',ph:new THREE.ConeGeometry(0.6,0.8,5),phc:0x6b6a42,xf:xfN(30,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.4+Math.random()*0.3};})});
          lit.push({veg:'pebble',ph:new THREE.DodecahedronGeometry(1,0),phc:0x6e6a62,xf:xfN(16,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.7+Math.random()*0.9};})});
          lit.push({veg:'bush',ph:new THREE.ConeGeometry(0.9,0.8,6),phc:0x4e5e30,xf:xfN(9,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.3+Math.random()*0.25};})});
        } else if(env==='desert'||env==='testtown'||env==='industrial'){
          lit.push({veg:'pebble',ph:new THREE.DodecahedronGeometry(1,0),phc:0x7a6a4e,xf:xfN(30,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.6+Math.random()*1.0};})});
          lit.push({veg:'dead_c',ph:new THREE.ConeGeometry(0.7,1.6,5),phc:0x5a4a34,xf:xfN(7,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.10+Math.random()*0.08};})});
          lit.push({veg:'grass_wispy',ph:new THREE.ConeGeometry(0.6,0.7,5),phc:0x7a6a3a,xf:xfN(16,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.35+Math.random()*0.2};})});
        } else if(env==='arctic'){
          lit.push({veg:null,ph:new THREE.DodecahedronGeometry(1,0),phc:0xe8eef2,xf:xfN(22,function(p){return{x:p.x,y:0.02,z:p.z,rx:Math.random()*3,ry:Math.random()*3,s:0.14+Math.random()*0.22};})});
        } else { // base/seaport/ship/facility — concrete & deck: debris shards + stones
          lit.push({veg:null,ph:new THREE.BoxGeometry(0.5,0.07,0.34),phc:0x35302a,xf:xfN(24,function(p){return{x:p.x,y:0.035,z:p.z,ry:Math.random()*6.28,s:0.4+Math.random()*0.7};})});
          lit.push({veg:'pebble',ph:new THREE.DodecahedronGeometry(1,0),phc:0x6e6a62,xf:xfN(14,function(p){return{x:p.x,y:0,z:p.z,ry:Math.random()*6.28,s:0.5+Math.random()*0.8};})});
        }
        lit.forEach(function(L){
          var im=instIn(g,L.ph,new THREE.MeshStandardMaterial({color:L.phc,roughness:1,side:THREE.DoubleSide}),L.xf,false);
          if(L.veg) vegProp(L.veg,function(src){ var geo=null,mat=null; src.traverse(function(k){ if(k.isMesh&&!geo){geo=k.geometry;mat=k.material;} });
            if(geo&&WARFX.g===g){ g.remove(im); im.geometry.dispose(); instIn(g,geo,mat,L.xf,false); } });
        });
        scene.add(g); WARFX.artT=4+Math.random()*6; WARFX.trT=3+Math.random()*5;
      }
      function warTick(dt,t){
        // fire flicker + smoke emission
        for(var i=0;i<WARFX.fires.length;i++){ var f=WARFX.fires[i];
          f.li.intensity=1.15+Math.sin(t*13+i*2.7)*0.45+Math.random()*0.25;
          f.fl.material.opacity=0.75+Math.sin(t*17+i)*0.15+Math.random()*0.1;
          var fs=1.2+Math.sin(t*9+i*1.3)*0.18; f.fl.scale.set(fs,fs*1.35,1);
          f.smkT-=dt; if(f.smkT<=0){ f.smkT=0.45+Math.random()*0.4; warSmoke(new THREE.Vector3(f.x,1.6,f.z),0x1e1a14,1.7+Math.random()*0.7,2.6); } }
        for(i=0;i<WARFX.columns.length;i++){ var cn=WARFX.columns[i];
          cn.smkT-=dt; if(cn.smkT<=0){ cn.smkT=0.9+Math.random()*0.6; warSmoke(new THREE.Vector3(cn.x,0.6,cn.z),0x191612,2.6+Math.random()*1.2,3.4); } }
        // horizon artillery — flash, then the boom arrives late (light is faster than sound)
        WARFX.artT-=dt;
        if(WARFX.artT<=0){ WARFX.artT=8+Math.random()*11;
          var aa=Math.random()*6.28, ad=52+Math.random()*22;
          var ax=player.pos.x+Math.cos(aa)*ad, az=player.pos.z+Math.sin(aa)*ad;
          var fm=new THREE.Sprite(new THREE.SpriteMaterial({map:artFlashTex,transparent:true,opacity:0.95,depthWrite:false,fog:false}));
          fm.position.set(ax,5+Math.random()*6,az); fm.scale.set(13+Math.random()*8,13+Math.random()*8,1); scene.add(fm);
          WARFX.flashes.push({m:fm,life:0.5});
          (function(px,pz){ setTimeout(function(){ if(!AC||MUTED||G.state!=='playing') return;
            sBoomAt({x:px,y:0,z:pz},true); warSmoke(new THREE.Vector3(px,1,pz),0x30281c,4,3.5); },700+Math.random()*800); })(ax,az); }
        // distant firefight tracers arcing over the walls — the war is bigger than this arena
        WARFX.trT-=dt;
        if(WARFX.trT<=0){ WARFX.trT=5+Math.random()*8;
          var ba=Math.random()*6.28, bx0=player.pos.x+Math.cos(ba)*(34+Math.random()*20), bz0=player.pos.z+Math.sin(ba)*(34+Math.random()*20);
          for(var k=0;k<3;k++){ (function(kk){ setTimeout(function(){ if(G.state!=='playing') return;
            var jx=(Math.random()-0.5)*8, jz=(Math.random()-0.5)*8;
            tracer(new THREE.Vector3(bx0+jx,7+Math.random()*8,bz0+jz), new THREE.Vector3(bx0+jx+(Math.random()-0.5)*26,5+Math.random()*7,bz0+jz+(Math.random()-0.5)*26),0xffd9a0); },kk*160); })(k); } }
        for(i=WARFX.flashes.length-1;i>=0;i--){ var fs2=WARFX.flashes[i]; fs2.life-=dt;
          fs2.m.material.opacity=Math.max(0,fs2.life*1.9); fs2.m.scale.multiplyScalar(1+dt*3);
          if(fs2.life<=0){ scene.remove(fs2.m); fs2.m.material.dispose(); WARFX.flashes.splice(i,1); } }
      }

      /* ================= Player & game state ================= */
      var player={ pos:new THREE.Vector3(0,0,22), yaw:0, pitch:0, hp:100,
        vy:0, y:0, radius:0.55, armor:0, plates:0, kits:0 };
      var G = { state:'menu', time:180, score:0, kills:0, wave:0, shots:0, hits:0,
        ammo:30, reserve:120, reloading:0, reloadDur:1.05, lastShot:0, firing:false, shake:0, ads:false, streak:0, bestStreak:0,
        weapon:'m4', wAmmo:{}, nades:2, uavT:0, airReady:false, uavUsed:false, mode:'tdm', map:'yard', teamKills:0, enemyKills:0, respawnT:0, stepT:0, domT:0, lastAttacker:null, lastAttackerName:'Hostile',
        bobT:0, spawnQueue:0, betweenT:0,
        headshots:0, diff:'regular', sens:1, autoAim:touchOnly(), autoFire:false, gyro:false, aimLock:null, paused:false, countdown:0, prematch:0, cdShown:-1, dmgNums:true,
        crouch:false, eyeH:1.62, slideT:0, slideVx:0, slideVz:0,
        ggWins:12, hpPoints:0, hpIdx:0, hpTimer:30, hpTick:0, objT:0, zoneR:44, zoneTick:0, weapRaise:0, landDip:0, fovAdj:0, deaths:0,
        cash:0, lastHurtT:0, arsenal:null, dropping:false, gulag:null, gulagUsed:false, selfRevive:false, buyOpen:false, zoneStage:0, zonePhase:'hold', zoneCx:0, zoneCz:0, zoneNCx:0, zoneNCz:0, zoneNR:0, zoneT:0, medT:0 };
      var keys={};
      var MAG=30; function curW(){ return WEAPONS[G.weapon]; }
      var LO={optic:'iron',mag:'std',grip:'none',perk:'none',nade:'frag2',op:'assault',skin:'issue',char:'op'};
      function curMag(){ return curW().mag + (LO.mag==='ext'?10:0); }
      function reloadTime(){ var t=curW().reload; if(LO.mag==='ext') t*=1.12; if(LO.perk==='fasthands') t*=0.7; return t; }
      function maxHp(){ var h=100; if(LO.perk==='tough') h+=25; if(LO.op==='heavy') h+=15; if(G.hardcore) h*=0.5; return h; }

      var el = function(id){ return document.getElementById(id); };
      var healthNum=el('healthNum'), healthBar=el('healthBar'), timerEl=el('timer'),
          waveLbl=el('waveLbl'), scoreNum=el('scoreNum'), killNum=el('killNum'),
          ammoNum=el('ammoNum'), ammoRes=el('ammoRes'), reloadHint=el('reloadHint'),
          hitmark=el('hitmarker'), dmgVin=el('dmgVin'), centerMsg=el('centerMsg'),
          feed=el('feed');

      function fmtTime(s){ s=Math.max(0,Math.ceil(s)); return ((s/60)|0)+':'+('0'+(s%60)).slice(-2); }
      function feedMsg(html){
        var d=document.createElement('div'); d.className='feedItem'; d.innerHTML=html;
        feed.appendChild(d);
        setTimeout(function(){ d.style.opacity='0'; d.style.transition='opacity .4s'; }, 2600);
        setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); }, 3100);
        while(feed.children.length>4) feed.removeChild(feed.firstChild);
      }
      function spawnDmgNum(amount, head){
        var host=document.getElementById('dmgNums'); if(!host||!G.dmgNums) return;
        var d=document.createElement('div'); d.className='dmgNum'+(head?' head':'');
        d.textContent=(head?'✕ ':'')+Math.round(amount);
        d.style.left=((Math.random()*36-18))+'px'; d.style.top=((-8-Math.random()*14))+'px';
        host.appendChild(d);
        setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); },680);
        while(host.children.length>6) host.removeChild(host.firstChild);
      }
      var msgT=null;
      function centerMessage(txt, ms){
        centerMsg.textContent=txt; centerMsg.style.opacity='1';
        centerMsg.style.transition='none';
        clearTimeout(msgT);
        msgT=setTimeout(function(){ centerMsg.style.transition='opacity .5s'; centerMsg.style.opacity='0'; }, ms||1400);
      }

      /* ================= Collision ================= */
      function collide(pos, r, py){
        pos.x = Math.max(BND.x0+r, Math.min(BND.x1-r, pos.x));
        pos.z = Math.max(BND.z0+r, Math.min(BND.z1-r, pos.z));
        py=py||0; var step=py+0.5, head=py+1.75;
        for(var i=0;i<colliders.length;i++){
          var c=colliders[i];
          if(c.top!==undefined && c.top<=step) continue;   // low — it's a floor, not a wall
          if(c.bot!==undefined && c.bot>=head) continue;   // overhead — walk under it
          var dx=pos.x-c.x, dz=pos.z-c.z;
          var px=c.hw+r-Math.abs(dx), pz=c.hd+r-Math.abs(dz);
          if(px>0 && pz>0){
            if(px<pz) pos.x = c.x + (dx>0? c.hw+r : -(c.hw+r));
            else      pos.z = c.z + (dz>0? c.hd+r : -(c.hd+r));
          }
        }
      }
      // highest walkable surface at (x,z) you can reach from refY: ground, collider tops, floors, ramps
      function floorAt(x, z, refY){
        var f=0, lim=refY+0.5;
        for(var i=0;i<colliders.length;i++){ var c=colliders[i], t=c.top;
          if(t===undefined||c.ns||t<=f||t>lim) continue;
          if(Math.abs(x-c.x)<c.hw && Math.abs(z-c.z)<c.hd) f=t; }
        for(var j=0;j<floors.length;j++){ var s=floors[j];
          if(Math.abs(x-s.x)>=s.hw || Math.abs(z-s.z)>=s.hd) continue;
          var t=s.ax? s.y0+(s.y1-s.y0)*(s.ax==='x'?(x-s.x+s.hw)/(s.hw*2):(z-s.z+s.hd)/(s.hd*2)) : s.y;
          if(t>f && t<=lim) f=t; }
        return f;
      }
      var _ray=new THREE.Raycaster();
      var _v1=new THREE.Vector3(), _v2=new THREE.Vector3(), _v3=new THREE.Vector3(), _v4=new THREE.Vector3();
      var _lbV=new THREE.Vector3();
      /* ---- smoke cover — live clouds blind every vision check that routes through lineBlocked
         (bot sight lines, auto-aim, stun LOS). Bullets still fly through: it's cover, not armor. */
      var smokeClouds=[];
      function smokeBloom(pos){
        smokeClouds.push({x:pos.x,z:pos.z,y:Math.max(0.4,pos.y||0.4),r:3.6,until:performance.now()+11500});
        for(var i=0;i<10;i++){ _v1.set(pos.x+(Math.random()-0.5)*2.4,pos.y+Math.random()*1.6,pos.z+(Math.random()-0.5)*2.4); puffSmoke(_v1,1,0xb9c2c7); }
        sBoom(false,pos); sBeep(140,0.3,0.16,'sine');
      }
      function _segSmoke(a,b){
        if(!smokeClouds.length) return false;
        var dx=b.x-a.x,dz=b.z-a.z, dd=dx*dx+dz*dz;
        for(var i=0;i<smokeClouds.length;i++){ var c=smokeClouds[i];
          var t=dd>0?Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.z-a.z)*dz)/dd)):0;
          var px=a.x+dx*t-c.x, pz=a.z+dz*t-c.z;
          if(px*px+pz*pz < c.r*c.r && Math.min(a.y,b.y)<c.y+2.4) return true; }
        return false;
      }
      function lineBlocked(a,b){
        _lbV.copy(b).sub(a); var dist=_lbV.length(); _lbV.normalize();
        _ray.set(a,_lbV); _ray.far=dist;
        if(_ray.intersectObjects(obstacles,false).length>0) return true;
        return _segSmoke(a,b);
      }

      /* ================= Auto aim (aim assist) =================
         Finds the hostile nearest the crosshair inside a cone, with clear line of sight.
         Used three ways: per-frame crosshair magnetism, an ADS snap-on, and shot bending. */
      var _aaEye=new THREE.Vector3(), _aaFwd=new THREE.Vector3(), _aaPt=new THREE.Vector3(), _aaDir=new THREE.Vector3();
      function findAimTarget(maxAng, maxDist){
        camera.getWorldPosition(_aaEye); camera.getWorldDirection(_aaFwd);
        var best=null, bestAng=1e9;
        for(var i=0;i<bots.length;i++){
          var b=bots[i]; if(b.dead||b.team===0) continue;
          _aaPt.set(b.pos.x, 1.08, b.pos.z);
          _aaDir.copy(_aaPt).sub(_aaEye); var dist=_aaDir.length();
          if(dist<1.2 || dist>maxDist) continue;
          _aaDir.normalize();
          var dot=_aaDir.dot(_aaFwd); if(dot<=0) continue;
          var ang=Math.acos(Math.max(-1,Math.min(1,dot)));
          if(ang<maxAng && ang<bestAng && !lineBlocked(_aaEye,_aaPt)){ best={bot:b, ang:ang, dist:dist, dir:_aaDir.clone()}; bestAng=ang; }
        }
        return best;
      }
      var _aaPrevAds=false;
      var manualLookUntil=0; // timestamp until which real mouse/touch look input outranks aim assist
      function applyAimAssist(dt){
        var ch=el('crosshair'), lh=el('lockHint');
        if(lh) lh.style.display=(!isTouch && G.state==='playing' && !locked && !G.paused)?'block':'none';
        if(!G.autoAim || G.state!=='playing' || G.paused || G.countdown>0 || G.respawnT>0){
          G.aimLock=null; if(ch) ch.classList.remove('aaLock'); _aaPrevAds=G.ads; return;
        }
        var snap=G.ads && !_aaPrevAds; _aaPrevAds=G.ads;
        var t=findAimTarget(snap?0.5:(G.ads?0.26:0.34), 75);
        G.aimLock=t? t.bot : null;
        if(ch) ch.classList.toggle('aaLock', !!t);
        if(!t) return;
        // Manual look takes priority: while the player is actively moving the mouse
        // (or drag-aiming on touch), aim assist must not pull against their input.
        if(performance.now()<manualLookUntil) return;
        var d=t.dir;
        var desYaw=Math.atan2(-d.x,-d.z);
        var desPitch=Math.asin(Math.max(-1,Math.min(1,d.y)));
        var dy=desYaw-player.yaw; while(dy>Math.PI) dy-=Math.PI*2; while(dy<-Math.PI) dy+=Math.PI*2;
        var dp=desPitch-player.pitch;
        if(snap){ player.yaw+=dy; player.pitch+=dp; }
        else if(G.firing || G.ads){ var k=Math.min(1, dt*(G.ads?11:8)); player.yaw+=dy*k; player.pitch+=dp*k; }
        // No idle magnetism: when the player is neither firing nor ADS, the camera
        // stays exactly where they left it — aim assist never rotates it on its own.
        player.pitch=Math.max(-1.35, Math.min(1.35, player.pitch));
      }

      /* ================= Shooting ================= */
      function botHitTest(origin, dir){
        var best=null, bestT=Infinity, head=false;
        for(var i=0;i<bots.length;i++){
          var b=bots[i]; if(b.dead||b.team===0) continue;
          var mdl=b.mesh.userData.model, ry=b.mesh.rotation.y, bu=b.mesh.userData, cdy=bu.op?0.42*bu.crW:0, by=b.pos.y||0;
          _v2.set(b.pos.x, by+(mdl?0.62:0.95)-cdy*0.6, b.pos.z);
          var tBody=raySphere(origin,dir,_v2,mdl?0.5:0.74);
          if(tBody>0 && tBody<bestT){ bestT=tBody; best=b; head=false; }
          _v2.set(b.pos.x, by+(mdl?1.1:1.32)-cdy, b.pos.z);
          var tChest=raySphere(origin,dir,_v2,mdl?0.42:0.55);
          if(tChest>0 && tChest<bestT){ bestT=tChest; best=b; head=false; }
          if(bu.op) _v3.set(b.pos.x+Math.sin(b.aimYaw)*0.08, by+1.72-cdy, b.pos.z+Math.cos(b.aimYaw)*0.08);
          else if(mdl) _v3.set(b.pos.x+Math.sin(b.aimYaw)*0.15, by+1.74, b.pos.z+Math.cos(b.aimYaw)*0.15);
          else _v3.set(b.pos.x, by+1.70, b.pos.z);
          var tHead=raySphere(origin,dir,_v3,mdl?0.2:0.24);
          if(tHead>0 && tHead<bestT){ bestT=tHead; best=b; head=true; }
        }
        // wall distance
        _ray.set(origin,dir); _ray.far=120;
        var wallHits=_ray.intersectObjects(obstacles,false);
        var wallT = wallHits.length? wallHits[0].distance : Infinity;
        if(best && bestT<wallT) return {bot:best, head:head, dist:bestT, point:origin.clone().add(dir.clone().multiplyScalar(bestT))};
        if(wallHits.length) return {bot:null, dist:wallT, point:wallHits[0].point, obj:wallHits[0].object};
        return {bot:null, dist:60, point:origin.clone().add(dir.clone().multiplyScalar(60))};
      }
      // MW2 damage model: full damage inside r1, linear fade to min at r2, flat min beyond.
      // Shotgun pellets die entirely past r2 (hard cutoff — the class has no long-range option).
      function dmgFalloff(w,d){
        if(!w.r1 || d<=w.r1) return 1;
        if(d>=w.r2) return w.pellets>1? 0 : w.min/w.dmg;
        return 1 - (1 - w.min/w.dmg) * (d-w.r1)/(w.r2-w.r1);
      }
      function raySphere(o,d,c,r){
        var ox=o.x-c.x, oy=o.y-c.y, oz=o.z-c.z;
        var bq=ox*d.x+oy*d.y+oz*d.z;
        var cq=ox*ox+oy*oy+oz*oz-r*r;
        var disc=bq*bq-cq; if(disc<0) return -1;
        var t=-bq-Math.sqrt(disc); return t>0? t : -1;
      }
      function playerShoot(now){
        var w=curW();
        if(G.medT>0) return; // hands busy on the medkit
        if(sprintRef.sprint && mlRef.moving) return; // no firing out of a full sprint
        if(G.sprintOut>0) return; // sprint-out raise — the gap between stopping the run and the first shot
        if(G.reloading>0) return;
        if(G.ammo<=0){ if(now-G.lastShot>300){ sEmpty(); G.lastShot=now; startReload(); } return; }
        if(now-G.lastShot<w.rate) return;
        if(!w.auto && G.shotLatch) return;
        G.shotLatch=true;
        G.lastShot=now; G.ammo--; G.shots++;
        G.spawnProt=0;
        sWeaponShot(w,false);
        if(Math.random()<0.6) sShell(); // spent casing hits the deck — double-bounce tink
        document.body.classList.add('firingNow'); setTimeout(function(){document.body.classList.remove('firingNow');},50);
        flash.material.opacity=0.95; flash.rotation.z=Math.random()*Math.PI; flash.scale.setScalar(0.85+Math.random()*0.55);
        if(gun.userData.flash2) gun.userData.flash2.rotation.z=Math.random()*Math.PI;
        flashLight.intensity=3.2;
        ejectShell();
        (function(){ var mp=gun.localToWorld(new THREE.Vector3(0,0.02,muzzleZ-0.1)); puffSmoke(mp,1,0xd8d2c4); })();
        gun.position.z=-0.45+w.kick; gun.rotation.x=w.kick*1.4; G.fireT=1; G.birdScare=1; G.inspT=0; G.camRoll=(G.camRoll||0)+(Math.random()-0.5)*0.014*(G.ads?0.5:1); if(G.weapon==='shotgun'||G.weapon==='sniper') G.cycleT=0.55;
        var _rv=w.recoil*(G.ads?0.55:1)*(LO.grip==='grip'?0.62:1);
        player.pitch=Math.min(1.35, player.pitch + _rv);
        player.yaw+=(Math.random()-0.5)*_rv*0.9;                       // horizontal recoil wander — sprays drift, not a laser line
        G.recoilAcc=Math.min(0.35,(G.recoilAcc||0)+_rv);               // climb debt — partially recovered when the burst ends
        if(!reduced) G.shake=Math.min(G.shake+0.0035,0.012);
        var origin=camera.getWorldPosition(new THREE.Vector3());
        var mzl; // tracer origin — TPS uses the real operator model's muzzle, FPS the viewmodel's
        if(G.tps && tpsBot){ var _u=tpsBot.mesh.userData; tpsBot.mesh.updateMatrixWorld(true); mzl=_u.gun.localToWorld(_u.gi.muzzle.clone()); }
        else mzl=gun.localToWorld(new THREE.Vector3(0,0.015,muzzleZ));
        var anyHit=false, anyHead=false;
        var aaT = G.autoAim? findAimTarget(G.ads?0.20:0.16, 75) : null;
        for(var pi=0; pi<w.pellets; pi++){
          var dir=new THREE.Vector3(); camera.getWorldDirection(dir);
          var spr=G.ads? w.spreadAds*(LO.optic==='reddot'?0.6:1) : w.spreadHip;
          dir.x+=(Math.random()-0.5)*spr*2; dir.y+=(Math.random()-0.5)*spr*2; dir.z+=(Math.random()-0.5)*spr; dir.normalize();
          // auto aim: bend shots that pass close to the locked hostile onto its chest
          if(aaT && dir.angleTo(aaT.dir)<0.16){ dir.lerp(aaT.dir, 0.75).normalize(); }
          var hit=botHitTest(origin,dir); breakGlass(origin,dir,hit.dist);
          tracer(mzl, hit.point, 0xffd9a0);
          if(hit.bot){
            anyHit=true; if(hit.head) anyHead=true; G.hits++;
            var dmg = Math.round((hit.head? w.head : w.dmg) * dmgFalloff(w,hit.dist) * (G._cbOn?1.15:1));
            if(hit.bot.np){ if(hit.bot.team!==0) NET.send({t:'hit',id:hit.bot.id,dmg:dmg,head:hit.head?1:0}); } // remote human — their client owns their HP; no friendly fire
            else hit.bot.hp-=dmg;
            hit.bot.hitFlash=0.12; hit.bot.lastHit={x:player.pos.x,z:player.pos.z,head:hit.head,boom:false};
            hit.bot.pDmg=(hit.bot.pDmg||0)+dmg; hit.bot.pDmgT=performance.now(); // assist tracking
            if(hit.head) G.headshots++;
            if(dmg>0) spawnDmgNum(dmg, hit.head);
            burstSparks(hit.point, hit.head?0xff6a4a:0xffc46b, hit.head?9:4);
            puffSmoke(hit.point,2,0x6a1210); // red mist on impact
            bloodSplat(origin, dir, hit.dist); // splatter whatever the round would have hit next
            if(!hit.bot.np && hit.bot.hp<=0 && !hit.bot.dead) killBot(hit.bot, hit.head);
          } else if(hit.dist<60){ burstSparks(hit.point, 0xcfc4a8, 3); sImpact(hit.point.x,hit.point.y,hit.point.z,hit.obj); if(hit.obj && hit.obj.userData.destr) hitProp(hit.obj.userData.destr, w.dmg, hit.point); else addDecal(hit.point); }
        }
        if(anyHit){ try{ if(navigator.vibrate) navigator.vibrate(anyHead?16:8); }catch(e2){}
          hitmark.classList.remove('pop','kill','head'); void hitmark.offsetWidth; hitmark.classList.add('pop'); if(anyHead) hitmark.classList.add('head'); if(!bots.some(function(b){return !b.dead && b.hp<=0;})){ if(anyHead) sHead(); else sHit(); }
          G.combo=(G.combo||0)+1; G.comboT=1.8;
          var ct=document.getElementById('comboTag'); if(ct && G.combo>=2){ document.getElementById('comboNum').textContent='×'+G.combo; ct.classList.add('on'); } }
        else G.combo=0;
        updateAmmoHUD();
        if(G.ammo===0) startReload();
        if(G.mp&&NET.open){ var _sd=camera.getWorldDirection(new THREE.Vector3());
          NET.send({t:'shoot',p:[+mzl.x.toFixed(2),+mzl.y.toFixed(2),+mzl.z.toFixed(2)],d:[+_sd.x.toFixed(3),+_sd.y.toFixed(3),+_sd.z.toFixed(3)],w:G.weapon}); }
      }
      function killfeed(html){
        var kf=document.getElementById('killfeed'); if(!kf) return;
        var d=document.createElement('div'); d.className='kfItem'; d.innerHTML=html; kf.appendChild(d);
        setTimeout(function(){ if(d.parentNode) d.parentNode.removeChild(d); },3600);
        while(kf.children.length>5) kf.removeChild(kf.firstChild);
      }
      function onStreak(){ // streak rewards — shared by solo killBot and the MP dead-handler so MP earns the same ladder
        if(G.streak%3===0&&G.mode!=='royale'&&player.kits<2){ player.kits++; feedMsg('<b>STREAK BONUS</b> — +1 MEDKIT'); updateKitHUD(); } // every 3rd frag refills the pouch
        if(G.streak===3 && !G.uavUsed){ G.uavUsed=true; G.uavT=18; centerMessage('UAV ONLINE — HOSTILES ON MINIMAP',1700); feedMsg('<b>UAV</b> online for 18s'); sStreak('uav'); var ub=document.getElementById('uavBtn'); if(ub) ub.classList.add('ready'); }
        if(G.streak>=5 && !G.airReady){ G.airReady=true; centerMessage('AIRSTRIKE READY — PRESS X',1700); feedMsg('<b>AIRSTRIKE</b> ready — press <b>X</b>'); sStreak('air'); var ab=document.getElementById('airBtn'); if(ab) ab.classList.add('ready'); }
        if(G.streak===6 && !G.empUsed){ G.empUsed=true; G.empT=16; centerMessage('DISRUPTOR ONLINE — ENEMY TARGETING JAMMED',1700); feedMsg('<b>DISRUPTOR</b> pulse — hostile aim scrambled for 16s'); sStreak('uav'); sRadio('obj'); var eb=document.getElementById('empBtn'); if(eb) eb.classList.add('ready'); if(G.mp&&NET.open) NET.send({t:'emp'}); } // the sim host's empT is the one that jams — broadcast so a guest's pulse actually reaches the horde
        if(G.streak===8 && !G.heliUsed){ G.heliUsed=true; G.heliT=42; centerMessage('GUNSHIP INBOUND',1700); feedMsg('<b>GUNSHIP</b> on station — 42s of air support'); sJet(); sRadio('obj'); var hb=document.getElementById('heliBtn'); if(hb) hb.classList.add('ready'); }
      }
      function killBot(b, head){
        G.lastKC={x:b.pos.x,z:b.pos.z,t:performance.now()};
        if(G.mp){ b._mpKillerId=NET.id; b._mpKillerT=performance.now(); } // host's own frag on a fill bot
        b.dead=true; b.fallT=0.55; b.pDmg=0;
        bloodDecal(b.pos.x,b.pos.z); puffSmoke(new THREE.Vector3(b.pos.x,1.1,b.pos.z),3,0x5a0e08); // kill weight — the body leaves a mark
        dropBotLoot(b); b._kitDrop=Math.random()<0.34; if(b._kitDrop) dropMedkitAt(b.pos.x,b.pos.z);
        if(G.mode==='ctf') ctfDropCarrier(b);
        G.kills++; G.heat=(G.heat||0)+1; if(G.mode!=='kc'&&G.mode!=='dom'&&G.mode!=='hardpoint'&&G.mode!=='ctf') G.teamKills++; G.streak++; G.bestStreak=Math.max(G.bestStreak,G.streak);
        G.lastKC={x:b.pos.x,z:b.pos.z,t:performance.now()}; // every frag is killcam-eligible — a match-ending one becomes the FINAL KILL replay
        onStreak();
        // medals — multi-kill window, first blood, revenge, longshot
        var _nw=performance.now(), medal=null;
        if(_nw-(G.mkT||0)<4000) G.mkCount=(G.mkCount||0)+1; else G.mkCount=1;
        G.mkT=_nw;
        if(G.mkCount>=4) medal='FURY KILL'; else if(G.mkCount===3) medal='TRIPLE KILL'; else if(G.mkCount===2) medal='DOUBLE KILL';
        if(!G.firstBloodDone){ G.firstBloodDone=true; showStreak('FIRST BLOOD','YOU DREW FIRST BLOOD'); }
        else if(medal) showStreak(medal,'CHAINED — KEEP THE PRESSURE ON');
        if(G.lastAttackerBot===b){ showStreak('REVENGE','ELIMINATED YOUR KILLER'); medal=medal||'REVENGE'; G.lastAttackerBot=null; }
        var _kd=Math.hypot(b.pos.x-player.pos.x,b.pos.z-player.pos.z);
        var pts = head? 150 : 100;
        if(medal) pts+=50;
        if(_kd>35){ pts+=50; if(!medal){ medal='LONGSHOT'; showStreak('LONGSHOT','+'+50+' · '+Math.round(_kd)+'M ELIMINATION'); } }
        G.score+=pts;
        // mid-match promotion — projected match XP crossing a level toasts like DEATHBOX's rank banner
        try{ var _pl=lvlOf(CAREER.xp + Math.round(G.score/20)+G.kills*12+G.headshots*5+40);
          if(_pl>(G.promotedLv||1)){ G.promotedLv=_pl; showStreak('PROMOTED','RANK '+_pl+' · '+rankName(_pl)); sLevelUp(); refreshUnlocks(); } }catch(e){}
        var tb=document.getElementById('teamBlueNum'); if(tb) tb.textContent=G.teamKills;
        var kc=document.getElementById('killConfirm');
        if(kc){ kc.querySelector('.kcPts').textContent='+'+pts; kc.querySelector('.kcTxt').textContent=(medal||(head?'HEADSHOT':G.streak>=3?G.streak+' KILL STREAK':'ELIMINATED')); kc.classList.remove('pop'); void kc.offsetWidth; kc.classList.add('pop'); }
        var st=document.getElementById('streakTag');
        if(st){ if(G.streak>=3){ st.style.display='block'; document.getElementById('streakNum').textContent=G.streak; } }
        sKill();
        try{ if(navigator.vibrate) navigator.vibrate(30); }catch(e2){}
        hitmark.classList.add('kill');
        killfeed('You <b>▸ '+curW().name+' ▸</b> <em>'+(b.name||'Hostile')+'</em>'+(head?' · HEADSHOT':''));
        feedMsg((head?'<b>HEADSHOT</b> +150':'Elimination <b>+100</b>')+' &nbsp;·&nbsp; '+G.kills+' total');
        scoreNum.textContent=G.score;
        killNum.textContent=G.kills+' ELIMINATIONS';
        if(G.mode==='gungame'){
          updateObjHUD();
          if(G.kills>=G.ggWins){ endGame(true); return; }
          var GGORDER=['m4','smg','revolver','shotgun','sniper'];
          var nextW=GGORDER[G.kills%GGORDER.length];
          centerMessage('GUN UP — '+WEAPONS[nextW].name, 900);
          var _midGG=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midGG) spawnBot(Math.max(1,G.wave)); }, 1500);
          switchWeapon(nextW, true);
          updateObjHUD();
          return;
        }
        if(G.mode==='duel'){ updateObjHUD(); if(G.kills>=10){ endGame(true); return; } var _midD=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midD) spawnBot(Math.max(1,G.wave)); },900); return; }
        if(G.mode==='royale'){ if(G.gulag==='fight'){ gulagPlayerWin(b); return; } G.cash+=400; updateArmorHUD(); if(aliveBots()===0){ endGame(true); return; } feedMsg('<b>'+aliveBots()+'</b> fighters left · <b>+$400</b>'); updateObjHUD(); return; }
        if(G.mode==='tdm' && G.teamKills>=40){ if(!G.mp) endGame(true); else if(NET.mode!=='coop'&&mpIsHost()) mpEndMatch(NET.team); return; }
        if(G.mode==='ffa' && G.kills>=30){ endGame(true); return; }
        if(G.mode==='kc') dropTag(b.pos.x,b.pos.z,false);
        if(G.mode==='ctf'){ updateObjHUD(); var _midC=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midC) spawnBot(Math.max(1,G.wave),b.team); },1800); return; }
        if(G.mode==='infected'){ var _midN=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midN) spawnBot(Math.max(1,G.wave),1); },1800); updateObjHUD(); return; }
        if(G.mode==='ops'){ updateObjHUD(); return; } // mission stages own their spawns
        if(G.mode==='waves') checkWave();
        else if(!G.mp){ // TDM / Domination / Hardpoint: keep pressure with a respawn — MP leaves it to mpBotFill
          var _midT=G.matchId; setTimeout(function(){ if(G.state==='playing'&&G.matchId===_midT) spawnBot(Math.max(1,G.wave)); }, 1800);
        }
      }
      function updateLoadoutBar(){
        var slots=document.querySelectorAll('#loadoutBar .lbSlot');
        for(var i=0;i<slots.length;i++) slots[i].classList.toggle('on', slots[i].getAttribute('data-w')===G.weapon);
      }
      function switchWeapon(key, force){
        if(!WEAPONS[key]) return;
        if(!force && G.state==='playing' && curLevel()<(WEAP_LVL[key]||1)){ feedMsg('<b>'+WEAPONS[key].name+'</b> unlocks at Level '+WEAP_LVL[key]); return; }
        if(G.mode==='gungame' && G.state==='playing' && !force){ feedMsg('Gun Game — your gun upgrades on every elimination'); return; }
        G.wAmmo=G.wAmmo||{}; if(key===G.weapon && G.state==='playing' && !force) return;
        G.wAmmo[G.weapon]={ammo:G.ammo, reserve:G.reserve};
        G.weapon=key; var w=curW();
        var saved=G.wAmmo[key]; G.ammo=saved? saved.ammo : w.mag; G.reserve=saved? saved.reserve : w.reserve;
        G.reloading=0; G.firing=false; G.shotLatch=false;
        MAG=w.mag; buildGun(key); G.weapRaise=1; G.inspT=0; G.reloading=0; if(G.drawn && !G.drawn[key]){ G.drawn[key]=true; G.flourT=0.9; }
        gun.position.set(G.ads?0:0.26,-0.24,-0.45);
        var wn=document.getElementById('weaponName'); if(wn) wn.innerHTML=w.name+' <span>· '+w.type+'</span>';
        var wm=document.getElementById('weaponMeta'); if(wm) wm.textContent=(w.auto?'AUTO':'SEMI / BOLT')+' · HOLD [RMB] TO ADS · 1-4 SWITCH';
        updateAmmoHUD(); updateLoadoutBar(); sDraw();
        feedMsg('Switched to <b>'+w.name+'</b>');
      }
      function startReload(){
        if(G.reloading>0 || G.reserve<=0 || G.ammo>=curMag()) { if(G.reserve<=0 && G.ammo===0) reloadHint.textContent='NO AMMO — LAST MAG'; return; }
        G.reloadEmpty=G.ammo===0; G.reloadN=curMag()-G.ammo; G.inspT=0; G.reloading=reloadTime(); G.reloadDur=reloadTime(); sReload();
        reloadHint.textContent='RELOADING…';
      }
      function finishReload(){
        var need=curMag()-G.ammo, take=Math.min(need,G.reserve);
        G.ammo+=take; G.reserve-=take; G.reloading=0;
        reloadHint.textContent = (G.reserve===0 && G.ammo<curMag())? 'LAST MAG' : '';
        updateAmmoHUD();
      }
      function updateAmmoHUD(){
        ammoNum.textContent=G.ammo; ammoRes.textContent='/ '+(G.mode==='practice'?'∞':G.reserve);
        ammoNum.classList.toggle('low', G.ammo<=6);
      }
      /* ---- hit-direction indicator — a red arc wedge on a ring around the crosshair,
         rotated to the attacker's bearing; pooled, fades over ~0.9s ---- */
      var _hdPool=null;
      function hitDir(fromPos){
        if(!fromPos || G.state!=='playing') return;
        if(!_hdPool){ var ring=document.createElement('div'); ring.id='hitDir'; document.getElementById('hud').appendChild(ring);
          _hdPool=[]; for(var i=0;i<6;i++){ var w2=document.createElement('div'); w2.className='hdW'; ring.appendChild(w2); _hdPool.push({el:w2,off:true}); } }
        var dx=fromPos.x-player.pos.x, dz=fromPos.z-player.pos.z;
        var rel=Math.atan2(dx*Math.cos(player.yaw)-dz*Math.sin(player.yaw), -dx*Math.sin(player.yaw)-dz*Math.cos(player.yaw)); // angle from facing → source, +right
        var slot=_hdPool.filter(function(s){return s.off;})[0]||_hdPool[0];
        slot.off=false; slot.el.style.transform='rotate('+rel.toFixed(3)+'rad)'; slot.el.classList.remove('on'); void slot.el.offsetWidth; slot.el.classList.add('on');
        clearTimeout(slot.t); slot.t=setTimeout(function(){ slot.el.classList.remove('on'); slot.off=true; },900);
      }
      function damagePlayer(dmg, fromPos){
        if(G.state!=='playing' || G.respawnT>0) return;
        if(G.downed){ if(fromPos) hitDir(fromPos); G.bleedT-=dmg*0.15; dmgVin.style.opacity='0.75'; setTimeout(function(){ if(G.downed) dmgVin.style.opacity='0.35'; },130); sHurt(); return; } // hits on a downed player don't re-kill — they bleed the revive clock out faster
        hitDir(fromPos);
        if(G.spawnProt>0) return;
        G.lastHurtT=performance.now();
        var _fh=Math.min(0.026, 0.008+dmg*0.0005); player.pitch+=_fh*(0.7+Math.random()*0.6);   // flinch scales with damage — a rifle hit jolts, a graze nudges
        if(fromPos){ var _fre=Math.atan2(fromPos.x-player.pos.x,fromPos.z-player.pos.z)-player.yaw+Math.PI; player.yaw-=Math.sin(_fre)*0.014; G.camRoll=(G.camRoll||0)-Math.sin(_fre)*0.03; }
        else player.yaw+=(Math.random()*0.02-0.01);
        if(G.mode==='royale' && player.armor>0){ var _ab=Math.min(player.armor,dmg); player.armor-=_ab; dmg-=_ab; if(player.armor<=0) sArmorBreak(); }
        player.hp-=dmg;
        G.lastAttacker=fromPos||null; // streaks die with you, not with the first graze — resetting on any hit made airstrikes unreachable
        if(fromPos){ var ang=Math.atan2(fromPos.x-player.pos.x, fromPos.z-player.pos.z); var rel=ang-player.yaw+Math.PI; var dd=document.getElementById('dmgDir'); if(dd){ dd.style.transform='rotate('+(-rel*180/Math.PI+180)+'deg)'; dd.style.opacity='1'; setTimeout(function(){dd.style.opacity='0';},650); dd.style.transition='none'; setTimeout(function(){dd.style.transition='opacity .4s';},30);} }
        dmgVin.style.opacity='0.9';
        setTimeout(function(){ dmgVin.style.opacity='0'; },130);
        dmgVin.style.transition='none';
        requestAnimationFrame(function(){ dmgVin.style.transition='opacity .5s'; });
        sHurt();
        if(!reduced) G.shake=Math.min(G.shake+0.01,0.02);
        if(player.hp<=0){ player.hp=0; var _coopDown=(G.mode==='waves'&&NET.mode==='coop'&&G.mp&&!G._bleedOut); G.deaths=(G.deaths||0)+(_coopDown?0:1); G.heat=(G.heat||0)-1; G.streak=0; var _st2=document.getElementById('streakTag'); if(_st2) _st2.style.display='none'; G.lastKC={x:player.pos.x,z:player.pos.z,t:performance.now()}; G.deathSpot={x:player.pos.x,z:player.pos.z};
          var _envD=G.mp, _dkDrop=Math.random()<0.34, _amDrop=Math.random()<0.4; // MP: a fall/zone/env death credits nobody — remotes see by=0 and score it the same way; am = ammo tin roll, shared so all clients spawn the same drop
          if(G.mp&&NET.open){ if(_coopDown) NET.send({t:'down',p:[+player.pos.x.toFixed(2),+player.pos.z.toFixed(2)]}); // downed, not dead — the squad gets the revive window
            else { var _recent=performance.now()-(G._netHurtT||-9e9)<3000;
            var _bk=G.lastAttackerBot, _bRecent=_bk&&_bk._mpId&&(performance.now()-(G.lastAttackT||-9e9)<3000)&&(!_recent||G.lastAttackT>G._netHurtT); // a fill bot's rounds land locally — no net 'hit' is involved
            _envD=!_recent&&!_bRecent;
            var _byW=_bRecent?_bk._mpId:(_recent?(G._netKiller||0):0);
            var _as=[], _an=performance.now(); if(G._atkLog) for(var _ai in G._atkLog){ if(_an-G._atkLog[_ai]<5000&&_ai!==String(_byW)) _as.push(isNaN(+_ai)?_ai:+_ai); } G._atkLog={}; // assists — everyone who tagged me in the last 5s, minus the killer
            NET.send({t:'dead',by:_byW,byS:_bRecent?_bk._mpSide:(_recent?G._netKillerSide:null),byN:_bRecent?(String(_bk.name||'').replace(/^\[SQD\] /,'')||null):(_recent?G._netKillerName:null),head:!_bRecent&&!!(_recent&&G._netHead),p:[+player.pos.x.toFixed(2),+player.pos.z.toFixed(2)],dk:_dkDrop,am:_amDrop,as:_as.length?_as:null}); } } // only attribute to a hit that landed in the last 3s — falls/env deaths don't credit stale killers; byS keeps the frag scored, byN keeps the feed named, p+dk keep the ~1-in-3 kit drop identical on every client, as pays the assists
          if(!G.firstBloodDone){ G.firstBloodDone=true; centerMessage('ENEMY FIRST BLOOD',1500); }
          if(G.mode==='ctf'&&CTF&&CTF.r.carrier==='p') flagDrop(CTF.r,player.pos.x,player.pos.z);
          if(G.mode==='royale'){
            if(G.gulag==='fight'){ gulagPlayerLose(); }
            else if(G.selfRevive){ G.selfRevive=false; player.hp=55; G.respawnT=0; updateHealthHUD(); centerMessage('SELF-REVIVE — BACK IN THE FIGHT',1600); sBeep(700,0.2,0.1,'triangle'); feedMsg('<b>SELF-REVIVE</b> kit used'); }
            else if(!G.gulagUsed && aliveBots()>=2){ G.gulagUsed=true; gulagStart(); }
            else startSpectate();
          }
          else if(G.mode==='waves'&&NET.mode==='coop'){ if(G._bleedOut) startSpectate(); else enterDowned(); } // co-op DBNO — crawl, bleed out, get picked up; spectate only when the bleed clock runs dry
          else if(G.mode==='waves'||G.mode==='infected'||G.mode==='ops'){ endGame(false); }
          else { if(_dkDrop) dropMedkitAt(player.pos.x,player.pos.z); if(_amDrop) addLoot('ammo',player.pos.x-0.4,player.pos.z+0.35); if(G.mode==='kc') dropTag(player.pos.x,player.pos.z,true); else if(G.mode==='ffa'){ var la=G.lastAttackerBot; if(la){ la.kills=(la.kills||0)+1; G.enemyKills=Math.max(G.enemyKills,la.kills); } } else if(G.mode!=='dom'&&G.mode!=='hardpoint'&&G.mode!=='ctf'){ if(!_envD) G.enemyKills++; } if(G.mp&&+_byW>0){ (NET.killsBy=NET.killsBy||{})[_byW]=(NET.killsBy[_byW]||0)+1; } // my own 'dead' never echoes — log my killer locally so the host's ledger stays true
            var tr2=document.getElementById('teamRedNum'); if(tr2) tr2.textContent=G.enemyKills;
            var _okw=(G.lastAttackerBot&&((G.lastAttackerBot._pinfo&&G.lastAttackerBot._pinfo.weap)||G.lastAttackerBot.w))||(NET.remotes[G._netKiller]&&NET.remotes[G._netKiller]._pinfo&&NET.remotes[G._netKiller]._pinfo.weap);
            killfeed('<em>'+G.lastAttackerName+'</em> <b>▸ '+((_okw&&WEAPONS[_okw])?WEAPONS[_okw].name:'RIFLE')+' ▸</b> You');
            var _cap=(G.mode==='tdm' && G.enemyKills>=(G.mp&&NET.mode==='duel'?20:40)) || (G.mode==='duel' && G.enemyKills>=10) || (G.mode==='ffa' && G.enemyKills>=30);
            if(_cap){ if(!G.mp||NET.serverV<3||!NET.scoreSeen) endGame(false); else if(mpIsHost()){ var _wp=null; if(NET.mode==='duel'){ for(var _wi2=0;_wi2<NET.roster.length;_wi2++){ var _wp2=NET.roster[_wi2]; if(_wp2&&_wp2.id!==NET.id){ _wp=_wp2.id; break; } } mpEndMatch(null,_wp||(+_byW>0?+_byW:null)); } else mpEndMatch(1-NET.team); } // host dies to a cap frag → call it; guests wait one packet for 'over'
              else { centerMessage('ELIMINATED — RESPAWNING',1400); G.respawnT=1.6; showDeath(); } } // guest at cap — the verdict arrives on the wire
            else { centerMessage('ELIMINATED — RESPAWNING',1400); G.respawnT=1.6; showDeath(); } }
        }
        updateHealthHUD();
      }
      function updateHealthHUD(){
        healthNum.textContent=Math.ceil(player.hp);
        var hpPct=Math.max(0,Math.round(player.hp/maxHp()*100));
        healthBar.style.width=hpPct+'%';
        healthBar.style.background = hpPct>50? 'var(--good)' : hpPct>25? 'var(--accent)' : 'var(--bad)';
        document.body.classList.toggle('lowhp', player.hp>0 && hpPct<=30 && G.state==='playing');
        updateArmorHUD(); updateKitHUD();
      }
      function updateArmorHUD(){
        var roy=G.mode==='royale' && G.state==='playing';
        var ar=document.getElementById('armorRow'), cb=document.getElementById('cashBox');
        if(ar) ar.style.display=roy?'flex':'none';
        if(cb) cb.style.display=roy?'block':'none';
        if(!roy) return;
        var pips=document.querySelectorAll('#armorPips i');
        for(var i=0;i<pips.length&&i<3;i++){ var left=Math.max(0,Math.min(50,player.armor-i*50));
          pips[i].classList.toggle('on',left>=50); pips[i].classList.toggle('part',left>0&&left<50); pips[i].style.setProperty('--p',(left/50*100)+'%'); }
        var pn=document.getElementById('plateNum'); if(pn) pn.textContent='PLATES ×'+player.plates+(isTouch?' [MED]':' [H]');
        var cn=document.getElementById('cashNum'); if(cn) cn.textContent='$'+G.cash;
        updateKitHUD(); // touch MED button mirrors the plate count
      }
      function applyPlate(){
        if(G.mode!=='royale' || G.state!=='playing' || G.respawnT>0 || G.dropping || G.gulag==='wait' || G.paused) return;
        if(player.plates<=0){ feedMsg('<b>NO PLATES</b> — loot them or buy at a station'); return; }
        if(player.armor>=150){ feedMsg('<b>ARMOR FULL</b>'); return; }
        player.plates--; player.armor=Math.min(150,player.armor+50);
        G.weapRaise=Math.max(G.weapRaise,0.45); sBeep(760,0.07,0.05,'square'); sBeep(1020,0.05,0.04,'square');
        updateArmorHUD();
      }
      var kitRowEl=el('kitRow'), kitNumEl=el('kitNum'), medBtnEl=el('medBtn');
      function updateKitHUD(){ if(kitRowEl) kitRowEl.style.display=(G.mode!=='royale'&&G.state==='playing')?'block':'none'; if(kitNumEl) kitNumEl.textContent=player.kits;
        if(medBtnEl) medBtnEl.textContent=G.mode==='royale'?('PLATE'+(player.plates>0?' ×'+player.plates:'')):('MED'+(player.kits>0?' ×'+player.kits:'')); }
      /* Medkit — ~1.5s channel: gun stays lowered, you can move but not shoot. Damage
         does not cancel it; being defenseless is the cost. Kit is spent up front. */
      function useMedkit(){
        if(G.mode==='royale'||G.state!=='playing'||G.respawnT>0||G.dropping||G.paused) return;
        if(G.medT>0) return;
        if(player.kits<=0){ feedMsg('<b>NO MEDKIT</b> — health crates and downed fighters drop them'); return; }
        if(player.hp>=maxHp()){ feedMsg('<b>HEALTH ALREADY FULL</b>'); return; }
        player.kits--; updateKitHUD(); G.medT=1.5; centerMessage('APPLYING MEDKIT…',1500);
        sBeep(700,0.07,0.05,'square');
      }
      function sArmorBreak(){ var ac=audio(); if(!ac) return; var tt=ac.currentTime, src=ac.createBufferSource(); src.buffer=noiseBuf(0.12);
        var f=ac.createBiquadFilter(); f.type='highpass'; f.frequency.value=2400; var g=ac.createGain();
        g.gain.setValueAtTime(0.22,tt); g.gain.exponentialRampToValueAtTime(0.001,tt+0.1);
        src.connect(f); f.connect(g); g.connect(sfxOut()); src.start(tt); src.stop(tt+0.13); }


      /* ================= Grenades / Airstrike / Domination ================= */
      var nades=[]; var nadeGeo=new THREE.SphereGeometry(0.11,10,10); var nadeMat=new THREE.MeshStandardMaterial({color:0x2e3b22,roughness:.5,metalness:.4});
      var boomLight=new THREE.PointLight(0xffa040,0,22); scene.add(boomLight);
      /* ===== viewmodel animation layer: staged reloads, draw flourish, tactical sprint, ADS roll, bolt/pump cycling,
         inspect, melee and grenade cook. Offsets are removed at the start of each frame and re-applied at the end. ===== */
      var VMO={px:0,py:0,pz:0,rx:0,ry:0,rz:0}, nadeVM=null;
      function vmUnapply(){ gun.position.x-=VMO.px; gun.position.y-=VMO.py; gun.position.z-=VMO.pz; gun.rotation.x-=VMO.rx; gun.rotation.y-=VMO.ry; gun.rotation.z-=VMO.rz; }
      function vEase(t){ t=Math.max(0,Math.min(1,t)); return t*t*(3-2*t); }
      function vSeg(p,a,b){ return vEase((p-a)/(b-a)); }
      function vmAnimate(dt){
        var o=VMO, U=gun.userData, w=G.weapon, magO=0, magHide=false, hx=0, hy=0, hz=0, boltO=0, pumpO=0;
        o.px=o.py=o.pz=o.rx=o.ry=o.rz=0;
        if(G.inspT>0 && (G.firing||G.ads||G.reloading>0||(sprintRef.sprint&&mlRef.moving))) G.inspT=0;
        if(G.reloading>0 && G.reloadDur>0){
          var p=1-G.reloading/G.reloadDur, inn=vSeg(p,0,0.12)*(1-vSeg(p,0.88,1));
          if(w==='shotgun'){
            o.rz+=0.42*inn; o.rx+=0.12*inn; o.py-=0.03*inn;
            if(p>0.12 && p<0.88){ var f=(((p-0.12)/0.76)*Math.max(1,G.reloadN||1))%1; hy=-0.12*Math.sin(f*Math.PI); hz=0.3*vSeg(f,0,0.5)*(1-vSeg(f,0.5,1)); }
          } else {
            o.rz+=0.38*inn; o.rx+=0.16*inn; o.px-=0.03*inn;
            var out=vSeg(p,0.12,0.3), back=vSeg(p,0.42,0.62), seat=vSeg(p,0.62,0.7);
            magO=-0.45*out*(1-back)-0.07*back*(1-seat); magHide=out>=1 && back<=0.01;
            hz=0.33*vSeg(p,0.1,0.26)*(1-vSeg(p,0.7,0.82)); hy=-0.24*vSeg(p,0.2,0.36)*(1-vSeg(p,0.42,0.6));
            if(seat>0 && seat<1) o.py+=0.018*Math.sin(seat*Math.PI);
            if(G.reloadEmpty){ var bp=vSeg(p,0.74,0.8)*(1-vSeg(p,0.82,0.88)); boltO=0.08*bp; hx=0.11*vSeg(p,0.7,0.75)*(1-vSeg(p,0.86,0.92)); o.rz+=0.14*bp; }
          }
        }
        if(G.flourT>0){ G.flourT=Math.max(0,G.flourT-dt); var fp=1-G.flourT/0.9, fl=Math.sin(vSeg(fp,0.45,0.9)*Math.PI);
          o.rz+=Math.sin(fp*Math.PI)*0.55; o.ry+=Math.sin(fp*Math.PI*2)*0.2; if(w==='shotgun') pumpO=0.12*fl; else boltO=0.08*fl; }
        var tac=sprintRef.sprint && mlRef.moving && G.tacT>0 && !G.ads && G.reloading<=0;
        G.tacB=(G.tacB||0)+((tac?1:0)-(G.tacB||0))*Math.min(1,dt*9);
        o.rx+=0.62*G.tacB; o.py+=0.05*G.tacB; o.px-=0.12*G.tacB; o.rz+=0.5*G.tacB; o.ry+=0.25*G.tacB; o.pz+=0.05*G.tacB;
        G.adsB=(G.adsB||0)+((G.ads?1:0)-(G.adsB||0))*Math.min(1,dt*9); o.rz+=Math.sin(G.adsB*Math.PI)*0.09;
        G.slB=(G.slB||0)+(((G.slideT>0)?1:0)-(G.slB||0))*Math.min(1,dt*10); o.rz+=0.3*G.slB; o.py-=0.035*G.slB; o.px-=0.03*G.slB;
        o.py-=(G.landDip||0)*0.05; o.rx-=(G.landDip||0)*0.08;
        if(G.mantleT>0){ var mh=Math.sin((1-G.mantleT/0.5)*Math.PI); o.py-=0.12*mh; o.rz+=0.35*mh; o.rx-=0.2*mh; }
        if(mlRef.moving && !G.ads){ o.px+=Math.sin(G.bobT)*0.008; o.rz+=Math.sin(G.bobT)*0.012; }
        G.fireT=Math.max(0,(G.fireT||0)-dt*12); if(w!=='shotgun' && w!=='sniper') boltO=Math.max(boltO,G.fireT*0.05);
        if(G.cycleT>0){ G.cycleT=Math.max(0,G.cycleT-dt); var cs=Math.sin(vSeg(1-G.cycleT/0.55,0.25,0.85)*Math.PI); if(w==='shotgun') pumpO=Math.max(pumpO,0.13*cs); else { boltO=Math.max(boltO,0.1*cs); o.rz+=0.1*cs; } }
        if(G.inspT>0){ G.inspT=Math.max(0,G.inspT-dt); var ip=1-G.inspT/2.6, a1=vSeg(ip,0,0.18)*(1-vSeg(ip,0.45,0.6)), a2=vSeg(ip,0.5,0.65)*(1-vSeg(ip,0.85,1));
          o.ry+=0.9*a1-0.7*a2; o.rz+=0.5*a1+0.9*a2; o.px-=0.1*(a1+a2); o.py+=0.04*a1; o.pz+=0.08*(a1+a2); o.rx+=0.25*a2; if(a2>0.5) boltO=Math.max(boltO,0.05*Math.sin(vSeg(ip,0.62,0.78)*Math.PI)); }
        if(G.meleeT>0){ G.meleeT=Math.max(0,G.meleeT-dt); var mp=1-G.meleeT/0.5, jab=vSeg(mp,0,0.25)*(1-vSeg(mp,0.35,1)); o.pz-=0.35*jab; o.px-=0.18*jab; o.ry+=0.9*jab; o.rz-=0.5*jab; o.py+=0.05*jab; }
        if(G.throwT>0) G.throwT=Math.max(0,G.throwT-dt);
        var nd=G.cookT>0?1:(G.throwT>0?G.throwT/0.4:0); o.py-=0.16*nd; o.rx-=0.45*nd; o.px+=0.05*nd;
        gun.position.x+=o.px; gun.position.y+=o.py; gun.position.z+=o.pz; gun.rotation.x+=o.rx; gun.rotation.y+=o.ry; gun.rotation.z+=o.rz;
        if(U.mag){ U.mag.position.y=U.magY+magO; U.mag.visible=!magHide; }
        if(U.handL && U.hl) U.handL.position.set(U.hl.x+hx,U.hl.y+hy,U.hl.z+hz+(w==='shotgun'?pumpO:0));
        if(U.bolt) U.bolt.position.z=U.boltZ+boltO;
        if(U.pump) U.pump.position.z=U.pumpZ+pumpO;
        if(!nadeVM){ nadeVM=new THREE.Mesh(new THREE.SphereGeometry(0.045,10,8), nadeMat); nadeVM.visible=false; camera.add(nadeVM); }
        if(G.cookT>0){ nadeVM.visible=true; nadeVM.position.set(-0.2,-0.17+Math.sin(G.cookT*6)*0.004,-0.4); }
        else if(G.throwT>0){ var tp2=1-G.throwT/0.4; nadeVM.visible=tp2<0.45; nadeVM.position.set(-0.2+tp2*0.15,-0.17+tp2*0.3,-0.4-tp2*0.9); }
        else nadeVM.visible=false;
      }
      function startCook(){ if(G.state!=='playing'||G.respawnT>0||G.cookT>0||G.countdown>0) return; if(G.nades<=0){ throwGrenade(); return; } G.cookT=0.0001; G.inspT=0; sPin(); }
      function releaseCook(){ if(G.cookT<=0) return; var c=G.cookT; G.cookT=0; throwGrenade(Math.max(0.2,2.8-c)); G.throwT=0.4; }
      function meleeAttack(){
        if(G.state!=='playing'||G.meleeT>0||G.respawnT>0||G.countdown>0) return;
        G.meleeT=0.5; G.inspT=0; sMeleeW();
        setTimeout(function(){ if(G.state!=='playing') return; var fx=-Math.sin(player.yaw), fz=-Math.cos(player.yaw), best=null, bd=2.6;
          bots.forEach(function(b){ if(b.dead||b.team===0) return; var dx=b.pos.x-player.pos.x, dz=b.pos.z-player.pos.z, d=Math.hypot(dx,dz); if(d<bd && (dx*fx+dz*fz)/Math.max(0.01,d)>0.6){ bd=d; best=b; } });
          if(best){ best.hp-=135; best.hitFlash=0.2; best.lastHit={x:player.pos.x,z:player.pos.z,head:false,boom:false}; spawnDmgNum(135,false); sKnifeHit(); burstSparks(new THREE.Vector3(best.pos.x,1.2,best.pos.z),0xff6a4a,6); if(best.hp<=0 && !best.dead) killBot(best,false); } },130);
      }
      /* ===== destructibles: explosive barrels, breakable small crates, window glass ===== */
      var DESTR, plankGeo=new THREE.BoxGeometry(0.5,0.06,0.14);
      function regProp(m,kind,hp,col,vis,extra){ DESTR=DESTR||[]; var d={m:m,kind:kind,hp:hp,max:hp,col:col,vis:vis||m,extra:extra||[]}; m.userData.destr=d; DESTR.push(d); return d; }
      function restoreProps(){ (DESTR||[]).forEach(function(d){ d.hp=d.max; d.vis.visible=true; d.extra.forEach(function(e){ e.visible=true; }); }); }
      function hitProp(d,dmg,pt){ if(d.hp<=0) return; d.hp-=dmg; if(d.kind==='barrel') burstSparks(pt,0xffb040,4); if(d.hp<=0) destroyProp(d); }
      function destroyProp(d){
        d.hp=0; d.vis.visible=false; d.extra.forEach(function(e){ e.visible=false; });
        var oi=obstacles.indexOf(d.m); if(oi>=0) obstacles.splice(oi,1); var ci=d.col?colliders.indexOf(d.col):-1; if(ci>=0) colliders.splice(ci,1);
        var wp=new THREE.Vector3(); d.m.getWorldPosition(wp);
        if(d.kind==='barrel'){ setTimeout(function(){ if(G.state==='playing') explode(new THREE.Vector3(wp.x,0.6,wp.z),4.2,120,true); },60); puffSmoke(new THREE.Vector3(wp.x,1.2,wp.z),6,0x3a3a3a); }
        else if(d.kind==='crate'){
          if(d.m.parent) d.m.parent.children.forEach(function(o){ if(o!==d.m && o.material===crateMat && Math.abs(o.position.x-d.m.position.x)<0.1 && Math.abs(o.position.z-d.m.position.z)<0.1 && o.position.y>d.m.position.y && o.visible){ o.visible=false; d.extra.push(o); } });
          for(var i=0;i<8;i++){ var pl=new THREE.Mesh(plankGeo,crateMat); pl.position.set(wp.x+(Math.random()-0.5)*0.8,wp.y+(Math.random()-0.2)*0.8,wp.z+(Math.random()-0.5)*0.8); pl.rotation.set(Math.random()*3,Math.random()*3,0); scene.add(pl);
            sparks.push({m:pl, v:new THREE.Vector3((Math.random()-0.5)*5,2+Math.random()*3,(Math.random()-0.5)*5), life:1.4, kind:'shell', spin:(Math.random()-0.5)*14}); }
          puffSmoke(new THREE.Vector3(wp.x,wp.y,wp.z),4,0xb89a6a); sBeep(170,0.1,0.12,'sawtooth');
        } else if(d.kind==='target'){
          G.score+=75; scoreNum.textContent=G.score; G.tgtHits=(G.tgtHits||0)+1; updateObjHUD();
          burstSparks(wp,0xffd23a,12); sBeep(1500,0.08,0.1,'triangle');
          var dd2=d; setTimeout(function(){ if(G.state==='playing'&&G.mode==='practice'){ dd2.hp=dd2.max; dd2.vis.visible=true; dd2.extra.forEach(function(e){ e.visible=true; }); if(obstacles.indexOf(dd2.m)<0) obstacles.push(dd2.m); } },2400);
        } else { burstSparks(wp,0xcfeeff,16); for(var k=0;k<3;k++) setTimeout(function(){ sBeep(2200+Math.random()*1400,0.05,0.05,'triangle'); },k*40); }
      }
      function isShown(o){ while(o){ if(!o.visible) return false; o=o.parent; } return true; }
      function propsBlast(pos,radius){ (DESTR||[]).forEach(function(d){ if(d.hp<=0 || !isShown(d.vis)) return; var wp=new THREE.Vector3(); d.m.getWorldPosition(wp); if(Math.hypot(wp.x-pos.x,wp.z-pos.z)<radius*0.9) setTimeout(function(){ if(d.hp>0) destroyProp(d); },90+Math.random()*120); }); }
      var _gr=new THREE.Raycaster();
      function breakGlass(o,dir,far){ if(!GLASS.length) return; _gr.set(o,dir); _gr.far=far; _gr.intersectObjects(GLASS,false).forEach(function(h){ var d=h.object.userData.destr; if(d && d.hp>0 && isShown(h.object)) destroyProp(d); }); }
      /* ===== ambient life: circling birds that scatter on gunfire, falling snow on Frost Ridge ===== */
      var birds=[], snowPts=null, rainPts=null;
      (function(){ var bm=new THREE.MeshBasicMaterial({color:0x22262a,side:THREE.DoubleSide}), wg=new THREE.PlaneGeometry(0.55,0.16);
        for(var i=0;i<7;i++){ var g=new THREE.Group(), l=new THREE.Mesh(wg,bm), r=new THREE.Mesh(wg,bm); l.position.x=-0.27; r.position.x=0.27; g.add(l); g.add(r); scene.add(g); birds.push({g:g,l:l,r:r,a:Math.random()*6.28,rad:20+Math.random()*10,h:15+Math.random()*5,sp:0.12+Math.random()*0.08,ph:Math.random()*6}); }
        var n=900, pos=new Float32Array(n*3); for(var j=0;j<n;j++){ pos[j*3]=(Math.random()-0.5)*64; pos[j*3+1]=Math.random()*18; pos[j*3+2]=(Math.random()-0.5)*64; }
        var sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.BufferAttribute(pos,3));
        var flakeTex=(function(){ var fc=mkCanvas(32,32), fg=fc[1]; var rg2=fg.createRadialGradient(16,16,1,16,16,15);
          rg2.addColorStop(0,'rgba(255,255,255,1)'); rg2.addColorStop(0.55,'rgba(240,248,255,0.85)'); rg2.addColorStop(1,'rgba(230,240,255,0)');
          fg.fillStyle=rg2; fg.fillRect(0,0,32,32); return new THREE.CanvasTexture(fc[0]); })();
        snowPts=new THREE.Points(sg,new THREE.PointsMaterial({map:flakeTex,color:0xffffff,size:0.07,transparent:true,opacity:0.8,depthWrite:false})); snowPts.visible=false; scene.add(snowPts);
        var rn=1100, rpos=new Float32Array(rn*3); for(var rj=0;rj<rn;rj++){ rpos[rj*3]=(Math.random()-0.5)*70; rpos[rj*3+1]=Math.random()*20; rpos[rj*3+2]=(Math.random()-0.5)*70; }
        var rg=new THREE.BufferGeometry(); rg.setAttribute('position',new THREE.BufferAttribute(rpos,3));
        rainPts=new THREE.Points(rg,new THREE.PointsMaterial({color:0xb8c8d8,size:0.07,transparent:true,opacity:0.6,depthWrite:false})); rainPts.visible=false; scene.add(rainPts); })();
      function updateAmbient(dt,t){
        G.birdScare=Math.max(0,(G.birdScare||0)-dt*0.25);
        for(var i=0;i<birds.length;i++){ var b=birds[i], sc=G.birdScare; b.a+=dt*b.sp*(1+sc*2.5); var hh=b.h+sc*9+Math.sin(t*0.7+b.ph)*0.8;
          b.g.position.set(Math.cos(b.a)*b.rad,hh,Math.sin(b.a)*b.rad); b.g.rotation.y=-b.a; var fl=Math.sin(t*(9+sc*8)+b.ph)*0.6; b.l.rotation.z=fl; b.r.rotation.z=-fl; b.g.visible=G.map!=='frost' || i<3; }
        if(snowPts && snowPts.visible){ var a=snowPts.geometry.attributes.position, arr=a.array; for(var k=0;k<arr.length;k+=3){ arr[k+1]-=dt*(1.2+(k%7)*0.12); arr[k]+=Math.sin(t+k)*dt*0.3; if(arr[k+1]<0){ arr[k+1]=18; } } a.needsUpdate=true; }
        if(rainPts && rainPts.visible){ var ra=rainPts.geometry.attributes.position, rar=ra.array; for(var rk=0;rk<rar.length;rk+=3){ rar[rk+1]-=dt*(16+(rk%5)*2.2); rar[rk]+=dt*1.6; if(rar[rk+1]<0){ rar[rk+1]=20; rar[rk]=(Math.random()-0.5)*70; rar[rk+2]=(Math.random()-0.5)*70; } } ra.needsUpdate=true; }
      }
      function throwGrenade(fuse){
        if(G.state!=='playing'||G.nades<=0||G.respawnT>0) { if(G.nades<=0) feedMsg('No frags left — clear a wave to resupply'); return; }
        G.nades--; var nn=document.getElementById('nadeNum'); if(nn) nn.textContent=G.nades;
        var dir=new THREE.Vector3(); camera.getWorldDirection(dir);
        var m=new THREE.Mesh(nadeGeo,nadeMat); m.position.copy(camera.position); scene.add(m);
        nades.push({m:m, v:dir.multiplyScalar(13).add(new THREE.Vector3(0,4.5,0)), t:fuse||1.6});
        sThrow();
      }
      // stun bang — tap throw, short fuse, no cooking. Blinds and staggers instead of killing.
      var stunMat=new THREE.MeshStandardMaterial({color:0x8a8f96, roughness:0.35, metalness:0.7});
      function throwStun(){
        if(G.state!=='playing'||(G.stuns||0)<=0||G.respawnT>0||G.countdown>0){ if((G.stuns||0)<=0) feedMsg('No stuns left — FRAG + STUN loadout carries them'); return; }
        G.stuns--; var sn=document.getElementById('stunNum'); if(sn) sn.textContent=G.stuns;
        var dir=new THREE.Vector3(); camera.getWorldDirection(dir);
        var m=new THREE.Mesh(nadeGeo,stunMat); m.scale.setScalar(1.25); m.position.copy(camera.position); scene.add(m);
        nades.push({m:m, v:dir.multiplyScalar(14).add(new THREE.Vector3(0,3.8,0)), t:1.0, stun:true});
        sThrow();
      }
      // smoke — tap throw, pops into a 11s LOS-blocking cloud
      var smokeMat=new THREE.MeshStandardMaterial({color:0x5a6a48,roughness:0.7});
      function throwSmoke(){
        if(G.state!=='playing'||(G.smokes||0)<=0||G.respawnT>0||G.countdown>0){ if((G.smokes||0)<=0) feedMsg('No smokes — FRAG + SMOKE loadout carries them'); return; }
        G.smokes--; var tn=document.getElementById('stunNum'); if(tn) tn.textContent=G.smokes;
        var dir=new THREE.Vector3(); camera.getWorldDirection(dir);
        var m=new THREE.Mesh(nadeGeo,smokeMat); m.scale.setScalar(1.25); m.position.copy(camera.position); scene.add(m);
        nades.push({m:m, v:dir.multiplyScalar(13.5).add(new THREE.Vector3(0,4,0)), t:0.85, smk:true});
        sThrow();
      }
      function stunBurst(pos){
        sBoom(false,pos); sBeep(2900,1.1,0.05,'sine'); // crack + the ringing tail you hear through the whiteout
        boomLight.position.set(pos.x,2.2,pos.z); boomLight.intensity=9;
        burstSparks(new THREE.Vector3(pos.x,1.1,pos.z),0xf4f8ff,26);
        try{ var ring=new THREE.Mesh(new THREE.TorusGeometry(0.5,0.07,8,36), new THREE.MeshBasicMaterial({color:0xeaf2ff,transparent:true,opacity:0.9,depthWrite:false})); ring.rotation.x=-Math.PI/2; ring.position.set(pos.x,0.4,pos.z); scene.add(ring); sparks.push({m:ring, v:new THREE.Vector3(), life:0.45, kind:'ring'}); }catch(e){}
        var i,b,d;
        for(i=0;i<bots.length;i++){ b=bots[i]; if(b.dead) continue; d=Math.hypot(b.pos.x-pos.x,b.pos.z-pos.z);
          if(d<10){ _v1.set(pos.x,pos.y+0.4,pos.z); _v2.set(b.pos.x,(b.pos.y||0)+1.2,b.pos.z);
            b.stunT=Math.max(b.stunT||0,(lineBlocked(_v1,_v2)?1.4:2.6+Math.random()*0.8)*(1-d/16)); b.hitFlash=0.15; b.burst=0; } }
        var pd=Math.hypot(player.pos.x-pos.x,player.pos.z-pos.z);
        if(pd<16 && G.respawnT<=0){
          var fd=new THREE.Vector3(); camera.getWorldDirection(fd);
          _v1.set(pos.x-player.pos.x,(pos.y||1)-(G.eyeH+player.y),pos.z-player.pos.z).normalize();
          var look=fd.dot(_v1); // 1 = staring at the blast, -1 = facing away
          if(look>-0.2) G.flashT=Math.max(G.flashT||0,(look>0.35?2.2:0.9)*(1-pd/22));
          if(pd<8 && look>0.35) damagePlayer(6);
        }
      }
      function boomFx(pos, radius){ // blast light + sparks + ring — shared by explode and the 'boom' wire replay so remote detonations render identically
        sBoom(radius>6,pos); boomLight.position.set(pos.x,2,pos.z); boomLight.intensity=5;
        burstSparks(new THREE.Vector3(pos.x,0.7,pos.z),0xffa040,22); burstSparks(new THREE.Vector3(pos.x,1.2,pos.z),0x666666,10);
        try{ var ring=new THREE.Mesh(new THREE.TorusGeometry(0.6,0.09,8,36), new THREE.MeshBasicMaterial({color:0xffc98a,transparent:true,opacity:0.85,depthWrite:false})); ring.rotation.x=-Math.PI/2; ring.position.set(pos.x,0.35,pos.z); scene.add(ring); sparks.push({m:ring, v:new THREE.Vector3(), life:0.5, kind:'ring'}); }catch(e){}
        if(!reduced) G.shake=Math.min(G.shake+0.02,0.03);
      }
      function explode(pos, radius, dmg, friendlyFire){
        boomFx(pos,radius);
        if(G.mp&&NET.open) NET.send({t:'boom',x:+pos.x.toFixed(1),y:+(pos.y||0).toFixed(1),z:+pos.z.toFixed(1),r:radius}); // remotes replay the blast visuals — damage stays sender-authoritative via 'hit' claims
        for(var i=0;i<bots.length;i++){ var b=bots[i]; if(b.dead||b.team===0) continue; var d=Math.hypot(b.pos.x-pos.x,b.pos.z-pos.z);
          if(d<radius){ // fragments respect cover — a wall between blast and target soaks it
            _v1.set(pos.x,pos.y+0.3,pos.z); _v2.set(b.pos.x,(b.pos.y||0)+0.9,b.pos.z);
            var exposed=!lineBlocked(_v1,_v2), _ed=Math.round(dmg*(1-d/(radius*1.4))*(exposed?1:0.25));
            if(b.np){ b.hitFlash=0.2; if(G.mp&&NET.open&&_ed>0) NET.send({t:'hit',id:b.id,dmg:_ed,head:0}); } // remote rig — the owner's client decides if it really dies
            else { b.hp-=_ed; b.hitFlash=0.2; b.lastHit={x:pos.x,z:pos.z,head:false,boom:true}; if(b.hp<=0) killBot(b,false); } } }
        var pd=Math.hypot(player.pos.x-pos.x,player.pos.z-pos.z);
        if(friendlyFire && pd<radius*0.7){ _v1.set(pos.x,pos.y+0.3,pos.z); _v2.set(player.pos.x,player.pos.y+(G.crouch?0.8:1.25),player.pos.z); if(!lineBlocked(_v1,_v2)) damagePlayer(18); else damagePlayer(5); }
        propsBlast(pos,radius);
      }
      function updateNades(dt){
        var _nw=document.getElementById('nadeWarn'), _ndir=document.getElementById('nadeDir'), _mn=1e9, _mp=null, _mt=1e9;
        for(var i=nades.length-1;i>=0;i--){ var n=nades[i]; n.t-=dt; n.v.y-=14*dt; n.m.position.addScaledVector(n.v,dt);
          var nfy=floorAt(n.m.position.x,n.m.position.z,Math.max(0,n.m.position.y));
          if(n.m.position.y<nfy+0.12){ n.m.position.y=nfy+0.12; if(Math.abs(n.v.y)>1.6) sNadeTick(n.m.position.x,n.m.position.z); n.v.y*=-0.35; n.v.x*=0.7; n.v.z*=0.7; }
          if(n.hostile){ var _hd=Math.hypot(player.pos.x-n.m.position.x,player.pos.z-n.m.position.z); if(_hd<_mn){ _mn=_hd; _mp=n.m.position; _mt=n.t; } }
          if(n.t<=0){ if(n.stun){ stunBurst(n.m.position.clone()); if(G.mp&&NET.open) NET.send({t:'stn',x:+n.m.position.x.toFixed(1),y:+(n.m.position.y||1).toFixed(1),z:+n.m.position.z.toFixed(1)}); } // remotes replay the burst — on the sim host it blinds the REAL bots, not just rigs
          else if(n.smk){ smokeBloom(n.m.position.clone()); if(G.mp&&NET.open) NET.send({t:'smk',x:+n.m.position.x.toFixed(1),y:+(n.m.position.y||0.4).toFixed(1),z:+n.m.position.z.toFixed(1)}); } // the cloud must exist on the host or its sims see straight through it
          else explode(n.m.position.clone(),4.6,130,true); scene.remove(n.m); nades.splice(i,1); } }
        var _nShow=(_mn<7&&G.state==='playing');
        if(_nw) _nw.style.display=_nShow?'block':'none';
        if(_ndir){ if(_nShow&&_mp){ var _na=Math.atan2(_mp.x-player.pos.x,_mp.z-player.pos.z), _nr=_na-player.yaw+Math.PI; _ndir.style.transform='rotate('+(-_nr*180/Math.PI+180)+'deg)'; _ndir.style.opacity='1'; } else _ndir.style.opacity='0'; } // amber arrow points at the live frag — same bearing math as dmgDir
        if(_nShow&&_mp){ G._hissT=(G._hissT||0)-dt; if(G._hissT<=0){ sFuse(_mp.x,_mp.z); G._hissT=0.12+Math.max(0,_mt)*0.11; } } else G._hissT=0; // fuse hiss quickens as the timer burns down

        boomLight.intensity*=Math.pow(0.001,dt*2.5);
        // live smoke clouds churn out fresh puffs until they expire
        var _sNow=performance.now();
        for(var sc=smokeClouds.length-1;sc>=0;sc--){ var cl=smokeClouds[sc];
          if(_sNow>cl.until){ smokeClouds.splice(sc,1); continue; }
          var fade=Math.min(1,(cl.until-_sNow)/2500);
          if(Math.random()<dt*16*fade){ _v1.set(cl.x+(Math.random()-0.5)*4.6,cl.y+Math.random()*2.1,cl.z+(Math.random()-0.5)*4.6); puffSmoke(_v1,1,0xb9c2c7); } }
      }
      /* ---- squad ping [Z / middle-click] — mark a hostile for focus fire, or a spot to rally.
         Marked enemies light up your minimap and pull ally target priority; the squad
         physically points at the mark (the hand-signal rig already exists). ---- */
      function pingMark(){
        if(G.state!=='playing'||G.respawnT>0||G.countdown>0) return;
        var now=performance.now(); if(now-(G.pingCd||0)<900) return; G.pingCd=now;
        var dir=new THREE.Vector3(); camera.getWorldDirection(dir);
        var hit=botHitTest(camera.position,dir);
        if(hit.bot && hit.bot.team!==0 && !hit.bot.dead){
          hit.bot.markedT=14;
          feedMsg('<b>TARGET MARKED</b> — <em>'+(hit.bot.name||'hostile')+'</em>'); sRadio('ack'); sBeep(1180,0.07,0.05,'square');
          bots.forEach(function(sb){ if(sb.team===0&&!sb.dead&&Math.random()<0.8){ sb.signalT=1.4; sb.sigX=hit.bot.pos.x; sb.sigZ=hit.bot.pos.z; } });
        } else {
          G.pingPt={x:hit.point.x,z:hit.point.z,t:now};
          feedMsg('<b>POSITION MARKED</b>'); sBeep(980,0.07,0.05,'square');
          bots.forEach(function(sb){ if(sb.team===0&&!sb.dead&&Math.random()<0.6){ sb.signalT=1.4; sb.sigX=hit.point.x; sb.sigZ=hit.point.z; } });
        }
      }
      function callAirstrike(){
        if(!G.airReady||G.state!=='playing') return; G.airReady=false; var ab=document.getElementById('airBtn'); if(ab) ab.classList.remove('ready');
        centerMessage('AIRSTRIKE INBOUND',1300); sJet(); sRadio('warn');
        // target densest bot cluster
        var alive=bots.filter(function(b){return !b.dead;}); if(!alive.length) return;
        var target=alive[0].pos.clone(), bestN=-1;
        alive.forEach(function(c){ var n=0; alive.forEach(function(o){ if(Math.hypot(o.pos.x-c.pos.x,o.pos.z-c.pos.z)<7) n++; }); if(n>bestN){bestN=n;target=c.pos.clone();} });
        setTimeout(function(){ if(G.state!=='playing') return; explode(target,7.5,220,false); setTimeout(function(){ explode(new THREE.Vector3(target.x+2,0,target.z-1),6,180,false); },260); },1200);
      }
      /* ---- gunship streak (8 kills) — a heli on station that orbits the arena and
         strafes exposed hostiles for ~42s. Kills feed as GUNSHIP ▸ victim. ---- */
      var HELI=null, HELI_ANG=0, HELI_FIRE=0, HELI_SND=0;
      var heliKiller={team:0,name:'GUNSHIP',pos:null};
      function buildHeli(){
        var g=new THREE.Group();
        var bm=new THREE.MeshStandardMaterial({color:0x2e383a,roughness:0.55,metalness:0.45});
        var cab=new THREE.MeshStandardMaterial({color:0x14222a,roughness:0.18,metalness:0.65});
        var body=new THREE.Mesh(new THREE.BoxGeometry(2.7,1.15,1.45),bm);
        var nose=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.85,1.25),cab); nose.position.set(1.65,-0.12,0);
        var tail=new THREE.Mesh(new THREE.BoxGeometry(2.9,0.34,0.38),bm); tail.position.set(-2.5,0.18,0);
        var fin=new THREE.Mesh(new THREE.BoxGeometry(0.22,1.0,0.72),bm); fin.position.set(-3.9,0.6,0);
        var gun=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.3,0.3),bm); gun.position.set(1.8,-0.62,0);
        var rotM=new THREE.MeshBasicMaterial({color:0x0d1013,transparent:true,opacity:0.85});
        var r1=new THREE.Mesh(new THREE.BoxGeometry(6.6,0.05,0.32),rotM); r1.position.y=0.86;
        var r2=r1.clone(); r2.rotation.y=Math.PI/2;
        var sk1=new THREE.Mesh(new THREE.BoxGeometry(2.0,0.08,0.1),bm); sk1.position.set(0.35,-0.78,0.62);
        var sk2=sk1.clone(); sk2.position.z=-0.62;
        var beacon=new THREE.Mesh(new THREE.SphereGeometry(0.09,6,6),new THREE.MeshBasicMaterial({color:0xff3a2e})); beacon.position.set(-3.9,1.15,0);
        g.add(body,nose,tail,fin,gun,r1,r2,sk1,sk2,beacon);
        g.userData={rotors:[r1,r2],beacon:beacon};
        return g;
      }
      function updateHeli(dt,now){
        if(G.heliT>0){
          G.heliT-=dt;
          if(!HELI){ HELI=buildHeli(); scene.add(HELI); HELI_ANG=Math.random()*7; HELI_FIRE=1.2; heliKiller.pos=HELI.position; }
          HELI.visible=true;
          var bb=(MAPCFG[G.map]&&MAPCFG[G.map].bounds)||[-30,-30,30,30];
          var cx=(bb[0]+bb[2])/2, cz=(bb[1]+bb[3])/2, rr=Math.min(bb[2]-bb[0],bb[3]-bb[1])*0.4;
          HELI_ANG+=dt*0.32;
          HELI.position.set(cx+Math.cos(HELI_ANG)*rr, 20.5+Math.sin(now*0.0011)*0.7, cz+Math.sin(HELI_ANG)*rr);
          HELI.rotation.y=-HELI_ANG; // nose into the orbit tangent
          HELI.rotation.z=0.06;
          HELI.userData.rotors[0].rotation.y+=dt*26; HELI.userData.rotors[1].rotation.y-=dt*26;
          HELI.userData.beacon.material.color.setHex((now%900)<450?0xff3a2e:0x551210);
          if(now-HELI_SND>340){ HELI_SND=now; sBeep(54,0.16,0.10,'triangle'); }
          HELI_FIRE-=dt;
          if(HELI_FIRE<=0){
            HELI_FIRE=1.5+Math.random()*0.8;
            var tb=null,td=1e9;
            for(var i=0;i<bots.length;i++){ var hb=bots[i]; if(hb.dead||hb.team===0) continue;
              var hd=Math.hypot(hb.pos.x-HELI.position.x,hb.pos.z-HELI.position.z); if(hd<td){td=hd;tb=hb;} }
            if(tb && td<58){
              _v1.set(HELI.position.x,HELI.position.y-0.6,HELI.position.z);
              _v2.set(tb.pos.x,1.2+(tb.pos.y||0),tb.pos.z);
              if(!lineBlocked(_v1,_v2)){
                tracer(_v1,_v2,0xffd9a0); burstSparks(_v2,0xffc46b,3);
                sBeep(240,0.07,0.09,'sawtooth');
                botHurtBot(tb,26+Math.random()*16,heliKiller);
              }
            }
          }
        } else if(HELI && HELI.visible){ HELI.visible=false; var _hb=document.getElementById('heliBtn'); if(_hb) _hb.classList.remove('ready'); }
      }
      var DOM_POINTS=[{id:'A',x:-18,z:-18,prog:0,owned:false},{id:'B',x:0,z:0,prog:0,owned:false},{id:'C',x:18,z:18,prog:0,owned:false}];
      var domMeshes=[];
      function buildDomination(){
        domMeshes.forEach(function(m){scene.remove(m);}); domMeshes=[];
        var bar=document.getElementById('domBar'); bar.innerHTML='';
        DOM_POINTS.forEach(function(pt){ pt.prog=0; pt.owned=false; pt.owner=null;
          var ring=new THREE.Mesh(new THREE.CylinderGeometry(3,3,0.12,28), new THREE.MeshBasicMaterial({color:0x888888,transparent:true,opacity:0.55}));
          ring.position.set(pt.x,0.06,pt.z); scene.add(ring); domMeshes.push(ring); pt.mesh=ring;
          var d=document.createElement('div'); d.className='domPt'; d.id='dom'+pt.id; d.innerHTML=pt.id+'<small><i></i></small>'; bar.appendChild(d);
        });
        bar.style.display = G.mode==='dom' ? 'flex':'none';
      }
      function updateDomination(dt){
        if(G.mode!=='dom') return;
        DOM_POINTS.forEach(function(pt){
          var pIn=G.respawnT<=0 && Math.hypot(player.pos.x-pt.x,player.pos.z-pt.z)<3, nb=pIn?1:0, nr=0;
          bots.forEach(function(b){ if(!b.dead && Math.hypot(b.pos.x-pt.x,b.pos.z-pt.z)<3){ if(b.team===0) nb++; else nr++; } });
          if(nb && !nr && pt.owner!=='b') pt.prog=Math.min(100,pt.prog+dt*22*Math.min(nb,3));
          else if(nr && !nb && pt.owner!=='r') pt.prog=Math.max(-100,pt.prog-dt*22*Math.min(nr,3));
          var was=pt.owner;
          if(pt.prog>=100) pt.owner='b'; else if(pt.prog<=-100) pt.owner='r'; else if((pt.owner==='b'&&pt.prog<=0)||(pt.owner==='r'&&pt.prog>=0)) pt.owner=null;
          if(pt.owner!==was){
            pt.mesh.material.color.setHex(pt.owner==='b'?0x2f9dff:pt.owner==='r'?0xe0523a:0x888888);
            if(pt.owner==='b'){ bots.forEach(function(sb){ if(sb.team===0 && !sb.dead && Math.hypot(sb.pos.x-pt.x,sb.pos.z-pt.z)<9){ var nx=DOM_POINTS.filter(function(q){ return q.owner!=='b'; })[0]||pt; sb.signalT=1.4; sb.sigX=nx.x; sb.sigZ=nx.z; } }); centerMessage('WE CAPTURED '+pt.id,1200); sWave(); sRadio('obj'); if(pIn){ G.score+=200; scoreNum.textContent=G.score; } }
            else if(pt.owner==='r'){ centerMessage('ENEMY CAPTURED '+pt.id,1200); sBeep(220,0.25,0.1,'sawtooth'); sRadio('warn'); }
            else feedMsg('Flag <b>'+pt.id+'</b> neutralised');
          }
          pt.owned=pt.owner==='b';
          var elx=document.getElementById('dom'+pt.id); if(elx){ elx.classList.toggle('owned',pt.owned); elx.style.borderColor=pt.owner==='r'?'#e0523a':''; var bar2=elx.querySelector('i'); if(bar2){ bar2.style.width=Math.abs(pt.prog)+'%'; bar2.style.background=pt.prog<0?'#e0523a':''; } }
        });
        G.domT+=dt; if(G.domT>=1){ G.domT=0;
          var hb=DOM_POINTS.filter(function(x){return x.owner==='b';}).length, hr=DOM_POINTS.filter(function(x){return x.owner==='r';}).length;
          G.teamKills+=hb; G.enemyKills+=hr; if(hb){ G.score+=hb*15; scoreNum.textContent=G.score; }
          if(G.teamKills>=200){ endGame(true); return; } if(G.enemyKills>=200){ endGame(false); return; } }
      }

      /* ================= Mini Royale shrinking zone ================= */
      var zoneMesh=null;
      function buildZone(){
        if(zoneMesh){ scene.remove(zoneMesh); zoneMesh=null; }
        G.zoneR0=(MAPCFG[G.map]&&MAPCFG[G.map].zoneR)||44; G.zoneR=G.zoneR0; G.zoneTick=0;
        G.zoneRate=(G.zoneR-7)/150;
        if(G.mode!=='royale') return;
        zoneMesh=new THREE.Mesh(new THREE.CylinderGeometry(1,1,9,48,1,true), new THREE.MeshBasicMaterial({color:0x00a6ff,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));
        zoneMesh.position.set(0,4.5,0); zoneMesh.scale.set(G.zoneR,1,G.zoneR); scene.add(zoneMesh);
        // WZ staged collapse: first hold is the loot phase, then alternating hold/close with a moving centre
        G.zoneStage=0; G.zonePhase='hold'; G.zoneT=18; G.zoneCx=0; G.zoneCz=0; G.loadoutDropped=false;
        pickNextRing();
        buildRoyaleExtras();
      }
      var ZONE_STAGES=[ {f:0.66,hold:20,close:16},{f:0.42,hold:16,close:13},{f:0.26,hold:13,close:10},{f:0.14,hold:10,close:8},{f:0.06,hold:8,close:6} ];
      function pickNextRing(){
        var s=ZONE_STAGES[G.zoneStage];
        G.zoneNR=s? Math.max(6.5,(G.zoneR0||G.zoneR)*s.f) : 6.5;
        var a=Math.random()*Math.PI*2, room=Math.max(0,G.zoneR-G.zoneNR), d=room*(0.3+Math.random()*0.4);
        G.zoneNCx=G.zoneCx+Math.cos(a)*d; G.zoneNCz=G.zoneCz+Math.sin(a)*d;
      }
      function updateZone(dt){
        if(G.mode!=='royale'||!zoneMesh) return;
        G.zoneT-=dt;
        if(G.zonePhase==='hold'){
          if(G.zoneT<=0 && ZONE_STAGES[G.zoneStage]){
            var s0=ZONE_STAGES[G.zoneStage]; G.zonePhase='close'; G.zoneT=s0.close;
            G.zFromR=G.zoneR; G.zFromX=G.zoneCx; G.zFromZ=G.zoneCz;
            centerMessage('ZONE COLLAPSING — GET MOVING',1200); sZone();
            if(G.zoneStage===1 && !G.loadoutDropped){ G.loadoutDropped=true; dropLoadoutCrate(); }
          }
        } else if(G.zonePhase==='close'){
          var s=ZONE_STAGES[G.zoneStage], p=s? Math.min(1,1-G.zoneT/s.close):1;
          G.zoneR=G.zFromR+(G.zoneNR-G.zFromR)*p;
          G.zoneCx=G.zFromX+(G.zoneNCx-G.zFromX)*p; G.zoneCz=G.zFromZ+(G.zoneNCz-G.zFromZ)*p;
          if(G.zoneT<=0){ G.zoneR=G.zoneNR; G.zoneCx=G.zoneNCx; G.zoneCz=G.zoneNCz; G.zoneStage++;
            if(ZONE_STAGES[G.zoneStage]){ G.zonePhase='hold'; G.zoneT=ZONE_STAGES[G.zoneStage].hold; pickNextRing(); centerMessage('ZONE SECURE — COLLAPSE IN '+Math.ceil(G.zoneT)+'S',1300); }
            else { G.zonePhase='final'; centerMessage('FINAL ZONE — END IT',1400); }
          }
        }
        zoneMesh.position.set(G.zoneCx,4.5,G.zoneCz); zoneMesh.scale.set(G.zoneR,1,G.zoneR);
        zoneMesh.material.opacity=0.13+Math.sin(performance.now()*0.004)*0.04;
        var pd=Math.hypot(player.pos.x-G.zoneCx,player.pos.z-G.zoneCz);
        if(pd>G.zoneR && G.respawnT<=0 && G.countdown<=0 && !G.gulag && !G.dropping){
          G.zoneTick+=dt;
          if(G.zoneTick>=0.5){ G.zoneTick=0; player.hp-=(4+G.zoneStage*1.5); G.lastHurtT=performance.now(); updateHealthHUD(); centerMessage('GET TO THE ZONE!',700); if(player.hp<=0){ player.hp=0; G.deaths=(G.deaths||0)+1; G.lastKC={x:player.pos.x,z:player.pos.z,t:performance.now()}; updateHealthHUD(); startSpectate(); return; } }
        } else G.zoneTick=0;
        for(var i=0;i<bots.length;i++){ var b=bots[i]; if(b.dead||b.gulager) continue; if(Math.hypot(b.pos.x-G.zoneCx,b.pos.z-G.zoneCz)>G.zoneR){ b.hp-=16*dt; if(b.hp<=0){ b.dead=true; b.fallT=0.55; feedMsg('<em>'+(b.name||'Fighter')+'</em> lost to the zone · <b>'+aliveBots()+'</b> left'); if(aliveBots()===0) endGame(!G.spect); else if(G.spect&&aliveBots()===1) endGame(false); } } }
      }
      /* ================= WZ-LITE: loot, gulag, buy stations ================= */
      var royaleLoot=[], buyStations=[], gulagG=null, gulagCols=[], gulagObs=[], gulagFloor=null;
      function rollWeapon(){ var pool=['m4','m4','m4','smg','smg','smg','shotgun','shotgun','sniper']; return pool[(Math.random()*pool.length)|0]; }
      function addLoot(kind,x,z,data){
        data=data||{};
        var m;
        if(kind==='crate'||kind==='loadout'){ m=new THREE.Mesh(new THREE.BoxGeometry(kind==='loadout'?1.5:1.25,kind==='loadout'?0.95:0.75,0.9), new THREE.MeshStandardMaterial({color:kind==='loadout'?0xd8a91f:0x5a6238,roughness:0.55,metalness:0.35,emissive:kind==='loadout'?0x6a4a00:0x1a2008,emissiveIntensity:0.5}));
          if(kind==='loadout'){ var beam=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.3,14,10,1,true), new THREE.MeshBasicMaterial({color:0xffd23a,transparent:true,opacity:0.3,depthWrite:false})); beam.position.y=7; m.add(beam); } }
        else if(kind==='plate'){ m=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.44,0.09), new THREE.MeshStandardMaterial({color:0x4db4ff,roughness:0.4,emissive:0x1a4a77,emissiveIntensity:0.55})); }
        else if(kind==='cash'){ m=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.16,0.3), new THREE.MeshStandardMaterial({color:0x39d353,roughness:0.6,emissive:0x145a22,emissiveIntensity:0.45})); }
        else if(kind==='ammo'){ m=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.16,0.2), new THREE.MeshStandardMaterial({color:0x4a5a2a,roughness:0.55,emissive:0x3a4a10,emissiveIntensity:0.45}));
          var _ab=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.035,0.06),new THREE.MeshBasicMaterial({color:0xd8c23a})); _ab.position.y=0.09; m.add(_ab); } // olive tin, brass stripe — reads as munitions, not medkit
        else if(kind==='medkit'){ m=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.2,0.28), new THREE.MeshStandardMaterial({color:0xe9e4d8,roughness:0.5,emissive:0x7a1710,emissiveIntensity:0.4}));
          var _kc1=new THREE.Mesh(new THREE.BoxGeometry(0.2,0.03,0.055),new THREE.MeshBasicMaterial({color:0xd83228})); _kc1.position.y=0.105; m.add(_kc1);
          var _kc2=new THREE.Mesh(new THREE.BoxGeometry(0.055,0.03,0.2),new THREE.MeshBasicMaterial({color:0xd83228})); _kc2.position.y=0.105; m.add(_kc2); }
        else if(kind==='medstn'){ m=new THREE.Group();
          var _sb=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.72,0.5), new THREE.MeshStandardMaterial({color:0xefe9dc,roughness:0.55,emissive:0x1a4a20,emissiveIntensity:0.28})); _sb.position.y=0.36; m.add(_sb);
          var _sc1=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.05,0.1),new THREE.MeshBasicMaterial({color:0xd83228})); _sc1.position.y=0.73; m.add(_sc1);
          var _sc2=new THREE.Mesh(new THREE.BoxGeometry(0.1,0.05,0.42),new THREE.MeshBasicMaterial({color:0xd83228})); _sc2.position.y=0.73; m.add(_sc2);
          var _lamp=new THREE.Mesh(new THREE.OctahedronGeometry(0.13,0),new THREE.MeshBasicMaterial({color:0x3aff6a,transparent:true,opacity:0.95,depthTest:false})); _lamp.position.y=1.7; _lamp.renderOrder=999; m.add(_lamp); m.userData.lamp=_lamp; }
        else if(kind==='supply'){ m=new THREE.Group();
          var _cr=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.8,0.85), new THREE.MeshStandardMaterial({color:0x8a6a20,roughness:0.5,metalness:0.4,emissive:0x5a3a00,emissiveIntensity:0.55})); _cr.position.y=0.4; m.add(_cr);
          var _crb=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.34,16,10,1,true), new THREE.MeshBasicMaterial({color:0xffc23a,transparent:true,opacity:0.28,depthWrite:false})); _crb.position.y=8; m.add(_crb); } // beacon shaft — visible across the map, loadout-drop style
        else { data.w=data.w||rollWeapon(); m=new THREE.Mesh(new THREE.BoxGeometry(0.95,0.16,0.22), new THREE.MeshStandardMaterial({color:0x22262b,roughness:0.45,metalness:0.55,emissive:0x2a3a4a,emissiveIntensity:0.35})); }
        var gy=0;
        try{ gy=floorAt(x,z,0.5); }catch(e){}
        m.position.set(x,gy+(kind==='medstn'?0:(kind==='crate'||kind==='loadout'?0.5:0.45)),z); m.castShadow=true; scene.add(m);
        royaleLoot.push({kind:kind,x:x,z:z,mesh:m,data:data,gy:gy});
        if(kind==='weap'){ // field guns cap at 24 — host-side drops and wire-synced ld drops share the same cull
          var _wf=null,_wc=0;
          for(var _wi=0;_wi<royaleLoot.length;_wi++){ var _it2=royaleLoot[_wi]; if(_it2.kind==='weap'){ _wc++; if(!_wf) _wf=_it2; } }
          if(_wc>24&&_wf){ scene.remove(_wf.mesh); if(_wf.mesh.geometry) _wf.mesh.geometry.dispose(); royaleLoot.splice(royaleLoot.indexOf(_wf),1); } }
        if(kind==='ammo'){ // tins cap at 14 — 40% of every corpse adds up fast in a long TDM
          var _af=null,_ac=0;
          for(var _ai2=0;_ai2<royaleLoot.length;_ai2++){ var _it3=royaleLoot[_ai2]; if(_it3.kind==='ammo'){ _ac++; if(!_af) _af=_it3; } }
          if(_ac>14&&_af){ scene.remove(_af.mesh); if(_af.mesh.geometry) _af.mesh.geometry.dispose(); royaleLoot.splice(royaleLoot.indexOf(_af),1); } }
      }
      function takeLoot(it){
        var k=it.kind;
        if(k==='plate'){ if(player.plates>=5){ feedMsg('<b>PLATE POUCH FULL</b>'); return false; } player.plates++; feedMsg('<b>+1 PLATE</b> — '+(isTouch?'tap <b>MED</b> to armor up':'press <b>H</b> to armor up')); }
        else if(k==='medkit'){ if(player.kits>=2){ feedMsg('<b>MEDKIT POUCH FULL</b>'); return false; } player.kits++; feedMsg('<b>+1 MEDKIT</b> — '+(isTouch?'tap <b>MED</b> when hurt':'press <b>H</b> when hurt')); updateKitHUD(); }
        else if(k==='ammo'){ var _acp=Math.ceil((WEAPONS[G.weapon]||WEAPONS.m4).reserve*(LO.perk==='scav'?1.5:1)*1.25); if(G.reserve>=_acp){ feedMsg('<b>RESERVE FULL</b>'); return false; } G.reserve=Math.min(_acp,G.reserve+curMag()*2); feedMsg('<b>+AMMO</b> — reserve '+G.reserve); updateAmmoHUD(); }
        else if(k==='cash'){ G.cash+=it.data.amt||350; feedMsg('<b>+$'+(it.data.amt||350)+'</b>'); }
        else if(k==='weap'){ var w=it.data.w, prev=G.weapon, prevAmmo=G.ammo, prevRes=G.reserve;
          switchWeapon(w,true); if(G.wAmmo) delete G.wAmmo[w]; // the physical drop carries its own ammo
          G.ammo=(it.data.ammo!=null?it.data.ammo:curMag()); G.reserve=(it.data.res!=null?it.data.res:Math.max(G.reserve,WEAPONS[w].reserve));
          if(G.arsenal && G.arsenal.indexOf(w)<0) G.arsenal.push(w);
          if(G.mode!=='royale' && WEAPONS[prev] && prev!==w) addLoot('weap',player.pos.x+0.8,player.pos.z+0.25,{w:prev,ammo:prevAmmo,res:prevRes});
          feedMsg('<b>'+WEAPONS[w].name+'</b> picked up'+(G.mode!=='royale'&&prev!==w?' — '+WEAPONS[prev].name+' dropped':'')); updateAmmoHUD(); }
        else if(k==='supply'){ if(player.kits<2) player.kits++; var _sw=WEAPONS[G.weapon]||WEAPONS.m4; G.reserve=Math.max(G.reserve,Math.ceil(_sw.reserve*0.75)); G.nades=Math.min(3,(G.nades||0)+1); G.score+=150;
          feedMsg('<b>SUPPLY DROP</b> — +1 MEDKIT · ammo topped · +150'); sBeep(660,0.09,0.06,'triangle'); sBeep(990,0.07,0.06,'triangle'); updateKitHUD(); updateAmmoHUD(); }
        else if(k==='crate'){ var w=rollWeapon(); switchWeapon(w,true); G.reserve=WEAPONS[w].reserve; if(G.arsenal && G.arsenal.indexOf(w)<0) G.arsenal.push(w); player.plates=Math.min(5,player.plates+1); G.cash+=250; feedMsg('<b>SUPPLY CRATE</b> — '+WEAPONS[w].name+' · +1 plate · +$250'); updateAmmoHUD(); }
        else if(k==='loadout'){ var pw=(WEAPONS[pickWeap]?pickWeap:'m4'); switchWeapon(pw,true); G.reserve=WEAPONS[pw].reserve; if(G.arsenal && G.arsenal.indexOf(pw)<0) G.arsenal.push(pw); player.plates=Math.min(5,player.plates+2); G.cash+=500; centerMessage('LOADOUT SECURED',1300); feedMsg('<b>LOADOUT DROP</b> — '+WEAPONS[pw].name+' · +2 plates · +$500'); updateAmmoHUD(); }
        sPickup(k); updateArmorHUD(); updateLoadoutBar();
        return true;
      }
      /* Every downed hostile leaves their gun behind — COD-style field pickups.
         Royale kills also bleed plates/cash like a WZ loot piñata. */
      function dropBotLoot(b){
        if(!b || b.gulager || b.team===0 || G.mode==='infected' || G.mode==='practice') return;
        var w=b.w||rollWeapon(), W=WEAPONS[w], jx=Math.random()*0.8-0.4, jz=Math.random()*0.8-0.4;
        var _ld={w:w,x:+(b.pos.x+jx).toFixed(2),z:+(b.pos.z+jz).toFixed(2),ammo:Math.ceil(W.mag*(0.35+Math.random()*0.5)),res:Math.ceil(W.reserve*(0.25+Math.random()*0.4))};
        addLoot('weap', _ld.x, _ld.z, {w:_ld.w, ammo:_ld.ammo, res:_ld.res});
        if(b._mpId) b._lootDrop=_ld; // MP: the spec rides the bdead broadcast so every client spawns the identical drop
        if(G.mode==='royale'){ if(Math.random()<0.45) addLoot('plate', b.pos.x-jx*2, b.pos.z-jz*2);
          if(Math.random()<0.55) addLoot('cash', b.pos.x+jz*2, b.pos.z-jx*2, {amt:200+((Math.random()*250)|0)}); }
      }
      /* Medkits drop at a fixed offset from the corpse — no Math.random scatter, so
         every MP client spawns the identical kit from the same 'dead'/'bdead' message. */
      function dropMedkitAt(x,z){
        if(G.mode==='royale'||G.mode==='practice') return;
        addLoot('medkit',x+0.35,z-0.2);
        var first=null,count=0;
        for(var i=0;i<royaleLoot.length;i++){ var it=royaleLoot[i]; if(it.kind==='medkit'){ count++; if(!first) first=it; } }
        if(count>12&&first){ scene.remove(first.mesh); if(first.mesh.geometry) first.mesh.geometry.dispose(); royaleLoot.splice(royaleLoot.indexOf(first),1); }
      }
      /* Fixed health stations — spawnPoints are per-map constant, so every MP client
         renders the same crates with zero sync. */
      function spawnMedStations(){
        if(G.mode==='practice') return;
        var cx=(BND.x0+BND.x1)/2, cz=(BND.z0+BND.z1)/2, picked=[];
        var pts=spawnPoints.slice().sort(function(a,b){ return Math.atan2(a.z-cz,a.x-cx)-Math.atan2(b.z-cz,b.x-cx); });
        for(var i=0;i<pts.length&&picked.length<3;i++){ var an=Math.atan2(pts[i].z-cz,pts[i].x-cx),ok=true;
          for(var j=0;j<picked.length;j++){ var bn=Math.atan2(picked[j].z-cz,picked[j].x-cx),dd=Math.abs(an-bn); dd=Math.min(dd,Math.PI*2-dd); if(dd<0.9){ ok=false; break; } }
          if(ok) picked.push(pts[i]); }
        picked.forEach(function(sp){ var dx=cx-sp.x, dz=cz-sp.z, dl=Math.hypot(dx,dz)||1;
          addLoot('medstn',sp.x+dx/dl*1.5,sp.z+dz/dl*1.5); }); // nudge off the spawn point — bots spawn exactly on these coords
      }
      var nearWeap=null;
      function takeWeapPickup(){ if(!nearWeap) return; var it=nearWeap; nearWeap=null;
        var ip=document.getElementById('interactPrompt'); if(ip) ip.style.display='none';
        if(takeLoot(it)!==false){ scene.remove(it.mesh); if(it.mesh.geometry) it.mesh.geometry.dispose(); var i=royaleLoot.indexOf(it); if(i>=0) royaleLoot.splice(i,1); } }
      function updateRoyaleLoot(dt){
        if(G.state!=='playing') return;
        nearWeap=null; var nearest=1.7;
        for(var i=royaleLoot.length-1;i>=0;i--){
          var it=royaleLoot[i];
          if(it.kind==='medstn'){ // fixed health station — royale heals HP in place (no kits there); elsewhere proximity dispenses a kit, per-player cooldown; nothing to sync either way
            var _lp=it.mesh.userData.lamp;
            if(G.mode==='royale'){
              var _hl=G.respawnT<=0&&player.hp<Math.min(maxHp(),100)&&Math.hypot(player.pos.x-it.x,player.pos.z-it.z)<1.7;
              if(_lp){ _lp.material.color.setHex(_hl?0x63b7ff:0x3aff6a); _lp.rotation.y+=dt*2; }
              if(_hl){ player.hp=Math.min(Math.min(maxHp(),100),player.hp+25*dt); updateHealthHUD(); } // 100 cap — plates are the overflow layer, stations don't touch them
              continue; }
            var _rdy=performance.now()>(it.nextT||0);
            if(_lp){ _lp.material.color.setHex(_rdy?0x3aff6a:0x77281e); _lp.rotation.y+=dt*2; }
            if(_rdy&&G.respawnT<=0&&player.kits<2&&Math.hypot(player.pos.x-it.x,player.pos.z-it.z)<1.7){ it.nextT=performance.now()+20000; player.kits++; feedMsg('<b>+1 MEDKIT</b> — '+(isTouch?'tap <b>MED</b> when hurt':'press <b>H</b> when hurt')); sPickup('plate'); updateKitHUD(); }
            continue;
          }
          it.mesh.rotation.y+=dt*1.5;
          if(it.kind!=='crate'&&it.kind!=='loadout') it.mesh.position.y=it.gy+0.45+Math.sin(performance.now()*0.003+i)*0.06;
          if(G.mode!=='royale'){ // field pickups take an F-press — no auto-vacuum mid-firefight
            if((it.kind==='weap'||it.kind==='medkit'||it.kind==='supply') && G.respawnT<=0 && !G.downed){ var d=Math.hypot(player.pos.x-it.x,player.pos.z-it.z); if(d<nearest){ nearest=d; nearWeap=it; } }
            continue;
          }
          if(G.respawnT>0||G.dropping||G.gulag) continue;
          if(Math.hypot(player.pos.x-it.x,player.pos.z-it.z)>1.5) continue;
          if(takeLoot(it)!==false){ scene.remove(it.mesh); if(it.mesh.geometry) it.mesh.geometry.dispose(); royaleLoot.splice(i,1); }
        }
        if(G.mode!=='royale'){ var ip=document.getElementById('interactPrompt');
          if(ip){ if(nearWeap){ ip.textContent=(isTouch?'TAP — ':'F — ')+(nearWeap.kind==='medkit'?'TAKE MEDKIT':nearWeap.kind==='supply'?'TAKE SUPPLY DROP':'TAKE '+WEAPONS[nearWeap.data.w].name+(nearWeap.data.ammo!=null?' · '+nearWeap.data.ammo+' RDS':'')); ip.style.display='block'; } else ip.style.display='none'; } }
      }
      /* Periodic supply drop — one live crate at a time, rotating through spawnPoints.
         MP: the host fires on its timer and ships the coords; remotes spawn from the wire. */
      function fireCarePack(wx,wz){
        if(!spawnPoints.length) return;
        var x=wx,z=wz;
        if(x==null){ var sp=spawnPoints[(G.careIdx=((G.careIdx||0)+1))%spawnPoints.length];
          var cx=(BND.x0+BND.x1)/2, cz=(BND.z0+BND.z1)/2, dx=cx-sp.x, dz=cz-sp.z, dl=Math.hypot(dx,dz)||1;
          x=+(sp.x+dx/dl*3).toFixed(2); z=+(sp.z+dz/dl*3).toFixed(2); // nudge toward mid — never inside a spawn point
          if(G.mp&&NET.open) NET.send({t:'care',x:x,z:z}); }
        for(var i=royaleLoot.length-1;i>=0;i--){ var it=royaleLoot[i]; if(it.kind==='supply'){ scene.remove(it.mesh); royaleLoot.splice(i,1); } } // previous drop expires when the next lands
        addLoot('supply',x,z);
        feedMsg('<b>SUPPLY DROP</b> inbound — beacon marks the spot'); centerMessage('SUPPLY DROP INBOUND',1400); sBeep(520,0.12,0.06,'triangle');
      }
      function dropLoadoutCrate(){
        var a=Math.random()*Math.PI*2, r=Math.max(4,G.zoneNR*0.4);
        addLoot('loadout', G.zoneNCx+Math.cos(a)*r, G.zoneNCz+Math.sin(a)*r);
        centerMessage('LOADOUT DROP INBOUND',1800); feedMsg('<b>LOADOUT DROP</b> inside the next ring — gold beacon on the minimap'); sBeep(520,0.4,0.12,'sawtooth');
      }
      /* ---- gulag: floating arena over the map centre, 1v1 for redeployment ---- */
      var GULAG_Y=80;
      function ensureGulag(){
        if(!gulagG){
          gulagG=new THREE.Group(); var Y=GULAG_Y;
          var mD=new THREE.MeshStandardMaterial({color:0x1b232c,roughness:0.92}), mL=new THREE.MeshStandardMaterial({color:0x3a4450,roughness:0.8});
          function slab(w,h,d,x,y,z,mat,solid){ var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); gulagG.add(m); if(solid!==false){ gulagCols.push({x:x,z:z,hw:w/2,hd:d/2,bot:y-h/2,top:y+h/2}); gulagObs.push(m); } return m; }
          slab(20,0.5,14, 0,Y-0.25,0, mD,false); gulagFloor={x:0,z:0,hw:10,hd:7,y:Y};
          slab(20,4,0.5, 0,Y+2,7, mD); slab(20,4,0.5, 0,Y+2,-7, mD);
          slab(0.5,4,14, 10,Y+2,0, mD); slab(0.5,4,14, -10,Y+2,0, mD);
          slab(20,0.5,14, 0,Y+4.25,0, mD); // ceiling — blocks sightlines from the surface below
          slab(3,1.15,1.2, -2.4,Y+0.575,0, mL); slab(3,1.15,1.2, 2.4,Y+0.575,0, mL); // mid cover
          var lamp=new THREE.PointLight(0xffd9a0,1.2,34,1.7); lamp.position.set(0,Y+3.5,0); gulagG.add(lamp);
          var glow=new THREE.Mesh(new THREE.BoxGeometry(2.5,0.06,0.5), new THREE.MeshBasicMaterial({color:0xffd9a0})); glow.position.set(0,Y+3.95,0); gulagG.add(glow);
          gulagG.visible=false; scene.add(gulagG);
        }
        gulagG.visible=true;
        if(floors.indexOf(gulagFloor)<0){ floors.push(gulagFloor); gulagCols.forEach(function(c){ colliders.push(c); }); gulagObs.forEach(function(m){ obstacles.push(m); }); }
      }
      function gulagStart(){
        ensureGulag();
        G.gulag='fight'; G.gulagT=24; G.respawnT=0;
        var opp=null;
        for(var i=bots.length-1;i>=0;i--){ if(bots[i].dead){ opp=bots[i]; break; } }
        if(!opp) opp=spawnBot(1);
        opp.dead=false; opp.hp=100; opp.fallT=0; opp.gulager=true; opp.tgt=player; opp.canSee=false; opp.shootT=0.8;
        if(opp.mesh){ opp.mesh.visible=true; opp.mesh.rotation.x=0; if(opp.mesh.userData) opp.mesh.userData.died=false; }
        opp.pos.set(7,0,0); opp.pos.y=GULAG_Y; opp.mesh.position.copy(opp.pos); opp.bodyYaw=Math.PI/2;
        G.gulagOpp=opp;
        player.pos.set(-7,0,0); player.y=GULAG_Y; player.vy=0; player.yaw=-Math.PI/2; player.pitch=0; player.hp=100; player.armor=0; // gulag: no plates, equal fight
        switchWeapon('m4',true); G.reloading=0; G.cookT=0; G.meleeT=0; updateArmorHUD();
        centerMessage('THE GULAG — WIN TO REDEPLOY',2300); sBeep(220,0.5,0.14,'sawtooth');
        feedMsg('Dragged to the <b>GULAG</b> — 1v1 for redeployment');
        updateHealthHUD(); updateArmorHUD();
      }
      function gulagPlayerWin(b){
        G.gulag=null; G.cash+=800;
        feedMsg('<b>GULAG WON</b> — redeploying · +$800'); sGulag(true);
        player.hp=100; player.armor=100; player.plates=Math.max(player.plates,2);
        var a=Math.random()*Math.PI*2, r=Math.max(8,G.zoneR*0.45);
        player.pos.set(G.zoneCx+Math.cos(a)*r,0,G.zoneCz+Math.sin(a)*r);
        player.y=70; player.vy=-3; player.yaw=Math.random()*Math.PI*2; player.pitch=-0.4; G.dropping=true;
        updateArmorHUD(); updateHealthHUD(); updateObjHUD();
        if(aliveBots()===0) endGame(true); // opponent was the last fighter standing
      }
      function gulagPlayerLose(){
        G.gulag=null; sGulag(false);
        var opp=G.gulagOpp;
        if(opp && !opp.dead){ opp.gulager=false; var a=Math.random()*Math.PI*2, r=Math.max(8,G.zoneR*0.5);
          opp.pos.set(G.zoneCx+Math.cos(a)*r,0,G.zoneCz+Math.sin(a)*r); opp.pos.y=0;
          feedMsg('<em>'+(opp.name||'Fighter')+'</em> won their gulag — back in the fight'); updateObjHUD(); }
        startSpectate();
      }
      function updateGulag(dt){
        if(G.gulag!=='fight') return;
        G.gulagT-=dt;
        if(G.gulagT<=0){ var opp=G.gulagOpp; if(opp){ opp.dead=true; opp.fallT=0.55; } feedMsg('GULAG OVERTIME — nobody redeploys'); gulagPlayerLose(); }
      }
      /* ---- buy stations ---- */
      var BUY_ITEMS=[
        {n:'ARMOR PLATE', c:400, fn:function(){ if(player.plates>=5) return 'POUCH FULL'; player.plates++; }},
        {n:'AMMO REFILL', c:300, fn:function(){ G.reserve=curW().reserve; updateAmmoHUD(); }},
        {n:'UAV SWEEP', c:800, fn:function(){ G.uavT=18; }},
        {n:'AIRSTRIKE', c:1200, fn:function(){ G.airReady=true; var ab=document.getElementById('airBtn'); if(ab) ab.classList.add('ready'); }},
        {n:'SELF-REVIVE KIT', c:1500, fn:function(){ if(G.selfRevive) return 'ALREADY HAVE ONE'; G.selfRevive=true; }}
      ];
      function buildRoyaleExtras(){
        var ex=mapExtras[G.map], pois=(ex&&ex.pois&&ex.pois.length?ex.pois:[{x:0,z:0,name:'CENTRE'}]);
        pois.forEach(function(p){
          addLoot('crate', p.x+(Math.random()*12-6), p.z+(Math.random()*12-6));
          addLoot('weap', p.x+(Math.random()*18-9), p.z+(Math.random()*18-9));
          addLoot('plate', p.x+(Math.random()*16-8), p.z+(Math.random()*16-8));
          addLoot('cash', p.x+(Math.random()*16-8), p.z+(Math.random()*16-8));
          if(Math.random()<0.65) addLoot('weap', p.x+(Math.random()*20-10), p.z+(Math.random()*20-10));
          if(Math.random()<0.5) addLoot('cash', p.x+(Math.random()*18-9), p.z+(Math.random()*18-9));
        });
        for(var j=0;j<8;j++){ var a=j/8*Math.PI*2+0.5, rr=(BND.x1-BND.x0)*0.3;
          addLoot(['weap','plate','cash'][j%3], Math.cos(a)*rr, Math.sin(a)*rr); }
        // buy stations: up to 3 POIs, else centre + edge
        var spots=pois.length>=3? [pois[0],pois[1],pois[5]||pois[2]] : [pois[0],{x:BND.x0*0.6,z:BND.z0*0.6}];
        spots.forEach(function(sp){
          var st={x:sp.x+4,z:sp.z+4};
          var g=new THREE.Group();
          var mat=new THREE.MeshStandardMaterial({color:0x2c3640,roughness:0.6,metalness:0.3});
          var scr=new THREE.MeshStandardMaterial({color:0x39d353,roughness:0.4,emissive:0x1a6a30,emissiveIntensity:0.9});
          var body=new THREE.Mesh(new THREE.BoxGeometry(1.8,1.3,0.9),mat); body.position.y=0.65; g.add(body);
          var top=new THREE.Mesh(new THREE.BoxGeometry(2.0,0.15,1.1),mat); top.position.y=1.95; g.add(top);
          var p1=new THREE.Mesh(new THREE.BoxGeometry(0.14,1.95,0.14),mat); p1.position.set(-0.9,0.97,0.4); g.add(p1);
          var p2=p1.clone(); p2.position.z=-0.4; g.add(p2);
          var p3=p1.clone(); p3.position.x=0.9; g.add(p3);
          var p4=p3.clone(); p4.position.z=-0.4; g.add(p4);
          var scrn=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.6,0.06),scr); scrn.position.set(0,1.55,0.42); g.add(scrn);
          g.position.set(st.x,0,st.z); scene.add(g);
          colliders.push({x:st.x,z:st.z,hw:1.0,hd:0.55,bot:0,top:1.3}); obstacles.push(body);
          st.mesh=g; st.scrn=scrn; buyStations.push(st);
        });
        // WZ starting kit: 100 armor (2 plates), 2 in reserve, pistol only, empty pockets
        player.armor=100; player.plates=2; G.cash=0; G.arsenal=['pistol']; G.gulag=null; G.gulagUsed=false; G.selfRevive=false;
        updateArmorHUD();
      }
      function clearRoyaleExtras(){
        royaleLoot.forEach(function(it){ scene.remove(it.mesh); if(it.mesh.geometry) it.mesh.geometry.dispose(); });
        royaleLoot.length=0;
        if(gulagG) gulagG.visible=false;
        buyStations.forEach(function(st){ scene.remove(st.mesh); }); buyStations.length=0;
        G.arsenal=null; G.buyOpen=false; G.gulagOpp=null;
        var bm=document.getElementById('buyMenu'); if(bm) bm.style.display='none';
        var ip=document.getElementById('interactPrompt'); if(ip) ip.style.display='none';
      }
      var nearStation=null;
      function updateBuyStations(dt){
        if(G.mode!=='royale'||G.state!=='playing') return;
        nearStation=null;
        if(!G.dropping && !G.gulag && G.respawnT<=0){
          for(var i=0;i<buyStations.length;i++){ var st=buyStations[i]; if(Math.hypot(player.pos.x-st.x,player.pos.z-st.z)<2.6){ nearStation=st; break; } }
        }
        var ip=document.getElementById('interactPrompt');
        if(ip){ if(nearStation&&!G.buyOpen){ ip.textContent=isTouch?'TAP — BUY STATION':'F — BUY STATION'; ip.style.display='block'; } else ip.style.display='none'; }
        if(G.buyOpen && (keys['KeyW']||keys['KeyS']||keys['KeyA']||keys['KeyD']||keys['Escape'])) closeBuyMenu();
      }
      function openBuyMenu(){
        if(!nearStation) return;
        G.buyOpen=true; renderBuyMenu();
        var bm=document.getElementById('buyMenu'); if(bm) bm.style.display='block'; sBeep(980,0.06,0.05,'square');
      }
      function closeBuyMenu(){ G.buyOpen=false; var bm=document.getElementById('buyMenu'); if(bm) bm.style.display='none'; }
      function renderBuyMenu(){
        var bm=document.getElementById('buyMenu'); if(!bm) return;
        var h='<div class="bmTitle">BUY STATION · <span class="bmCash">$'+G.cash+'</span></div>';
        for(var i=0;i<BUY_ITEMS.length;i++){ var it=BUY_ITEMS[i];
          h+='<div class="bmItem'+(G.cash<it.c?' poor':'')+'"><span class="bmKey">'+(i+1)+'</span> '+it.n+' <b>$'+it.c+'</b></div>'; }
        h+='<div class="bmHint">1-'+BUY_ITEMS.length+' BUY · F OR MOVE TO CLOSE</div>';
        bm.innerHTML=h;
      }
      function buyItem(i){
        var it=BUY_ITEMS[i]; if(!it||!G.buyOpen) return;
        if(G.cash<it.c){ feedMsg('<b>NOT ENOUGH CASH</b>'); sBeep(220,0.1,0.08,'square'); return; }
        var err=it.fn(); if(err){ feedMsg('<b>'+err+'</b>'); return; }
        G.cash-=it.c; sBeep(1400,0.08,0.06,'triangle'); feedMsg('Bought <b>'+it.n+'</b> · −$'+it.c);
        updateArmorHUD(); renderBuyMenu();
      }
      /* ================= Hardpoint + objective HUD (v3) ================= */
      var HP_ZONES=[{x:0,z:0,label:'B · CENTRE'},{x:-16,z:16,label:'D · SW BUNKER'},{x:16,z:-16,label:'E · NE DOCKS'},{x:18,z:18,label:'C · SE PLATFORM'},{x:-18,z:-18,label:'A · NW CRATES'}];
      var HP_GOAL=150, HP_ROTATE=30;
      var hpRing=null, hpPost=null;
      function buildHardpoint(){
        if(hpRing){ scene.remove(hpRing); hpRing=null; }
        if(hpPost){ scene.remove(hpPost); hpPost=null; }
        G.hpPoints=0; G.hpRed=0; G.hpRT=0; G.hpIdx=0; G.hpTimer=HP_ROTATE; G.hpTick=0;
        if(G.mode!=='hardpoint') return;
        hpRing=new THREE.Mesh(new THREE.CylinderGeometry(4,4,0.14,32), new THREE.MeshBasicMaterial({color:0xff8f12,transparent:true,opacity:0.5}));
        hpRing.position.set(HP_ZONES[0].x,0.07,HP_ZONES[0].z); scene.add(hpRing);
        hpPost=new THREE.Mesh(new THREE.CylinderGeometry(0.09,0.09,7,8), new THREE.MeshBasicMaterial({color:0xff8f12,transparent:true,opacity:0.65}));
        hpPost.position.set(HP_ZONES[0].x,3.5,HP_ZONES[0].z); scene.add(hpPost);
      }
      function updateHardpoint(dt){
        if(G.mode!=='hardpoint'||!hpRing) return;
        var z=HP_ZONES[G.hpIdx];
        G.hpTimer-=dt;
        if(G.hpTimer<=0){
          G.hpIdx=(G.hpIdx+1)%HP_ZONES.length; G.hpTimer=HP_ROTATE; z=HP_ZONES[G.hpIdx];
          hpRing.position.set(z.x,0.07,z.z); hpPost.position.set(z.x,3.5,z.z);
          centerMessage('HARDPOINT MOVED — '+z.label,1300); sWave(); updateObjHUD();
        }
        var inside=Math.hypot(player.pos.x-z.x,player.pos.z-z.z)<4 && G.respawnT<=0, nb=inside?1:0, nr=0;
        for(var i=0;i<bots.length;i++){ var b=bots[i]; if(!b.dead && Math.hypot(b.pos.x-z.x,b.pos.z-z.z)<4){ if(b.team===0) nb++; else nr++; } }
        var contested=nb>0 && nr>0;
        hpRing.material.color.setHex(contested?0xffd23a:(nb?0x2f9dff:(nr?0xe0523a:0xff8f12)));
        if(nr && !nb){ G.hpRT=(G.hpRT||0)+dt; if(G.hpRT>=0.5){ G.hpRT=0; G.hpRed=(G.hpRed||0)+1; updateObjHUD(); if(G.hpRed>=HP_GOAL){ endGame(false); return; } } }
        inside=nb>0;
        hpRing.material.opacity=0.4+Math.sin(performance.now()*0.005)*0.14;
        if(inside && !contested){
          G.hpTick+=dt;
          if(G.hpTick>=0.5){ G.hpTick=0; G.hpPoints+=1; if(Math.hypot(player.pos.x-z.x,player.pos.z-z.z)<4) G.score+=10; scoreNum.textContent=G.score;
            var tb=document.getElementById('teamBlueNum'); if(tb) tb.textContent=G.hpPoints;
            if(G.hpPoints>=HP_GOAL){ endGame(true); return; }
            updateObjHUD();
          }
        }
      }
      function updateObjHUD(){
        var bar=document.getElementById('objBar'); if(!bar) return;
        var title=document.getElementById('objTitle'), main=document.getElementById('objMain'), sub=document.getElementById('objSub'), pips=document.getElementById('ggPips');
        if(G.mode==='gungame'){
          bar.style.display='block'; pips.style.display='flex';
          title.textContent='GUN GAME · FIRST TO '+G.ggWins;
          main.textContent='TIER '+(G.kills+1)+' — '+curW().name;
          sub.textContent=G.kills+' / '+G.ggWins+' eliminations · every kill upgrades your gun';
          if(pips.children.length!==G.ggWins){ pips.innerHTML=''; for(var i=0;i<G.ggWins;i++){ var p=document.createElement('i'); pips.appendChild(p); } }
          for(var j=0;j<pips.children.length;j++){ pips.children[j].className = j<G.kills?'done':(j===G.kills?'now':''); }
        } else if(G.mode==='kc'||G.mode==='ffa'){
          bar.style.display='block'; pips.style.display='none';
          title.textContent=G.mode==='kc'?'KILL CONFIRMED · FIRST TO 30':'FREE-FOR-ALL · FIRST TO 30';
          main.textContent=G.mode==='kc'?('CONFIRMS '+G.teamKills+' — '+G.enemyKills):('YOU '+G.kills+' — LEADER '+G.enemyKills);
          sub.textContent=G.mode==='kc'?'Grab red tags to score · grab blue tags to deny':'No teams · every bot is hostile';
        } else if(G.mp&&NET.mode==='duel'){
          bar.style.display='block'; pips.style.display='none';
          title.textContent='1V1 DUEL · FIRST TO 20';
          main.textContent='YOU '+G.kills+' — '+G.enemyKills+' OPPONENT';
          sub.textContent='Live opponent · first to 20 eliminations wins.';
        } else if(G.mode==='duel'){
          bar.style.display='block'; pips.style.display='none';
          title.textContent='1V1 DUEL · FIRST TO 10';
          main.textContent='YOU '+G.kills+' — '+G.enemyKills+' BOT';
          sub.textContent='Fast rounds, instant respawn of your opponent. Pure aim.';
        } else if(G.mode==='royale'){
          bar.style.display='block'; pips.style.display='none';
          if(G.gulag==='fight'){ title.textContent='THE GULAG · 1V1'; main.textContent='WIN TO REDEPLOY — '+Math.ceil(G.gulagT)+'s'; sub.textContent='Lose and you are out for good. Winner redeploys with plates.'; }
          else { title.textContent='MINI ROYALE · LAST ONE STANDING';
            main.textContent=aliveBots()+' FIGHTERS LEFT · ZONE '+Math.round(G.zoneR)+'m';
            sub.textContent=G.zonePhase==='close'?'ZONE COLLAPSING — MOVE':(G.zonePhase==='final'?'FINAL ZONE':'NEXT COLLAPSE IN '+Math.ceil(G.zoneT)+'S')+' · loot POIs for guns, plates, cash';
          }
        } else if(G.mode==='hardpoint'){
          bar.style.display='block'; pips.style.display='none';
          var z=HP_ZONES[G.hpIdx];
          title.textContent='HARDPOINT · FIRST TO '+HP_GOAL;
          main.textContent='US '+G.hpPoints+' — '+(G.hpRed||0)+' THEM · '+z.label;
          sub.textContent='Hill rotates in '+Math.ceil(G.hpTimer)+'s · hold the ring with your squad, keep the enemy out';
        } else if(G.mode==='ctf'){
          bar.style.display='block'; pips.style.display='none';
          title.textContent='CAPTURE THE FLAG · FIRST TO '+CTF_WIN;
          main.textContent='US '+G.teamKills+' — '+G.enemyKills+' THEM';
          var ours=CTF?(CTF.b.carrier?'OUR FLAG TAKEN — RECOVER IT':CTF.b.dropped?'OUR FLAG DROPPED — TOUCH TO RETURN':'OUR FLAG HOME'):'';
          var theirs=CTF?(CTF.r.carrier==='p'?'YOU HAVE THE ENEMY FLAG — RUN HOME':CTF.r.carrier?'ALLY HAS THE ENEMY FLAG':CTF.r.dropped?'ENEMY FLAG DROPPED':'ENEMY FLAG HOME'):'';
          sub.textContent=ours+' · '+theirs;
        } else if(G.mode==='infected'){
          bar.style.display='block'; pips.style.display='none';
          var sv=1, inf=0; for(var ii=0;ii<bots.length;ii++){ if(bots[ii].dead) continue; if(bots[ii].team===0) sv++; else inf++; }
          title.textContent='INFECTED · SURVIVE THE OUTBREAK';
          main.textContent='SURVIVORS '+sv+' — INFECTED '+inf;
          sub.textContent='Every down converts a survivor. Hold out to 0:00.';
        } else if(G.mode==='practice'){
          bar.style.display='block'; pips.style.display='none';
          title.textContent='PRACTICE RANGE';
          main.textContent='TARGETS DOWN '+(G.tgtHits||0)+' · SCORE '+G.score;
          sub.textContent='Unlimited ammo · no clock · targets pop back up';
        } else if(G.mode==='ops'){
          bar.style.display='block'; pips.style.display='none';
          var msObj=MISSIONS[G.ops||'holdline']||MISSIONS.holdline;
          title.textContent='OPERATION — '+msObj.name;
          var om='—';
          if(MSN){ om = MSN.id==='holdline'? ('HOLD THE POINT — WAVE '+MSN.wave+'/3 · '+aliveBots()+' LEFT')
                : MSN.id==='intel'? (MSN.exfil? 'ALL INTEL RECOVERED — REACH EXFIL' : 'RECOVER INTEL '+MSN.intel+'/4')
                : (MSN.stage===0?'REACH THE RADAR KNOLL':MSN.stage===1?'HOLD THE KNOLL — '+aliveBots()+' LEFT':'AREA CLEAR — EXFIL SOUTH'); }
          main.textContent=om;
          sub.textContent='Complete the objectives — going down fails the op.';
        } else {
          bar.style.display='none';
        }
      }
      var MODECFG={
        tdm:{label:'TEAM DEATHMATCH',goal:'FIRST TO 40',desc:'6v6: you and five squadmates against six hostiles. Every kill by your squad counts — first team to 40 wins. Respawns on.',tag:'TEAM DEATHMATCH'},
        dom:{label:'DOMINATION',goal:'FIRST TO 200',desc:'6v6: capture and hold flags A, B and C with your squad. Every flag held scores a point each second — first team to 200 wins.',tag:'DOMINATION'},
        hardpoint:{label:'HARDPOINT',goal:'FIRST TO 150 PTS',desc:'6v6: one hill at a time, rotating every 30 seconds. A team scores while only its soldiers are inside; if both teams are in, the hill is contested. First team to 150 wins.',tag:'HARDPOINT'},
        gungame:{label:'GUN GAME',goal:'12 KILLS · GUNS UPGRADE',desc:'Every elimination upgrades your gun: M4 → RUS SMG → BY15 shotgun → DL sniper, on repeat. First to 12 eliminations wins (6+ tiers if the clock runs out). No manual switching.',tag:'GUN GAME'},
        waves:{label:'WAVES / SURVIVAL',goal:'SURVIVE 3:00',desc:'Endless escalating waves for 3 minutes. No respawns — clear each wave for +250 and a fresh pair of frags.',tag:'WAVES · SURVIVAL'},
        duel:{label:'1V1 DUEL',goal:'FIRST TO 10 · 1V1',desc:'From 1v1.lol: just you vs one elite bot in a fast duel. Every elimination instantly brings the next round. First to 10 wins — no hiding, pure aim.',tag:'1V1 DUEL'},
        kc:{label:'KILL CONFIRMED',goal:'FIRST TO 30 CONFIRMS',desc:'Every elimination drops dog tags. Grab enemy tags to score; grab your own team\'s tags to deny the enemy. First team to 30 confirms wins.',tag:'KILL CONFIRMED'},
        ffa:{label:'FREE-FOR-ALL',goal:'FIRST TO 30',desc:'Every soldier for themselves: you against 7 bots, no teams. First to 30 eliminations wins.',tag:'FREE-FOR-ALL'},
        royale:{label:'MINI ROYALE',goal:'LAST ONE STANDING',desc:'From MiniRoyale 2: 8 bots drop in, no respawns, and a blue zone keeps shrinking to the centre. Stay inside the zone, be the last one standing.',tag:'MINI ROYALE'},
        ctf:{label:'CAPTURE THE FLAG',goal:'FIRST TO 3 CAPTURES',desc:'6v6: steal the red flag from their base and carry it back to yours. A dropped flag returns home when a teammate touches it. First to 3 captures wins.',tag:'CAPTURE THE FLAG'},
        infected:{label:'INFECTED',goal:'SURVIVE TO 0:00',desc:'One bot starts infected. Every survivor it eliminates joins the horde and hunts the rest. Survive the clock — if you go down, the outbreak wins.',tag:'INFECTED'},
        practice:{label:'PRACTICE RANGE',goal:'FREE TARGETS · NO CLOCK',desc:'Solo time on the range: pop-up targets score points, ammo never runs dry, no bots and no clock. P pauses — quit to lobby when you are done.',tag:'PRACTICE RANGE'},
        ops:{label:'OPERATION',goal:'MISSION OBJECTIVES',desc:'Scripted single-player operation — complete the objectives and extract.',tag:'OPERATION'}
      };


      /* ===== Kill Confirmed dog tags ===== */
      var kcTags=[], KC_WIN=30;
      var tagMatE=new THREE.MeshStandardMaterial({color:0xff4a3a, emissive:0x8a1208, metalness:0.6, roughness:0.35});
      var tagMatF=new THREE.MeshStandardMaterial({color:0x4aa8ff, emissive:0x0b3f7a, metalness:0.6, roughness:0.35});
      function dropTag(x,z,friendly){
        var g=new THREE.Group(), mt=friendly?tagMatF:tagMatE;
        var a=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.2,0.03), mt); a.position.set(-0.05,0,0); a.rotation.z=0.2; g.add(a);
        var b=new THREE.Mesh(new THREE.BoxGeometry(0.32,0.2,0.03), mt); b.position.set(0.05,-0.05,0.03); b.rotation.z=-0.25; g.add(b);
        var ring=new THREE.Mesh(new THREE.RingGeometry(0.45,0.6,24), new THREE.MeshBasicMaterial({color:friendly?0x4aa8ff:0xff4a3a, transparent:true, opacity:0.55, side:THREE.DoubleSide, depthWrite:false}));
        ring.rotation.x=-Math.PI/2; ring.position.y=-0.85; g.add(ring);
        g.position.set(x,0.9,z); scene.add(g); kcTags.push({m:g,x:x,z:z,f:friendly,life:30});
      }
      function clearTags(){ kcTags.forEach(function(t){ scene.remove(t.m); }); kcTags.length=0; }
      function nearestTag(x,z,maxD){ var best=null, bd=maxD; for(var i=0;i<kcTags.length;i++){ var t=kcTags[i], d=Math.hypot(t.x-x,t.z-z); if(d<bd){ bd=d; best=t; } } return best; }
      function updateTags(dt){
        if(!kcTags.length) return;
        var now=performance.now()/1000;
        for(var i=kcTags.length-1;i>=0;i--){
          var t=kcTags[i], take=null; t.life-=dt; t.m.rotation.y+=dt*2.6; t.m.position.y=0.9+Math.sin(now*3+i)*0.08;
          var tt=-1;
          if(G.respawnT<=0 && Math.hypot(player.pos.x-t.x,player.pos.z-t.z)<1.5){ take='p'; tt=0; }
          else for(var j=0;j<bots.length;j++){ var b=bots[j]; if(!b.dead && Math.hypot(b.pos.x-t.x,b.pos.z-t.z)<1.2){ take='b'; tt=b.team===0?0:1; break; } }
          if(!take && t.life>0) continue;
          scene.remove(t.m); kcTags.splice(i,1);
          if(!take) continue;
          var owner=t.f?0:1;
          if(tt===owner){ if(take==='p'){ G.score+=25; feedMsg('<b>KILL DENIED</b> +25'); sBeep(660,0.12,0.1,'triangle'); scoreNum.textContent=G.score; } else feedMsg(tt===0?'Squad <b>denied</b> a confirm':'Enemy <em>denied</em> a confirm'); }
          else if(tt===0){ G.teamKills++; if(take==='p'){ G.score+=50; feedMsg('<b>KILL CONFIRMED</b> +50'); sBeep(990,0.12,0.1,'triangle'); scoreNum.textContent=G.score; } else feedMsg('Squad <b>confirmed</b> a kill'); updateObjHUD(); if(G.teamKills>=KC_WIN){ endGame(true); return; } }
          else { G.enemyKills++; feedMsg('Enemy <em>confirmed</em> a kill'); updateObjHUD(); if(G.enemyKills>=KC_WIN){ endGame(false); return; } }
        }
      }
      /* ================= Capture the Flag ================= */
      var CTF=null, CTF_WIN=3;
      function flagMesh(team,col){
        var g=new THREE.Group();
        var pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,2.5,6),new THREE.MeshStandardMaterial({color:0x9aa0a6,roughness:.45,metalness:.7})); pole.position.y=1.25; g.add(pole);
        var fl=new THREE.Mesh(new THREE.PlaneGeometry(0.95,0.58),new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide})); fl.position.set(0.5,2.12,0); g.add(fl);
        var ring=new THREE.Mesh(new THREE.RingGeometry(1.2,1.5,28),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:0.45,side:THREE.DoubleSide,depthWrite:false})); ring.rotation.x=-Math.PI/2; ring.position.y=0.08; g.add(ring);
        return g;
      }
      function clearCTF(){ if(CTF){ scene.remove(CTF.b.mesh); scene.remove(CTF.r.mesh); } CTF=null; }
      function buildCTF(){
        clearCTF();
        if(G.mode!=='ctf') return;
        var zb=Math.max(9,BND.z1-6), zr=Math.min(-9,BND.z0+6);
        CTF={
          b:{team:0,hx:0,hz:zb,x:0,z:zb,mesh:flagMesh(0,0x3aa0ff),carrier:null,dropped:false},
          r:{team:1,hx:0,hz:zr,x:0,z:zr,mesh:flagMesh(1,0xe0523a),carrier:null,dropped:false}
        };
        scene.add(CTF.b.mesh); scene.add(CTF.r.mesh);
      }
      function flagDrop(f,x,z){ f.carrier=null; f.dropped=true; f.x=x; f.z=z;
        feedMsg(f.team===0?'Our flag was <b>dropped</b> — touch it to send it home':'Enemy flag <b>dropped</b>'); }
      function flagCap(team){
        var f=team===0?CTF.r:CTF.b;
        f.carrier=null; f.dropped=false; f.x=f.hx; f.z=f.hz;
        if(team===0){ G.teamKills++; G.score+=500; scoreNum.textContent=G.score; centerMessage('FLAG CAPTURED +500',1600); sWave(); sRadio('obj'); }
        else { G.enemyKills++; centerMessage('ENEMY CAPTURED OUR FLAG',1600); sBeep(220,0.3,0.12,'sawtooth'); sRadio('warn'); }
        updTeamHUD(); updateObjHUD();
        if(G.teamKills>=CTF_WIN){ endGame(true); return; } if(G.enemyKills>=CTF_WIN){ endGame(false); return; }
      }
      function updateCTF(dt){
        if(G.mode!=='ctf'||!CTF) return;
        [CTF.b,CTF.r].forEach(function(f){
          var c=f.carrier;
          if(c==='p') f.mesh.position.set(player.pos.x,0,player.pos.z);
          else if(c) f.mesh.position.set(c.pos.x,0,c.pos.z);
          else f.mesh.position.set(f.x,0,f.z);
          f.mesh.rotation.y+=dt*1.1;
          if(c) return;
          if(G.respawnT<=0 && Math.hypot(player.pos.x-f.x,player.pos.z-f.z)<1.5){
            if(f.team===1){ f.carrier='p'; centerMessage('ENEMY FLAG TAKEN — RUN IT HOME',1400); sBeep(880,0.12,0.1,'triangle'); updateObjHUD(); }
            else if(f.dropped){ f.dropped=false; f.x=f.hx; f.z=f.hz; centerMessage('FLAG RETURNED',1100); sBeep(660,0.1,0.1,'triangle'); updateObjHUD(); }
            return;
          }
          for(var i=0;i<bots.length;i++){ var b=bots[i]; if(b.dead) continue;
            if(Math.hypot(b.pos.x-f.x,b.pos.z-f.z)<1.4){
              if(f.team!==b.team){ f.carrier=b; }
              else if(f.dropped){ f.dropped=false; f.x=f.hx; f.z=f.hz; }
              break;
            }
          }
        });
        if(CTF.r.carrier==='p' && Math.hypot(player.pos.x-CTF.b.hx,player.pos.z-CTF.b.hz)<2.8){ flagCap(0); return; }
        if(CTF.r.carrier && CTF.r.carrier!=='p' && Math.hypot(CTF.r.carrier.pos.x-CTF.b.hx,CTF.r.carrier.pos.z-CTF.b.hz)<2.8){ flagCap(0); return; }
        if(CTF.b.carrier && Math.hypot(CTF.b.carrier.pos.x-CTF.r.hx,CTF.b.carrier.pos.z-CTF.r.hz)<2.8){ flagCap(1); return; }
      }
      function ctfDropCarrier(b){ if(!CTF) return; if(CTF.b.carrier===b) flagDrop(CTF.b,b.pos.x,b.pos.z); if(CTF.r.carrier===b) flagDrop(CTF.r,b.pos.x,b.pos.z); }

      /* ================= Practice range — pop-up targets, unlimited ammo, no clock ================= */
      var PRACTICE=[];
      function clearPractice(){
        PRACTICE.forEach(function(t){ var oi=obstacles.indexOf(t.d.m); if(oi>=0) obstacles.splice(oi,1); var di=(DESTR||[]).indexOf(t.d); if(di>=0) DESTR.splice(di,1); scene.remove(t.g); });
        PRACTICE.length=0;
      }
      function buildPractice(){
        clearPractice();
        if(G.mode!=='practice') return;
        var pts=[[-8,6],[8,6],[0,-6],[-15,-9],[15,-9],[0,-18],[-7,-24],[7,-24]];
        pts.forEach(function(p){
          var g=new THREE.Group();
          var post=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,1.15,6),new THREE.MeshStandardMaterial({color:0x5a5148,roughness:.85})); post.position.y=0.57; g.add(post);
          var plate=new THREE.Mesh(new THREE.CylinderGeometry(0.42,0.42,0.09,20),new THREE.MeshStandardMaterial({color:0xd8d2c4,roughness:.55})); plate.rotation.x=Math.PI/2; plate.position.y=1.4; g.add(plate);
          var ring=new THREE.Mesh(new THREE.TorusGeometry(0.27,0.05,8,22),new THREE.MeshBasicMaterial({color:0xe0523a})); ring.position.y=1.4; g.add(ring);
          var inner=new THREE.Mesh(new THREE.CircleGeometry(0.1,14),new THREE.MeshBasicMaterial({color:0xe0523a})); inner.position.y=1.4; inner.position.z=0.05; g.add(inner);
          g.position.set(p[0],0,p[1]); scene.add(g);
          obstacles.push(plate); var d=regProp(plate,'target',30,null,g,[]); d.practice=true;
          PRACTICE.push({g:g,d:d});
        });
      }

      /* ================= Operations — scripted single-player missions ================= */
      var MISSIONS={
        holdline:{id:'holdline',name:'HOLD THE LINE',map:'yard',brief:'Hostiles probe the Training Yard. Hold the command point through three waves — no retreat, no extraction.',par:120},
        intel:{id:'intel',name:'INTEL SWEEP',map:'dust',brief:'Four intel caches are spread across Operation Dustfall. Recover them all, then exfil at the south gate.',par:150},
        extract:{id:'extract',name:'EXTRACTION',map:'valley',brief:'Push to the hilltop radar site in The Valley, hold it against the counter-attack, then exfil south on the road.',par:210}
      };
      var pickOps='', MSN=null, msnMark=null;
      function setMsnMark(x,z,col,r){
        if(!msnMark){ msnMark=new THREE.Mesh(new THREE.RingGeometry(0.82,1,32),new THREE.MeshBasicMaterial({color:0xff8f12,transparent:true,opacity:0.75,side:THREE.DoubleSide,depthWrite:false})); msnMark.rotation.x=-Math.PI/2; scene.add(msnMark); }
        msnMark.visible=true; msnMark.position.set(x,0.1,z); msnMark.scale.setScalar(r||3); msnMark.material.color.setHex(col||0xff8f12);
      }
      function spawnIntel(x,z){
        var g=new THREE.Group();
        var cs=new THREE.Mesh(new THREE.BoxGeometry(0.5,0.34,0.36),new THREE.MeshStandardMaterial({color:0x2c5a8a,emissive:0x0a2a4a,roughness:.4})); cs.position.y=0.55; g.add(cs);
        var ring=new THREE.Mesh(new THREE.RingGeometry(0.5,0.66,20),new THREE.MeshBasicMaterial({color:0x3aa0ff,transparent:true,opacity:0.65,side:THREE.DoubleSide,depthWrite:false})); ring.rotation.x=-Math.PI/2; ring.position.y=0.08; g.add(ring);
        g.position.set(x,0,z); scene.add(g);
        MSN.props.push({x:x,z:z,g:g,got:false});
      }
      function clearMissionProps(){ if(MSN&&MSN.props){ MSN.props.forEach(function(p){ scene.remove(p.g); }); } MSN=null; if(msnMark) msnMark.visible=false; }
      function msnWave(n){
        MSN.wave=n; MSN.stage=Math.min(3,n);
        var count=3+n;
        spawnLater(n,undefined,count);
        centerMessage('WAVE '+n+' OF 3 — HOLD THE POINT',1500); sWave();
        feedMsg('Wave <b>'+n+'</b> inbound — '+count+' hostiles');
      }
      function startMission(id){
        var ms=MISSIONS[id]; if(!ms) ms=MISSIONS.holdline;
        MSN={id:ms.id,stage:0,t:0,wave:0,props:[],intel:0,exfil:null};
        waveLbl.textContent=ms.name;
        if(id==='holdline'){ centerMessage('HOLD THE COMMAND POINT',1600); msnWave(1); }
        else if(id==='intel'){ [[-18,-14],[14,-18],[20,10],[-12,16]].forEach(function(p){ spawnIntel(p[0],p[1]); });
          spawnLater(1,undefined,5); centerMessage('RECOVER 4 INTEL CACHES',1600); }
        else if(id==='extract'){ spawnLater(1,undefined,3); centerMessage('REACH THE RADAR KNOLL',1600); }
        updateObjHUD();
      }
      function missionEnd(won){
        if(!MSN){ endGame(won); return; }
        if(won){
          var ms=MISSIONS[MSN.id], t=MSN.t;
          var grade=(t<=ms.par && !G.deaths)?'S':(t<=ms.par*1.5?'A':'B');
          G.msnGrade=grade;
          CAREER.missions=CAREER.missions||{};
          var prev=CAREER.missions[MSN.id], rank={S:3,A:2,B:1};
          if(!prev||rank[grade]>rank[prev.grade]) CAREER.missions[MSN.id]={grade:grade,t:Math.round(t)};
          G.score+=500;
        }
        endGame(won);
      }
      function updateMission(dt){
        if(G.mode!=='ops'||!MSN) return;
        var M=MSN; M.t+=dt;
        if(msnMark&&msnMark.visible) msnMark.rotation.z+=dt*0.9;
        if(M.id==='holdline'){
          setMsnMark(0,0,0xff8f12,3);
          if(aliveBots()===0){ if(M.wave>=3) missionEnd(true); else msnWave(M.wave+1); }
        } else if(M.id==='intel'){
          for(var i=0;i<M.props.length;i++){ var p=M.props[i]; if(p.got) continue;
            p.g.rotation.y+=dt*1.4;
            if(G.respawnT<=0 && Math.hypot(player.pos.x-p.x,player.pos.z-p.z)<1.5){ p.got=true; p.g.visible=false; M.intel++; G.score+=250; scoreNum.textContent=G.score;
              centerMessage('INTEL RECOVERED '+M.intel+'/4',1100); sBeep(990,0.1,0.1,'triangle'); updateObjHUD(); } }
          if(M.intel>=4&&!M.exfil){ M.exfil={x:0,z:18}; centerMessage('ALL INTEL — GET TO EXFIL',1700); updateObjHUD(); }
          if(M.exfil){ setMsnMark(M.exfil.x,M.exfil.z,0x3aa0ff,2.4); if(G.respawnT<=0&&Math.hypot(player.pos.x-M.exfil.x,player.pos.z-M.exfil.z)<2.4) missionEnd(true); }
        } else if(M.id==='extract'){
          if(M.stage===0){ setMsnMark(38,-34,0xff8f12,5);
            if(Math.hypot(player.pos.x-38,player.pos.z+34)<10&&player.y>=2.5){ M.stage=1; centerMessage('KNOLL SECURED — HOLD',1500); spawnLater(2,undefined,6); updateObjHUD(); } }
          else if(M.stage===1){ if(aliveBots()===0){ M.stage=2; M.exfil={x:0,z:55}; centerMessage('AREA CLEAR — EXFIL SOUTH',1700); updateObjHUD(); } }
          else if(M.stage===2){ setMsnMark(M.exfil.x,M.exfil.z,0x3aa0ff,3.4);
            if(G.respawnT<=0&&Math.hypot(player.pos.x-M.exfil.x,player.pos.z-M.exfil.z)<3.4) missionEnd(true); }
        }
      }

      /* ================= Royale spectator — watch the rest of your drop ================= */
      var spectEl=null;
      function spectTag(on,name){
        if(!spectEl){ spectEl=document.createElement('div'); spectEl.id='spectTag';
          spectEl.style.cssText='position:fixed;top:14%;left:50%;transform:translateX(-50%);z-index:60;padding:10px 26px;background:rgba(8,10,12,.78);border:1px solid #38b6ff;color:#fff;font:900 20px/1.1 Arial;letter-spacing:4px;text-align:center;cursor:pointer;display:none';
          spectEl.addEventListener('click',function(){ if(G.state==='playing'&&G.spect) endGame(false); });
          document.body.appendChild(spectEl); }
        spectEl.innerHTML=on?'SPECTATING · '+String(name||'').replace(/[<>&]/g,'')+'<small style="display:block;font:700 10px Arial;letter-spacing:2px;color:#9fd2ff;margin-top:4px">CLICK TO SKIP TO RESULTS</small>':'';
        spectEl.style.display=on?'block':'none';
      }
      /* ---- co-op DBNO: downed ≠ dead. Crawl at crawl speed with a 20s bleed clock;
         a squadmate within reach holds F to pick you back up at 55hp. If the whole
         squad is down the room wipes — the host's check counts downed as out. ---- */
      var _bleedEl=null, _bleedFill=null, _bleedLbl=null;
      function bleedHud(on){
        if(!_bleedEl){ _bleedEl=document.createElement('div'); _bleedEl.id='bleedHud';
          _bleedEl.innerHTML='<div class="blT">YOU ARE DOWN</div><div class="blB"><i></i></div><div class="blH">a squadmate can pick you up</div>';
          document.getElementById('hud').appendChild(_bleedEl); _bleedFill=_bleedEl.querySelector('i'); _bleedLbl=_bleedEl.querySelector('.blH'); }
        _bleedEl.style.display=on?'block':'none'; }
      function bleedFill(f,txt){ if(_bleedFill) _bleedFill.style.width=Math.max(0,Math.min(100,f*100))+'%'; if(txt!=null&&_bleedLbl) _bleedLbl.textContent=txt; }
      function enterDowned(){
        G.downed=true; G.bleedT=20; G.revT=0; G.firing=false; G.crouch=true; G.slideT=0; G.ads=false; G.weapRaise=1;
        centerMessage('YOU ARE DOWN — HOLD OUT',1800); feedMsg('<b>DOWNED</b> — crawl clear, a squadmate can pick you up'); sBeep(220,0.3,0.12,'triangle');
        dmgVin.style.opacity='0.55'; bleedHud(true); bleedFill(1);
      }
      function reviveSelf(byName){
        G.downed=false; G.bleedT=0; G.revT=0; bleedHud(false); dmgVin.style.opacity='0'; G.crouch=false;
        player.hp=55; updateHealthHUD(); centerMessage('REVIVED — BACK IN THE FIGHT',1400); sBeep(700,0.15,0.08,'triangle'); sBeep(940,0.1,0.07,'triangle');
        if(byName) feedMsg('<em>'+byName+'</em> picked you up');
      }
      function startSpectate(){
        G.spect=true; G.respawnT=1e9;
        var alive=bots.filter(function(b){return !b.dead;});
        if(G.mp&&!alive.length){ for(var _sk in NET.remotes){ var _sr=NET.remotes[_sk]; if(!_sr.dead) alive.push(_sr); } } // coop guests hold rigs, not sims
        G.spectBot=alive[(Math.random()*alive.length)|0]||null;
        feedMsg('You placed <b>#'+(alive.length+1)+'</b> — watching the rest of the drop');
        centerMessage('YOU WENT DOWN — SPECTATING',1700);
        spectTag(true,G.spectBot?G.spectBot.name:'');
        if(G.mode==='royale'&&alive.length<=1) setTimeout(function(){ if(G.state==='playing'&&G.spect) endGame(false); },1600); // sole survivor decided — don't idle until the clock
      }
      function spectCam(){
        if(!G.spectBot||G.spectBot.dead){ var al=bots.filter(function(b){return !b.dead;});
          if(G.mp&&!al.length){ for(var _sk2 in NET.remotes){ var _sr2=NET.remotes[_sk2]; if(!_sr2.dead) al.push(_sr2); } }
          G.spectBot=al[(Math.random()*al.length)|0]||null; spectTag(true,G.spectBot?G.spectBot.name:''); }
        var sb=G.spectBot;
        if(sb){ var yw=sb.bodyYaw||0;
          camera.position.set(sb.pos.x-Math.sin(yw)*3.4,2.5,sb.pos.z-Math.cos(yw)*3.4);
          camera.lookAt(sb.pos.x+Math.sin(yw)*5,1.1,sb.pos.z+Math.cos(yw)*5); }
      }

      /* ================= Waves ================= */
      function aliveBots(){ var n=0; for(var i=0;i<bots.length;i++) if(!bots[i].dead&&!bots[i].np) n++; return n; } // np rigs are views of other clients' fighters — the wave ledger only counts local sims
      function startWave(n){
        G.wave=n; waveLbl.textContent=(G.mode==='waves'?'WAVES' : G.mode==='dom'?'DOMINATION':'TEAM DEATHMATCH')+' · WAVE '+n; G.nades=((LO.nade==='mix'||LO.nade==='smk')?1:2);
        if(LO.nade==='mix'){ G.stuns=2; } if(LO.nade==='smk'){ G.smokes=2; }
        if(LO.nade==='mix'||LO.nade==='smk'){ var _sn3=document.getElementById('stunNum'); if(_sn3) _sn3.textContent='2'; var _sb3=document.getElementById('stunBox'); if(_sb3) _sb3.style.display='block'; } var _nn=document.getElementById('nadeNum'); if(_nn) _nn.textContent=G.nades;
        var count=Math.min(3+n, 9);
        spawnLater(n,undefined,count);
        if(G.mp&&NET.mode==='coop'&&NET.open) NET.send({t:'wave',n:n}); // guests mirror the wave banner from the wire
        centerMessage('WAVE '+n, 1300); sWave();
        feedMsg('Wave <b>'+n+'</b> — '+count+' hostiles inbound');
      }
      function checkWave(){
        if(aliveBots()===0 && G.state==='playing'){
          G.score+=250; scoreNum.textContent=G.score;
          feedMsg('Wave cleared <b>+250</b>');
          G.betweenT=2.2;
        }
      }

      /* ================= Bot AI ================= */
      function openSide(b,tp){
        var A=new THREE.Vector3(b.pos.x,1.0,b.pos.z), L=!lineBlocked(A,new THREE.Vector3(b.pos.x-tp.z*2.5,1.0,b.pos.z+tp.x*2.5)), Rr=!lineBlocked(A,new THREE.Vector3(b.pos.x+tp.z*2.5,1.0,b.pos.z-tp.x*2.5));
        return L&&!Rr?1:Rr&&!L?-1:(Math.random()<0.5?-1:1);
      }
      function updateBot(b, dt){
        var u=b.mesh.userData;
        if(b.dead){
          b.fallT-=dt; if(b.np&&b.fallT<-4.6) b.fallT=-4.6; // remote corpses persist — the victim's respawn revives them
          if(u.op) return b.np?false:opDeath(b,u,dt);
          if(u.model && u.acts.death){
            if(!u.died){ u.died=true; u.mixer.stopAllAction(); u.acts.death.reset().play(); u.barBg.visible=u.barFg.visible=false; if(u.flashOn){ u.flashOn=false; u.flashMats.forEach(function(mt){ mt.emissive.setHex(0); }); } }
            u.mixer.update(dt);
            if(b.fallT<-3.6) b.mesh.position.y=Math.max(-0.6, b.mesh.position.y-dt*0.5);
            return b.np?false:(b.fallT<=-4.6);
          }
          b.mesh.rotation.x = Math.max(-Math.PI/2, b.mesh.rotation.x - dt*3.4);
          if(b.fallT<-3.6) b.mesh.position.y = Math.max(-0.2, b.mesh.position.y - dt*0.25);
          return b.np?false:(b.fallT<=-4.6); // true => remove
        }
        if(b.np){ // remote player — interpolated rig driven by server snapshots, not AI
          var _nox=b.pos.x, _noz=b.pos.z, _nk2=Math.min(1,dt*10);
          b.pos.x+=(b.npT.x-b.pos.x)*_nk2; b.pos.y=(b.pos.y||0)+((b.npT.y||0)-(b.pos.y||0))*_nk2; b.pos.z+=(b.npT.z-b.pos.z)*_nk2;
          var _nvx=Math.max(-1,Math.min(1,(b.pos.x-_nox)/Math.max(dt,0.001)/3.4));
          var _nvz=Math.max(-1,Math.min(1,(b.pos.z-_noz)/Math.max(dt,0.001)/3.4));
          b.npSpd=(b.npSpd||0)+(Math.hypot(_nvx,_nvz)*3.4-(b.npSpd||0))*Math.min(1,dt*8);
          b.bodyYaw=b.aimYaw=Math.atan2(-Math.sin(b.npYaw),-Math.cos(b.npYaw));
          BT.x=b.pos.x-Math.sin(b.npYaw)*10; BT.y=(b.pos.y||0)+1.4+Math.sin(b.npPitch||0)*10; BT.z=b.pos.z-Math.cos(b.npYaw)*10;
          b.walkPh+=dt*Math.max(0.3,b.npSpd)*2.4;
          b.mesh.position.copy(b.pos); b.mesh.rotation.y=b.bodyYaw;
          if(u.op) opPose(b,u,dt,_nvx,_nvz,1);
          else if(u.model) modelPose(b,u,dt,_nvx,_nvz,_v1.set(-Math.sin(b.npYaw),0,-Math.cos(b.npYaw)));
          else { u.legL.rotation.x=Math.sin(b.walkPh)*0.62; u.legR.rotation.x=-Math.sin(b.walkPh)*0.62;
            if(u.shinL) u.shinL.rotation.x=Math.max(0,-Math.sin(b.walkPh))*0.7+0.06;
            if(u.shinR) u.shinR.rotation.x=Math.max(0,Math.sin(b.walkPh))*0.7+0.06;
            if(u.torso) u.torso.rotation.x=0.06+Math.sin(b.walkPh*2)*0.015;
            if(u.headG) u.headG.rotation.y=Math.sin(b.walkPh*0.5)*0.06;
            b.mesh.position.y=(b.pos.y||0)+Math.abs(Math.sin(b.walkPh))*0.04; }
          u.barBg.quaternion.copy(camera.quaternion); u.barFg.quaternion.copy(camera.quaternion);
          var _nf=Math.max(0,b.hp/b.maxHp);
          u.barFg.scale.x=_nf; u.barFg.position.x=-(1-_nf)*0.42;
          u.barFg.material.color.setHex(b.prot?0x54d8ff:(b.team===0?0x3aa0ff:(_nf>0.45?0xe0523a:0xff2d16))); // cyan bar = spawn-protected — your rounds aren't broken, they're shielded
          if(b.prot){ if(!b._psh){ b._psh=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,opacity:0.35,color:0x66d5ff,blending:THREE.AdditiveBlending,depthWrite:false})); b._psh.scale.setScalar(2.0); scene.add(b._psh); }
            b._psh.position.set(b.pos.x,(b.pos.y||0)+1.1,b.pos.z); b._psh.material.opacity=0.25+0.15*Math.sin(performance.now()*0.012); }
          else if(b._psh){ scene.remove(b._psh); b._psh.material.dispose(); b._psh=null; }
          if(b.down){ if(!b._dwn){ b._dwn=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,opacity:0.9,color:0xffa02a,blending:THREE.AdditiveBlending,depthWrite:false})); b._dwn.scale.setScalar(1.15); scene.add(b._dwn); }
            b._dwn.position.set(b.pos.x,(b.pos.y||0)+1.85,b.pos.z); b._dwn.material.opacity=0.5+0.35*Math.sin(performance.now()*0.01); } // pulsing amber beacon — "come pick me up"
          else if(b._dwn){ scene.remove(b._dwn); b._dwn.material.dispose(); b._dwn=null; }
          if(u.model){ if(b.hitFlash>0){ b.hitFlash-=dt;
              if(!u.flashOn){ u.flashOn=true; u.hit=1; u.flashMats.forEach(function(mt){ mt.emissive.setHex(0x8a1a10); }); if(u.acts.hit) u.acts.hit.reset().setEffectiveWeight(0.6).play(); } }
            else if(u.flashOn){ u.flashOn=false; u.flashMats.forEach(function(mt){ mt.emissive.setHex(0); }); } }
          return false;
        }
        if(G.__botsOff) return false; // test freeze — sims stand inert mid-pose, no targeting/fire
        b.tgtT=(b.tgtT||0)-dt;
        if(b.tgtT<=0 || (b.tgt && (b.tgt===player ? G.respawnT>0 : b.tgt.dead))){ b.tgtT=0.3+Math.random()*0.15; var _pt=b.tgt; b.tgt=pickTarget(b); if(b.team===0 && b.tgt && b.tgt!==_pt && b.role>0.5 && !(b.signalT>0) && Math.random()<0.35){ b.signalT=1.3; b.sigX=b.tgt.pos.x; b.sigZ=b.tgt.pos.z; } }
        if(b.tgt===player){ BT.x=player.pos.x; BT.z=player.pos.z; BT.y=player.y; }
        else if(b.tgt){ var tu=b.tgt.mesh.userData; BT.x=b.tgt.pos.x; BT.z=b.tgt.pos.z; BT.y=-0.05-(tu.op?0.42*(tu.crW||0):0); }
        else { var ob=botObjective(b); BT.x=ob?ob.x:b.pos.x; BT.z=ob?ob.z:b.pos.z; BT.y=0; }
        if(b.celebrate){ if(u.op) opCeleb(b,u,dt);
          else if(u.model){ // same podium treatment — winners wave, losers stand down; don't freeze mid-stride
            setBotAct(u,'legs','legsIdle'); setBotAct(u,'arms',(b.celebrate==='win'&&u.acts.armsWave)?'armsWave':'armsIdle'); u.mixer.update(dt); }
          return false; }
        // threat response — you shot it while it fought someone else? sometimes it turns on you
        if(b.hitFlash>0.09 && b.team!==0 && b.tgt!==player && G.respawnT<=0 && Math.random()<dt*3){ b.tgt=player; b.tgtT=1.2; }
        if(b.reloadT>0) b.reloadT-=dt; if(b.signalT>0) b.signalT-=dt; if(b.stunT>0) b.stunT-=dt; if(b.markedT>0) b.markedT-=dt;
        var toPlayer=_v1.set(BT.x-b.pos.x, 0, BT.z-b.pos.z);
        var dist=toPlayer.length(); toPlayer.normalize();
        if(!u.model) b.mesh.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
        // movement: close in to ~7m, then strafe
        var mvx=0, mvz=0, spdMul=1;
        var omv=opMove(b,u,dist,toPlayer,dt); mvx=omv.x; mvz=omv.z; spdMul=omv.k;
        if(b.unstick>0){ b.unstick-=dt; mvx=-toPlayer.z*b.unDir; mvz=toPlayer.x*b.unDir; }
        else if(b.burst>0 && !u.op && !u.model){ mvx*=0.3; mvz*=0.3; } // slow down to fire
        var infMul=(G.mode==='infected'&&b.team===1)?1.22:1;
        if(b.stunT>0) spdMul*=0.3; // flash-staggered — they stumble, they don't fight
        var _tvx=mvx*b.speed*spdMul*infMul, _tvz=mvz*b.speed*spdMul*infMul, _sm=Math.min(1,dt*9);
        // spacing — steer around squadmates before the hard positional push below has to shove
        for(var _sj=0;_sj<bots.length;_sj++){ var _ob=bots[_sj]; if(_ob===b||_ob.dead) continue;
          var _sx=b.pos.x-_ob.pos.x, _sz=b.pos.z-_ob.pos.z, _sd2=_sx*_sx+_sz*_sz;
          if(_sd2<4.8&&_sd2>0.0001){ var _sd=Math.sqrt(_sd2), _sf=(2.2-_sd)/2.2; if(_sf>0){ _tvx+=_sx/_sd*_sf*b.speed*0.9; _tvz+=_sz/_sd*_sf*b.speed*0.9; } } }
        b.vx=(b.vx||0)+(_tvx-(b.vx||0))*_sm; b.vz=(b.vz||0)+(_tvz-(b.vz||0))*_sm;
        b.pos.x+=b.vx*dt; b.pos.z+=b.vz*dt;
        var _vden=b.speed*spdMul*infMul||1; mvx=b.vx/_vden; mvz=b.vz/_vden; // animation follows the real smoothed velocity
        collide(b.pos, 0.55, b.pos.y);
        b.stuckT+=dt;
        if(b.stuckT>0.9){ var moved=Math.hypot(b.pos.x-b.lastX,b.pos.z-b.lastZ); if(moved<0.25 && dist>4 && !(b.cover && b.cover.phase===1) && !(b.crouchHold>0)){ b.unstick=0.7; b.unDir=openSide(b,toPlayer); b.strafeDir=b.unDir; b.wpT=0; b.cover=null; } b.lastX=b.pos.x; b.lastZ=b.pos.z; b.stuckT=0; }
        // keep bots from stacking
        for(var j=0;j<bots.length;j++){ var o=bots[j]; if(o===b||o.dead) continue;
          var dx=b.pos.x-o.pos.x, dz=b.pos.z-o.pos.z, d2=dx*dx+dz*dz;
          if(d2<1.1 && d2>0.0001){ var d=Math.sqrt(d2); b.pos.x+=dx/d*(1.05-d)*0.5; b.pos.z+=dz/d*(1.05-d)*0.5; } }
        // and out of the player — enemies body-block, they never overlap you
        if(G.hp>0 && Math.abs(b.pos.y-player.y)<1.6){ var pdx=b.pos.x-player.pos.x, pdz=b.pos.z-player.pos.z, pd2=pdx*pdx+pdz*pdz;
          if(pd2<1.0 && pd2>0.0001){ var pd=Math.sqrt(pd2)||0.01, pu=1.0-pd;
            b.pos.x+=pdx/pd*pu*0.7; b.pos.z+=pdz/pd*pu*0.7;
            player.pos.x-=pdx/pd*pu*0.3; player.pos.z-=pdz/pd*pu*0.3; } }
        b.walkPh+=dt*b.speed*2.4;
        if(u.op) opPose(b,u,dt,mvx,mvz,spdMul);
        else if(u.model) modelPose(b,u,dt,mvx,mvz,toPlayer);
        else {
        u.legL.rotation.x=Math.sin(b.walkPh)*0.62;
        u.legR.rotation.x=-Math.sin(b.walkPh)*0.62;
        if(u.shinL) u.shinL.rotation.x=Math.max(0,-Math.sin(b.walkPh))*0.7+0.06;
        if(u.shinR) u.shinR.rotation.x=Math.max(0,Math.sin(b.walkPh))*0.7+0.06;
        if(u.torso) u.torso.rotation.x=0.06+Math.sin(b.walkPh*2)*0.015;
        if(u.headG) u.headG.rotation.y=Math.sin(b.walkPh*0.5)*0.06;
        b.mesh.position.copy(b.pos);
        b.mesh.position.y = (b.pos.y||0) + Math.abs(Math.sin(b.walkPh))*0.04;
        }
        // health bar billboard + width
        u.barBg.quaternion.copy(camera.quaternion); u.barFg.quaternion.copy(camera.quaternion);
        var frac=Math.max(0,b.hp/b.maxHp);
        u.barFg.scale.x=frac; u.barFg.position.x=-(1-frac)*0.42;
        u.barFg.material.color.setHex(b.team===0?0x3aa0ff:(frac>0.45?0xe0523a:0xff2d16));
        // hit flash
        if(u.model){
          if(b.hitFlash>0){ b.hitFlash-=dt;
            if(!u.flashOn){ u.flashOn=true; u.hit=1; u.flashMats.forEach(function(mt){ mt.emissive.setHex(0x8a1a10); }); if(u.acts.hit) u.acts.hit.reset().setEffectiveWeight(0.6).play(); } }
          else if(u.flashOn){ u.flashOn=false; u.flashMats.forEach(function(mt){ mt.emissive.setHex(0); }); }
        }
        else if(b.hitFlash>0){ b.hitFlash-=dt; u.torso.material=botVisorMat; if(u.torso) u.torso.rotation.z=0.14; if(u.headG) u.headG.rotation.x=-0.18; }
        else { u.torso.material=u.bodyMat||botBodyMat; if(u.torso) u.torso.rotation.z=0; if(u.headG) u.headG.rotation.x=0; }
        // shooting
        var eye=_v2.set(b.pos.x,(b.pos.y||0)+1.45-(u.op?0.42*u.crW:0),b.pos.z);
        // real target position for the sight check — BT itself gets overwritten with the last-known spot when blind
        var _rp=b.tgt===player?player.pos:(b.tgt?b.tgt.pos:null);
        var _tH=(b.tgt===player&&G.crouch)?0.82:1.35; // real chest height — crouching behind low cover breaks LOS
        var pEye=_v3.set(_rp?_rp.x:BT.x,_tH+(_rp?_rp.y:BT.y),_rp?_rp.z:BT.z);
        var canSee = !!b.tgt && dist<SIGHT && !lineBlocked(eye,pEye); b.canSee=canSee;
        // last-known-position: when LOS breaks, keep snapping shots at where the target was (~0.9s suppression)
        if(canSee){ b.lkpT=0.9; b.lkx=_rp.x; b.lky=_rp.y; b.lkz=_rp.z; }
        else if(b.tgt && b.lkpT>0){ b.lkpT-=dt; BT.x=b.lkx; BT.y=b.lky; BT.z=b.lkz; }
        // enemy footsteps — audible cue when a hostile closes on you (cadence follows real velocity)
        var bSpd=Math.hypot(b.vx||0,b.vz||0);
        if(bSpd>0.9 && b.team!==0 && !b.dead){ b.stepT=(b.stepT||0)-dt;
          if(b.stepT<=0){ if(dist<15 && b.tgt===player){ b.stepT=Math.max(0.24,Math.min(0.62,2.1/bSpd))+Math.random()*0.06; sEnemyStep(b.pos.x,b.pos.z); } else b.stepT=0.2; } }
        // bot frag — lobbed over cover when it can't see you but knows you're close
        b.nadeT=(b.nadeT||0)-dt;
        if(b.nadeT<=0 && !canSee && b.tgt===player && G.countdown<=0 && dist>6 && dist<22 && G.respawnT<=0 && G.mode!=='practice'){
          b.nadeT=11+Math.random()*9;
          var _gd=Math.atan2(player.pos.x-b.pos.x,player.pos.z-b.pos.z);
          var _gm=new THREE.Mesh(nadeGeo,nadeMat); _gm.position.set(b.pos.x,(b.pos.y||0)+1.35,b.pos.z); scene.add(_gm);
          nades.push({m:_gm, v:new THREE.Vector3(Math.sin(_gd)*dist*0.58, 5.4, Math.cos(_gd)*dist*0.58), t:2.4, hostile:true});
          sBeep(300,0.08,0.05,'square');
        }
        if(b.stunT>0){ b.burst=0; b.shootT=Math.max(b.shootT,0.4); } // blinded — can't fire
        if((canSee||b.lkpT>0) && G.countdown<=0 && !(b.stunT>0)){ // keep firing briefly at last-known position — suppression
          b.shootT-=dt;
          if(b.burst>0){
            b.burstT-=dt;
            if(b.burstT<=0 && (!u.model || (u.op? u.aimErr<0.15 : ((u.arms==="armsAim"||u.arms==="armsFire") && Math.abs(u.aimErr)<0.35)))){
              b.burst--; b.burstT=0.13;
              sShot(b.pos.x,b.pos.z,1.35,b.w);
              var from=new THREE.Vector3(b.pos.x+toPlayer.x*0.35, (b.pos.y||0)+1.06, b.pos.z+toPlayer.z*0.35);
              if(u.model && u.gun){ u.recoil=1; u.gun.updateWorldMatrix(true,false); if(u.gi) u.gun.localToWorld(from.copy(u.gi.muzzle)); }
              var bfl=new THREE.Sprite(new THREE.SpriteMaterial({map:flashTex,transparent:true,opacity:0.95,blending:THREE.AdditiveBlending,depthWrite:false}));
              bfl.position.copy(from); bfl.scale.setScalar(0.5+Math.random()*0.3); scene.add(bfl);
              sparks.push({m:bfl,v:new THREE.Vector3(),life:0.07,kind:'fxflash'});
              var spread=0.055 + dist*0.0016 + (G.empT>0?0.05:0); // DISRUPTOR: jammed targeting sprays wide
              var sdist=Math.max(0.35,dist); // melee-range zombie at d≈0 — /0 gives NaN dir → NaN tracer geometry
              var dir=new THREE.Vector3(
                (BT.x-b.pos.x)/sdist + (Math.random()-0.5)*spread*2,
                (1.3+BT.y-(1.06+(b.pos.y||0)))/sdist + (Math.random()-0.5)*spread,
                (BT.z-b.pos.z)/sdist + (Math.random()-0.5)*spread*2).normalize();
              b.lastShotT=performance.now(); // firing pings you on the minimap even without UAV
              var end=from.clone().add(dir.clone().multiplyScalar(dist));
              // bullet path check: the shot travels muzzle→target, not eye→target — a low wall that
              // clears the eye line can still eat the round. Clip the tracer and treat it as a wall hit.
              _ray.set(from,dir); _ray.far=Math.max(0.05,dist);
              var _bh=_ray.intersectObjects(obstacles,false), _bt=_bh.length?_bh[0].distance:Infinity;
              if(_bt<dist-0.4){ end=from.clone().add(dir.clone().multiplyScalar(_bt));
                tracer(from,end,0xff7a5c); burstSparks(from,0xffc46b,1); burstSparks(end,0xd8cbb0,3); puffSmoke(end,1,0xa89878);
                try{ if(_bh[0].object.material&&_bh[0].object.material.transparent) breakGlass(from,dir,_bt); }catch(e){} }
              else{
              tracer(from,end,0xff7a5c); burstSparks(from,0xffc46b,1);
              var _hurt=false;
              // hit chance falls with distance & player sprint; difficulty scales aim + damage.
              // blind (suppressing) fire only connects if the target is still near its last-known spot
              var df2=diff();
              var pHit=(0.42 - dist*0.006 - ((keys['ShiftLeft']||keys['ShiftRight'])?0.08:0) - (G.crouch?0.07:0)) * df2.acc * adpt();
              if(!canSee && b.tgt===player && Math.hypot(player.pos.x-b.lkx,player.pos.z-b.lkz)>2.2) pHit=0;
              // the bot's own weapon decides how hard its rounds land — sniper hits hard at any range,
              // shotgun melts up close and fades fast, SMG weak at distance
              var _bwm={sniper:2.1,shotgun:1.55,m4:1,smg:0.85}[b.w]||1;
              var _bwd=dmgFalloff(WEAPONS[b.w]||WEAPONS.m4,dist)*_bwm;
              if(b.tgt!==player){ if(!(G.mode==='royale'&&G.dropping) && Math.random()<Math.min(G.mode==='royale'?0.32:0.6,Math.max(0.1,(0.45-dist*0.006)*df2.acc))) botHurtBot(b.tgt,(12+Math.random()*8+G.wave*0.4)*_bwd*(G.mode==='royale'?0.45:1),b); } // co-op: wave scaling applies to remote squadmates too — same horde, same teeth
              else if(Math.random()<Math.min(0.75,Math.max(0.08,pHit)) && _bwd>0.05){ _hurt=true; G.lastAttackerName=b.name||'Hostile'; G.lastAttackerBot=b; G.lastAttackT=performance.now(); if(G.mp&&b._mpId!=null)(G._atkLog=G._atkLog||{})[b._mpId]=G.lastAttackT; damagePlayer((14+Math.random()*8+G.wave*0.4)*df2.dmg*_bwd*adpt(), b.pos); }
              // near-miss crack — the shot line snaps past the player's head (crossfire included)
              if(!_hurt && G.respawnT<=0 && performance.now()-(G.whizT||0)>140){
                _v5.set(player.pos.x, G.eyeH+player.y, player.pos.z);
                var _tc=Math.max(0,Math.min(dist,_v6.copy(_v5).sub(from).dot(dir)));
                var _wx=from.x+dir.x*_tc-_v5.x, _wy=from.y+dir.y*_tc-_v5.y, _wz=from.z+dir.z*_tc-_v5.z;
                if(_wx*_wx+_wy*_wy+_wz*_wz<6.5 && _tc>1){ G.whizT=performance.now();
                  _sv1.set(from.x+dir.x*_tc, from.y+dir.y*_tc, from.z+dir.z*_tc); camera.worldToLocal(_sv1);
                  sWhiz(Math.max(-1,Math.min(1,_sv1.x*2.5))); if(!reduced) G.shake=Math.min(G.shake+0.004,0.009); }
              }
              }
            }
          } else if(b.shootT<=0 && !(b.reloadT>0) && (!u.model || (u.op? (u.aimW>0.9 && u.aimErr<0.08) : u.arms==='armsAim' && u.acts.armsAim.getEffectiveWeight()>0.9 && Math.abs(wrapA(b.aimYaw-Math.atan2(toPlayer.x,toPlayer.z)))<0.25 && Math.abs(u.aimErr)<0.2))){
            b.burst=3; b.burstT=0; b.shootT=0.6+Math.random()*0.8; b.mag=(b.mag==null?(9+((Math.random()*12)|0)):b.mag)-3; if(b.mag<=0){ b.mag=18; b.reloadT=2.2; b.shootT=Math.max(b.shootT,2.4); }
          }
        }
        return false;
      }

      /* ================= Minimap ================= */
      var mm=el('minimap').getContext('2d');
      function drawMinimap(){
        if(!mm) return;
        var S=118, hw2=Math.max(BND.x1-BND.x0,BND.z1-BND.z0)/2+2, sc=S/(hw2*2);
        var mx2=-(BND.x0+BND.x1)/2, mz2=-(BND.z0+BND.z1)/2; // world→map offset via playfield centre
        mm.clearRect(0,0,S,S);
        mm.fillStyle='rgba(30,34,28,0.9)'; mm.fillRect(0,0,S,S);
        mm.fillStyle='#5d6650';
        for(var i=4;i<colliders.length;i++){ var c=colliders[i];
          mm.fillRect((c.x-c.hw+mx2+hw2)*sc,(c.z-c.hd+mz2+hw2)*sc, c.hw*2*sc, c.hd*2*sc); }
        if(G.mode==='hardpoint'){ var hz=HP_ZONES[G.hpIdx]; mm.strokeStyle='#ff8f12'; mm.lineWidth=2; mm.beginPath(); mm.arc((hz.x+mx2+hw2)*sc,(hz.z+mz2+hw2)*sc,7,0,7); mm.stroke(); mm.lineWidth=1; }
        if(G.mode==='dom'){ for(var di=0;di<DOM_POINTS.length;di++){ var dp=DOM_POINTS[di]; mm.fillStyle=dp.owned?'#2f9dff':'#bbbbbb'; mm.beginPath(); mm.arc((dp.x+mx2+hw2)*sc,(dp.z+mz2+hw2)*sc,4,0,7); mm.fill(); } }
        if(G.mode==='royale'&&G.zoneR>0){ mm.strokeStyle='#38b6ff'; mm.lineWidth=1.5; mm.beginPath(); mm.arc((G.zoneCx+mx2+hw2)*sc,(G.zoneCz+mz2+hw2)*sc,G.zoneR*sc,0,7); mm.stroke(); mm.lineWidth=1;
          if(G.zoneNR>0 && G.zoneNR<G.zoneR-0.5){ mm.strokeStyle='rgba(255,255,255,.75)'; mm.setLineDash([3,3]); mm.beginPath(); mm.arc((G.zoneNCx+mx2+hw2)*sc,(G.zoneNCz+mz2+hw2)*sc,G.zoneNR*sc,0,7); mm.stroke(); mm.setLineDash([]); }
          for(var bi5=0;bi5<buyStations.length;bi5++){ var bs5=buyStations[bi5]; mm.fillStyle='#7dd87d'; mm.beginPath(); mm.arc((bs5.x+mx2+hw2)*sc,(bs5.z+mz2+hw2)*sc,2.6,0,7); mm.fill(); }
          for(var li5=0;li5<royaleLoot.length;li5++){ var lt5=royaleLoot[li5]; if(lt5.kind!=='loadout') continue; mm.fillStyle='#ffd23a'; mm.beginPath(); mm.arc((lt5.x+mx2+hw2)*sc,(lt5.z+mz2+hw2)*sc,3,0,7); mm.fill(); mm.strokeStyle='#ffd23a'; mm.beginPath(); mm.arc((lt5.x+mx2+hw2)*sc,(lt5.z+mz2+hw2)*sc,4.6,0,7); mm.stroke(); } }
        var exmm=mapExtras[G.map];
        if(exmm&&exmm.pois){ mm.fillStyle='rgba(255,255,255,.78)'; mm.font='600 5px Arial'; mm.textAlign='center';
          exmm.pois.forEach(function(p){ mm.fillText(p.name,(p.x+mx2+hw2)*sc,(p.z+mz2+hw2)*sc+2); }); }
        if(G.mode==='ctf'&&CTF){ [CTF.b,CTF.r].forEach(function(f){ mm.fillStyle=f.team===0?'#3aa0ff':'#e0523a'; mm.beginPath(); mm.arc((f.mesh.position.x+mx2+hw2)*sc,(f.mesh.position.z+mz2+hw2)*sc,4,0,7); mm.fill(); }); }
        if(G.mode==='ops'&&msnMark&&msnMark.visible){ mm.strokeStyle='#ff8f12'; mm.lineWidth=2; mm.beginPath(); mm.arc((msnMark.position.x+mx2+hw2)*sc,(msnMark.position.z+mz2+hw2)*sc,6,0,7); mm.stroke(); mm.lineWidth=1; }
        if(G.mode==='ops'&&MSN){ MSN.props.forEach(function(p){ if(p.got) return; mm.fillStyle='#7cc4ff'; mm.fillRect((p.x+mx2+hw2)*sc-2.5,(p.z+mz2+hw2)*sc-2.5,5,5); }); }
        // enemies are hidden unless the UAV is up or they've fired within the last 4s —
        // shooting pings you; staying quiet keeps you off the grid
        var _uav=G.uavT>0, _mmNow=performance.now(), _mmE=0;
        for(var j=0;j<bots.length;j++){ var b=bots[j]; if(b.dead) continue;
          var marked=b.team!==0 && b.markedT>0;
          if(b.team!==0 && !_uav && !marked && _mmNow-(b.lastShotT||0)>4000) continue;
          if(b.team!==0) _mmE++;
          if(marked){ // pinged hostile → yellow diamond, not a dot
            mm.fillStyle='#ffd23a'; var mx=(b.pos.x+mx2+hw2)*sc, mz=(b.pos.z+mz2+hw2)*sc;
            mm.beginPath(); mm.moveTo(mx,mz-4.4); mm.lineTo(mx+3.2,mz); mm.lineTo(mx,mz+4.4); mm.lineTo(mx-3.2,mz); mm.closePath(); mm.fill();
            continue; }
          mm.fillStyle=b.team===0?'#3aa0ff':'#e0523a';
          mm.beginPath(); mm.arc((b.pos.x+mx2+hw2)*sc,(b.pos.z+mz2+hw2)*sc,3,0,7); mm.fill(); }
        G._mmE=_mmE;
        // supply drop — pulsing gold diamond for the crate's whole lifetime; it leaves royaleLoot on pickup
        for(var si5=0;si5<royaleLoot.length;si5++){ var sp5=royaleLoot[si5]; if(sp5.kind!=='supply') continue;
          var sx5=(sp5.x+mx2+hw2)*sc, sz5=(sp5.z+mz2+hw2)*sc, _spu=1+0.3*Math.sin(_mmNow*0.010);
          mm.save(); mm.translate(sx5,sz5); mm.scale(_spu,_spu); mm.fillStyle='#ffd23a';
          mm.beginPath(); mm.moveTo(0,-4.4); mm.lineTo(3.2,0); mm.lineTo(0,4.4); mm.lineTo(-3.2,0); mm.closePath(); mm.fill(); mm.restore(); }
        // ground ping — white diamond flash while fresh
        if(G.pingPt && _mmNow-G.pingPt.t<9000){ mm.fillStyle='#fff'; var px2=(G.pingPt.x+mx2+hw2)*sc, pz2=(G.pingPt.z+mz2+hw2)*sc;
          var ppu=1+0.35*Math.sin(_mmNow*0.012); mm.save(); mm.translate(px2,pz2); mm.scale(ppu,ppu);
          mm.beginPath(); mm.moveTo(0,-4.6); mm.lineTo(3.4,0); mm.lineTo(0,4.6); mm.lineTo(-3.4,0); mm.closePath(); mm.fill(); mm.restore(); }
        var px=(player.pos.x+mx2+hw2)*sc, pz=(player.pos.z+mz2+hw2)*sc;
        mm.save(); mm.translate(px,pz); mm.rotate(-player.yaw);
        mm.fillStyle='#e8a33d'; mm.beginPath();
        mm.moveTo(0,-6); mm.lineTo(4.4,5); mm.lineTo(-4.4,5); mm.closePath(); mm.fill();
        mm.restore();
      }

      /* ================= Input =================
         Mouse look works like other FPS games (Krunker / COD / Forward Assault):
         POINTER LOCK is the only mouse-look path. While locked, raw movementX /
         movementY deltas turn the gun directly — move right = look right, mouse up =
         look up — with no smoothing, no acceleration curve and no drift: a still
         mouse means a still camera. While NOT locked the mouse does not move the
         camera at all (no absolute-position or unlocked-movementX fallback); the
         player clicks the game view to capture the mouse, Esc releases it, and the
         next click re-locks. */
      var canvas=renderer.domElement;
      /* WebGL context loss — GPU/driver drops the context (tab sleep, driver reset).
         Offer an explicit recovery rather than a frozen black screen. */
      var ctxLostEl=null;
      canvas.addEventListener('webglcontextlost', function(e){ e.preventDefault();
        if(!ctxLostEl){ ctxLostEl=document.createElement('div');
          ctxLostEl.style.cssText='position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:rgba(5,7,9,.94);flex-direction:column;gap:16px;text-align:center;padding:20px';
          ctxLostEl.innerHTML='<div style="color:#fff;font:900 24px Arial;letter-spacing:3px">GRAPHICS CONTEXT LOST</div><div style="color:#aab;max-width:440px;font:13px Arial">The GPU dropped the 3D context — usually a driver hiccup or the tab going to sleep. Reload to rebuild it cleanly.</div><button id="ctxReload" style="padding:12px 30px;background:#ff8f12;border:0;color:#161005;font:800 14px Arial;letter-spacing:1.5px;cursor:pointer">RELOAD GAME</button>';
          document.body.appendChild(ctxLostEl);
          var rb=ctxLostEl.querySelector('#ctxReload'); if(rb) rb.addEventListener('click',function(){ location.reload(); }); }
        ctxLostEl.style.display='flex';
      });
      canvas.addEventListener('webglcontextrestored', function(){ setTimeout(function(){ location.reload(); },350); });
      var locked=false;
      var mouseSeen=false;       // a real mouse has moved / clicked at least once
      var lockPending=false;     // a requestPointerLock call is in flight
      var lockCooldownUntil=0;   // browsers refuse re-lock for ~1.25s after an exit or error
      var lockRetries=0;         // bounded automatic retries per lock episode
      var lockRetryTimer=null;
      function finePointer(){ try{ return !!(window.matchMedia && window.matchMedia('(pointer: fine)').matches); }catch(e){ return false; } }
      // A touchscreen laptop still has a mouse — only a device with no fine pointer
      // (and no mouse ever seen) is treated as touch-only, so mouse aim stays live.
      function touchOnly(){ return isTouch && !finePointer() && !mouseSeen; }
      function lockWanted(){ return G.state==='playing' && !G.paused; }
      function onLockFail(){
        lockPending=false;
        lockCooldownUntil=performance.now()+1300;
        scheduleLockRetry();
      }
      function scheduleLockRetry(){
        if(lockRetryTimer || lockRetries>=3) return;
        lockRetryTimer=setTimeout(function(){
          lockRetryTimer=null;
          if(!locked && lockWanted() && !touchOnly()){ lockRetries++; tryLock(); }
        },1350);
      }
      function tryLock(){
        if(touchOnly() || locked || lockPending) return;
        if(document.pointerLockElement===canvas){ locked=true; return; }
        if(!canvas.requestPointerLock) return;
        if(performance.now()<lockCooldownUntil){ scheduleLockRetry(); return; }
        lockPending=true;
        var settled=false;
        function done(ok){ if(settled) return; settled=true; lockPending=false; if(!ok) onLockFail(); }
        function arm(){ setTimeout(function(){ if(!settled){ settled=true; lockPending=false; } },900); }
        function plain(){
          try{
            var r=canvas.requestPointerLock();
            if(r && typeof r.then==='function'){ r.then(function(){ done(true); }, function(){ done(false); }); arm(); }
            else done(true);
          }catch(e){ done(false); }
        }
        try{
          // Prefer raw, unadjusted movement (no OS pointer acceleration) like other shooters.
          var ret=canvas.requestPointerLock({unadjustedMovement:true});
          if(ret && typeof ret.then==='function'){ ret.then(function(){ done(true); }, function(){ plain(); }); arm(); }
          else done(true); // call accepted synchronously (lock state arrives via pointerlockchange)
        }catch(err){ plain(); } // options-object form unsupported here — fall back to the plain call
      }
      document.addEventListener('pointerlockchange', function(){
        locked = document.pointerLockElement===canvas;
        if(locked){ lockRetries=0; lockPending=false; if(lockRetryTimer){ clearTimeout(lockRetryTimer); lockRetryTimer=null; } }
        // An Esc exit is intentional: stay unlocked (the hint shows) until the next click.
      });
      document.addEventListener('pointerlockerror', function(){ onLockFail(); });
      document.addEventListener('mousemove', function(e){
        var mx=e.movementX||0, my=e.movementY||0;
        if(mx||my) mouseSeen=true;
        if(G.state!=='playing' || G.paused) return;
        if(!locked) return; // not captured: the mouse must not move the camera at all
        // Use the browser's coalesced raw events when it exposes them (high-rate mice).
        if(typeof e.getCoalescedEvents==='function'){
          var evs=e.getCoalescedEvents();
          if(evs && evs.length>1){ mx=0; my=0; for(var ci=0;ci<evs.length;ci++){ mx+=evs[ci].movementX||0; my+=evs[ci].movementY||0; } }
        }
        if(!mx && !my) return; // mouse still = camera still
        // Clamp one-frame spikes (lock engaging, browser hiccup) so the view never snaps.
        var MAXD=160;
        mx=Math.max(-MAXD,Math.min(MAXD,mx)); my=Math.max(-MAXD,Math.min(MAXD,my));
        var sens=(G.ads?0.0019*(curW().adsFov/90):0.0019)*(G.sens||1); // ADS sens tracks the zoom level — a scope turns fewer degrees per pixel than an AR
        player.yaw   -= mx*sens;
        player.pitch -= my*sens*(G.invY?-1:1);
        player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
        manualLookUntil=performance.now()+90; // manual input outranks aim assist for a beat
      });
      canvas.addEventListener('mousedown', function(e){
        mouseSeen=true; lockRetries=0;
        if(G.state!=='playing' || G.paused) return;
        if(!locked) tryLock(); // capture the mouse — and fall through so this same click still fires
        if(e.button===0){ G.firing=true; playerShoot(performance.now()); }
      });
      document.addEventListener('mouseup', function(e){ if(e.button===0){ G.firing=false; G.shotLatch=false; } if(e.button===2) G.ads=false; });
      document.addEventListener('mousedown', function(e){ if(e.button===1 && G.state==='playing'){ e.preventDefault(); pingMark(); } });
      document.addEventListener('mousedown', function(e){
        if(e.button===0){ mouseSeen=true; lockRetries=0; }
        if(e.button===2 && G.state==='playing'){ if(!G.ads) sAds(); G.ads=true; }
        // Clicking anywhere in the game view (not just the canvas) re-captures the mouse.
        if(e.button===0 && G.state==='playing' && !G.paused && !locked && e.target!==canvas) tryLock();
      });
      document.addEventListener('contextmenu', function(e){ e.preventDefault(); });
      document.addEventListener('keydown', function(e){
        keys[e.code]=true;
        if(e.code==='KeyM'){ MUTED=!MUTED; var mb=document.getElementById('muteBtn'); if(mb) mb.textContent='SOUND: '+(MUTED?'OFF':'ON'); if(!MUTED) audio(); return; }
        if(e.code==='KeyP' && (G.state==='playing')){ togglePause(); e.preventDefault(); return; }
        if(e.code==='KeyL' && G.state==='playing' && G.prematch>0){ togglePm(); e.preventDefault(); return; }
        if(G.state==='playing' && !G.paused){
          if(e.code==='KeyR') startReload();
          if(G.buyOpen){ var bn={'Digit1':0,'Digit2':1,'Digit3':2,'Digit4':3,'Digit5':4}[e.code]; if(bn!==undefined) buyItem(bn); if(e.code==='Escape'||e.code==='KeyF') closeBuyMenu(); e.preventDefault(); return; }
          if(e.code==='Digit1') switchWeapon('m4'); if(e.code==='Digit2') switchWeapon('smg');
          if(e.code==='Digit3') switchWeapon('sniper'); if(e.code==='Digit4') switchWeapon('shotgun');
          if(e.code==='KeyG' && !e.repeat) startCook(); if(e.code==='KeyX') callAirstrike();
          if(e.code==='KeyB' && !e.repeat){ if((G.stuns||0)>0) throwStun(); else throwSmoke(); }
          if(e.code==='KeyZ' && !e.repeat) pingMark();
          if(e.code==='KeyH'){ if(G.mode==='royale') applyPlate(); else useMedkit(); }
          if(e.code==='KeyF'){ if(nearStation) openBuyMenu(); else if(nearWeap) takeWeapPickup(); else if(!G.ads && G.reloading<=0 && G.inspT<=0) G.inspT=2.6; }
          if(e.code==='KeyT' && !e.repeat){ G.tps=!G.tps; setTpsBtn(); saveProgress(); centerMessage(G.tps?'THIRD PERSON':'FIRST PERSON',900); }
          if(e.code==='KeyN' && !e.repeat && G.tps){ G.tpsSh=-(G.tpsSh||1); centerMessage('SHOULDER: '+(G.tpsSh>0?'RIGHT':'LEFT'),800); }
          if(e.code==='KeyV') meleeAttack();
          if((e.code==='ShiftLeft'||e.code==='ShiftRight') && !e.repeat){ var tn=performance.now(); if(tn-(G.lastShift||0)<320) G.tacT=2.6; G.lastShift=tn; }
          if(e.code==='KeyC' || e.code==='ControlLeft') startCrouch();
          if(e.code==='Space'){ jump(); e.preventDefault(); }
          if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code)>=0) e.preventDefault();
        }
      });
      document.addEventListener('keyup', function(e){ keys[e.code]=false; if(e.code==='KeyG') releaseCook(); if(e.code==='KeyC'||e.code==='ControlLeft') G.crouch=false; });
      function startCrouch(){
        if(G.crouch) return; G.crouch=true;
        // sprint + crouch = slide: burst of speed in the facing direction.
        // sprintRef.sprint already includes touch sprint, so the slide works on phones too.
        if(((keys['ShiftLeft']||keys['ShiftRight'])||sprintRef.sprint) && player.y<=0.01 && G.slideT<=0){
          var s=Math.sin(player.yaw), c=Math.cos(player.yaw);
          var fwdIn=(keys['KeyW']?1:0)-(keys['KeyS']?1:0);
          if(fwdIn===0 && stick.active) fwdIn=stick.dy<-0.3?1:(stick.dy>0.3?-1:0);
          G.slideVx=(-s*fwdIn)*11; G.slideVz=(-c*fwdIn)*11; if(fwdIn===0){ G.slideVx=-s*11; G.slideVz=-c*11; }
          G.slideT=0.55; sSlide(); try{ puffSmoke(new THREE.Vector3(player.pos.x,0.2,player.pos.z),4,0xcbbfa8); }catch(e){}
        }
      }
      function togglePause(){
        if(G.state!=='playing') return;
        G.paused=!G.paused; G.firing=false;
        var po=document.getElementById('pauseOverlay');
        if(po) po.style.display=G.paused?'flex':'none';
        var ps=document.getElementById('pauseSub');
        if(ps && G.paused) ps.textContent=(MODECFG[G.mode]?MODECFG[G.mode].label:G.mode.toUpperCase())+' · '+(MAPCFG[G.map]?MAPCFG[G.map].label:'')+' · '+G.kills+' eliminations · '+Math.ceil(player.hp)+' HP · clock stopped at '+fmtTime(G.time)+'.';
        if(G.paused){ if(document.exitPointerLock) document.exitPointerLock(); }
        else tryLock();
      }
      document.addEventListener('wheel', function(e){ if(G.state!=='playing') return; switchWeapon(nextUnlockedWeapon(e.deltaY>0?1:-1)); }, {passive:true});
      function nextUnlockedWeapon(dir){ if(G.mode==='royale'&&G.arsenal&&G.arsenal.length>1){ var ai=G.arsenal.indexOf(G.weapon); return G.arsenal[(ai+dir+G.arsenal.length)%G.arsenal.length]; } var i=WORDER.indexOf(G.weapon); for(var n=0;n<WORDER.length;n++){ i=(i+dir+WORDER.length)%WORDER.length; if(curLevel()>=(WEAP_LVL[WORDER[i]]||1)) return WORDER[i]; } return G.weapon; }
      function insideCollider(x,z,r){ if(x-r<BND.x0||x+r>BND.x1||z-r<BND.z0||z+r>BND.z1) return true; for(var i=0;i<colliders.length;i++){ var c=colliders[i]; if(Math.abs(x-c.x)<c.hw+r && Math.abs(z-c.z)<c.hd+r) return true; } return false; }
      var _mO=new THREE.Vector3(), _mD=new THREE.Vector3();
      // vault over waist-high cover (sandbags, barriers, low walls) instead of bumping into it
      function tryMantle(){
        if(G.mantleT>0 || player.y>0.05) return false;
        var fx=-Math.sin(player.yaw), fz=-Math.cos(player.yaw); _mD.set(fx,0,fz);
        _mO.set(player.pos.x,0.55,player.pos.z); _ray.set(_mO,_mD); _ray.far=1.7; var lo=_ray.intersectObjects(obstacles,false); if(!lo.length) return false;
        _mO.y=1.55; _ray.set(_mO,_mD); _ray.far=1.8; if(_ray.intersectObjects(obstacles,false).length) return false;
        for(var d=lo[0].distance+0.3; d<lo[0].distance+3; d+=0.2){ var x=player.pos.x+fx*d, z=player.pos.z+fz*d;
          var mfy=-1;
          if(!insideCollider(x,z,player.radius+0.05)) mfy=0;                     // open ground — vault over
          else { var fy=floorAt(x,z,1.45); if(fy>0.15&&fy<=1.3) mfy=fy; }       // low obstacle top — climb onto it
          if(mfy>=0){ G.mantleT=0.5; G.mantleFrom={x:player.pos.x,z:player.pos.z}; G.mantleTo={x:x,z:z}; G.mantleToY=mfy; G.slideT=0; G.crouch=false; sStep(true); return true; } }
        return false;
      }
      function jump(){
        if(G.state!=='playing' || G.mantleT>0) return;
        if(G.slideT>0 && player.y<=0.001){ G.airVx=G.slideVx*0.95; G.airVz=G.slideVz*0.95; G.slideT=0; G.crouch=false; } // slide cancel keeps momentum
        else if(tryMantle()) return;
        if(player.y<=floorAt(player.pos.x,player.pos.z,player.y)+0.02 && G.state==='playing' && !G.downed){ player.vy=6.0; audio(); sJump(); } }

      // Touch: joystick + look-drag + buttons
      var stick={active:false,id:null,dx:0,dy:0};
      var lookTouch={id:null,lx:0,ly:0};
      var stickBase=el('stickBase'), stickKnob=el('stickKnob'); var stickCX=80, stickCY=window.innerHeight-145; function cacheStick(){ var r=stickBase.getBoundingClientRect(); stickCX=r.left+r.width/2; stickCY=r.top+r.height/2; } setTimeout(cacheStick,400); window.addEventListener('resize', cacheStick);
      function setKnob(dx,dy){ stickKnob.style.transform='translate(calc(-50% + '+dx+'px), calc(-50% + '+dy+'px))'; }
      canvas.addEventListener('touchstart', function(e){
        if(G.state!=='playing' || G.paused) return;
        for(var i=0;i<e.changedTouches.length;i++){
          var t=e.changedTouches[i];
          var r=stickBase.getBoundingClientRect();
          var inHome=t.clientX>r.left-30 && t.clientX<r.right+30 && t.clientY>r.top-30 && t.clientY<r.bottom+30;
          // Floating joystick (COD Mobile style): any touch on the left half of the
          // screen becomes the stick, and the base floats to where the thumb landed —
          // no hunting for one small fixed circle while enemies are shooting.
          var leftZone=t.clientX<window.innerWidth*0.46 && t.clientY>104;
          if(!stick.active && (inHome || leftZone)){
            stick.active=true; stick.id=t.identifier;
            stickBase.style.left=t.clientX+'px'; stickBase.style.top=t.clientY+'px';
            stickBase.style.right='auto'; stickBase.style.bottom='auto'; stickBase.style.transform='translate(-50%,-50%)';
            stickCX=t.clientX; stickCY=t.clientY; setKnob(0,0);
          } else if(lookTouch.id===null){
            lookTouch.id=t.identifier; lookTouch.lx=t.clientX; lookTouch.ly=t.clientY;
          }
        }
        e.preventDefault();
      }, {passive:false});
      canvas.addEventListener('touchmove', function(e){
        for(var i=0;i<e.changedTouches.length;i++){
          var t=e.changedTouches[i];
          if(stick.active && t.identifier===stick.id){
            var cx=stickCX, cy=stickCY;
            var dx=t.clientX-cx, dy=t.clientY-cy, len=Math.hypot(dx,dy), max=42;
            if(len>max){ dx*=max/len; dy*=max/len; }
            stick.dx=dx/max; stick.dy=dy/max; setKnob(dx,dy);
          } else if(t.identifier===lookTouch.id){
            var tSens=0.0052*(G.ads?curW().adsFov/90:1)*(G.sens||1); // the Settings sensitivity slider drives touch drag-aim too — scaled by zoom like mouse sens
            player.yaw   -= (t.clientX-lookTouch.lx)*tSens;
            player.pitch -= (t.clientY-lookTouch.ly)*tSens*(G.invY?-1:1);
            player.pitch = Math.max(-1.35, Math.min(1.35, player.pitch));
            manualLookUntil=performance.now()+90; // drag-aim outranks aim assist, same as the mouse
            lookTouch.lx=t.clientX; lookTouch.ly=t.clientY;
          }
        }
        e.preventDefault();
      }, {passive:false});
      function touchEnd(e){
        for(var i=0;i<e.changedTouches.length;i++){
          var t=e.changedTouches[i];
          if(t.identifier===stick.id){ stick.active=false; stick.id=null; stick.dx=0; stick.dy=0; setKnob(0,0);
            stickBase.style.left=''; stickBase.style.top=''; stickBase.style.right=''; stickBase.style.bottom=''; stickBase.style.transform=''; cacheStick(); }
          if(t.identifier===lookTouch.id) lookTouch.id=null;
        }
      }
      canvas.addEventListener('touchend', touchEnd);
      canvas.addEventListener('touchcancel', touchEnd);
      function bindHold(id, down, up){
        var b=el(id);
        b.addEventListener('touchstart', function(e){ e.preventDefault(); e.stopPropagation(); down(); }, {passive:false});
        b.addEventListener('touchend',   function(e){ e.preventDefault(); e.stopPropagation(); if(up) up(); }, {passive:false});
        b.addEventListener('mousedown',  function(e){ e.preventDefault(); down(); });
        b.addEventListener('mouseup',    function(e){ e.preventDefault(); if(up) up(); });
        b.addEventListener('click',      function(e){ e.preventDefault(); down(); if(up) up(); });
      }
      bindHold('fireBtn', function(){ if(G.state==='playing'){ G.firing=true; playerShoot(performance.now()); } }, function(){ G.firing=false; G.shotLatch=false; });
      bindHold('jumpBtn', function(){ jump(); });
      bindHold('reloadBtn', function(){ if(G.state==='playing') startReload(); });
      // ADS on touch is tap-to-toggle (COD Mobile style): holding ADS with one thumb
      // while firing with the other is a claw grip most players don't have. Mouse keeps hold-to-ADS.
      var adsBtnEl=el('adsBtn');
      if(adsBtnEl){
        adsBtnEl.addEventListener('touchstart', function(e){ e.preventDefault(); e.stopPropagation(); G.ads=!G.ads; adsBtnEl.classList.toggle('on', G.ads); }, {passive:false});
        adsBtnEl.addEventListener('mousedown', function(e){ e.preventDefault(); G.ads=true; adsBtnEl.classList.add('on'); });
        adsBtnEl.addEventListener('mouseup', function(e){ e.preventDefault(); G.ads=false; adsBtnEl.classList.remove('on'); });
      }
      // On-screen pause: phones have no P / Esc key. Debounced because a tap can
      // arrive as both touchstart and a synthesized click, which would pause+resume instantly.
      var pauseBtnEl=el('pauseBtn');
      if(pauseBtnEl){ var pauseLockT=0; var pauseFire=function(e){ if(e){ e.preventDefault(); e.stopPropagation(); } var nowT=performance.now(); if(nowT-pauseLockT<400) return; pauseLockT=nowT; togglePause(); };
        pauseBtnEl.addEventListener('touchstart', pauseFire, {passive:false});
        pauseBtnEl.addEventListener('click', pauseFire); }
      bindHold('grenBtn', function(){ throwGrenade(); });
      if(el('stunBox')) bindHold('stunBox', function(){ if((G.stuns||0)>0) throwStun(); else throwSmoke(); }); // tap the stun plate — no B key on phones
      if(el('medBtn')) bindHold('medBtn', function(){ if(G.mode==='royale') applyPlate(); else useMedkit(); }); // tap MED — no H key on phones
      if(el('crouchBtn')) bindHold('crouchBtn', function(){ startCrouch(); }, function(){ G.crouch=false; });
      bindHold('weapBtn', function(){ switchWeapon(nextUnlockedWeapon(1)); });
      bindHold('streakBtnTouch', function(){ callAirstrike(); });
      if(el('uavBtn')) el('uavBtn').addEventListener('click', function(){ feedMsg(G.uavT>0?'UAV active — '+Math.ceil(G.uavT)+'s left':'UAV unlocks at a 3 kill streak'); });
      if(el('airBtn')) el('airBtn').addEventListener('click', callAirstrike);
      var lookHold={l:false,r:false};
      bindHold('lookL', function(){ lookHold.l=true; }, function(){ lookHold.l=false; });
      bindHold('lookR', function(){ lookHold.r=true; }, function(){ lookHold.r=false; });
      // touch: tap the interact prompt itself — there is no F key on phones
      var ipEl2=el('interactPrompt');
      if(ipEl2) ipEl2.addEventListener('pointerdown', function(e){ if(G.state!=='playing'||G.paused) return; e.preventDefault(); if(G.revTgt) G._revHold=true; else if(nearStation) openBuyMenu(); else if(nearWeap) takeWeapPickup(); else if(!G.ads&&G.reloading<=0&&G.inspT<=0) G.inspT=2.6; });
      // touch: tap the deploy timer to reopen the pre-match class panel
      var pmtEl=el('pmTimer');
      if(pmtEl){ if(isTouch){ var pms=pmtEl.querySelector('span'); if(pms) pms.textContent=' · TAP — LOADOUT'; }
        pmtEl.addEventListener('pointerdown', function(e){ if(G.prematch>0){ e.preventDefault(); showPm(); } }); }
      var bb2=el('boardBtn'); if(bb2&&isTouch) bb2.textContent='SCORE';


      /* ================= Maps ================= */
      var MAPCFG={
        yard:{id:'yard',name:'Training Yard',desc:'Military range — killhouses, cover lanes, shooting berms',env:'base',time:'day',weather:'clear',size:[59,59],players:'4-12',modes:['tdm','duel','royale'],sky:0x8ec9ee,skyTop:0x2f7fd0,skyBot:0xeef4e6,fog:0xcfe4f2,fogFar:135,sun:0xfff2d0,sunI:2.25,hemi:1.12,exp:1.12,label:'TRAINING YARD',groundCol:0xffffff,cloud:0.55,skyTex:'kloppenheim',amb:'wind'},
        docks:{id:'docks',name:'Blackwater Docks',desc:'Industrial seaport — warehouses, cargo cranes, open quay',env:'seaport',time:'day',weather:'breeze',size:[59,59],players:'6-16',modes:['tdm','duel','royale'],sky:0x8fc6e8,skyTop:0x2e6fc2,skyBot:0xdff0f4,fog:0xc4ddeE,fogFar:125,sun:0xfff4dc,sunI:2.1,hemi:1.1,exp:1.08,label:'DOCKS',groundCol:0xcfe0e6,cloud:0.6,bounds:[-29.6,-29.4,29.6,29.4],spawn:[-12,16],skyTex:'urban_street_01',amb:'harbor'},
        dust:{id:'dust',name:'Operation Dustfall',desc:'Desert village — market street of shops + cafe, adobe compounds, rubble breach',env:'desert',time:'afternoon',weather:'dry',size:[63,57],players:'8-16',modes:['tdm','duel','royale'],sky:0xa8d4f0,skyTop:0x3a86d8,skyBot:0xf2e2bc,fog:0xdce8ee,fogFar:125,sun:0xffe9b8,sunI:2.3,hemi:1.12,exp:1.14,label:'DUST DEPOT',groundCol:0xf0d49a,cloud:0.35,bounds:[-30,-28,33,29],spawn:[3.4,22.4],face:0.16,skyTex:'kloppenheim',amb:'desert'},
        shipment:{id:'shipment',name:'Iron Shipment',desc:'Cargo ship at sea — deck container lanes, superstructure, open ocean',env:'ship',time:'evening',weather:'light rain',size:[50,37],players:'4-12',modes:['tdm','duel','royale'],sky:0x9fb8d8,skyTop:0x3a6ab2,skyBot:0xdfe4e2,fog:0xc8d4e2,fogFar:120,sun:0xffe2b8,sunI:1.9,hemi:1.05,exp:1.06,label:'SHIPMENT',groundCol:0xd8d4c6,cloud:0.7,bounds:[-25,-18.5,25,18.5],spawn:[0,15],skyTex:'kloppenheim_06',amb:'sea',rain:0.4},
        frost:{id:'frost',name:'Frozen Outpost',desc:'Arctic research outpost — cabins, radar mast, frozen pond, ridge drop-offs',env:'arctic',time:'morning',weather:'snowfall',size:[46,54],players:'6-16',modes:['tdm','duel','royale'],sky:0xbfe0f4,skyTop:0x4a90d8,skyBot:0xffffff,fog:0xe2eef8,fogFar:110,sun:0xf2f8ff,sunI:2.0,hemi:1.2,exp:1.1,label:'FROST RIDGE',groundCol:0xffffff,cloud:0.6,bounds:[-23,-27,23,27],spawn:[0,20],skyTex:'kloppenheim_06',amb:'blizzard'},
        nuke:{id:'nuke',name:'Test Site N-5',desc:'1950s desert test town — suburb block of two-story houses, diner, back alleys, school bus',env:'testtown',time:'noon',weather:'clear',size:[66,58],players:'6-14',modes:['tdm','duel','royale'],sky:0xaed6f2,skyTop:0x3f8ad8,skyBot:0xf2e4c0,fog:0xe2d8bc,fogFar:140,sun:0xfff0c8,sunI:2.4,hemi:1.15,exp:1.15,label:'TEST SITE',groundCol:0xdcc398,cloud:0.3,bounds:[-33,-29,33,29],spawn:[0,24],skyTex:'kloppenheim',amb:'desert'},
        rust:{id:'rust',name:'The Refinery',desc:'Desert oil refinery — climbable derrick tower, pipe runs, tank farm',env:'industrial',time:'afternoon',weather:'dry heat',size:[50,48],players:'6-14',modes:['tdm','duel','royale'],sky:0xb8c8d4,skyTop:0x5a7a9a,skyBot:0xe8d8b8,fog:0xd8cba8,fogFar:110,sun:0xffe8b0,sunI:2.2,hemi:1.05,exp:1.08,label:'REFINERY',groundCol:0xb8a888,cloud:0.45,bounds:[-25,-24,25,24],spawn:[0,20],skyTex:'kloppenheim_06',amb:'desert'},
        raid:{id:'raid',name:'Hillside Villa',desc:'Mediterranean estate — courtyard pool, circular drive, roof terrace',env:'villa',time:'afternoon',weather:'clear',size:[54,50],players:'6-14',modes:['tdm','duel','royale'],sky:0x9cccec,skyTop:0x3a82c8,skyBot:0xe8f2e0,fog:0xc8dcf0,fogFar:130,sun:0xfff4d8,sunI:2.2,hemi:1.15,exp:1.12,label:'HILLSIDE VILLA',groundCol:0x8aa868,cloud:0.5,bounds:[-27,-25,27,25],spawn:[0,20],skyTex:'kloppenheim',amb:'wind'},
        dome:{id:'dome',name:'Radar Dome',desc:'Hilltop radar station — geodesic dome, elevated platform, bunkers',env:'facility',time:'day',weather:'windy',size:[48,48],players:'6-14',modes:['tdm','duel','royale'],sky:0xa0c4e2,skyTop:0x4678b8,skyBot:0xe8ecec,fog:0xd0d8e0,fogFar:120,sun:0xfff0d0,sunI:2.1,hemi:1.1,exp:1.1,label:'RADAR DOME',groundCol:0xb0a890,cloud:0.5,bounds:[-24,-24,24,24],spawn:[0,20],skyTex:'urban_alley_01',amb:'wind'},
        valley:{id:'valley',name:'The Valley',desc:'Farmland battlefield — village block, crop fields, barn loft, hilltop radar site',env:'farmland',time:'afternoon',weather:'clear',size:[130,130],players:'8-16',modes:['royale','tdm','duel'],sky:0xa2d0f0,skyTop:0x3a86cc,skyBot:0xeef0d8,fog:0xd4e2d0,fogFar:190,sun:0xfff2d0,sunI:2.2,hemi:1.15,exp:1.12,label:'THE VALLEY',groundCol:0x8aa860,cloud:0.5,bounds:[-64,-64,64,64],spawn:[0,55],skyTex:'kloppenheim',amb:'wind',sight:58,zoneR:62},
        region:{id:'region',name:'Region Zero',desc:'Battle royale region — seven named locations over 240m of terrain: Depot, Village, Radar Hill, Lumber Mill, Airfield, Quarry, Checkpoint',env:'region',time:'afternoon',weather:'clear',size:[240,240],players:'8-16',modes:['royale','tdm','dom'],sky:0x9eccee,skyTop:0x3a86cc,skyBot:0xe8eeda,fog:0xcfe0d2,fogFar:215,sun:0xfff2d0,sunI:2.15,hemi:1.14,exp:1.1,label:'REGION ZERO',groundCol:0x8aa860,cloud:0.55,bounds:[-120,-120,120,120],spawn:[0,110],skyTex:'kloppenheim',amb:'wind',sight:64,zoneR:108}
      };
      function playerSpawnPos(){
        var s=(MAPCFG[pickMap]&&MAPCFG[pickMap].spawn)||[0,24]; if(G.mp&&NET.team===1) s=[s[0],-s[1]];
        if(teamMode()||G.mp){ var sp=pickSpawn(0, s[1]<0?'minus':'plus'); if(sp) return [sp.x+(Math.random()*3-1.5),sp.z+(Math.random()*3-1.5)]; }
        return s;
      }
      function playerRespawnPos(){ // scored pick — farthest point every time was still a camp-able constant
        var half=teamMode()?((G.mp&&NET.team===1)?'minus':'plus'):(G.mp?(NET.team===1?'minus':'plus'):null);
        var sp=pickSpawn(0,half);
        return sp?[sp.x+(Math.random()*3-1.5),sp.z+(Math.random()*3-1.5)]:playerSpawnPos(); }
      /* Map validation — spec §14: run after applyMap against live colliders/spawns/waypoints.
         Returns a list of problems; empty = map is playable. */
      function validateMap(key){
        var errs=[], c=MAPCFG[key], ex=mapExtras[key];
        if(!c){ return ['no MAPCFG entry']; }
        var bb=c.bounds||[-29.4,-29.4,29.4,29.4];
        var sp=c.spawn||[0,24];
        if(sp[0]<bb[0]+0.6||sp[0]>bb[2]-0.6||sp[1]<bb[1]+0.6||sp[1]>bb[3]-0.6) errs.push('player spawn outside bounds');
        for(var i=0;i<colliders.length;i++){ var cl=colliders[i];
          if(isNaN(cl.x)||isNaN(cl.z)||isNaN(cl.hw)||isNaN(cl.hd)){ errs.push('NaN collider #'+i); continue; }
          if(cl.x<bb[0]-14||cl.x>bb[2]+14||cl.z<bb[1]-14||cl.z>bb[3]+14) errs.push('collider far outside playfield @'+cl.x.toFixed(0)+','+cl.z.toFixed(0));
          if(Math.abs(sp[0]-cl.x)<cl.hw+0.45&&Math.abs(sp[1]-cl.z)<cl.hd+0.45) errs.push('spawn inside collider @'+cl.x.toFixed(1)+','+cl.z.toFixed(1)); }
        for(var j=0;j<spawnPoints.length;j++){ var s2=spawnPoints[j];
          if(s2.x<bb[0]||s2.x>bb[2]||s2.z<bb[1]||s2.z>bb[3]) errs.push('bot spawn '+j+' outside bounds'); }
        var wps=ex&&ex.wps;
        if(wps){ if(wps.length<8) errs.push('thin waypoint coverage: '+wps.length);
          for(var w2=0;w2<wps.length;w2++){ var wp=wps[w2]; if(wp.x<bb[0]||wp.x>bb[2]||wp.z<bb[1]||wp.z>bb[3]) errs.push('waypoint '+w2+' outside bounds'); } }
        else if(key!=='yard') errs.push('no waypoints generated');
        // floating / buried obstacles — ground-level props should sit near y=0
        if(ex) for(var o2=0;o2<ex.obstacles.length;o2++){ var ob2=ex.obstacles[o2];
          if(ob2.position&&ob2.position.y<-3&&!ob2.isPoints) errs.push('obstacle below ground @'+ob2.position.x.toFixed(0)+','+ob2.position.z.toFixed(0)); }
        return errs;
      }
      function applyMap(key){
        var c=MAPCFG[key]||MAPCFG.yard; G.map=key;
        lazyActivate(key); // touch: release this map's queued prop loads — every other map's stays parked
        scene.background=new THREE.Color(c.sky); scene.fog.color.setHex(c.fog); scene.fog.far=c.fogFar*0.86; scene.fog.near=Math.max(18,c.fogFar*0.24); // haze sits closer — atmospheric depth
        setSky(c.skyTop, c.sky, c.skyBot);
        if(skyDome) skyDome.material.uniforms.sunCol.value.setHex(c.sun);
        sun.color.setHex(c.sun); sun.intensity=c.sunI*1.14; hemi.intensity=c.hemi*0.78; renderer.toneMappingExposure=c.exp; // harder key light, thinner fill — real shadow depth
        if(!ground.userData.baseMap) ground.userData.baseMap=ground.material.map;
        var gt=mapGroundTex(key); ground.material.map=gt||ground.userData.baseMap; ground.material.color.setHex(gt?0xffffff:c.groundCol); ground.material.needsUpdate=true;
        var gt2=GTEX[key]; if(gt2){ var bb2=c.bounds||[-29.4,-29.4,29.4,29.4]; var rep=Math.max(6,(bb2[2]-bb2[0])/7); pbrInto(ground.material,gt2,rep,rep); ground.material.color.setHex(0xffffff); }
        cloudMat.opacity=c.cloud;
        var bb=c.bounds||[-29.4,-29.4,29.4,29.4]; BND.x0=bb[0];BND.z0=bb[1];BND.x1=bb[2];BND.z1=bb[3];
        var scx=Math.max(1,(bb[2]-bb[0])/59), scz=Math.max(1,(bb[3]-bb[1])/59); // big maps spread the drop across the whole field
        for(var spi=0;spi<spawnBase.length;spi++){ spawnPoints[spi].set(Math.max(BND.x0+1,Math.min(BND.x1-1,spawnBase[spi].x*scx)),0,Math.max(BND.z0+1,Math.min(BND.z1-1,spawnBase[spi].z*scz))); }
        SIGHT=c.sight||34;
        arenaWalls.forEach(function(wm){ wm.visible=(key==='yard'); }); // every other map builds its own themed boundary
        sheenG.visible=(key!=='frost'&&key!=='nuke'&&key!=='raid'&&key!=='valley'&&key!=='region'); skylineG.visible=(key==='yard'); ground.visible=(key!=='shipment'); // shipment has its own deck over open sea
        setMapExtras(mapExtras[key]?key:null); restoreProps(); if(snowPts) snowPts.visible=key==='frost'; if(rainPts){ rainPts.visible=!!c.rain; rainPts.material.opacity=Math.min(0.75,(c.rain||0)*1.6); }
        setAmbience(c.amb||null); ambExtras(key); warDress(key,c);
        envFor(c.skyTex||'kloppenheim');
        var mc=MODECFG[G.mode]||MODECFG.tdm;
        var mt=document.getElementById('modeTag'); if(mt) mt.textContent=mc.tag+' · '+c.label;
      }

      /* ================= Game flow ================= */
      function resetGame(){
        G.matchId=(G.matchId||0)+1; spawnQ.length=0; spawnLastUse.length=0; // epoch bump — stale respawn timers queued by the previous match die with it
        for(var i=0;i<bots.length;i++) removeBotMesh(bots[i]); clearTags(); clearCTF(); clearPractice(); clearMissionProps();
        bots.length=0;
        for(var _rid in NET.remotes){ var _rb=NET.remotes[_rid]; delete NET.remotes[_rid]; if(_rb&&_rb._pinfo) spawnNetBot(_rb._pinfo); } // remote humans survive a mid-match restart — respawn their rigs fresh
        if(G.mp&&NET.open){ for(var _mbi in NET.myBots) NET.send({t:'bdel',id:_mbi}); } // restart retires the old fill set — the relay drops it for everyone
        NET.myBots={}; NET.botIdQ={0:[],1:[]}; NET.pendingFill=[0,0]; NET.killsBy={};
        var _psp=playerSpawnPos(); player.pos.set(_psp[0],0,_psp[1]); player.yaw=(MAPCFG[pickMap]&&MAPCFG[pickMap].face)||0; player.pitch=0; player.hp=maxHp(); player.y=0; player.vy=0; G.mvVx=G.mvVz=0;
        G.time=(pickMode==='ops'?600:180); G.score=0; G.kills=0; G.wave=0; G.shots=0; G.hits=0;
        G.mode=pickMode; G.diff=pickDiff; G.hardcore=pickHC; G.weapon='m4'; G.wAmmo={}; MAG=30; buildGun('m4'); G.ammo=curMag(); G.reserve=(pickMode==='practice'?9999:Math.round(WEAPONS.m4.reserve*(LO.perk==='scav'?1.5:1)*(LO.nade==='frag3'?0.75:1))); G.reloading=0; G.nades=(LO.nade==='frag3'?3:(LO.nade==='mix'||LO.nade==='smk')?1:2); G.stuns=(LO.nade==='mix'?2:0); G.smokes=(LO.nade==='smk'?2:0); G.uavT=0; G.airReady=false; G.uavUsed=false; G.heliT=0; G.heliUsed=false; G.empT=0; G.empUsed=false; G.pingPt=null; G.pingCd=0; G.slowmoT=0; G._pendEnd=null; smokeClouds.length=0; G.teamKills=0; G.enemyKills=0; G.respawnT=0; G.shotLatch=false; G.combo=0; G.comboT=0; G.flashT=0; G.promotedLv=lvlOf(CAREER.xp);
        G.spect=false; G.spectBot=null; spectTag(false); G.downed=false; G.bleedT=0; G.revT=0; G._revHold=false; bleedHud(false); G.msnGrade=null; G.tgtHits=0; G.ops=(pickMode==='ops'?(pickOps||'holdline'):null); G.mp=!!(NET.wantMp&&NET.open);
        player.armor=0; player.plates=0; player.kits=0; G.medT=0; G.cash=0; G.lastHurtT=0; G.dropping=false; G.gulag=null; G.gulagUsed=false; G.selfRevive=false; G.buyOpen=false; clearRoyaleExtras();
        G.fireT=0; G.cycleT=0; G.mantleT=0; G.mantleToY=0; G.lean=0; G.airVx=0; G.airVz=0; G.inspT=0; G.meleeT=0; G.cookT=0; G.throwT=0; G.tacT=0; G.tacB=0; G.adsB=0; G.flourT=0.9; G.camRoll=0; G.drawn={m4:true}; VMO.px=VMO.py=VMO.pz=VMO.rx=VMO.ry=VMO.rz=0;
        G.headshots=0; G.deaths=0; G.heat=0; G.careT=45+Math.random()*20; G.careIdx=0; G.weapRaise=1; G.landDip=0; G.sprintOut=0; G._wasSprint=false; G._atkLog={}; G.assists=0; G._cbOn=false; G.paused=false; G.countdown=3.0; G.prematch=((G.mode!=='royale'&&G.mode!=='ops'&&G.mode!=='practice')&&!TUT.active)?3.5:0; // short orbit — loading screen already covered the wait hidePm(); // class panel is opt-in during the flyover — L key or tap the deploy timer, it no longer force-opens over the match start G.mkT=0; G.mkCount=0; G.firstBloodDone=false; G.overtime=false; G.matchPoint=false; G.spawnProt=1.4; G.podium=null; G.killcamT=0; G.lastKC=null; G.cdShown=-1; G.crouch=false; G.eyeH=1.62; G.slideT=0; G.slideVx=0; G.slideVz=0; G.hpPoints=0; G.hpIdx=0; G.hpTimer=30; G.hpTick=0; G.lastAttackerName='Hostile';
        G.deployT=0; G.deployTotal=G.prematch>0?6.5:4.6; G._whooshed=false;
        var _po=document.getElementById('pauseOverlay'); if(_po) _po.style.display='none'; var _do=document.getElementById('deathOverlay'); if(_do) _do.style.display='none'; var _so=document.getElementById('scoreOverlay'); if(_so) _so.style.display='none';
        document.body.classList.remove('lowhp','scoped');
        var _cd=document.getElementById('countdown'); if(_cd) _cd.style.opacity='0';
        updateLoadoutBar();
        var _nn2=document.getElementById('nadeNum'); if(_nn2) _nn2.textContent=String(G.nades); var _sn2=document.getElementById('stunNum'); if(_sn2) _sn2.textContent=String(G.stuns||G.smokes||0); var _sb=document.getElementById('stunBox'); if(_sb) _sb.style.display=(G.stuns||G.smokes)>0?'block':'none'; var _tl=document.getElementById('tacLbl'); if(_tl) _tl.textContent=G.stuns>0?'STUN':'SMOKE'; var _ct=document.getElementById('comboTag'); if(_ct) _ct.classList.remove('on'); var _kf=document.getElementById('killfeed'); if(_kf) _kf.innerHTML=''; var _ab=document.getElementById('airBtn'); if(_ab) _ab.classList.remove('ready'); var _ub=document.getElementById('uavBtn'); if(_ub) _ub.classList.remove('ready'); var _eb2=document.getElementById('empBtn'); if(_eb2) _eb2.classList.remove('ready'); var _hb2=document.getElementById('heliBtn'); if(_hb2) _hb2.classList.remove('ready'); document.body.classList.remove('scoped'); G.firing=false; G.betweenT=0; G.shake=0; G.streak=0; G.bestStreak=0; G.ads=false; var _adsB=document.getElementById('adsBtn'); if(_adsB) _adsB.classList.remove('on');
        var _tb=document.getElementById('teamBlueNum'); if(_tb) _tb.textContent='0'; var _tr=document.getElementById('teamRedNum'); if(_tr) _tr.textContent='0'; var _st=document.getElementById('streakTag'); if(_st) _st.style.display='none';
        if(!(G.mp&&NET.mode==='duel')){ var _bs2=document.querySelector('#teamBlue small'), _rs2=document.querySelector('#teamRed small'); if(_bs2) _bs2.textContent='YOUR TEAM'; if(_rs2) _rs2.textContent='ENEMY'; } // undo the duel relabel
        scoreNum.textContent='0'; killNum.textContent='0 ELIMINATIONS';
        reloadHint.textContent=''; timerEl.textContent='3:00';
        updateHealthHUD(); updateAmmoHUD();
        feed.innerHTML='';
      }
      /* Match boot is split into REAL stages — the loading bar advances only as each
         stage actually completes (spec: never fake a loading percentage). */
      var BOOT_STEPS=[
        ['READING ORDERS', function(){ audio(); resetGame(); }],
        ['LOADING BATTLEFIELD', function(){ applyMap(pickMap); }],
        ['DEPLOYING OBJECTIVES', function(){ buildDomination(); buildHardpoint(); buildZone(); buildCTF(); buildPractice(); updateObjHUD(); }],
        ['APPLYING LOADOUT', function(){
          if(G.mode==='royale'){ G.weapon='pistol'; G.wAmmo={}; buildGun('pistol'); G.ammo=curMag(); G.reserve=WEAPONS.pistol.reserve; updateAmmoHUD(); } // WZ-style: drop with a sidearm, earn the rest
          else if(G.mode==='gungame'){ G.weapon='m4'; G.wAmmo={}; G.ammo=curMag(); G.reserve=WEAPONS.m4.reserve; buildGun('m4'); updateAmmoHUD(); updateLoadoutBar(); }
          else if(pickWeap!=='m4'){ switchWeapon(pickWeap); G.ammo=curMag(); G.reserve=Math.round(WEAPONS[pickWeap].reserve*(LO.perk==='scav'?1.5:1)); updateAmmoHUD(); }
          else { G.ammo=curMag(); updateAmmoHUD(); }
          var w0=curW(), wn0=document.getElementById('weaponName'), wm0=document.getElementById('weaponMeta');
          if(wn0) wn0.innerHTML=w0.name+' <span>· '+w0.type+'</span>';
          if(wm0) wm0.textContent=(w0.auto?'AUTO':'SEMI / BOLT')+' · HOLD [RMB] TO ADS · 1-4 SWITCH';
          updateLoadoutBar(); G.weapRaise=1;
        }],
        ['DEPLOYING FORCES', function(){
          if(G.mode==='waves') startWave(1);
          else if(G.mode==='duel'){ G.wave=1; waveLbl.textContent='1V1 DUEL · FIRST TO 10'; spawnBot(1); }
          else if(G.mode==='royale'){ G.wave=1; waveLbl.textContent='MINI ROYALE · LAST ONE STANDING'; spawnLater(1,undefined,8);
            // WZ-style infil: drop from altitude over the map edge, steer to a POI
            var ea=Math.random()*Math.PI*2, er=Math.max(30,Math.min(BND.x1,BND.z1)*0.8);
            player.pos.set(Math.cos(ea)*er,0,Math.sin(ea)*er);
            player.y=95; player.vy=-3; player.yaw=Math.atan2(player.pos.x,player.pos.z); player.pitch=-0.45;
            G.dropping=true; centerMessage('INFIL — WASD TO STEER YOUR DROP',1900); }
          else if(G.mode==='infected'){ G.wave=1; waveLbl.textContent='INFECTED · SURVIVE THE OUTBREAK'; spawnLater(1,0,5); spawnLater(1,1,1); centerMessage('INFECTED — SURVIVE THE CLOCK',1600); }
          else if(G.mode==='practice'){ G.wave=1; waveLbl.textContent='PRACTICE RANGE · FREE TARGETS'; centerMessage('PRACTICE RANGE — FREE TARGETS',1400); }
          else if(G.mode==='ops'){ G.wave=1; startMission(G.ops||'holdline'); }
          else { G.wave=1; var mc2=MODECFG[G.mode]||MODECFG.tdm; waveLbl.textContent=mc2.label+' · '+mc2.goal;
            if(G.mp) centerMessage('LIVE MATCH — good hunting',1400);
            else if(teamMode()){ // team size scales with the arena — COD Gunfight rules, not a mosh pit
              var _mapW=(BND.x1-BND.x0), _nE=_mapW<56?3:_mapW<75?4:5; // enemies
              spawnLater(1,0,_nE-1); spawnLater(1,1,_nE);
              centerMessage(mc2.label+' — '+_nE+'V'+_nE,1400); }
            else spawnLater(1,undefined,G.mode==='ffa'?7:5); }
          spawnMedStations(); // fixed health crates — deterministic spots, same on every MP client
        }],
        ['FINAL CHECKS', function(){
          G.state='playing'; document.body.classList.add('inMatch'); document.body.classList.toggle('hc',!!G.hardcore); updateKitHUD();
          try{ if(G.mp) mpFillSoon(); }catch(e){} // host rebalances fill bots on every deploy — covers mid-match restarts too
          var fv=document.getElementById('fadeVeil'); if(fv){ fv.classList.add('on'); }
          el('startOverlay').style.display='none'; el('startOverlay').classList.remove('lobbyLeaving');
          el('endOverlay').style.display='none'; el('endCard').style.display='none';
          setTimeout(function(){ var fv2=document.getElementById('fadeVeil'); if(fv2){ fv2.classList.add('slow'); fv2.classList.remove('on'); setTimeout(function(){ fv2.classList.remove('slow'); },900); } },120);
          tryLock();
        }]
      ];
      /* ============ Multiplayer (P1) — WebSocket rooms: remote humans render as np rigs ============ */
      var NET={ws:null,open:false,id:null,team:0,wantMp:false,sendT:0,remotes:{},roster:[],inRoom:false,roomMap:null,joinSeq:0,ready:false,serverV:0,mode:'tdm',prefMode:'tdm',prefTeam:-1,
        myBots:{},botSeq:0,botIdQ:{0:[],1:[]},roomBots:[],fillT:0,pendingFill:[0,0]};
      try{ var _pm=localStorage.getItem('lm_mpMode'); NET.prefMode=(_pm==='duel'||_pm==='coop')?_pm:'tdm'; NET.prefTeam=localStorage.getItem('lm_mpTeam')==='0'?0:(localStorage.getItem('lm_mpTeam')==='1'?1:-1); }catch(e){}
      function wsURL(){ // LM_WS only applies on public hosts — localhost/LAN always keep their own relay so dev + home play hit the local server
        var local=/^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|.*\.local$)/.test(location.hostname);
        if(window.LM_WS && !local) return window.LM_WS;
        return (location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'; }
      NET.send=function(o){ if(NET.ws&&NET.open) NET.ws.send(JSON.stringify(o)); };
      function mpCardState(t){ var c=document.querySelector('.featCard[data-mp] i'); if(c) c.textContent=t; }
      function netJoin(){
        if(NET.resumeId==null){ try{ var _sl=JSON.parse(sessionStorage.getItem('lm_mpslot')||'null'); if(_sl&&Date.now()-_sl.t<60000) NET.resumeId=_sl.id; }catch(e){} } // reload-resume — the slot id survives the page; the relay's 60s ghost decides if it's still claimable
        if(NET.ws){ // already connected — detach the dead socket's handlers so its async onclose can't stomp the fresh session
          try{ NET.ws.onclose=null; NET.ws.onmessage=null; NET.ws.onopen=null; NET.ws.close(); }catch(e){}
          NET.ws=null; NET.open=false; G.mp=false; for(var id0 in NET.remotes) netDrop(id0); } // rejoining mid-match: drop remotes AND the mp flag
        NET.wantMp=true; NET.roster=[]; NET.inRoom=false; try{ audio(); }catch(e){}
        mpCardState('CONNECTING…'); try{ centerMessage('CONNECTING…',1400); }catch(e){}
        var _opened=false, _seq=++NET.joinSeq;
        var openSock=function(){ if(_opened||_seq!==NET.joinSeq) return; _opened=true;
          try{ NET.ws=new WebSocket(wsURL()); }catch(e){ mpCardState('SERVER OFFLINE'); try{ lmToast('Could not reach the match server.'); }catch(e2){} NET.wantMp=false; return; }
          NET.ws.onopen=function(){ NET.open=true; var _jm={t:'join',name:playerName(),char:LO.char||'op',weap:G.weapon||'m4',map:'yard',mode:NET.prefMode,team:NET.prefTeam,lv:lvlOf(CAREER.xp),sr:CAREER.sr|0}; if(NET.resumeId!=null) _jm.resume=NET.resumeId; if(NET.privCode) _jm.key=NET.privCode; NET.send(_jm); }; // pinned to yard — one room everyone lands in; resume asks the relay for our old slot back; privCode routes to a code-locked room
          NET.ws.onmessage=function(ev){ var m; try{ m=JSON.parse(ev.data); }catch(e){ return; } netMsg(m); };
          NET.ws.onclose=function(){ var was=G.mp, want=NET.wantMp, inRm=NET.inRoom; NET.open=false; NET.wantMp=false; NET.inRoom=false; for(var id in NET.remotes) netDrop(id);
            if((was||inRm)&&NET.resumeId!=null){ // dropped mid-room — the relay ghosts our slot for 60s; go reclaim it
              try{ lmToast('Connection dropped — rejoining…'); }catch(e){}
              NET.wantMp=true; setTimeout(function(){ if(NET.wantMp) netJoin(); },1400); return; } // a LEAVE during the delay must cancel the rejoin — wantMp is the flag netLeave clears
            if(inRm){ var sub=el('mpRoomSub'); if(sub) sub.textContent='CONNECTION LOST — LEAVE AND REJOIN'; }
            if(was){ G.mp=false; mpCardState('FIND A ROOM'); try{ lmToast('Disconnected from match server.'); }catch(e){} }
            else if(want){ // socket died before welcome — no relay listening (static host / server down)
              mpCardState('SERVER OFFLINE'); try{ lmToast('Match server unreachable — run: node server/index.cjs'); }catch(e){}
              setTimeout(function(){ mpCardState('FIND A ROOM'); },3500); } };
        };
        if(window.LM_WS && wsURL()===window.LM_WS){ // remote relay — free tier sleeps after ~15min idle; poll health until it answers 200, THEN open the socket
          mpCardState('WAKING SERVER…');
          var wake=window.LM_WS.replace(/^wss:/,'https:').replace(/^ws:/,'http:').replace(/\/ws\/?$/,'')+'/api/health';
          var _wT=0;
          (function ping(){ if(_opened||_seq!==NET.joinSeq) return;
            fetch(wake,{cache:'no-store'}).then(function(r){
              if(r.ok){ openSock(); return; }
              if(++_wT<30){ mpCardState('WAKING SERVER… '+(_wT*3)+'s'); setTimeout(ping,3000); } else openSock(); // give up ~90s — try the socket anyway
            }).catch(function(){ if(++_wT<30){ mpCardState('WAKING SERVER… '+(_wT*3)+'s'); setTimeout(ping,3000); } else openSock(); });
          })();
        } else openSock();
      }
      function netLeave(){ NET.wantMp=false; G.mp=false; NET.inRoom=false; NET.roster=[]; NET.ready=false; NET.scoreSeen=false; NET.liveJoin=false; NET.resumed=false; NET.resumeId=null; NET.privCode=null; NET.roomKey=null; NET.rdyAt=0; try{ sessionStorage.removeItem('lm_mpslot'); }catch(e){} NET.joinSeq++; var r=el('mpRoom'); if(r) r.style.display='none'; // leaving on purpose abandons the slot — no ghost reclaim on the next join
        if(NET.ws){ try{ NET.ws.onclose=null; NET.ws.onmessage=null; NET.ws.onopen=null; NET.ws.close(); }catch(e){} NET.ws=null; }
        for(var id in NET.remotes) netDrop(id);
        if(NET.fillT){ clearTimeout(NET.fillT); NET.fillT=0; }
        NET.myBots={}; NET.botIdQ={0:[],1:[]}; NET.roomBots=[]; NET.pendingFill=[0,0]; }
      function netMsg(m){
        NET.log=(NET.log||[]); NET.log.push(m.t); if(NET.log.length>30) NET.log.shift();
        if(m.t==='welcome'){ for(var _w in NET.remotes) netDrop(_w); NET.id=m.id; NET.team=m.team; NET.ready=false; NET.serverV=+m.v||0; NET.scoreSeen=false; NET.mode=(m.mode==='duel'||m.mode==='coop')?m.mode:'tdm'; NET.liveJoin=(m.phase==='live'); mpCardState('FIND A ROOM');
          NET.resumed=!!m.rs; NET.resumeId=m.id; NET.roomKey=m.key||null; try{ sessionStorage.setItem('lm_mpslot',JSON.stringify({id:m.id,t:Date.now()})); }catch(e){} // the slot id survives a reload — the relay's ghost is what actually expires
          NET.myBots={}; NET.botIdQ={0:[],1:[]}; NET.roomBots=(m.bots||[]).slice(); // late joiners inherit the room's fill bots
          pickMode='tdm'; pickDiff='regular'; pickMap=m.map||pickMap; NET.roomMap=m.map||'yard';
          NET.roster=(m.players||[]).slice(); NET.rdyAt=0; NET.roster.forEach(function(p){ if(p.ready&&!NET.rdyAt) NET.rdyAt=Date.now(); }); mpRoomShow(); // joining a room mid-ready — count down from the same first-ready moment we saw
          if(NET.resumed&&m.phase==='live'){ try{ lmToast('Reconnected — redeploying…'); }catch(e){} setTimeout(function(){ NET.send({t:'ready'}); },300); } // reclaimed slot mid-match — auto-ready drops us straight back in
          return; }
        if(m.t==='pong'){ NET.pingMs=Date.now()-(+m.t0||Date.now()); if(NET.open&&NET.inRoom) NET.send({t:'pi',ms:NET.pingMs}); return; } // report it — roster rows show everyone's ping before deploy
        if(m.t==='pi'){ for(var _pi=0;_pi<NET.roster.length;_pi++){ if(NET.roster[_pi].id===m.id){ NET.roster[_pi].ms=+m.ms|0; break; } } if(NET.inRoom) mpRoomRender(); return; }
        if(m.t==='chat'){ var _cp=null; for(var _ci=0;_ci<NET.roster.length;_ci++){ if(NET.roster[_ci].id===m.id){ _cp=NET.roster[_ci]; break; } }
          var _cn=_cp?String(_cp.name||'Operator').replace(/[<>&"'`]/g,''):'Operator';
          var _ck=MP_CHAT[+m.k|0]; if(_ck!=null){ var _f=el('mpFeed'); if(_f){ var _fd=document.createElement('div'); _fd.innerHTML='<b>'+_cn+'</b> '+_ck; _f.appendChild(_fd); while(_f.children.length>4) _f.removeChild(_f.firstChild); } }
          return; }
        if(m.t==='rank'){ for(var _rk=0;_rk<NET.roster.length;_rk++){ if(NET.roster[_rk].id===m.id){ NET.roster[_rk].lv=+m.lv||1; NET.roster[_rk].sr=+m.sr|0; break; } }
          var _rrb=NET.remotes[m.id]; if(_rrb&&_rrb._pinfo){ _rrb._pinfo.lv=+m.lv||1; _rrb._pinfo.sr=+m.sr|0; } // mid-session promotion — badge stays fresh on every screen
          if(NET.inRoom) mpRoomRender(); return; }
        if(NET.inRoom){ // waiting lobby — roster msgs update the list, everything else waits for deploy
          if(m.t==='+p'&&m.p&&m.p.id!==NET.id){ if(!NET.roster.some(function(r){return r.id===m.p.id})) NET.roster.push(m.p); mpRoomRender(); }
          else if(m.t==='-p'){ NET.roster=NET.roster.filter(function(r){return r.id!==m.id}); mpRoomRender(); }
          else if(m.t==='ready'){ for(var ri=0;ri<NET.roster.length;ri++) if(NET.roster[ri].id===m.id){ NET.roster[ri].ready=m.on; break; }
            var _any=false; NET.roster.forEach(function(p){ if(p.ready) _any=true; });
            if(_any&&!NET.rdyAt) NET.rdyAt=Date.now(); else if(!_any) NET.rdyAt=0; // mirror the relay's rdySince clock
            mpRoomRender(); }
          else if(m.t==='team'){ for(var ti=0;ti<NET.roster.length;ti++) if(NET.roster[ti].id===m.id){ NET.roster[ti].team=m.team; break; }
            if(m.id===NET.id){ NET.team=m.team;
              for(var _tbi in NET.myBots){ NET.send({t:'bdel',id:_tbi}); netDrop(_tbi); } NET.myBots={}; NET.botIdQ={0:[],1:[]}; NET.pendingFill=[0,0]; mpFillSoon(); } // side swap retires the old fill set — bots' local teams were relative to the old side
            mpRoomRender(); }
          else if(m.t==='start'){ var ss=el('mpRoomSub'); if(ss) ss.textContent='ALL READY — DEPLOYING…';
            NET.rdyAt=0; var dd2=el('mpDeploy'); if(dd2) dd2.textContent='DEPLOYING…';
            if(m.map&&MAPCFG[m.map]) pickMap=m.map; // the room rotates arenas — honor the host's pick for this round
            var _sq=NET.joinSeq; setTimeout(function(){ if(_sq===NET.joinSeq) mpStartNow(); }, Math.max(0,Math.min(8000,+m.d||1200))); } // a stale timer must not deploy a different room
          else if(m.t==='lobby'){ NET.liveJoin=false; NET.rdyAt=0; mpRoomRender(); } // the live match ended — the room we joined is open now
          else if(m.t==='+b'&&m.b){ for(var _bi=0;_bi<NET.roomBots.length;_bi++){ if(NET.roomBots[_bi].id===m.b.id){ NET.roomBots[_bi]=m.b; break; } } if(_bi===NET.roomBots.length) NET.roomBots.push(m.b); } // fills arriving mid-lobby queue for deploy — newest announce wins on recycled ids
          else if(m.t==='-b'){ NET.roomBots=NET.roomBots.filter(function(rb){return rb.id!==m.id}); }
          return; }
        if(m.t==='+p'&&m.p&&m.p.id!==NET.id){ if(!NET.roster.some(function(r){return r.id===m.p.id})) NET.roster.push(m.p);
          if(!NET.remotes[m.p.id]) spawnNetBot(m.p); mpFillSoon(); }
        else if(m.t==='-p'){ NET.roster=NET.roster.filter(function(r){return r.id!==m.id}); netDrop(m.id); mpFillSoon(); } // host change or a freed slot → rebalance the fill
        else if(m.t==='+b'&&m.b){ var eb=NET.remotes[m.b.id];
          if(eb){ eb.name=m.b.name||eb.name; eb.team=(m.b.team===NET.team?0:1); eb._pinfo=m.b; } // recycled id — resync the rig's identity
          else if(G.mp) spawnNetBot(m.b); else { for(var _bi2=0;_bi2<NET.roomBots.length;_bi2++){ if(NET.roomBots[_bi2].id===m.b.id){ NET.roomBots[_bi2]=m.b; break; } } if(_bi2===NET.roomBots.length) NET.roomBots.push(m.b); } } // host's fill bot — pre-deploy joiners get it from roomBots on start
        else if(m.t==='-b'){ netDrop(m.id); mpFillSoon(); } // fill bot gone (host left / rebalanced) — new host may need to spawn one
        else if(m.t==='shoot'&&m.id!==NET.id){ // remote muzzle flash — tracer + positional crack
          var fo=new THREE.Vector3(+m.p[0]||0,+m.p[1]||0,+m.p[2]||0);
          var dd=new THREE.Vector3(+m.d[0]||0,+m.d[1]||0,+m.d[2]||0); if(dd.lengthSq()<0.5) dd.set(0,0,-1);
          tracer(fo, fo.clone().add(dd.multiplyScalar(45)), 0xffd9a0);
          sShot(fo.x,fo.z,fo.y,m.w); }
        else if(m.t==='hit'&&m.bot){ // my sim bot took fire — I own its HP (host only)
          var hb=NET.myBots[m.bot]; if(hb&&!hb.dead){ (hb._atkLog=hb._atkLog||{})[m.by]=performance.now(); var kb0=NET.remotes[m.by];
            var _kS=kb0?(kb0._pinfo?kb0._pinfo.team:(kb0._mpSide!=null?kb0._mpSide:null)):null; // shooter's server side — local team numbers lie in co-op (everyone is team 0)
            if(!(_kS!==null&&_kS===hb._mpSide)) botHurtBot(hb, +m.dmg||20, kb0||{name:m.byName||'Hostile',pos:{x:hb.pos.x,z:hb.pos.z},team:hb.team===0?1:0,id:m.by,_mpS:m.byT}); } }
        else if(m.t==='hit'){ // a remote human shot me — my client owns my HP
          if(!G.mp||G.state!=='playing'||G.countdown>0||G.prematch>0||G.over) return; // no damage outside a live MP match
          var sb2=NET.remotes[m.by]; if(sb2&&sb2.team===0) return; // teammates can't hurt me — a modified client can send 'hit' anyway
          G.lastAttackerName=m.byName||'Hostile'; G._netKiller=m.by; G._netKillerName=m.byName||null; G._netKillerSide=(sb2&&sb2._pinfo)?sb2._pinfo.team:null; G._netHead=!!m.head; G._netHurtT=performance.now();
          (G._atkLog=G._atkLog||{})[m.by]=G._netHurtT; // every attacker, not just the latest — the death report carries the assist list
          var fp=(m.pos&&m.pos.length===3)?{x:m.pos[0],y:m.pos[1],z:m.pos[2]}:(sb2?{x:sb2.pos.x,y:sb2.pos.y,z:sb2.pos.z}:null);
          damagePlayer(+m.dmg||20, fp); }
        else if(m.t==='dead'){ var vb=NET.remotes[m.id], kb=NET.remotes[m.by]; NET.deadSeen=(NET.deadSeen||0)+1;
          var kbt=kb?kb.team:((m.byS===0||m.byS===1)?(m.byS===NET.team?0:1):null); // killer's local side — survives the killer's rig already being gone
          // own death is counted in damagePlayer's local path — the relay never echoes 'dead' to the victim
          var vname=vb?vb.name:'fighter', kname=(m.by===NET.id)?'You':(kb?kb.name:(m.byN||'Hostile'));
          var _kw=(m.by===NET.id)?G.weapon:(kb&&((kb._pinfo&&kb._pinfo.weap)||kb.w)), _kwN=(_kw&&WEAPONS[_kw])?WEAPONS[_kw].name:'RIFLE'; // my own kill uses my current gun — my rig isn't in remotes
          NET.lastFeed=kname+' ▸ '+_kwN+' ▸ '+vname+(m.head?' · HEADSHOT':'');
          killfeed(kname+' <b>▸ '+_kwN+' ▸</b> <em>'+vname+'</em>'+(m.head?' · HEADSHOT':''));
          if(vb){ vb.dead=true; vb.down=false; vb.fallT=0.55; vb.hp=0; vb._deadT=performance.now(); }
          var _dx=(m.p&&m.p.length===2)?+m.p[0]||0:(vb?(vb.npT?vb.npT.x:vb.pos.x):NaN), _dz=(m.p&&m.p.length===2)?+m.p[1]||0:(vb?(vb.npT?vb.npT.z:vb.pos.z):NaN);
          if(m.dk&&isFinite(_dx)&&isFinite(_dz)) dropMedkitAt(_dx,_dz); // ~1-in-3 corpses drop a kit — roll rides the wire so every client agrees
          if(m.am&&isFinite(_dx)&&isFinite(_dz)) addLoot('ammo',_dx-0.4,_dz+0.35); // ammo tin rides the same corpse roll — long matches starve reserves without it
          if(m.ld&&m.ld.w&&WEAPONS[m.ld.w]&&isFinite(+m.ld.x)&&isFinite(+m.ld.z)) addLoot('weap',+m.ld.x,+m.ld.z,{w:m.ld.w,ammo:+m.ld.ammo|0,res:+m.ld.res|0}); // the bot's gun drop — spec computed once on the host
          if(m.by===NET.id){ G.kills++; G.heat=(G.heat||0)+1; G.streak++; G.bestStreak=Math.max(G.bestStreak,G.streak);
            onStreak(); // MP frags earn the same streak ladder as solo
            // full medal parity with solo killBot — remote frags used to score flat points with no fanfare
            var _nw2=performance.now(), medal=null;
            if(_nw2-(G.mkT||0)<4000) G.mkCount=(G.mkCount||0)+1; else G.mkCount=1;
            G.mkT=_nw2;
            if(G.mkCount>=4) medal='FURY KILL'; else if(G.mkCount===3) medal='TRIPLE KILL'; else if(G.mkCount===2) medal='DOUBLE KILL';
            if(!G.firstBloodDone){ G.firstBloodDone=true; showStreak('FIRST BLOOD','YOU DREW FIRST BLOOD'); }
            else if(medal) showStreak(medal,'CHAINED — KEEP THE PRESSURE ON');
            if(G.lastAttackerBot===vb||vb===NET.remotes[G._netKiller]){ showStreak('REVENGE','ELIMINATED YOUR KILLER'); medal=medal||'REVENGE'; G.lastAttackerBot=null; }
            var _kd2=vb?Math.hypot(vb.pos.x-player.pos.x,vb.pos.z-player.pos.z):0;
            var pts=m.head?150:100; if(medal) pts+=50;
            if(_kd2>35){ pts+=50; if(!medal){ medal='LONGSHOT'; showStreak('LONGSHOT','+'+50+' · '+Math.round(_kd2)+'M ELIMINATION'); } }
            G.score+=pts;
            if(G.streak===3) showStreak('UAV ONLINE','HOSTILES ON THE MINIMAP');
            else if(G.streak===5) showStreak('AIRSTRIKE READY','PRESS X TO CALL IT IN');
            else if(G.streak===8) showStreak('RAMPAGE','8 KILL STREAK');
            try{ var _pl2=lvlOf(CAREER.xp + Math.round(G.score/20)+G.kills*12+G.headshots*5+40);
              if(_pl2>(G.promotedLv||1)){ G.promotedLv=_pl2; showStreak('PROMOTED','RANK '+_pl2+' · '+rankName(_pl2)); sLevelUp(); refreshUnlocks(); } }catch(e){}
            var kc2=document.getElementById('killConfirm');
            if(kc2){ kc2.querySelector('.kcPts').textContent='+'+pts; kc2.querySelector('.kcTxt').textContent=(medal||(m.head?'HEADSHOT':G.streak>=3?G.streak+' KILL STREAK':'ELIMINATED')); kc2.classList.remove('pop'); void kc2.offsetWidth; kc2.classList.add('pop'); }
            var st2=document.getElementById('streakTag');
            if(st2&&G.streak>=3){ st2.style.display='block'; document.getElementById('streakNum').textContent=G.streak; }
            scoreNum.textContent=G.score; killNum.textContent=G.kills+' ELIMINATIONS';
            hitmark.classList.remove('pop','head'); void hitmark.offsetWidth; hitmark.classList.add('pop','kill'); sKill();
            feedMsg((m.head?'<b>HEADSHOT</b> +150':'Elimination +'+pts)+' &nbsp;·&nbsp; '+G.kills+' total');
            if(NET.mode==='duel'){ var _tb6=document.getElementById('teamBlueNum'); if(_tb6) _tb6.textContent=G.kills; if(G.kills>=20&&!G.mp) endGame(true); }
            else if(vb&&vb.team===1){ G.teamKills++; var tb=document.getElementById('teamBlueNum'); if(tb) tb.textContent=G.teamKills; if(G.teamKills>=40&&NET.mode!=='coop'){ if(!G.mp||NET.serverV<3||!NET.scoreSeen) endGame(true); else if(mpIsHost()) mpEndMatch(NET.team); } } } // co-op's win is the clock, not a kill cap — the horde counter is flavor
          else if(vb&&vb.team===0&&kbt===1){ G.enemyKills++; var tr3=document.getElementById('teamRedNum'); if(tr3) tr3.textContent=G.enemyKills; if(G.enemyKills>=40&&NET.mode!=='coop'){ if(!G.mp||NET.serverV<3||!NET.scoreSeen) endGame(false); else if(mpIsHost()) mpEndMatch(1-NET.team); } } // enemy fragged my teammate — a fall/env death (by=0) scores nobody
          else if(vb&&vb.team===1&&kbt===0){ G.teamKills++; var tb3=document.getElementById('teamBlueNum'); if(tb3) tb3.textContent=G.teamKills; if(G.teamKills>=40&&NET.mode!=='coop'){ if(!G.mp||NET.serverV<3||!NET.scoreSeen) endGame(true); else if(mpIsHost()) mpEndMatch(NET.team); } } // a teammate fragged an enemy — counts on every client
          if(+m.by>0){ (NET.killsBy=NET.killsBy||{})[m.by]=(NET.killsBy[m.by]||0)+1; // duel kill ledger — the host judges first-to-20 from this
            if(G.mp&&NET.mode==='duel'&&(NET.serverV<3||!NET.scoreSeen||mpIsHost())&&G.state==='playing'&&NET.killsBy[m.by]>=20){ if(NET.serverV<3||!NET.scoreSeen) endGame(m.by===NET.id); else mpEndMatch(null,+m.by); } }
          if(m.by!==NET.id&&kbt===0&&Array.isArray(m.as)){ // my side got the frag — was I on the assist list?
            var _aMe=m.as.indexOf(NET.id)>=0;
            if(!_aMe) for(var _amb in NET.myBots){ if(m.as.indexOf(_amb)>=0){ _aMe=true; break; } } // my sim bot chipped in — the assist belongs to its owner
            if(_aMe){ G.score+=50; G.assists=(G.assists||0)+1; feedMsg('<b>ASSIST</b> on <em>'+vname+'</em> +50'); scoreNum.textContent=G.score; sHit(); } } }
        else if(m.t==='care'){ if(G.state==='playing'&&isFinite(+m.x)&&isFinite(+m.z)) fireCarePack(+m.x,+m.z); } // host's supply-drop broadcast — everyone spawns the same crate
        else if(m.t==='score'&&Array.isArray(m.k)){ if(G.state==='playing'&&G.mp&&!mpIsHost()){ // host's scoreboard is authoritative — adopt absolute side kills + clock
            G.teamKills=+m.k[NET.team]||0; G.enemyKills=+m.k[1-NET.team]||0; updTeamHUD();
            var _tm=+m.time; if(isFinite(_tm)&&Math.abs(G.time-_tm)>0.8) G.time=_tm; // drift-clamp — small jitter rides the local tick
            NET.scoreSeen=true; if(m.kb) NET.killsBy=m.kb;
            if(m.ot&&!G.overtime){ G.overtime=true; centerMessage('OVERTIME — SUDDEN DEATH',2200); sBeep(660,0.2,0.12,'sawtooth'); sRadio('warn'); feedMsg('<b>OVERTIME</b> — next score wins'); } else G.overtime=!!m.ot; } }
        else if(m.t==='over'&&G.mp){ if(G.state==='playing'||G.spect){ endGame(m.pid!=null ? (m.pid===NET.id) : (m.w===NET.team && m.w!==-1)); } } // the host called it — same verdict, same moment, every screen
        else if(m.t==='boom'){ if(G.state==='playing'&&isFinite(+m.x)&&isFinite(+m.z)) boomFx(new THREE.Vector3(+m.x,+m.y||0,+m.z),+m.r||4); } // remote detonation — visuals only, damage already arrived as 'hit' claims
        else if(m.t==='stn'){ if(G.state==='playing'&&isFinite(+m.x)&&isFinite(+m.z)) stunBurst(new THREE.Vector3(+m.x,+m.y||1,+m.z)); } // replays locally — on the sim host this blinds the REAL bots, so guest flashbangs work on the horde
        else if(m.t==='smk'){ if(G.state==='playing'&&isFinite(+m.x)&&isFinite(+m.z)) smokeBloom(new THREE.Vector3(+m.x,+m.y||0.4,+m.z)); } // the cloud lands on every client — host's _segSmoke now occludes its sims for real
        else if(m.t==='emp'){ if(G.state==='playing') G.empT=Math.max(G.empT||0,16); } // a remote DISRUPTOR pulse — only the sim host's empT jams the bots, everyone keeps the cosmetic flag
        else if(m.t==='down'&&G.mp){ var _dr=NET.remotes[m.id]; if(_dr){ _dr.down=true; _dr.dead=false; }
          var _dn2=(NET.roster.filter(function(p){return p.id===m.id;})[0]||{}).name||'Squadmate';
          killfeed('<em>'+_dn2+'</em> is <b>DOWN</b>'); }
        else if(m.t==='rev'&&G.mp){ var _vr2=NET.remotes[m.id]; if(_vr2) _vr2.down=false;
          var _vn=(NET.roster.filter(function(p){return p.id===m.id;})[0]||{}).name||'Squadmate';
          if(m.id===NET.id&&G.downed) reviveSelf(m.byN);
          else killfeed('<em>'+(m.byN||'?')+'</em> revived <em>'+_vn+'</em>'); }
        else if(m.t==='wave'){ if(m.lost){ if(G.state==='playing') endGame(false); } // squad wiped — host called it
          else if(G.state==='playing'&&G.mode==='waves'){ var _nw=+m.n||G.wave; if(_nw>G.wave){ G.score+=250; scoreNum.textContent=G.score; feedMsg('Wave cleared <b>+250</b>'); } G.wave=_nw; waveLbl.textContent='WAVES · WAVE '+G.wave; // the host banked +250 in checkWave — guests mirror the same clear bonus
            G.nades=((LO.nade==='mix'||LO.nade==='smk')?1:2); if(LO.nade==='mix'){ G.stuns=2; } if(LO.nade==='smk'){ G.smokes=2; } // guests get the same per-wave resupply the host's startWave grants
            var _nn2=document.getElementById('nadeNum'); if(_nn2) _nn2.textContent=G.nades; var _sn4=document.getElementById('stunNum'); if(_sn4&&(LO.nade==='mix'||LO.nade==='smk')) _sn4.textContent='2';
            centerMessage('WAVE '+G.wave,1300); sWave(); feedMsg('Wave <b>'+G.wave+'</b> — hostiles inbound'); } }
        else if(m.t==='snap'&&m.s){ for(var id in m.s){ var b=NET.remotes[id]; if(!b||!b.np) continue; var s=m.s[id]; if(!s||!s.p) continue;
          b.npT.set(+s.p[0]||0,+s.p[1]||0,+s.p[2]||0); b.npYaw=+s.yaw||0; b.npPitch=+s.pitch||0; if(typeof s.hp==='number') b.hp=s.hp; b.prot=!!s.pp; b.down=!!s.dn;
          if(b.dead&&s.hp>0&&performance.now()-(b._deadT||0)>900) netRevive(b); } } // stale snaps carry the victim's pre-death hp — a real respawn can't happen inside ~1.6s, so revives need >900ms of dead time. Host's own sim bots share the remotes map — snap skips their local AI bodies
      }
      function netRevive(b){ // victim respawned — stand the rig back up at their new spawn
        b.dead=false; b.fallT=0; b.pos.copy(b.npT); NET.revived=(NET.revived||0)+1;
        var u=b.mesh.userData; u.died=false; u.flashOn=false; u.barBg.visible=u.barFg.visible=true;
        b.mesh.rotation.x=0; b.mesh.position.copy(b.pos); b.mesh.visible=true;
        if(u.op){ // undo opDeath's world-detached gun + crumpled body pose
          if(u.gunHolder&&u.gunHolder.parent!==b.mesh){ if(u.gunHolder.parent) u.gunHolder.parent.remove(u.gunHolder); b.mesh.add(u.gunHolder); }
          u.drop=null; if(u.body){ u.body.quaternion.identity(); u.body.position.y=0; } }
        if(u.model){ if(u.acts.death) u.acts.death.stop(); setBotAct(u,'legs','legsIdle'); setBotAct(u,'arms','armsIdle'); } }
      function spawnNetBot(p){
        var mesh=null, ch=p.char||'op';
        try{
        if(PL_LIGHT){ // touch: one shared rig for every remote — distinct per-char GLBs OOM iOS at deploy
          mesh=OPB.ready()?makeOpBot():makeBotMesh(); }
        if(!mesh&&ch!=='op'){ var r2=tpsRigFor(ch); if(r2) mesh=makeModelBot(r2); }
        if(!mesh){ var sr=pickSolRig(); if(sr&&sr.needGun&&!OPB.guns.rifle) sr=null;
          mesh=OPB.ready()? (sr&&Math.random()<0.75?makeModelBot(sr):makeOpBot()) : (sr?makeModelBot(sr):makeBotMesh()); }
        }catch(e){ mesh=makeBotMesh(); } // a half-loaded gun/rig must not abort the rest of the roster
        scene.add(mesh);
        var lp=(p.last&&p.last.p)||[0,0,0], x=+lp[0]||0, z=+lp[2]||0;
        var b={ np:true, id:p.id, name:p.name||'Operator', mesh:mesh,
          pos:new THREE.Vector3(x,0,z), npT:new THREE.Vector3(x,0,z), npYaw:0, npPitch:0, npSpd:0,
          hp:100, maxHp:100, speed:3.4, strafeDir:1, juke:0, crouchT:0, crouchHold:0, slideT:0,
          shootT:9e9, burst:0, burstT:0, bodyYaw:0, aimYaw:0, canSee:false,
          walkPh:0, dead:false, fallT:0, hitFlash:0, stuckT:0, lastX:0, lastZ:0, unstick:0, unDir:1,
          team:(p.team===NET.team?0:1), role:0.5, kills:0, w:p.weap||'m4', stunT:0, markedT:0, tgt:null };
        if(b.team===0){ var mk=new THREE.Mesh(new THREE.OctahedronGeometry(0.12,0), new THREE.MeshBasicMaterial({color:0x3aa0ff, depthTest:false, transparent:true, opacity:0.9})); mk.scale.y=1.5; mk.position.y=2.3/(mesh.scale.y||1); mk.renderOrder=999; mesh.add(mk); mesh.userData.mark=mk; }
        mesh.position.copy(b.pos);
        b._pinfo=p;
        bots.push(b); NET.remotes[p.id]=b;
        try{ feedMsg('<b>'+b.name+'</b> joined the fight'); }catch(e){}
        return b;
      }
      function netDrop(id){ var b=NET.remotes[id]; if(!b) return; delete NET.remotes[id];
        var i=bots.indexOf(b); if(i>-1) bots.splice(i,1); removeBotMesh(b);
        if(G.spectBot===b) G.spectBot=null; if(G.lastAttackerBot===b) G.lastAttackerBot=null; // spectCam re-picks on the next frame
        try{ feedMsg('<em>'+(b.name||'Operator')+'</em> left the fight'); }catch(e){} }

      /* ---- online room (waiting lobby) — roster fills live until you deploy ---- */
      var MP_CHAT=['READY UP','GL HF','ONE MORE','GG','HELLO','LET\'S GO']; // index-only on the wire — the relay never sees the words
      function mpRoomShow(){ NET.inRoom=true; mpRoomRender(); var f=el('mpFeed'); if(f) f.innerHTML=''; var r=el('mpRoom'); if(r) r.style.display='flex'; }
      function mpPrivCreate(){ var ch='ABCDEFGHJKMNPQRSTUVWXYZ23456789', c=''; for(var i=0;i<4;i++) c+=ch[(Math.random()*ch.length)|0]; netJoinPriv(c); } // 4-char code — easy to say out loud
      function mpPrivJoin(){ var v=prompt('ROOM CODE'); if(v==null) return; v=String(v).toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,16); if(v.length<2){ try{ lmToast('Codes are 2-16 letters/numbers.'); }catch(e){} return; } netJoinPriv(v); }
      function netJoinPriv(code){ NET.privCode=(code||'').toUpperCase()||null; netJoin(); }
      function mpPrivFlow(){ var v=prompt('PRIVATE ROOM — enter a code to join one, or leave blank to CREATE'); if(v===null) return; v=String(v).toUpperCase().replace(/[^A-Z0-9-]/g,'').slice(0,16); if(v.length>=2) netJoinPriv(v); else mpPrivCreate(); }
      function mpChatSend(k){ if(!NET.open) return; NET.send({t:'chat',k:k});
        var _f=el('mpFeed'); if(_f){ var _fd=document.createElement('div'); _fd.innerHTML='<b>You</b> '+MP_CHAT[k]; _f.appendChild(_fd); while(_f.children.length>4) _f.removeChild(_f.firstChild); } }
      (function(){ var cr=el('mpChatRow'); if(cr) cr.addEventListener('click', function(e){ var b=e.target.closest('button[data-k]'); if(b) mpChatSend(+b.getAttribute('data-k')); }); })();
      // auto-start mirror — the relay drops the room 20s after ≥2 are ready with a laggard
      // out. Client stamps the first 'ready' it sees and counts down the same window.
      // The interval owns the DEPLOY label while in the room (mpRoomRender's set is a base).
      setInterval(function(){ var b=el('mpDeploy'); if(!b||!NET.inRoom||b.textContent==='DEPLOYING…') return;
        var nR=0; NET.roster.forEach(function(p){ if(p.ready) nR++; });
        if(nR>=2&&nR<NET.roster.length&&NET.rdyAt){ var left=Math.max(0,20-Math.round((Date.now()-NET.rdyAt)/1000));
          b.textContent=left>0?('AUTO-START '+left+'s'):'STARTING…'; }
        else b.textContent=NET.serverV<2?'DEPLOY':(NET.ready?'READY ✓ — TAP TO STAND DOWN':'DEPLOY'); },500);
      function mpRoomRender(){
        var mapL=(MAPCFG[NET.roomMap]||{}).label||'TRAINING YARD';
        var nR=0; NET.roster.forEach(function(p){ if(p.ready) nR++; });
        var modeL=NET.mode==='duel'?'1V1 DUEL · FIRST TO 20':(NET.mode==='coop'?'CO-OP WAVES · SURVIVE 3:00':'TEAM DEATHMATCH');
        var sub=el('mpRoomSub'); if(sub) sub.textContent=(NET.liveJoin?'MATCH IN PROGRESS — NEXT ROUND WHEN IT ENDS · ':'')+mapL+' · '+modeL+' · '+NET.roster.length+' FIGHTER'+(NET.roster.length===1?'':'S')
          +(NET.roster.length<2?' — WAITING FOR PLAYERS':' · '+nR+'/'+NET.roster.length+' READY'+(NET.ready&&nR<NET.roster.length?' — WAITING':''))
          +(NET.roomKey?' · CODE '+NET.roomKey:''); // private room — the shareable code stays visible
        var ll=el('mpLoadLine'); if(ll) ll.textContent='YOUR KIT: '+loadoutText();
        var mpv=el('mpMapPrev'); if(mpv) drawMapPrev(mpv, NET.roomMap||'yard');
        var mt=el('mpModeTdm'), md=el('mpModeDuel'), mc=el('mpModeCoop'), tb=el('mpTeamBlue'), tr=el('mpTeamRed');
        if(mt) mt.classList.toggle('on', NET.mode==='tdm'); if(md) md.classList.toggle('on', NET.mode==='duel'); if(mc) mc.classList.toggle('on', NET.mode==='coop');
        if(tb) tb.classList.toggle('on', NET.team===0); if(tr) tr.classList.toggle('on', NET.team===1);
        var trow=el('mpTeamRow'); if(trow) trow.style.display=NET.mode==='tdm'?'grid':'none'; // duel & co-op have no side to pick
        var _bh=document.querySelector('.rosterTeam.blue .rtHead'), _rh=document.querySelector('.rosterTeam.red .rtHead');
        if(_bh) _bh.textContent=NET.mode==='coop'?'■ SQUAD':'■ BLUE TEAM';
        if(_rh) _rh.textContent=NET.mode==='coop'?'■ THE HORDE':'■ RED TEAM';
        var db=el('mpDeploy'); if(db) db.textContent=NET.serverV<2?'DEPLOY':(NET.ready?'READY ✓ — TAP TO STAND DOWN':'DEPLOY');
        var blue=el('mpBlue'), red=el('mpRed'); if(!blue||!red) return; blue.innerHTML=''; red.innerHTML='';
        NET.roster.forEach(function(p){ var d=document.createElement('div'); d.className='rp'+(p.id===NET.id?' you':'');
          var nm=String(p.name||'Operator').replace(/[<>&"'`]/g,'')||'Operator';
          var nmEl=document.createElement('span'); nmEl.className='yn'; nmEl.textContent=p.id===NET.id?nm+' (You)':nm; d.appendChild(nmEl);
          var wEl=document.createElement('span'); wEl.textContent='LV '+(p.lv||1)+' · '+rankTier(p.sr||0).label+' · '+String(p.weap||'m4').toUpperCase()+(NET.serverV>=2?(p.ready?' · READY':' —'):''); d.appendChild(wEl);
          if(p.ms>0||p.id===NET.id){ var _ms=p.id===NET.id?NET.pingMs:p.ms; if(_ms>0){ var msEl=document.createElement('span'); msEl.className='ping'+(_ms>150?' bad':''); msEl.textContent=_ms+'ms'; d.appendChild(msEl); } }
          (p.team===0?blue:red).appendChild(d); });
        if(!blue.children.length) blue.innerHTML='<div class="rp"><span class="yn">—</span></div>';
        if(!red.children.length) red.innerHTML='<div class="rp"><span class="yn">—</span></div>'; }
      function mpDeploy(){ // ready-up: everyone drops together once the whole room is ready
        if(!NET.open||NET.id==null){ try{ lmToast('Not connected — rejoin the room.'); }catch(e){} return; }
        if(NET.serverV<2){ mpStartNow(); return; } // old relay without ready-sync — keep solo drop behaviour
        NET.ready=!NET.ready; if(NET.ready&&!NET.rdyAt) NET.rdyAt=Date.now(); else if(!NET.ready){ var _any=false; NET.roster.forEach(function(p){ if(p.ready) _any=true; }); if(!_any) NET.rdyAt=0; } NET.send({t:'ready',on:NET.ready}); mpRoomRender(); } // my own ready isn't echoed — stamp the countdown clock here too
      function mpStartNow(){ // actual drop — fires when the relay says everyone is ready (or instantly on old relays)
        if(!NET.inRoom) return;
        var _rsv=NET.resumed?{kills:G.kills||0,score:G.score||0,deaths:G.deaths||0,streak:G.streak||0,assists:G.assists||0}:null; // a resume redeploys mid-match — keep the frag ledger you earned before the drop
        NET.ready=false; NET.inRoom=false; var r=el('mpRoom'); if(r) r.style.display='none';
        pickMode=NET.mode==='coop'?'waves':'tdm'; pickDiff='regular'; pickMap=NET.roomMap||pickMap;
        var _bs=document.querySelector('#teamBlue small'), _rs=document.querySelector('#teamRed small'); // duel HUD: it's you vs them, not squad vs squad
        if(_bs) _bs.textContent=NET.mode==='duel'?'YOU':(NET.mode==='coop'?'SQUAD':'YOUR TEAM');
        if(_rs) _rs.textContent=NET.mode==='duel'?'OPPONENT':(NET.mode==='coop'?'THE HORDE':'ENEMY');
        G.mp=true; try{ tryLandscapeLock(); }catch(e){}
        if(G.state==='playing') G.state='over'; // a live match (the #shot harness autodeploys one) must yield to the room deploy — startGame re-entry-guards on 'playing'
        startGame();
        if(_rsv){ G.kills=_rsv.kills; G.score=_rsv.score; G.deaths=_rsv.deaths; G.streak=_rsv.streak; G.assists=_rsv.assists; scoreNum.textContent=G.score; killNum.textContent=G.kills+' ELIMINATIONS'; }
        NET.resumed=false;
        NET.roster.forEach(function(p){ if(p.id!==NET.id&&!NET.remotes[p.id]) spawnNetBot(p); });
        (NET.roomBots||[]).forEach(function(p){ if(!NET.remotes[p.id]) spawnNetBot(p); }); NET.roomBots=[]; // mid-match joiner: the room's fill bots
        mpFillSoon(); } // host fills empty side slots with sim bots once the field settles
      function mpLeaveRoom(){ netLeave(); mpCardState('FIND A ROOM'); }
      function mpPickMode(mode){ // switching mode = different room key on the relay — rejoin into it
        if(mode!=='duel'&&mode!=='tdm'&&mode!=='coop') return; NET.prefMode=mode; try{ localStorage.setItem('lm_mpMode',mode); }catch(e){}
        if(NET.open&&NET.inRoom){ netLeave(); mpCardState('CONNECTING…'); setTimeout(netJoin,250); }
        else mpRoomRender(); }
      function mpPickTeam(t){ if(t!==0&&t!==1) return; NET.prefTeam=t; try{ localStorage.setItem('lm_mpTeam',String(t)); }catch(e){}
        if(NET.open&&NET.id!=null&&NET.inRoom) NET.send({t:'team',team:t}); else mpRoomRender(); }

      /* ---- host-simmed fill bots — the lowest room id owns the AI; everyone else
         just sees remote rigs. TDM rounds each side out to 3 fighters. ---- */
      function mpIsHost(){ if(!NET.open||NET.id==null) return false; var m=NET.id;
        for(var i=0;i<NET.roster.length;i++){ var r=NET.roster[i]; if(r&&r.id<m) m=r.id; } return m===NET.id; }
      function mpEndMatch(w, pid){ // the room host calls the verdict — broadcast it, then end locally on the same result
        if(!G.mp||!NET.open){ endGame(pid!=null ? pid===NET.id : w===NET.team); return; }
        NET.send(pid!=null?{t:'over',pid:pid}:{t:'over',w:w});
        endGame(pid!=null ? pid===NET.id : w===NET.team); // w:-1 = nobody wins → false for everyone
      }
      function mpFillSoon(){ if(NET.fillT) return; NET.fillT=setTimeout(function(){ NET.fillT=0; mpBotFill(); },450); } // debounce roster churn
      function mpOnBotSpawned(b){ // spawnBot hook — brand a locally-simmed bot with its wire identity
        if(!G.mp||!NET.open||!mpIsHost()||!b||b._mpId||b.np||b.dead) return;
        var side=b.team===0?NET.team:(1-NET.team); // bot local team -> server side
        if(NET.mode==='coop'){ side=1; } // coop: every sim bot fights for the horde — waves own the spawn ledger, no fill bookkeeping
        else { if(NET.pendingFill[side]<=0){ // the fill slot was canceled (a human took it) — retire the surplus spawn before it fights
          var _si=bots.indexOf(b); if(_si>-1) bots.splice(_si,1); removeBotMesh(b); return; }
          NET.pendingFill[side]--; }
        var q=NET.botIdQ[side]||(NET.botIdQ[side]=[]);
        var id=q.length?q.shift():('b'+NET.id+'x'+(NET.botSeq++)); // dead bots recycle their id — the remote rig revives in place
        b._mpId=id; b._mpSide=side; NET.myBots[id]=b; NET.remotes[id]=b; // remotes lets 'dead' resolve kills BY this bot
        NET.send({t:'botadd',b:{id:id,name:(b.name||'BOT').replace(/^\[SQD] /,''),team:side,char:'op',weap:b.w||'m4'}}); } // [SQD] is a local squad marker — viewers mark friendlies themselves
      function mpBotFill(){
        if(!G.mp||G.state!=='playing'||G.over||NET.mode!=='tdm'||!mpIsHost()) return;
        var h=[0,0]; for(var i=0;i<NET.roster.length;i++){ var p=NET.roster[i]; if(p&&(p.team===0||p.team===1)) h[p.team]++; }
        var have=[0,0]; for(var id in NET.myBots) have[NET.myBots[id]._mpSide]++;
        have[0]+=NET.pendingFill[0]; have[1]+=NET.pendingFill[1]; // include spawns still draining out of spawnQ — botIdQ holds dead slots, not live fighters
        for(var side=0;side<2;side++){
          var want=Math.max(0,Math.min(3-h[side],6-h[side])); // fill to 3v3, never past the 6-man side cap
          var d=want-have[side];
          if(d>0){ NET.pendingFill[side]+=d; spawnLater(Math.max(1,G.wave), side===NET.team?0:1, d); } // drainSpawnQ trickles them in — spawnBot tags each via mpOnBotSpawned
          else if(d<0){ var rm=-d;
            var cancel=Math.min(rm,NET.pendingFill[side]); NET.pendingFill[side]-=cancel; rm-=cancel; // surplus drains are killed in mpOnBotSpawned when they arrive
            var qq=NET.botIdQ[side]||[];
            while(rm>0&&qq.length){ NET.send({t:'bdel',id:qq.shift()}); rm--; } // shed dead reservations before killing live bots
            for(var bid in NET.myBots){ if(rm<=0) break; var mb=NET.myBots[bid];
              if(mb._mpSide!==side) continue; NET.send({t:'bdel',id:bid}); delete NET.myBots[bid]; netDrop(bid); rm--; } } } }

      function startGame(){ if(G.state==='playing'||loading) return; for(var bi=0;bi<BOOT_STEPS.length;bi++) BOOT_STEPS[bi][1](); setMusic(G.prematch>0?'tense':'combat'); } // re-entry guard — double-clicking DEPLOY must not run boot steps twice
      function showKillcamBanner(on){
        var kb=document.getElementById('killcamBanner');
        if(!kb){ kb=document.createElement('div'); kb.id='killcamBanner'; kb.style.cssText='position:fixed;top:14%;left:50%;transform:translateX(-50%);z-index:60;padding:10px 26px;background:rgba(8,10,12,.78);border:1px solid #ff8f12;color:#fff;font:900 22px/1.1 Arial;letter-spacing:4px;text-align:center;pointer-events:none;display:none'; kb.innerHTML='FINAL KILLCAM<small style="display:block;font:700 11px Arial;letter-spacing:2px;color:#ff8f12;margin-top:4px">SLOW MOTION REPLAY</small>'; document.body.appendChild(kb); }
        kb.style.display=on?'block':'none';
      }
      // end-of-match line-up: the winning squad celebrates, the losing side hangs its head
      function stagePodium(won){
        G.podium=null; if(!teamMode()) return;
        var sel=bots.filter(function(b){ return !b.dead && b.team===(won?0:1) && b.mesh.userData.op; }).slice(0,3); if(!sel.length) return;
        var P={x:0,z:20}; G.podium=P;
        bots.forEach(function(b){ if(sel.indexOf(b)<0) b.mesh.visible=false; });
        sel.forEach(function(b,i){ var u=b.mesh.userData; b.pos.set(P.x+(i-(sel.length-1)/2)*1.45,0,P.z+(i===1?-0.4:0)); b.mesh.position.copy(b.pos); b.bodyYaw=(i-(sel.length-1)/2)*-0.18; b.celebrate=won?'win':'lose'; b.crouchHold=0; b.slideT=0; b.crouchT=0; b.reloadT=0; b.signalT=0;
          u.barBg.visible=u.barFg.visible=false; if(u.mark) u.mark.visible=false; });
      }
      function opCeleb(b,u,dt){
        b.canSee=false; b.sprinting=false; opPose(b,u,dt,0,0,0);
        var B=u.B, side=_o2.set(Math.cos(b.bodyYaw),0,-Math.sin(b.bodyYaw));
        if(b.celebrate==='win'){ B.LeftArm.getWorldPosition(_o7); var tgt=_o7.clone().add(_o5.set(0.05,0.55+Math.sin(u.lt*7)*0.07,0.08)); opIK(B.LeftArm,B.LeftForeArm,B.LeftHand,tgt,b.mesh.localToWorld(_o6.set(1,0,-0.5)).clone()); opTurn(B.Head,side,-0.25); }
        else { opTurn(B.Head,side,0.55); opTurn(B.Spine02,side,0.18); }
      }
      function endGame(won){
        G._pendEnd=null; G.slowmoT=0;
        G.state='over'; G.firing=false; G.paused=false; G.spect=false; spectTag(false); G.downed=false; G.bleedT=0; G.revT=0; G._revHold=false; bleedHud(false); G.prematch=0; hidePm(); var _ptm=document.getElementById('pmTimer'); if(_ptm) _ptm.style.display='none';
        if(G.mp) NET.send({t:'end'}); // when everyone reports done, the relay lobbies the room again
        setMusic(null); ambXStop();
        var _nw8=document.getElementById('nadeWarn'); if(_nw8) _nw8.style.display='none'; var _nd8=document.getElementById('nadeDir'); if(_nd8) _nd8.style.opacity='0';
        sSting(won);
        G.gulag=null; G.dropping=false; if(G.buyOpen) closeBuyMenu();
        document.body.classList.remove('lowhp','inMatch');
        var _po2=document.getElementById('pauseOverlay'); if(_po2) _po2.style.display='none';
        var _ob=document.getElementById('objBar'); if(_ob) _ob.style.display='none';
        if(document.exitPointerLock) document.exitPointerLock();
        el('endTitle').innerHTML = won? 'VICTORY' : 'YOU <span>WENT DOWN</span>';
        var mapLbl=(MAPCFG[G.map]?MAPCFG[G.map].label:'');
        var _mpDS=function(mine){ var _k=NET.killsBy||{}; if(mine) return _k[NET.id]|0; var o=0; for(var _i in _k) if((+_i)!==NET.id) o=Math.max(o,_k[_i]|0); return o; };
        el('endSub').textContent = won?
          ((G.mp&&NET.mode==='duel')?'You took the duel '+_mpDS(1)+'–'+_mpDS(0)+' on '+mapLbl+'. Fast hands.':G.mode==='tdm'?'First to 40 on '+mapLbl+' — your team took the match.':G.mode==='dom'?'The clock ran out with your score on top on '+mapLbl+'.':G.mode==='hardpoint'?'First to 150 hill points on '+mapLbl+'. Textbook rotation control.':G.mode==='duel'?'You took the duel 10–'+G.enemyKills+' on '+mapLbl+'. Fast hands.':G.mode==='royale'?'Last one standing on '+mapLbl+' — you outlived the zone and 8 bots.':G.mode==='ctf'?'Your squad took the flag battle '+G.teamKills+'–'+G.enemyKills+' on '+mapLbl+'. Clean runs.':G.mode==='infected'?'You outlasted the outbreak on '+mapLbl+' — the survivors held to the end.':G.mode==='ops'?('Operation '+(MISSIONS[G.ops]?MISSIONS[G.ops].name:'')+' complete — grade '+(G.msnGrade||'B')+' on '+mapLbl+'.'):G.mode==='practice'?'Range session logged on '+mapLbl+' — '+(G.tgtHits||0)+' targets down.':G.mode==='gungame'?'All 12 tiers cleared on '+mapLbl+' — final kill with the '+curW().name+'.':'You held '+mapLbl+' until the clock ran out. Clean work.') :
          ((G.mp&&NET.mode==='duel')?'You dropped the duel '+_mpDS(0)+'–'+_mpDS(1)+' on '+mapLbl+'. Run it back — first to 20.':(G.mp&&NET.mode==='coop')?'The horde overran the squad on wave '+G.wave+' on '+mapLbl+'.':G.mode==='tdm'?'The enemy took the match '+G.enemyKills+'–'+G.teamKills+' on '+mapLbl+'. Re-arm and go again.':G.mode==='gungame'?'You stalled at tier '+(G.kills+1)+' with the '+curW().name+' on '+mapLbl+'. One more run.':G.mode==='duel'?'The bot took the duel '+G.enemyKills+'–'+G.kills+' on '+mapLbl+'. Run it back — first to 10.':G.mode==='royale'?'You went down in the Mini Royale on '+mapLbl+'. Watch the zone next drop.':G.mode==='ctf'?'The enemy out-captured you '+G.enemyKills+'–'+G.teamKills+' on '+mapLbl+'. Cover your carrier.':G.mode==='infected'?'The outbreak got you on '+mapLbl+' — the horde wins.':G.mode==='ops'?'The operation failed on '+mapLbl+'. Dust off and retry.':G.mode==='practice'?'Range session on '+mapLbl+' — '+(G.tgtHits||0)+' targets down.':G.mode==='hardpoint'?'The hill slipped away on '+mapLbl+' at '+G.hpPoints+' points. Rotate earlier next time.':'The bots overran your position on wave '+G.wave+' on '+mapLbl+'. Re-arm and go again.');
        el('stScore').textContent=G.score;
        el('stKills').textContent=G.kills;
        el('stWave').textContent=G.wave;
        el('stAcc').textContent=(G.shots? Math.round(G.hits/G.shots*100):0)+'%';
        var _sh=el('stHeads'); if(_sh) _sh.textContent=G.headshots;
        var _ss=el('stStreak'); if(_ss) _ss.textContent=G.bestStreak;
        if(won&&(G.diff||pickDiff)==='hardened'){ try{ localStorage.setItem('LM_HARD_CLEAR','1'); }catch(e){} markHardened(); el('endSub').textContent+=' Cleared on HARDENED.'; }
        var kcOn=!!(G.lastKC && performance.now()-G.lastKC.t<3500 && G.mode!=='waves');
        G.killcamT=kcOn?2.8:0; G.killcamEnd=performance.now()+2800; if(kcOn) showKillcamBanner(true);
        G._kcStage=function(){ if(G.state!=='over') return; G._kcStage=null; G.killcamT=0; showKillcamBanner(false); stagePodium(won); el('endOverlay').style.display='flex'; el('endCard').style.display='block'; };
        G._kcTO=setTimeout(G._kcStage, kcOn?2800:0);
        if(won){ sBeep(523,0.14,0.12,'triangle'); setTimeout(function(){ sBeep(784,0.2,0.12,'triangle'); },150); }
        else sBeep(160,0.5,0.14,'sawtooth');
      }
      var _endGameReal=endGame;
      endGame=function(won){
        if(G._pendEnd!=null) return; // an end is already slow-moing toward the horn — first call wins
        if(G.mp||reduced||G.state!=='playing'){ _endGameReal(won); return; } // MP guests stay on relay time; reduced-motion skips the effect entirely
        G._pendEnd=won; G.slowmoT=1.15; // the deciding exchange plays out at 0.3x before the horn + killcam
      };

      // Lobby pickers
      function wirePick(id, fn){ var box=el(id); if(!box) return; box.addEventListener('click', function(e){ var b=e.target.closest('button'); if(!b) return; var sib=box.querySelectorAll('button'); for(var i=0;i<sib.length;i++) sib[i].classList.remove('on'); b.classList.add('on'); fn(b.getAttribute('data-v')); }); }
      var pickMode='tdm', pickMap='yard', pickWeap='m4';
      var OPNAMES={assault:'ASSAULT',recon:'RECON',heavy:'HEAVY',ghost:'GHOST'};
      function loadoutText(){
        var optic=LO.optic==='reddot'?'Red Dot':'Iron Sights', mag=LO.mag==='ext'?'Extended Mag':'Standard Mag', grip=LO.grip==='grip'?'Foregrip':'No Grip';
        var perk={none:'No perk',fasthands:'Fast Hands',tough:'Toughness',scav:'Scavenger'}[LO.perk]||'No perk';
        return (WEAPONS[pickWeap]?WEAPONS[pickWeap].name:pickWeap)+' · '+optic+' · '+mag+' · '+grip+' · '+perk+' · '+(LO.nade==='frag3'?'Frag ×3':LO.nade==='mix'?'Frag + Stun':LO.nade==='smk'?'Frag + Smoke':'Frag ×2');
      }
      /* V2 — overhead map preview + detail card, drawn from the map's real colliders */
      function renderMapCard(key){
        var c=MAPCFG[key]; if(!c) return;
        var set=function(id,t){ var e=el(id); if(e) e.textContent=t; };
        set('mcName',c.label); set('mcDesc',c.desc);
        set('mcEnv',(c.env||'').toUpperCase()); set('mcSize',c.size? c.size[0]+' × '+c.size[1]+' m':'');
        set('mcPlayers',(c.players||'')+' PLAYERS'); set('mcWeather',((c.weather||'')+' · '+(c.time||'')).toUpperCase());
        var cv=el('mapPrev'); if(cv) drawMapPrev(cv, key);
      }
      // overhead preview, drawn from the map's real colliders — shared by the solo
      // lobby's detail card and the MP room's mini map
      function drawMapPrev(cv, key){
        var c=MAPCFG[key]; if(!c||!cv) return; var g=cv.getContext('2d'), S=cv.width;
        var bb=c.bounds||[-29.4,-29.4,29.4,29.4];
        var w=bb[2]-bb[0], h=bb[3]-bb[1], sc=Math.min((S-14)/w,(S-14)/h), ox=(S-w*sc)/2-bb[0]*sc, oz=(S-h*sc)/2-bb[1]*sc;
        g.clearRect(0,0,S,S);
        g.fillStyle='rgba(14,18,22,.92)'; g.fillRect(0,0,S,S);
        g.strokeStyle='rgba(255,255,255,.32)'; g.lineWidth=1; g.strokeRect(ox,oz,w*sc,h*sc);
        var list=(mapExtras[key]&&mapExtras[key].colliders)||[];
        if(key==='yard') list=baseColliders.concat(list);
        g.fillStyle='rgba(150,160,140,.55)';
        for(var i=0;i<list.length;i++){ var cl=list[i];
          if(cl.hw>11&&cl.hd>11) continue; // skip giant boundary shells
          g.fillRect((cl.x-cl.hw)*sc+ox,(cl.z-cl.hd)*sc+oz,Math.max(1,cl.hw*2*sc),Math.max(1,cl.hd*2*sc)); }
        var sp=c.spawn||[0,24];
        g.fillStyle='#3aa0ff'; g.beginPath(); g.arc(sp[0]*sc+ox,sp[1]*sc+oz,3.4,0,7); g.fill();
      }
      function refreshPills(){
        var mc=(pickMode==='ops'&&MISSIONS[pickOps])?{label:MISSIONS[pickOps].name,goal:'COMPLETE THE OBJECTIVES',desc:MISSIONS[pickOps].brief,tag:'OPERATION'}:(MODECFG[pickMode]||MODECFG.tdm), mp=MAPCFG[pickMap]||MAPCFG.yard;
        var pm=document.getElementById('pillMode'); if(pm) pm.textContent=mc.label;
        var pg=document.getElementById('pillGoal'); if(pg) pg.textContent=mc.goal;
        var pmp=document.getElementById('pillMap'); if(pmp) pmp.textContent=mp.label;
        var pw=document.getElementById('pillWeap'); if(pw) pw.textContent=(WEAPONS[pickWeap]?WEAPONS[pickWeap].name+' · '+WEAPONS[pickWeap].type:'');
        var md=document.getElementById('modeDesc'); if(md) md.textContent=mc.desc+' Difficulty: '+(DIFFS[pickDiff]?DIFFS[pickDiff].label:pickDiff)+'.';
        var bm=document.getElementById('briefMapName'); if(bm) bm.textContent=mp.label;
        var bn=document.getElementById('briefModeName'); if(bn) bn.textContent=mc.label;
        // brief card wears the map's biome — sky gradient into darkened ground band
        var bv=document.querySelector('.briefVisual'); if(bv){
          var hx=function(n){ n=(n>>>0)||0; return '#'+('00000'+n.toString(16)).slice(-6); };
          var g=(mp.groundCol||0x5c6b48)>>>0;
          g=((((g>>16)&255)*0.55)|0)<<16 | ((((g>>8)&255)*0.55)|0)<<8 | (((g&255)*0.55)|0);
          bv.style.setProperty('--bvA',hx(mp.skyTop||0x2f7fd0));
          bv.style.setProperty('--bvB',hx(mp.skyBot||0x7db9e8));
          bv.style.setProperty('--bvG',hx(g));
          bv.style.backgroundImage='linear-gradient(180deg,rgba(4,10,18,.10) 30%,rgba(3,9,16,.78) 82%),url("assets/ui/thumbs/'+(mp.id||'yard')+'.png")';
        }
        var bg=document.getElementById('briefGoal'); if(bg) bg.textContent=mc.goal;
        var lf=document.getElementById('lfLine'); if(lf) lf.innerHTML=mc.label+' <span>·</span> '+mp.label+' <span>·</span> '+(DIFFS[pickDiff]?DIFFS[pickDiff].label:'');
        var cm=document.getElementById('lfChipMode'); if(cm) cm.textContent=mc.label;
        var cp2=document.getElementById('lfChipMap'); if(cp2) cp2.textContent=mp.label;
        var cd=document.getElementById('lfChipDiff'); if(cd) cd.textContent=(DIFFS[pickDiff]?DIFFS[pickDiff].label:'').toUpperCase();
        var cw=document.getElementById('lfChipWeap'); if(cw) cw.textContent=(WEAPONS[pickWeap]?WEAPONS[pickWeap].name:'').toUpperCase();
        var ls=document.getElementById('loadoutSummary'); if(ls) ls.textContent=loadoutText()+' — change it in the LOADOUT tab.';
        var ro=document.getElementById('rosterOp'); if(ro) ro.textContent=OPNAMES[LO.op]||'ASSAULT';
        var ms=document.getElementById('menuOpSub'); if(ms) ms.textContent=(OPNAMES[LO.op]||'ASSAULT')+' · READY';
        var mt2=document.getElementById('modeTag'); if(mt2 && G.state!=='playing') mt2.textContent=mc.tag+' · '+mp.label;
        // BR map guidance — large arenas get a green "recommended" frame in royale, plus a one-line hint
        var isBR=!!(MAPCFG[pickMap]&&MAPCFG[pickMap].zoneR);
        var brBtns=document.querySelectorAll('#mapPick button[data-br]');
        for(var brb=0;brb<brBtns.length;brb++) brBtns[brb].classList.toggle('rec', pickMode==='royale');
        var mh=document.getElementById('mapHint');
        if(mh) mh.innerHTML = pickMode==='royale'
          ? (isBR ? '<b>RECOMMENDED</b> — this large arena is built for Mini Royale.'
                  : 'Mini Royale runs on every map — <b>THE VALLEY</b> and <b>REGION ZERO</b> below are the dedicated large arenas.')
          : (isBR ? 'Large arena — '+mc.label+' plays here, but <b>MINI ROYALE</b> is the featured mode.' : '');
        renderMapCard(pickMap);
      }
      /* Menu tabs */
      (function(){ var tabs=document.getElementById('menuTabs'); if(!tabs) return;
        tabs.addEventListener('click', function(e){ var b=e.target.closest('button'); if(!b) return;
          var bs=tabs.querySelectorAll('button'); for(var i=0;i<bs.length;i++) bs[i].classList.remove('on'); b.classList.add('on');
          var panels=document.querySelectorAll('.menuPanel'); for(var j=0;j<panels.length;j++) panels[j].classList.remove('on');
          var p=document.getElementById('panel-'+b.getAttribute('data-tab')); if(p) p.classList.add('on'); try{ LOBBY_OP.attach(); }catch(e){}
          if(b.getAttribute('data-tab')==='leader') renderLeaderboard();
        }); })();
      /* V2 — local leaderboard: real synced players only (never fabricated) */
      function renderLeaderboard(){
        var host=el('lbRows'); if(!host) return;
        host.innerHTML='<div class="lbEmpty">Loading…</div>';
        apiCall('GET','/api/leaderboard').then(function(r){
          var rows=(r&&r.rows)||[];
          if(!rows.length){ host.innerHTML='<div class="lbEmpty">No synced players yet — finish a match while signed in or as a named guest, and your career stats appear here.</div>'; return; }
          host.innerHTML='';
          rows.forEach(function(row,i){
            var me=row.id===acctId();
            var d=document.createElement('div'); d.className='lbRow'+(me?' you':'');
            d.innerHTML='<span class="r">'+(i+1)+'</span><span class="n">'+(me?'★ ':'')+String(row.name||row.id).replace(/[<>&]/g,'')+'</span><span class="s">'+row.xp+' XP · '+row.kills+' elims · '+row.wins+'W/'+row.matches+'M</span>';
            host.appendChild(d);
          });
        }).catch(function(){ host.innerHTML='<div class="lbEmpty">Progress server offline — leaderboard needs the sync server (npm start). Your local stats are on the PROFILE tab.</div>'; });
      }
      /* Unlock gating — session level from CAREER (defined in v8 block below, read lazily) */
      function curLevel(){ try{ return lvlOf(CAREER.xp); }catch(e){ return 1; } }
      var WEAP_LVL={m4:1,smg:2,shotgun:2,sniper:3,revolver:5}, OP_LVL={assault:1,recon:2,heavy:3,ghost:4};
      function refreshUnlocks(){
        var L=curLevel();
        var wb=document.querySelectorAll('#weapPick button'); for(var i=0;i<wb.length;i++){ var need=WEAP_LVL[wb[i].getAttribute('data-v')]||1; wb[i].classList.toggle('locked', L<need); }
        var ob=document.querySelectorAll('#opPick button'); for(var j=0;j<ob.length;j++){ var nd=OP_LVL[ob[j].getAttribute('data-v')]||1; ob[j].classList.toggle('locked', L<nd); }
        var un=document.getElementById('unlockNote'); if(un) un.textContent = L<3 ? 'You are Level '+L+'. '+(L<2?'Reach Level 2 to unlock the RUS SMG, BY15 and Recon.':'Reach Level 3 to unlock the DL Q33 sniper and Heavy.') : (L<4?'Level '+L+' — DL Q33 unlocked. Level 4 unlocks Ghost.':'Level '+L+' — everything unlocked.');
      }
      function wireGuarded(id, fn, lvlMap){
        var box=el(id); if(!box) return;
        box.addEventListener('click', function(e){ var b=e.target.closest('button'); if(!b) return; var v=b.getAttribute('data-v');
          var need=lvlMap? (lvlMap[v]||1):1;
          if(curLevel()<need){ var note=document.getElementById(id==='opPick'?'opNote':'unlockNote'); if(note) note.textContent='Locked — reach Level '+need+' first. Earn XP by playing matches (Profile tab shows your progress).'; sBeep(160,0.15,0.1,'sawtooth'); return; }
          var sib=box.querySelectorAll('button'); for(var i=0;i<sib.length;i++) sib[i].classList.remove('on'); b.classList.add('on'); fn(v); });
      }
      wirePick('modePick', function(v){ pickMode=v; pickOps=''; var ob=document.querySelectorAll('#opsPick button'); for(var oi=0;oi<ob.length;oi++) ob[oi].classList.toggle('on', !ob[oi].getAttribute('data-v')); refreshPills(); });
      (function(){ var ob=el('opsPick'); if(!ob) return; ob.addEventListener('click', function(e){
        var b=e.target.closest('button'); if(!b) return;
        var sib=ob.querySelectorAll('button'); for(var i=0;i<sib.length;i++) sib[i].classList.remove('on'); b.classList.add('on');
        pickOps=b.getAttribute('data-v')||'';
        if(pickOps){ pickMode='ops'; var ms=MISSIONS[pickOps];
          if(ms){ pickMap=ms.map; prewarmMap(ms.map); var mb=document.querySelector('#mapPick button[data-v="'+ms.map+'"]'); if(mb){ var s2=mb.parentNode.querySelectorAll('button'); for(var j=0;j<s2.length;j++) s2[j].classList.remove('on'); mb.classList.add('on'); } }
          var mpb=document.querySelectorAll('#modePick button'); for(var k=0;k<mpb.length;k++) mpb[k].classList.remove('on');
        } else { pickMode='tdm'; var tb=document.querySelector('#modePick button[data-v="tdm"]'); if(tb) tb.classList.add('on'); }
        refreshPills();
      }); })();
      wirePick('mapPick', function(v){ pickMap=v; refreshPills(); prewarmMap(v); });
      setTimeout(function(){ try{ prewarmMap(pickMap); }catch(e){} },1600); // default map warms during lobby idle
      /* DEATHBOX lobby furniture — numbered mode cards, NOW-PLAYING radio, activity ticker */
      var _mpb=document.querySelectorAll('#modePick button');
      for(var _mni=0;_mni<_mpb.length;_mni++) _mpb[_mni].style.setProperty('--mn','"'+(_mni<9?'0':'')+(_mni+1)+'"');
      var _rsk=el('radioSkip'); if(_rsk) _rsk.addEventListener('click', function(e){ e.stopPropagation(); audio();
        if(MUS.live!=='menu') return;
        if(MQF.el) mqNext(); else if(MUSQ.iv){ MUSQ.round=99; mqAdvance(); } });
      (function tickerBuild(){
        var box=document.getElementById('tickerIn'); if(!box) return;
        function draw(tail){
          var evs=[];
          // real session data rides the front of the ticker — you in the feed, not just bots
          try{ var rl=lvlOf(CAREER.xp);
            if(CAREER.matches>0) evs.push('<span><b>'+(ACCT.name||'YOU')+'</b> — '+CAREER.matches+' match'+(CAREER.matches>1?'es':'')+' · '+CAREER.wins+'W · level '+rl+' '+rankName(rl)+'</span>');
            var lm0=(typeof restoreLastMatch==='function')?restoreLastMatch():null;
            if(lm0) evs.push('<span>last deployment: <b>'+(lm0.won?'VICTORY':'DEFEAT')+'</b> on '+(lm0.map||'?')+' — '+(lm0.kills||0)+' elims</span>');
            evs.push('<span><i>'+['Tip: slide cancels sprint recovery','Tip: stun bangs [B] freeze a push','Tip: UAV at 3 streak pings the minimap','Tip: T toggles third person','Tip: headshots pay +5 XP each'][((Math.random()*5)|0)]+'</i></span>');
          }catch(e){}
          evs=evs.concat(tail||[]);
          var half=evs.join('<em>·</em>');
          box.innerHTML=half+'<em>·</em>'+half+'<em>·</em>'; // duplicated → seamless -50% loop
        }
        var fake=[]; for(var i=0;i<14;i++){ var nm=BOT_NAMES[(Math.random()*BOT_NAMES.length)|0];
          fake.push('<span><b>'+nm+'</b> just reached level '+(2+((Math.random()*80)|0))+'</span>'); }
        draw(fake); // paint now — real rows swap in when the API answers
        setTimeout(function(){ apiCall('GET','/api/leaderboard').then(function(r){
          var rows=(r&&r.rows)||[]; if(!rows.length) return;
          draw(rows.slice(0,12).map(function(row,j){ return '<span>#'+(j+1)+' <b>'+String(row.name||row.id).replace(/[<>&]/g,'')+'</b> — '+row.xp+' XP · '+row.kills+' elims · '+row.wins+'W</span>'; }));
        }).catch(function(){}); },0); // defer past API_BASE's assignment below — a synchronous call sees a hoisted-undefined var
      })();
      (function mpStatsPoll(){
        function tick(){
          apiCall('GET','/api/mpstats').then(function(r){
            if(!r) return; NET.online=+r.online|0; NET.rooms=(r.rooms)||[];
            var c=document.querySelector('.featCard[data-mp] i');
            if(c && !NET.ws && !NET.inRoom) c.textContent = r.online>0 ? (r.online+' ONLINE · '+(NET.rooms.length)+' ROOM'+(NET.rooms.length===1?'':'S')) : 'FIND A ROOM';
            var sub=el('mpRoomSub'); if(sub && NET.inRoom && r.online>0) sub.setAttribute('data-online', r.online+' ONLINE');
          }).catch(function(){});
        }
        setTimeout(tick,0); setInterval(tick, 10000); // same deferral — API_BASE assigns later in this IIFE
      })();
      var RANKNAMES=['RECRUIT','PRIVATE','PVT FIRST CLASS','CORPORAL','SERGEANT','STAFF SGT','SGT MAJOR','LIEUTENANT','CAPTAIN','MAJOR','COLONEL','BRIGADIER','GENERAL'];
      function rankName(l){ return RANKNAMES[Math.min(RANKNAMES.length-1,Math.floor((l-1)/4))]; }
      /* Competitive rank — SR (skill rating) won/lost by MP match verdict, split into
         CoD-style divisions of three tiers. Separate from level: level is time served
         and never drops, SR is performance and falls on losses. */
      var SR_DIVS=[{n:'RECRUIT',lo:0},{n:'VETERAN',lo:300},{n:'ELITE',lo:900},{n:'MASTER',lo:1800},{n:'LEGEND',lo:3000}];
      function rankTier(sr){ sr=Math.max(0,sr|0); var d=0; for(var i=0;i<SR_DIVS.length;i++) if(sr>=SR_DIVS[i].lo) d=i;
        var div=SR_DIVS[d], next=d+1<SR_DIVS.length?SR_DIVS[d+1].lo:1e9, bw=Math.max(1,(next-div.lo)/3);
        var ti=div.n==='LEGEND'?0:Math.min(2,(sr-div.lo)/bw|0), t=['','I','II','III'][ti+(div.n==='LEGEND'?0:1)]||'';
        return {name:div.n, tier:t, label:div.n+(t?' '+t:''), lo:div.lo, next:next, nextN:d+1<SR_DIVS.length?SR_DIVS[d+1].n:null, prog:Math.min(1,(sr-div.lo)/Math.max(1,next-div.lo))}; }
      wireGuarded('weapPick', function(v){ pickWeap=v; refreshPills(); try{ LOBBY_OP.setWeapon(v); }catch(e){} }, WEAP_LVL);
      wirePick('diffPick', function(v){ pickDiff=v; refreshPills(); });
      var pickHC=false; var _hcb=document.getElementById('hcBtn'); if(_hcb) _hcb.addEventListener('click', function(){ pickHC=!pickHC; _hcb.classList.toggle('on',pickHC); sBeep(pickHC?520:380,0.06,0.05,'square'); }); // self-imposed handicap — halves YOUR hp, strips YOUR map/health HUD; bots halve too in solo
      function markHardened(){ try{ if(localStorage.getItem('LM_HARD_CLEAR')==='1'){ var hb=document.querySelector('#diffPick button[data-v="hardened"]'); if(hb&&hb.textContent.indexOf('★')<0) hb.textContent+=' ★'; } }catch(e){} }
      markHardened(); // star the tier on the picker once you've cleared it
      wirePick('opticPick', function(v){ LO.optic=v; refreshPills(); });
      wirePick('magPick', function(v){ LO.mag=v; refreshPills(); });
      wirePick('gripPick', function(v){ LO.grip=v; refreshPills(); });
      wirePick('perkPick', function(v){ LO.perk=v; refreshPills(); });
      wirePick('nadePick', function(v){ LO.nade=v; refreshPills(); });
      wireGuarded('opPick', function(v){ LO.op=v; var av=document.getElementById('menuAvatar'); if(av) av.textContent=(OPNAMES[v]||'L').charAt(0); var pt=document.querySelector('#playerTag .pname'); refreshPills(); }, OP_LVL);
      wirePick('charPick', function(v){ LO.char=v; refreshPills(); sBeep(600,0.05,0.04,'square'); });
      // ── weapon skins — procedural wraps, unlocked by rank ──
      var _skinPrevC={};
      function skinPreviewUrl(s){ if(!s.pal) return 'none'; if(!_skinPrevC[s.id]){ var u=''; try{ var src=skinCanvas(s), c2=document.createElement('canvas'); c2.width=32; c2.height=32; c2.getContext('2d').drawImage(src,0,0,32,32); u=c2.toDataURL?c2.toDataURL():''; }catch(e){} _skinPrevC[s.id]=u; } return _skinPrevC[s.id]?('url('+_skinPrevC[s.id]+')'):'none'; }
      function renderSkinPick(){
        var host=el('skinPick'); if(!host) return; host.innerHTML='';
        var lv=curLevel();
        // equipped but now locked (e.g. a save that predates the level gate) — back to issue
        for(var si=0;si<SKINS.length;si++) if(SKINS[si].id===LO.skin && lv<SKINS[si].lvl){ LO.skin='issue'; try{ applySkin(); }catch(e){} break; }
        SKINS.forEach(function(s){
          var locked=lv<s.lvl;
          var b=document.createElement('button'); b.type='button';
          b.className='skinSw'+(LO.skin===s.id?' on':'')+(locked?' lock':'');
          b.innerHTML='<span class="swTex" style="background:'+(s.pal?'':'linear-gradient(135deg,#22262a,#33383e)')+';'+(s.pal?('background-image:'+skinPreviewUrl(s)+';background-size:cover;'):'')+'"></span>'
            +'<span class="swName">'+s.name+'</span>'
            +'<span class="swRar r-'+s.rar.toLowerCase()+'">'+s.rar+'</span>'
            +(locked?'<span class="swLock">LV '+s.lvl+'</span>':'');
          b.title=s.name+' — '+s.rar+(locked?' · unlocks at rank '+s.lvl:'');
          b.addEventListener('click', function(){
            if(locked){ sBeep(160,0.15,0.1,'sawtooth'); lmToast(s.name+' unlocks at LV '+s.lvl+' — keep ranking up.'); return; }
            LO.skin=s.id; try{ applySkin(); }catch(e){} renderSkinPick(); sBeep(640,0.05,0.04,'square'); saveProgress();
          });
          host.appendChild(b);
        });
      }
      renderSkinPick();
      var _skUnlock=refreshUnlocks; refreshUnlocks=function(){ _skUnlock(); renderSkinPick(); };
      refreshPills(); refreshUnlocks();
      // ── pre-match class panel (COD prematch lobby) ──
      var PM_CUR={pmWeap:function(){return G.weapon;},pmOptic:function(){return LO.optic;},pmMag:function(){return LO.mag;},pmGrip:function(){return LO.grip;},pmPerk:function(){return LO.perk;},pmNade:function(){return LO.nade;},pmOp:function(){return LO.op;}};
      function pmSync(){ Object.keys(PM_CUR).forEach(function(id){ var row=el(id); if(!row) return; var cur=PM_CUR[id](); var btns=row.querySelectorAll('button');
        for(var i=0;i<btns.length;i++){ var v=btns[i].getAttribute('data-v'); btns[i].classList.toggle('on', v===cur);
          if(id==='pmWeap') btns[i].classList.toggle('locked', curLevel()<(WEAP_LVL[v]||1));
          if(id==='pmOp') btns[i].classList.toggle('locked', curLevel()<(OP_LVL[v]||1)); } }); }
      function pmApply(){ G.ammo=curMag(); G.reserve=Math.round(WEAPONS[G.weapon].reserve*(LO.perk==='scav'?1.5:1)*(LO.nade==='frag3'?0.75:1)); G.nades=(LO.nade==='frag3'?3:(LO.nade==='mix'||LO.nade==='smk')?1:2); G.stuns=(LO.nade==='mix'?2:0); G.smokes=(LO.nade==='smk'?2:0); G.hp=maxHp(); buildGun(G.weapon); G.weapRaise=1; updateAmmoHUD(); var nn=el('nadeNum'); if(nn) nn.textContent=G.nades; var sn=el('stunNum'); if(sn) sn.textContent=(G.stuns||G.smokes||0); var sb=el('stunBox'); if(sb) sb.style.display=(G.stuns||G.smokes)>0?'block':'none'; var tl=el('tacLbl'); if(tl) tl.textContent=G.stuns>0?'STUN':'SMOKE'; updateLoadoutBar(); }
      function showPm(){ var p=el('pmOverlay'); if(!p||G.prematch<=0) return; p.style.display='flex'; pmSync(); if(document.exitPointerLock) document.exitPointerLock(); }
      function hidePm(){ var p=el('pmOverlay'); if(p) p.style.display='none'; }
      function togglePm(){ var p=el('pmOverlay'); if(!p||G.prematch<=0) return; if(p.style.display==='none') showPm(); else hidePm(); }
      (function(){
        function bindPm(id, fn, lvlMap){ var row=el(id); if(!row) return;
          row.querySelectorAll('button').forEach(function(b){ b.addEventListener('click', function(){
            var v=b.getAttribute('data-v');
            if(lvlMap && curLevel()<(lvlMap[v]||1)){ sBeep(160,0.15,0.1,'sawtooth'); return; }
            fn(v); pmSync(); sBeep(520,0.05,0.04,'square'); refreshPills(); try{ saveProgress(); }catch(e){}
          }); });
        }
        bindPm('pmWeap', function(v){ if(G.mode==='gungame'){ feedMsg('Gun Game — weapon is locked to the ladder'); sBeep(160,0.15,0.1,'sawtooth'); return; } pickWeap=v; switchWeapon(v,true); pmApply(); }, WEAP_LVL);
        bindPm('pmOptic', function(v){ LO.optic=v; pmApply(); });
        bindPm('pmMag', function(v){ LO.mag=v; pmApply(); });
        bindPm('pmGrip', function(v){ LO.grip=v; pmApply(); });
        bindPm('pmPerk', function(v){ LO.perk=v; pmApply(); });
        bindPm('pmNade', function(v){ LO.nade=v; pmApply(); });
        bindPm('pmOp', function(v){ LO.op=v; var av=el('menuAvatar'); if(av) av.textContent=(OPNAMES[v]||'L').charAt(0); pmApply(); }, OP_LVL);
        var pr=el('pmReady'); if(pr) pr.addEventListener('click', hidePm);
      })();
      var sensRange=el('sensRange');
      if(sensRange) sensRange.addEventListener('input', function(){ G.sens=sensRange.value/100; var sv=el('sensVal'); if(sv) sv.textContent=sensRange.value+'%'; });
      var aaBtn=el('aaBtn');
      if(aaBtn){ aaBtn.textContent='AUTO AIM: '+(G.autoAim?'ON':'OFF');
        aaBtn.addEventListener('click', function(){ G.autoAim=!G.autoAim; aaBtn.textContent='AUTO AIM: '+(G.autoAim?'ON':'OFF'); if(!G.autoAim){ G.aimLock=null; var ch=el('crosshair'); if(ch) ch.classList.remove('aaLock'); } }); }
      var muteBtn=el('muteBtn');
      if(muteBtn) muteBtn.addEventListener('click', function(){ MUTED=!MUTED; muteBtn.textContent='SOUND: '+(MUTED?'OFF':'ON'); if(!MUTED) audio(); });
      var qualHigh=true, qualBtn=el('qualBtn');
      // Graphics preset switch: LOW/MED/HIGH/ULTRA — each measurably changes render workload
      // (pixel ratio, shadow map on/off+resolution, env lighting intensity, texture anisotropy).
      function applyPreset(p){
        qPreset=QDEF[p]?p:'HIGH'; var q=QDEF[qPreset]; qualHigh=!!q.sh;
        if(qualBtn) qualBtn.textContent='GRAPHICS: '+qPreset;
        renderer.shadowMap.enabled=!!q.sh;
        sun.castShadow=!!q.sh;
        if(q.res&&sun.shadow.mapSize.x!==q.res){ sun.shadow.mapSize.set(q.res,q.res); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
        if('environmentIntensity' in scene) scene.environmentIntensity=q.env;
        _pbrTex.forEach(function(t){ t.anisotropy=Math.min(q.an,(renderer.capabilities&&renderer.capabilities.getMaxAnisotropy)?renderer.capabilities.getMaxAnisotropy():q.an); });
        setPx();
        scene.traverse(function(o){ if(o.material) o.material.needsUpdate=true; });
      }
      if(qualBtn) qualBtn.addEventListener('click', function(){
        applyPreset(QPRESETS[(QPRESETS.indexOf(qPreset)+1)%QPRESETS.length]);
        saveProgress();
      });
      // Phones start on LOW graphics so the frame rate stays smooth on mobile GPUs —
      // tap Settings → GRAPHICS to step up through MEDIUM/HIGH/ULTRA.
      if(isTouch && qualBtn) applyPreset('LOW'); else if(qualBtn) qualBtn.textContent='GRAPHICS: '+qPreset;
      /* V2 settings — volume buses, render scale, motion, HUD scale, invert-Y */
      function applyVolSliders(m,s,a,mu,v){
        function set(id,v2){ var r=el(id), t=el(id+'Val'); if(r) r.value=Math.round(v2*100); if(t) t.textContent=Math.round(v2*100)+'%'; }
        set('volMaster',m); set('volSfx',s); set('volAmb',a); set('volMus',mu==null?VOL.mus:mu); set('volVox',v==null?VOL.vox:v);
      }
      function setPx(){ var q=QDEF[qPreset]; var cap=Math.min(window.devicePixelRatio||1,q.cap); renderer.setPixelRatio(Math.max(0.6,cap)*(typeof perfScale!=='undefined'?perfScale:1)*(G.rs||1)); }
      function wireVol(id,key){ var s=el(id); if(!s) return; s.addEventListener('input', function(){ VOL[key]=s.value/100; var t=el(id+'Val'); if(t) t.textContent=s.value+'%'; applyVol(); saveProgress(); }); }
      wireVol('volMaster','master'); wireVol('volSfx','sfx'); wireVol('volAmb','amb'); wireVol('volMus','mus'); wireVol('volVox','vox');
      var pSens=el('pauseSens'); if(pSens){ pSens.value=Math.round(G.sens*100); pSens.addEventListener('input', function(){ G.sens=pSens.value/100; var sv=el('sensVal'); if(sv) sv.textContent=pSens.value+'%'; var sr=el('sensRange'); if(sr) sr.value=pSens.value; saveProgress(); }); }
      var pVol=el('pauseVol'); if(pVol){ pVol.value=Math.round(VOL.master*100); pVol.addEventListener('input', function(){ VOL.master=pVol.value/100; applyVol(); var mr=el('volMaster'), mt=el('volMasterVal'); if(mr) mr.value=pVol.value; if(mt) mt.textContent=pVol.value+'%'; saveProgress(); }); }
      var pSensV=el('pauseSensVal'), pVolV=el('pauseVolVal'); // live % labels on the pause sliders
      if(pSens&&pSensV) pSens.addEventListener('input', function(){ pSensV.textContent=pSens.value+'%'; });
      if(pVol&&pVolV) pVol.addEventListener('input', function(){ pVolV.textContent=pVol.value+'%'; });
      var rsR=el('rsRange'); if(rsR) rsR.addEventListener('input', function(){ G.rs=rsR.value/100; var v=el('rsVal'); if(v) v.textContent=rsR.value+'%'; setPx(); saveProgress(); });
      function applyHudScale(){ var hud=el('hud'); if(hud) hud.style.zoom=G.hudS||1; }
      var hsR=el('hudScale'); if(hsR) hsR.addEventListener('input', function(){ G.hudS=hsR.value/100; applyHudScale(); var t=el('hudScaleVal'); if(t) t.textContent=hsR.value+'%'; saveProgress(); });
      function setTpsBtn(){ var b=el('tpsBtn'); if(b) b.textContent='CAMERA: '+(G.tps?'THIRD PERSON':'FIRST PERSON'); }
      G.tps=true; // third-person is the default view — T or the lobby button falls back to FPS
      var tpB=el('tpsBtn'); if(tpB){ setTpsBtn(); tpB.addEventListener('click', function(){ G.tps=!G.tps; setTpsBtn(); saveProgress(); }); }
      var iyB=el('invYBtn'); if(iyB) iyB.addEventListener('click', function(){ G.invY=!G.invY; iyB.textContent='INVERT LOOK Y: '+(G.invY?'ON':'OFF'); saveProgress(); });
      var rmB=el('rmBtn'); if(rmB){ rmB.textContent='REDUCED MOTION: '+(reduced?'ON':'OFF'); rmB.addEventListener('click', function(){ reduced=!reduced; rmB.textContent='REDUCED MOTION: '+(reduced?'ON':'OFF'); saveProgress(); }); }
      var dnB=el('dnBtn'); if(dnB){ dnB.textContent='DAMAGE NUMBERS: '+(G.dmgNums!==false?'ON':'OFF'); dnB.addEventListener('click', function(){ G.dmgNums=G.dmgNums===false; dnB.textContent='DAMAGE NUMBERS: '+(G.dmgNums?'ON':'OFF'); saveProgress(); }); }
      var afB=el('afBtn'); if(afB){ afB.textContent='AUTO FIRE: '+(G.autoFire?'ON':'OFF'); afB.addEventListener('click', function(){ G.autoFire=!G.autoFire; afB.textContent='AUTO FIRE: '+(G.autoFire?'ON':'OFF'); saveProgress(); }); }
      var gyB=el('gyroBtn'); if(gyB){ gyB.textContent='GYRO AIM: '+(G.gyro?'ON':'OFF'); gyB.addEventListener('click', function(){ G.gyro=!G.gyro;
        if(G.gyro && typeof DeviceOrientationEvent!=='undefined' && DeviceOrientationEvent.requestPermission){ DeviceOrientationEvent.requestPermission().then(function(r){ if(r!=='granted'){ G.gyro=false; gyB.textContent='GYRO AIM: OFF'; } }).catch(function(){ G.gyro=false; gyB.textContent='GYRO AIM: OFF'; }); } // iOS needs a gesture-gated permission ask — the toggle click is the gesture
        gyB.textContent='GYRO AIM: '+(G.gyro?'ON':'OFF'); saveProgress(); }); }
      var fpsBoxOn=false, fpsBox=el('fpsBox'), fpsBoxT=0, framePrev=0, ftBuf=[];
      var fb2=el('fpsBtn'); if(fb2) fb2.addEventListener('click', function(){ fpsBoxOn=!fpsBoxOn; if(fpsBox) fpsBox.style.display=fpsBoxOn?'block':'none'; fb2.textContent='FPS OVERLAY: '+(fpsBoxOn?'ON':'OFF'); });
      // phones: request fullscreen + lock landscape from the deploy gesture (iOS falls back to the rotate overlay)
      function tryLandscapeLock(){ if(!isTouch) return;
        try{ var de=document.documentElement;
          var doLock=function(){ try{ if(screen.orientation&&screen.orientation.lock){ var p=screen.orientation.lock('landscape'); if(p&&p.catch) p.catch(function(){}); } }catch(e){} };
          if(de.requestFullscreen && !document.fullscreenElement){ var r=de.requestFullscreen(); if(r&&r.then) r.then(doLock,doLock); else doLock(); } else doLock();
        }catch(e){} }
      el('startBtn').addEventListener('click', function(){ tryLandscapeLock(); startGame(); });
      el('againBtn').addEventListener('click', function(){ tryLandscapeLock();
        if(G.mp&&NET.open){ NET.send({t:'ready',on:true}); el('endOverlay').style.display='none'; el('endCard').style.display='none'; mpRoomShow(); return; } // MP 'play again' = ready up — the room restarts when the lobby fills
        startGame(); });
      function backToLobby(){
        G.podium=null; G.killcamT=0; showKillcamBanner(false); G.prematch=0; hidePm(); var _ptm2=document.getElementById('pmTimer'); if(_ptm2) _ptm2.style.display='none';
        G.state='menu'; G.paused=false; G.firing=false;
        setMusic('menu'); setAmbience(null); ambXStop(); warDress(null);
        for(var bi=0;bi<bots.length;bi++) removeBotMesh(bots[bi]); bots.length=0; spawnQ.length=0; clearTags(); netLeave();
        if(tpsBot) tpsBot.mesh.visible=false;
        if(hpRing) hpRing.visible=false; if(hpPost) hpPost.visible=false; if(zoneMesh) zoneMesh.visible=false;
        document.body.classList.remove('lowhp','scoped','inMatch');
        var po3=document.getElementById('pauseOverlay'); if(po3) po3.style.display='none';
        el('endOverlay').style.display='none'; el('endCard').style.display='none';
        var ob3=document.getElementById('objBar'); if(ob3) ob3.style.display='none';
        el('startOverlay').style.display='flex'; el('startOverlay').classList.remove('lobbyLeaving');
        var fv3=document.getElementById('fadeVeil'); if(fv3) fv3.classList.remove('on');
        var so3=document.getElementById('spawnObj'); if(so3) so3.classList.remove('show');
        refreshPills(); refreshUnlocks(); try{ renderLastMatch(); renderCareer(); }catch(e){}
        if(document.exitPointerLock) document.exitPointerLock();
      }
      /* UI foley — clicks on menu overlay buttons only (HUD/gameplay buttons stay silent) */
      ['startOverlay','endOverlay','pauseOverlay','pmOverlay'].forEach(function(id){ var ov=el(id); if(!ov) return;
        ov.addEventListener('click', function(e){ if(e.target.closest('button')) sUIClick(); });
        ov.addEventListener('mouseover', function(e){ if(e.target.closest('button')) sUIHover(); }); });
      var lb=el('lobbyBtn'); if(lb) lb.addEventListener('click', backToLobby);
      var rb=el('resumeBtn'); if(rb) rb.addEventListener('click', togglePause);
      var rs=el('restartBtn'); if(rs) rs.addEventListener('click', function(){ tryLandscapeLock(); var po4=document.getElementById('pauseOverlay'); if(po4) po4.style.display='none'; G.paused=false; startGame(); });
      var qb=el('quitBtn'); if(qb) qb.addEventListener('click', backToLobby);

      /* ================= Lobby operator — COD-style showcase holding the equipped gun ================= */
      var LOBBY_OP=(function(){
        var cv=document.createElement('canvas'); cv.className='opCanvas';
        var rr=null, sc, cam, root, model=null, bones={}, rest={}, gunHolder, guns={}, curW=null, swapT=0, dragYaw=0, drag=null, sizeW=0, sizeH=0, failed=false, showcase=null, showSpin=[];
        var WFILE={m4:'rifle',smg:'smg',shotgun:'shotgun',sniper:'sniper'}, STOCK={m4:0.24,smg:0.2,shotgun:0.26,sniper:0.26}, LHAND={m4:0.18,smg:0.13,shotgun:0.2,sniper:0.2};
        var V=function(x,y,z){ return new THREE.Vector3(x,y,z); }, _q=new THREE.Quaternion(), _pq=new THREE.Quaternion(), _wq=new THREE.Quaternion(), _m=new THREE.Matrix4();
        function stage(){ return document.querySelector('.menuPanel.on .opStage'); }
        function attach(){ var h=stage(); if(h && cv.parentNode!==h) h.insertBefore(cv,h.firstChild); }
        function shadowTex(){ var c=document.createElement('canvas'); c.width=c.height=128; var g=c.getContext('2d'), gr=g.createRadialGradient(64,64,4,64,64,64); gr.addColorStop(0,'rgba(0,0,0,.62)'); gr.addColorStop(1,'rgba(0,0,0,0)'); g.fillStyle=gr; g.fillRect(0,0,128,128); return new THREE.CanvasTexture(c); }
        // rotate a bone in world space (keeps the rig's own local axes out of the maths)
        function rotW(b,q){ b.parent.getWorldQuaternion(_pq); b.getWorldQuaternion(_wq); b.quaternion.copy(_pq.invert().multiply(q).multiply(_wq)); b.updateMatrixWorld(true); }
        function turn(b,axis,ang){ if(b) rotW(b,_q.setFromAxisAngle(axis,ang)); }
        function aim(b,from,to){ rotW(b,new THREE.Quaternion().setFromUnitVectors(from,to)); }
        // analytic two-bone IK: shoulder→elbow→wrist reaches T, elbow bends toward pole
        function ik(b1,b2,b3,T,pole){
          var S=b1.getWorldPosition(V()), E=b2.getWorldPosition(V()), W=b3.getWorldPosition(V());
          var a=S.distanceTo(E), b=E.distanceTo(W), d=Math.min(S.distanceTo(T),a+b-1e-3), n=T.clone().sub(S).normalize();
          var x=(a*a-b*b+d*d)/(2*d), h=Math.sqrt(Math.max(0,a*a-x*x)), p=pole.clone().sub(S);
          p.sub(n.clone().multiplyScalar(p.dot(n))).normalize();
          var E2=S.clone().addScaledVector(n,x).addScaledVector(p,h);
          aim(b1,E.sub(S).normalize(),E2.clone().sub(S).normalize());
          E=b2.getWorldPosition(V()); W=b3.getWorldPosition(V());
          aim(b2,W.sub(E).normalize(),T.clone().sub(E).normalize());
        }
        function init(){
          if(rr||failed) return;
          if(!THREE.GLTFLoader){ failed=true; return; }
          try{ rr=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'low-power'}); }catch(e){ failed=true; return; }
          rr.outputColorSpace=THREE.SRGBColorSpace; rr.toneMapping=THREE.ACESFilmicToneMapping; rr.toneMappingExposure=1.05;
          rr.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5)); rr.setClearColor(0x000000,0);
          sc=new THREE.Scene();
          sc.add(new THREE.HemisphereLight(0xdfeaff,0x2a2f26,1.3));
          var key=new THREE.DirectionalLight(0xfff1dc,2.7); key.position.set(2.5,3.5,3); sc.add(key);
          var rim=new THREE.DirectionalLight(0x7fb6ff,2.4); rim.position.set(-3,2.5,-2.5); sc.add(rim);
          var disc=new THREE.Mesh(new THREE.CircleGeometry(0.8,48),new THREE.MeshBasicMaterial({map:shadowTex(),transparent:true,depthWrite:false}));
          disc.rotation.x=-Math.PI/2; disc.position.y=0.003; sc.add(disc);
          cam=new THREE.PerspectiveCamera(26,1,0.05,30);
          root=new THREE.Group(); sc.add(root); gunHolder=new THREE.Group(); root.add(gunHolder);
          // roster carousel — the five static character GLBs (no rig) orbit the operator
          // on a slow turntable; each faces outward like a fighter on a podium
          showcase=new THREE.Group(); sc.add(showcase); showSpin=[];
          ['show_warrior','show_armored','show_scout','show_lawman','show_trooper'].forEach(function(nm,i){
            new THREE.GLTFLoader().load('assets/models/'+nm+'.glb',function(sg){
              var m=sg.scene, bb=new THREE.Box3().setFromObject(m), sz=bb.getSize(new THREE.Vector3());
              var s=1.5/Math.max(0.4,sz.y); m.scale.setScalar(s);
              m.position.y=-bb.min.y*s;
              var piv=new THREE.Group(); piv.add(m); showcase.add(piv); showSpin[i]=piv;
              m.traverse(function(o){ if(o.isMesh) o.frustumCulled=false; });
            },undefined,function(){});
          });
          new THREE.GLTFLoader().load('assets/models/operator/soldier_lobby.glb',function(gl){
            model=gl.scene; root.add(model);
            ['Hips','Spine','Spine01','Spine02','neck','Head','RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand'].forEach(function(n){ var b=model.getObjectByName(n); if(b){ bones[n]=b; rest[n]=b.quaternion.clone(); } });
            model.traverse(function(o){ if(o.isMesh) o.frustumCulled=false; });
            var hs=document.querySelectorAll('.opStage'); for(var i=0;i<hs.length;i++) hs[i].classList.add('ready');
            setWeapon(curW||pickWeap);
          },undefined,function(e){ failed=true; console.warn('Lobby operator failed to load.',e); });
          cv.addEventListener('pointerdown',function(e){ drag={x:e.clientX,y:dragYaw}; try{ cv.setPointerCapture(e.pointerId); }catch(_){} });
          cv.addEventListener('pointermove',function(e){ if(drag) dragYaw=Math.max(-2.6,Math.min(2.6,drag.y+(e.clientX-drag.x)*0.012)); });
          var up=function(){ drag=null; }; cv.addEventListener('pointerup',up); cv.addEventListener('pointercancel',up);
          requestAnimationFrame(loop);
        }
        function setWeapon(k){
          if(!WFILE[k]) k='m4';
          var caps=document.querySelectorAll('.opCapW'); for(var i=0;i<caps.length;i++) caps[i].textContent=WEAPONS[k]?WEAPONS[k].name+' · '+WEAPONS[k].type:k;
          if(k===curW && gunHolder && gunHolder.children.length) return;
          curW=k; swapT=performance.now();
          if(!rr) return;
          var show=function(){ if(curW!==k) return; while(gunHolder.children.length) gunHolder.remove(gunHolder.children[0]); gunHolder.add(guns[k]); };
          if(guns[k]) show();
          else new THREE.GLTFLoader().load('assets/models/operator/weapon_'+WFILE[k]+'.glb',function(g){ guns[k]=g.scene; show(); },undefined,function(e){ console.warn('Lobby weapon failed to load.',e); });
        }
        function pose(t){
          for(var n in rest) bones[n].quaternion.copy(rest[n]);
          model.updateMatrixWorld(true);
          var br=Math.sin(t*1.7), sw=Math.sin(t*0.45), UPY=V(0,1,0);
          root.updateMatrixWorld(true);
          var side=V(1,0,0).applyQuaternion(root.quaternion), up=UPY;
          turn(bones.Spine01, side, 0.012*br);
          turn(bones.Spine02, side, 0.016*br);
          turn(bones.Spine, up, 0.035*sw);
          turn(bones.Head, up, 0.16*Math.sin(t*0.27)-0.05);
          turn(bones.Head, side, 0.04*Math.sin(t*0.41));
          // idle actions every 7s: check the weapon, shift weight, adjust the helmet
          var ai=Math.floor(t/7)%3, ph=t%7, aw=ph<2.4?Math.sin(ph/2.4*Math.PI):0, chk=ai===0?aw:0, shf=ai===1?aw:0, hel=ai===2?aw:0;
          turn(bones.Spine, up, 0.12*shf); turn(bones.Spine01, side, -0.05*shf); root.position.x=0.035*shf;
          turn(bones.Head, up, -0.38*chk); turn(bones.Head, side, 0.22*chk+0.12*hel);
          // weapon-swap flourish: gun dips and comes back up
          var s=Math.min(1,(performance.now()-swapT)/650), dip=Math.sin(s*Math.PI)*(1-s*0.3);
          var GT={sniper:-0.14,shotgun:0.04,smg:0.08}, F=V(0.55+0.04*sw-0.22*chk, -0.5-0.32*dip+0.28*chk+(GT[curW]||0), 0.67).normalize(), U=V(-0.25-0.7*chk,1,0);
          U.sub(F.clone().multiplyScalar(U.dot(F))).normalize();
          var Z=U.clone().negate(), Y=Z.clone().cross(F);
          gunHolder.quaternion.setFromRotationMatrix(_m.makeBasis(F,Y,Z));
          var grip=V(-0.16+0.004*sw, 1.34+0.007*br-0.07*dip, 0.1).addScaledVector(F,STOCK[curW]||0.24);
          gunHolder.position.copy(grip); root.updateMatrixWorld(true);
          if(!gunHolder.children.length) return;
          ik(bones.RightArm,bones.RightForeArm,bones.RightHand, root.localToWorld(grip.clone().addScaledVector(Z,0.05)), root.localToWorld(V(-0.6,0.6,-0.4)));
          var lt=root.localToWorld(grip.clone().addScaledVector(F,LHAND[curW]||0.18).addScaledVector(Z,0.035));
          if(hel>0.01 && bones.Head){ var hp=new THREE.Vector3(); bones.Head.getWorldPosition(hp); hp.add(V(0.09,0.16,0.07).applyQuaternion(root.quaternion)); lt.lerp(hp,hel); }
          ik(bones.LeftArm,bones.LeftForeArm,bones.LeftHand, lt, root.localToWorld(V(0.6,0.5-0.6*hel,0)));
        }
        function visible(){
          if(G.state==='playing') return false;
          var so=document.getElementById('startOverlay');
          return so && so.style.display!=='none' && cv.isConnected && cv.offsetParent!==null;
        }
        function loop(now){
          requestAnimationFrame(loop);
          attach();
          if(!model || !visible()) return;
          var w=cv.clientWidth|0, h=cv.clientHeight|0; if(w<8||h<8) return;
          if(w!==sizeW||h!==sizeH){ sizeW=w; sizeH=h; rr.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix(); }
          var t=now/1000;
          if(!drag) dragYaw*=0.985;
          root.rotation.y=0.38+dragYaw+0.05*Math.sin(t*0.2);
          if(showcase) for(var si=0;si<showSpin.length;si++){ var pv=showSpin[si]; if(!pv) continue;
            var sa=t*0.10+si*1.2566; // 2pi/5 phase — a slow honor-guard orbit, facing outward
            pv.position.set(Math.sin(sa)*1.62, 0, Math.cos(sa)*1.62-0.15); pv.rotation.y=sa; }
          var dist=cam.aspect<0.75?5.6:4.7;
          cam.position.set(0,1.02,dist); cam.lookAt(0,0.93,0);
          pose(t);
          rr.render(sc,cam);
        }
        return {init:init, setWeapon:setWeapon, attach:attach};
      })();
      if(isTouch){ var _os=document.querySelectorAll('.opStage'); for(var _oi=0;_oi<_os.length;_oi++) _os[_oi].classList.add('ready'); } // touch: static stage — a second GL context + 6 lobby GLBs is memory the match needs
      else LOBBY_OP.init();
      window.LOBBY_OP=LOBBY_OP;

      /* ================= Main loop (fixed-ish step) ================= */
      var last=performance.now(), acc=0, mmT=0; var mlRef={moving:false}, sprintRef={sprint:false};
      var perfFrames=0, perfT=performance.now(), perfScale=1;
  
      /* ================= v8: LuckyMilitia complete-game systems ================= */
      var CAREER={xp:0, sr:0, matches:0, wins:0, kills:0, deaths:0, headshots:0, bestStreak:0};
      function lvlReq(l){ return (l-1)*(l-1)*100; }
      function lvlOf(xp){ var l=1; while(lvlReq(l+1)<=xp) l++; return l; }
      function lvlProg(xp){ var l=lvlOf(xp); return (xp-lvlReq(l))/Math.max(1,(lvlReq(l+1)-lvlReq(l))); }
      var CHALLENGES=[
        {txt:'Score <b>25 eliminations</b> this session', target:25, get:function(){ return CAREER.kills; }},
        {txt:'Land <b>10 headshots</b> this session', target:10, get:function(){ return CAREER.headshots; }},
        {txt:'Win <b>2 matches</b> this session', target:2, get:function(){ return CAREER.wins; }},
        {txt:'Reach a <b>5 kill streak</b> in one match', target:5, get:function(){ return CAREER.bestStreak; }}
      ];
      /* ---- daily missions: 4 picked per UTC day from the pool, counters reset
         at midnight UTC and persist through the normal save/sync path.
         k=counter: kills/heads/wins/matches sum over the day; streak/score are
         single-match bests. done[] holds ids that already paid XP today. ---- */
      var DAILY_POOL=[
        {id:'k15', txt:'Score <b>15 eliminations</b>', target:15, k:'kills', xp:150},
        {id:'k35', txt:'Score <b>35 eliminations</b>', target:35, k:'kills', xp:350},
        {id:'h8',  txt:'Land <b>8 headshots</b>', target:8, k:'heads', xp:200},
        {id:'h15', txt:'Land <b>15 headshots</b>', target:15, k:'heads', xp:350},
        {id:'w1',  txt:'Win <b>a match</b>', target:1, k:'wins', xp:200},
        {id:'w3',  txt:'Win <b>3 matches</b>', target:3, k:'wins', xp:400},
        {id:'s5',  txt:'Reach a <b>5 kill streak</b> in one match', target:5, k:'streak', xp:250},
        {id:'s8',  txt:'Reach an <b>8 kill streak</b> in one match', target:8, k:'streak', xp:400},
        {id:'m3',  txt:'Finish <b>3 matches</b>', target:3, k:'matches', xp:150},
        {id:'sc1500', txt:'Earn <b>1,500 score</b> in one match', target:1500, k:'score', xp:200},
        {id:'sc3000', txt:'Earn <b>3,000 score</b> in one match', target:3000, k:'score', xp:350}
      ];
      function daySeed(){ var d=new Date(); return Math.floor(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate())/864e5); }
      function dailyState(){ if(!CAREER.daily||CAREER.daily.day!==daySeed()) CAREER.daily={day:daySeed(),prog:{},done:[]}; return CAREER.daily; }
      function dailyPicks(){
        var s=daySeed(), idx=[]; for(var i=0;i<DAILY_POOL.length;i++) idx.push(i);
        for(var j=idx.length-1;j>0;j--){ s=(s*1103515245+12345)%2147483648; var r=s%(j+1); var t=idx[j];idx[j]=idx[r];idx[r]=t; }
        return idx.slice(0,4).map(function(i){ return DAILY_POOL[i]; });
      }
      /* adds this match's numbers to today's counters; returns XP paid by
         missions this match newly completed (and names them in done[]) */
      function dailyBump(won){
        if(G.mode==='practice'||TUT.active) return 0; // sandbox runs don't farm dailies
        var ds=dailyState();
        ds.prog.kills=(ds.prog.kills||0)+G.kills;
        ds.prog.heads=(ds.prog.heads||0)+G.headshots;
        ds.prog.wins=(ds.prog.wins||0)+(won?1:0);
        ds.prog.matches=(ds.prog.matches||0)+1;
        ds.prog.streak=Math.max(ds.prog.streak||0,G.bestStreak);
        ds.prog.score=Math.max(ds.prog.score||0,G.score);
        var xp=0;
        dailyPicks().forEach(function(m){
          var v=Math.min(m.target,ds.prog[m.k]||0);
          if(v>=m.target&&ds.done.indexOf(m.id)<0){ ds.done.push(m.id); xp+=m.xp; }
        });
        return xp;
      }
      function renderChallenges(){
        var host=document.getElementById('chalList'), ds=dailyState();
        if(host){ host.innerHTML='';
          dailyPicks().forEach(function(m){ var v=Math.min(m.target,ds.prog[m.k]||0); var done=ds.done.indexOf(m.id)>=0; var row=document.createElement('div');
            row.className='chalRow'+(done?' done':'');
            row.innerHTML='<span class="chTxt">'+(done?'&#10003; ':'')+m.txt+' <b style="color:var(--accent)">+'+m.xp+' XP</b></span><span class="chProg"><i style="width:'+Math.round(v/m.target*100)+'%"></i></span><span class="chNum">'+v+' / '+m.target+'</span>';
            host.appendChild(row); });
          var rs=document.getElementById('chalReset'); if(rs){ var ms=(daySeed()+1)*864e5-Date.now(), hh=Math.floor(ms/36e5), mm2=Math.floor(ms%36e5/6e4); rs.textContent='RESETS '+hh+'H '+mm2+'M'; } }
        var host2=document.getElementById('chalList2'); if(host2){ host2.innerHTML='';
          CHALLENGES.forEach(function(c){ var v=Math.min(c.target,c.get()); var row=document.createElement('div');
            row.className='chalRow'+(v>=c.target?' done':'');
            row.innerHTML='<span class="chTxt">'+(v>=c.target?'&#10003; ':'')+c.txt+'</span><span class="chProg"><i style="width:'+Math.round(v/c.target*100)+'%"></i></span><span class="chNum">'+v+' / '+c.target+'</span>';
            host2.appendChild(row); }); }
      }
      function renderCareer(){
        var L=lvlOf(CAREER.xp);
        var set=function(id,t){ var e=document.getElementById(id); if(e) e.textContent=t; };
        set('cpLevel','LEVEL '+L); set('cpXp',CAREER.xp); set('cpMatches',CAREER.matches); set('cpWins',CAREER.wins);
        set('cpKills',CAREER.kills); set('cpHeads',CAREER.headshots);
        set('cpKd', CAREER.deaths? (CAREER.kills/CAREER.deaths).toFixed(2) : (CAREER.kills? CAREER.kills.toFixed(2) : '—'));
        var f=document.getElementById('xpFill'); if(f) f.style.width=Math.round(lvlProg(CAREER.xp)*100)+'%';
        var fm=document.getElementById('xpMiniFill'); if(fm) fm.style.width=Math.round(lvlProg(CAREER.xp)*100)+'%';
        set('lobbyRank','LV '+L+' · '+rankName(L)+' · '+(lvlReq(L+1)-CAREER.xp)+' XP TO '+(L+1));
        var _rt=rankTier(CAREER.sr||0); set('lobbySR',_rt.label+' · '+(CAREER.sr|0)+' SR'+(_rt.nextN?' · '+(_rt.next-(CAREER.sr|0))+' TO '+_rt.nextN:''));
        var _srf=document.getElementById('srFill'); if(_srf) _srf.style.width=Math.round(_rt.prog*100)+'%';
        renderChallenges(); try{ refreshUnlocks(); }catch(e){}
      }
      var _endGameV8=endGame;
      endGame=function(won){
        if(G.state!=='playing') return;
        _endGameV8(won);
        CAREER.matches++; if(won) CAREER.wins++;
        /* Competitive SR — MP matches only; the verdict already came through the
           host's 'over' broadcast so every client books the same delta. Co-op is
           PvE — a farmable +28 every game would hollow the ladder out. */
        var srD=0, srT0=null, srT1=null;
        if(G.mp&&NET.mode!=='coop'){
          srT0=rankTier(CAREER.sr||0);
          // top-fragger: my kills > every other player's kills in the room ledger
          var _mine=NET.killsBy[NET.id]|0, _best=0; for(var _sj in NET.killsBy) if((+_sj)!==NET.id) _best=Math.max(_best,NET.killsBy[_sj]|0);
          srD=(won?28:-18)+(_mine>_best&&_mine>0?5:0);
          CAREER.sr=Math.max(0,(CAREER.sr|0)+srD); srT1=rankTier(CAREER.sr);
        }
        CAREER.kills+=G.kills; CAREER.deaths+=(G.deaths||0); CAREER.headshots+=G.headshots;
        CAREER.bestStreak=Math.max(CAREER.bestStreak,G.bestStreak);
        var dXp=dailyBump(won);
        var xpGain=Math.round(G.score/20)+G.kills*12+(won?150:40)+G.headshots*5+dXp;
        var before=lvlOf(CAREER.xp); CAREER.xp+=xpGain; var after=lvlOf(CAREER.xp);
        if(G.mp) NET.send({t:'rank',lv:after,sr:CAREER.sr|0}); // announce the new badge — remote scoreboards/killcams update mid-session
        if(after>before) setTimeout(sLevelUp,900);
        var acc=G.shots? G.hits/G.shots : 0;
        var grade='C', gtxt='Keep pushing — run it back.';
        if(won && (G.deaths||0)===0 && acc>=0.45){ grade='S'; gtxt='Flawless — no deaths, sharp aim.'; }
        else if(won && acc>=0.35){ grade='A'; gtxt='Clean win with strong accuracy.'; }
        else if(won){ grade='B'; gtxt='A win is a win. Solid work.'; }
        else if(G.kills>=8){ grade='B'; gtxt='Went down swinging — big elim count.'; }
        var gl=document.getElementById('ecGradeLetter'); if(gl) gl.textContent=grade;
        var gt=document.getElementById('ecGradeTxt'); if(gt) gt.textContent=gtxt+(after>before?' · LEVEL UP!':'');
        var xn=document.getElementById('ecXpNum'); if(xn) xn.textContent='+'+xpGain;
        var lt=document.getElementById('ecLevelTxt'); if(lt) lt.textContent='LEVEL '+after;
        var nt=document.getElementById('ecNextTxt'); if(nt) nt.textContent=after>before? 'You leveled up — operator Level '+after+'.' : Math.round((1-lvlProg(CAREER.xp))*(lvlReq(after+1)-lvlReq(after)))+' XP to Level '+(after+1)+'.';
        var ef=document.getElementById('ecXpFill'); if(ef){ ef.style.width='0%'; setTimeout(function(){ ef.style.width=Math.round(lvlProg(CAREER.xp)*100)+'%'; },80); }
        var rw=document.getElementById('endRewards');
        if(rw){ var parts=['+'+xpGain+' XP','+'+(G.kills*12)+' XP from elims']; if(G.headshots) parts.push(G.headshots+' headshots'); if(won) parts.push('Win bonus +150 XP'); if(dXp) parts.push('Daily missions +'+dXp+' XP');
          if(srT1){ parts.push((srD>=0?'+':'')+srD+' SR → '+srT1.label+' ('+CAREER.sr+' SR)'); if(srT1.label!==srT0.label) parts.push((srD>0?'RANK UP':'DEMOTED')+' → '+srT1.label); }
          if(after>before) parts.push('LEVEL UP → '+after+' — check Loadout / Operators for new unlocks'); else parts.push(Math.round((1-lvlProg(CAREER.xp))*(lvlReq(after+1)-lvlReq(after)))+' XP to Level '+(after+1));
          rw.innerHTML=parts.map(function(x){ return '<span>'+x+'</span>'; }).join(''); }
        G.lastMatch={won:!!won,mode:(MODECFG[G.mode]||{}).label||G.mode,map:(MAPCFG[G.map]||{}).label||G.map,
          kills:G.kills,deaths:G.deaths||0,acc:Math.round(acc*100),xp:xpGain,grade:grade};
        renderCareer(); refreshUnlocks();
      };
      /* LAST DEPLOYMENT recap card in the lobby's right column */
      function renderLastMatch(){
        var host=document.getElementById('lastMatch'); if(!host) return;
        var m=(typeof restoreLastMatch==='function'?restoreLastMatch():null)||G.lastMatch; if(!m) return;
        host.innerHTML='<div class="lmVerdict '+(m.won?'w':'l')+'">'+(m.won?'VICTORY':'DEFEAT')+'</div>'+
          '<div class="lmBody"><div class="lmMap">'+String(m.mode||'').toUpperCase()+' · '+String(m.map||'').toUpperCase()+'</div>'+
          '<div class="lmStats"><b>'+(m.kills||0)+'</b> ELIMS · <b>'+(m.deaths||0)+'</b> DOWN · <b>'+(m.acc||0)+'%</b> ACC · GRADE <b>'+(m.grade||'C')+'</b></div></div>'+
          '<div class="lmXp">+'+(m.xp||0)+' XP</div>';
      }
      function restoreLastMatch(){ try{ var s=localStorage.getItem(SAVE_KEY); if(!s) return null; var j=JSON.parse(s); return j.last||null; }catch(e){ return null; } }
      var _killBotV8=killBot;
      killBot=function(b, head){
        _killBotV8(b, head);
        if(G.streak===3) showStreak('UAV ONLINE','HOSTILES ON THE MINIMAP');
        else if(G.streak===2) showStreak('DOUBLE KILL','KEEP THE STREAK ALIVE');
        else if(G.streak===5) showStreak('AIRSTRIKE READY','PRESS X TO CALL IT IN');
        else if(G.streak===8) showStreak('RAMPAGE','8 KILL STREAK');
      };
      function showStreak(t, sub){
        var b=document.getElementById('streakBanner'); if(!b) return;
        document.getElementById('sbT').textContent=t; document.getElementById('sbS').textContent=sub||'LUCKYMILITIA';
        b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
      }
      function showDeath(){
        var o=document.getElementById('deathOverlay'); if(!o) return;
        document.getElementById('deathName').textContent=G.lastAttackerName||'Hostile';
        var dm=document.getElementById('deathMeta'), kb=G.lastAttackerBot;
        if(dm) dm.textContent=kb? ((WEAPONS[kb.w]?WEAPONS[kb.w].name:'RIFLE')+' · LV '+((kb._pinfo&&kb._pinfo.lv)||kb.rankLv||1)+(kb._pinfo?' · '+rankTier(kb._pinfo.sr||0).label:'')+' · '+((kb._pinfo?(NET.killsBy[kb._pinfo.id]|0):0)||kb.kills||0)+' ELIMS THIS MATCH') : '';
        o.style.display='flex';
        var bar=document.getElementById('deathBar');
        if(bar){ bar.style.transition='none'; bar.style.transform='scaleX(1)'; void bar.offsetWidth; bar.style.transition='transform 1.55s linear'; bar.style.transform='scaleX(0)'; }
        setTimeout(function(){ o.style.display='none'; },1600);
      }
      var _lastState='menu';
      setInterval(function(){
        if(G.state==='playing' && _lastState!=='playing'){
          var ib=document.getElementById('introBanner');
          if(ib){ document.getElementById('ibMode').textContent=(MODECFG[G.mode]?MODECFG[G.mode].label:'MATCH');
            document.getElementById('ibSub').textContent=(MODECFG[G.mode]?MODECFG[G.mode].goal:'')+' · '+(MAPCFG[G.map]?MAPCFG[G.map].label:'');
            ib.classList.remove('show'); void ib.offsetWidth; ib.classList.add('show'); }
        }
        _lastState=G.state;
        if(G.state!=='playing') document.body.classList.remove('sprinting');
        var gh=document.getElementById('healthGhost'); if(gh) gh.style.width=Math.max(0,Math.round(player.hp/maxHp()*100))+'%';
        var rb=document.getElementById('reloadBar'), rf=document.getElementById('reloadFill');
        if(rb && rf){ if(G.reloading>0 && G.state==='playing'){ rb.style.opacity='1'; rf.style.width=Math.round((1-G.reloading/G.reloadDur)*100)+'%'; } else rb.style.opacity='0'; }
        // hit-streak combo decay
        if(G.comboT>0){ G.comboT-=0.12; if(G.comboT<=0){ G.combo=0; var _ct2=document.getElementById('comboTag'); if(_ct2) _ct2.classList.remove('on'); } }
        // flashbang whiteout
        var _fo=document.getElementById('flashOverlay'); if(_fo) _fo.style.opacity=(G.flashT>0)?Math.min(0.96,G.flashT/1.5):0;
        if(G.flashT>0) G.flashT-=0.12;
        // position vs leader — DEATHBOX's "YOU 3RD · LEADER: X" readout
        var _hp=document.getElementById('hudPos');
        if(_hp){ var _ht='';
          if(G.state==='playing'){
            if(G.mode==='ffa'||G.mode==='duel'||G.mode==='royale'||G.mode==='gungame'){
              var _rk=1,_ld=null,_lk=-1;
              for(var _bi=0;_bi<bots.length;_bi++){ var _bb=bots[_bi]; if(_bb.team===0||_bb.dead) continue; var _bk=_bb.kills||0; if(_bk>_lk){_lk=_bk;_ld=_bb.name;} if(_bk>G.kills)_rk++; }
              var _ord=_rk===1?'1ST':_rk===2?'2ND':_rk===3?'3RD':_rk+'TH';
              _ht='YOU <b>'+_ord+'</b>'+(G.mode==='duel'?'':' · LEADER '+(_rk===1?'YOU':(_ld||'—')));
            } else if(G.mode!=='ops'&&G.mode!=='practice'&&G.mode!=='infected'&&G.mode!=='waves'){ var _df=G.teamKills-G.enemyKills; _ht=_df>0?'<b>LEADING +'+_df+'</b>':_df<0?'TRAILING '+_df:'TIED'; }
          }
          if(_hp._t!==_ht){ _hp._t=_ht; _hp.innerHTML=_ht; }
        }
        if(G.state==='menu') renderCareer();
      },120);
      var boardOpen=false;
      function renderBoard(){
        var host=document.getElementById('scRows'); if(!host) return; host.innerHTML='';
        var t=document.getElementById('scTitle'); if(t) t.innerHTML=(MODECFG[G.mode]?MODECFG[G.mode].label:'MATCH')+' <span>SCORE</span>';
        function row(name, tagTxt, tagCls, cls, hpTxt, hpPct, extra){
          var d=document.createElement('div'); d.className='scRow '+cls;
          d.innerHTML='<span class="scTag '+tagCls+'">'+tagTxt+'</span><span class="scName">'+name+'</span><span style="font-weight:800;">'+hpTxt+'</span><span class="scHp"><i style="width:'+hpPct+'%"></i></span><span style="min-width:86px;text-align:right;color:var(--dim);font-size:12px;">'+extra+'</span>';
          host.appendChild(d);
        }
        row(playerName()+' (You)','YOU · '+rankTier(CAREER.sr||0).label+(NET.pingMs!=null?' · '+Math.max(0,Math.round(NET.pingMs))+'ms':''),'you','me', Math.ceil(player.hp)+' HP', Math.max(0,Math.round(player.hp/maxHp()*100)), G.kills+' elims · '+G.score+' pts');
        var sorted=bots.slice().sort(function(a,b2){ return (a.dead-b2.dead) || (b2.hp-a.hp); });
        sorted.forEach(function(b){ var _pi=b.np&&b._pinfo; row(b.name||'Hostile',_pi?('LV '+(_pi.lv||1)+' · '+rankTier(_pi.sr||0).label):(G.mp&&b.team===NET.team?'ALLY':'ENEMY'),(G.mp&&b.team===NET.team)?'you':'foe', b.dead?'down':'', b.dead?'ELIMINATED':Math.ceil(b.hp)+' HP', Math.max(0,Math.round(b.hp/b.maxHp*100)), b.dead?'DOWN':((_pi?(NET.killsBy[b._pinfo.id]|0):(b.kills||0))+' elims')); });
        var d2=document.createElement('div'); d2.className='scRow';
        d2.innerHTML='<span class="scName" style="color:var(--dim)">Team score</span><span style="font-weight:900;color:var(--blue)">'+G.teamKills+'</span><span style="color:var(--dim)">—</span><span style="font-weight:900;color:var(--red)">'+G.enemyKills+'</span><span style="min-width:86px;text-align:right;color:var(--dim);font-size:12px;">'+fmtTime(G.time)+' left</span>';
        host.appendChild(d2);
      }
      function setBoard(open){ boardOpen=open; var o=document.getElementById('scoreOverlay'); if(o) o.style.display=open?'flex':'none'; if(open) renderBoard(); }
      document.addEventListener('keydown', function(e){ if(e.code==='Tab'){ e.preventDefault(); if(G.state==='playing') setBoard(true); } });
      function endKcSkip(){ if(G.state==='over' && G.killcamT>0 && G._kcStage){ clearTimeout(G._kcTO); G._kcStage(); } } // FINAL KILLCAM is skippable — any input jumps to the podium
      document.addEventListener('keydown', endKcSkip);
      document.addEventListener('pointerdown', endKcSkip);
      document.addEventListener('keyup', function(e){ if(e.code==='Tab') setBoard(false); });
      var _ob=document.getElementById('onlineBadges'); if(_ob) _ob.addEventListener('click', function(e){
        var lb=e.target.closest('.liveBtn'); if(lb){ var act=lb.getAttribute('data-act');
          if(act==='mp') netJoin();
          else if(act==='coop'){ NET.prefMode='coop'; try{ localStorage.setItem('lm_mpMode','coop'); }catch(e2){} netJoin(); }
          else if(act==='ranks'){ var tb=document.querySelector('#menuTabs [data-tab="leader"]'); if(tb) tb.click(); }
          else if(act==='priv'){ mpPrivFlow(); }
          return; }
        var b=e.target.closest('.soonBtn'); if(b) lmToast(b.getAttribute('data-f')+' requires online services — coming with real multiplayer, not faked here.'); });
      var bb=document.getElementById('boardBtn'); if(bb) bb.addEventListener('click', function(){ setBoard(!boardOpen); });
      var scb=document.getElementById('scClose'); if(scb) scb.addEventListener('click', function(){ setBoard(false); });
      var fovR=document.getElementById('fovRange');
      if(fovR) fovR.addEventListener('input', function(){ G.fovAdj=parseInt(fovR.value,10)||0; var fv=document.getElementById('fovVal'); if(fv) fv.textContent=74+G.fovAdj; });
      var TIPS=['Tip: Hold right-click to ADS — tighter spread, slower mouse, faster kills.','Tip: Sprint + C slides you into cover. Sliding targets are harder to hit.','Tip: A 3 kill streak calls in the UAV. A 5 streak unlocks the airstrike [X].','Tip: Headshots deal ~1.75x damage. Aim high, tap fire at range.','Tip: In Hardpoint, a contested hill scores nobody — clear it before you camp it.','Tip: The DL Q33 one-shots. Scope in, hold your breath, take the shot.'];
      var loading=false;
      function showSpawnObjective(){
        var so=document.getElementById('spawnObj'); if(!so) return;
        var mc=(G.mode==='ops'&&MISSIONS[G.ops])?{goal:'COMPLETE THE OBJECTIVES',label:MISSIONS[G.ops].name,desc:MISSIONS[G.ops].brief}:(MODECFG[G.mode]||MODECFG.tdm);
        var m=document.getElementById('soMain'); if(m) m.textContent=mc.goal+' — '+mc.label;
        var s=document.getElementById('soSub'); if(s) s.textContent=mc.desc;
        so.classList.remove('show'); void so.offsetWidth; so.classList.add('show');
        if(G.mode!=='tdm'&&G.mode!=='ffa'&&G.mode!=='gungame'&&G.mode!=='waves'&&G.mode!=='kc') updateObjHUD();
      }
      function showLoading(done){
        if(loading) return; loading=true;
        var so0=document.getElementById('startOverlay'); if(so0 && so0.style.display!=='none') so0.classList.add('lobbyLeaving');
        var endOv=document.getElementById('endOverlay'); if(endOv) endOv.style.display='none';
        var poL=document.getElementById('pauseOverlay'); if(poL) poL.style.display='none';
        var o=document.getElementById('loadOverlay'); var fill=document.getElementById('loadFill');
        var pct=document.getElementById('loadPct'); var stage=document.getElementById('loadStage');
        var brief=document.getElementById('loadBrief'); var tip=document.getElementById('loadTip');
        var mc=(pickMode==='ops'&&MISSIONS[pickOps])?{label:MISSIONS[pickOps].name,goal:'COMPLETE THE OBJECTIVES',desc:MISSIONS[pickOps].brief,tag:'OPERATION'}:(MODECFG[pickMode]||MODECFG.tdm), mp=MAPCFG[pickMap]||MAPCFG.yard;
        if(o){ var _hx=function(n){ return '#'+('000000'+((n|0)>>>0).toString(16)).slice(-6); };
          o.style.setProperty('--bvA',_hx(mp.skyTop||0x123a5e)); o.style.setProperty('--bvB',_hx(mp.skyBot||0x0a2438)); }
        var lt=document.getElementById('loadModeTitle'); if(lt) lt.innerHTML=mc.label.replace(/ ([^ ]+)$/,' <span>$1</span>');
        var lm=document.getElementById('loadMapName'); if(lm) lm.textContent=mp.label;
        var sl=document.getElementById('loadSlats'); if(sl){ sl.style.setProperty('--ldThumb','url(/assets/ui/thumbs/'+pickMap+'.png)');
          sl.innerHTML='<i></i><i></i><i></i><i></i><i></i><i></i>'; } // rebuild restarts the staggered reveal
        var sll=document.getElementById('loadSlatLbl'); if(sll) sll.textContent=mp.label;
        var lg=document.getElementById('loadGoal'); if(lg) lg.textContent=mc.goal;
        var lw=document.getElementById('loadWeapName'); if(lw) lw.textContent=loadoutText();
        var ld=document.getElementById('loadDiffName'); if(ld) ld.textContent=(DIFFS[pickDiff]?DIFFS[pickDiff].label:pickDiff)+' · '+(OPNAMES[LO.op]||'ASSAULT');
        if(brief) brief.innerHTML='<b style="color:#fff">'+mc.label+'</b> on <b style="color:#fff">'+mp.label+'</b> · '+mc.goal+'.<br>'+mc.desc;
        if(tip) tip.textContent=TIPS[(Math.random()*TIPS.length)|0];
        var checks=o.querySelectorAll('#loadChecks div'); for(var ci=0;ci<checks.length;ci++){ checks[ci].className=''; checks[ci].querySelector('i').textContent=String(ci+1); }
        if(fill) fill.style.width='0%'; if(pct) pct.textContent='0%';
        setTimeout(function(){ o.style.display='flex'; }, so0 && so0.style.display!=='none' ? 300 : 0);
        // REAL progress: each completed boot stage advances the bar by a fixed fraction.
        var i=0, wedged=setTimeout(function(){ // watchdog — never leave the player on a loading screen
          if(!loading) return; loading=false; o.style.display='none';
          errBox.style.display='block'; errBox.textContent='Match loading stalled — try DEPLOY again or reload the page.';
        }, 15000);
        (function nx(){
          if(i>=BOOT_STEPS.length){
            clearTimeout(wedged);
            if(fill) fill.style.width='100%'; if(pct) pct.textContent='100%';
            for(var ck=0;ck<checks.length;ck++){ checks[ck].className='done'; checks[ck].querySelector('i').textContent='✓'; }
            setTimeout(function(){ o.style.display='none'; if(so0) so0.classList.remove('lobbyLeaving'); loading=false; done(); },300);
            return;
          }
          var s=BOOT_STEPS[i];
          if(stage){ var _pl=(PL.total?Math.round(PL.done/PL.total*100):100);
            stage.textContent=s[0]+(_pl<100?' · CACHE '+_pl+'%':''); }
          for(var cj=0;cj<checks.length;cj++){ var thr=(cj+1)*BOOT_STEPS.length/checks.length;
            if(i+1>=thr){ checks[cj].className='done'; checks[cj].querySelector('i').textContent='✓'; }
            else if(i+2>thr-1){ checks[cj].className='active'; } }
          var _bt=performance.now();
          try{ s[1](); }
          catch(err){ clearTimeout(wedged); loading=false; o.style.display='none';
            errBox.style.display='block'; errBox.textContent='Match load failed at "'+s[0]+'": '+err.message+' — try DEPLOY again or reload.'; return; }
          window.__bootTimes=window.__bootTimes||[]; window.__bootTimes.push([s[0], Math.round(performance.now()-_bt)]);
          var p=Math.round((i+1)/BOOT_STEPS.length*100);
          if(fill) fill.style.width=p+'%'; if(pct) pct.textContent=p+'%';
          i++; setTimeout(nx, 70);
        })();
      }
      /* menu tick — every UI button click gets a soft confirm (skips in-match HUD controls) */
      document.addEventListener('click', function(e){
        var b=e.target&&e.target.closest?e.target.closest('button'):null;
        if(b && !b.closest('#hud')) sBeep(2100,0.018,0.025,'square');
      }, true);
      document.addEventListener('click', function(e){
        var id=e.target && e.target.id;
        if(id==='startBtn' || id==='againBtn' || id==='restartBtn'){
          e.preventDefault(); e.stopPropagation();
          tryLandscapeLock(); // capture-phase stopPropagation kills the buttons' own listeners — this call was dead code there
          showLoading(function(){ /* boot stages ran inside the loader — match is already live */ });
        }
      }, true);
      renderCareer();

      function frame(nowMs){
      requestAnimationFrame(frame);
        try{
          perfFrames++;
          if(nowMs-perfT>4000){ var fps=perfFrames/((nowMs-perfT)/1000); perfFrames=0; perfT=nowMs;
            if(fps<42 && perfScale>0.6){ perfScale=Math.max(0.6,perfScale-0.2); setPx(); lmToast('LOW FPS — GRAPHICS AUTO-LOWERED ('+Math.round(perfScale*100)+'%)'); }
            else if(fps>57 && perfScale<1){ perfScale=Math.min(1,perfScale+0.2); setPx(); } }
          var now=nowMs/1000;
          var dt=Math.min(0.05,(nowMs-last)/1000); last=nowMs;
          fitCanvas();
          step(dt, now);
          renderer.render(scene,camera);
          // frame-time stats for the FPS overlay (Settings → FPS OVERLAY)
          if(framePrev){ var fd=nowMs-framePrev; ftBuf.push(fd); if(ftBuf.length>360) ftBuf.shift(); }
          framePrev=nowMs;
          if(fpsBoxOn&&fpsBox&&nowMs-fpsBoxT>500){ fpsBoxT=nowMs;
            var sb=ftBuf.slice().sort(function(a,b){return a-b;}), n=sb.length;
            if(n>8){ var avg=0; for(var fi=0;fi<n;fi++) avg+=sb[fi]; avg/=n;
              var txt=(1000/avg).toFixed(0)+' FPS  '+avg.toFixed(1)+'ms\np95 '+sb[Math.floor(n*0.95)].toFixed(1)+'ms  p99 '+sb[Math.floor(n*0.99)].toFixed(1)+'ms';
              try{ var inf=renderer.info; if(inf&&inf.render) txt+='\n'+inf.render.calls+' calls  '+(inf.render.triangles/1000).toFixed(0)+'k tri'; }catch(e2){}
              fpsBox.textContent=txt; } }
        }catch(err){
          errBox.style.display='block';
          errBox.textContent='Render glitch: '+err.message;
        }
      }
      var _fqE=new THREE.Quaternion(), _fpF=new THREE.Vector3();
      /* tracers & sparks fade — shared by every camera path so FX spawned outside
         'playing' (cine bots, killcam squads) decays instead of freezing on screen */
      function fxDecay(dt){
        for(var t=tracers.length-1;t>=0;t--){
          tracers[t].life-=dt;
          tracers[t].line.material.opacity=Math.max(0,tracers[t].life/0.07)*0.9;
          if(tracers[t].life<=0){ scene.remove(tracers[t].line);
            tracers[t].line.geometry.dispose(); tracers[t].line.material.dispose(); tracers.splice(t,1); }
        }
        for(var s=sparks.length-1;s>=0;s--){
          var sp=sparks[s]; sp.life-=dt;
          if(sp.kind==='ring'){
            var rs=1+dt*16; sp.m.scale.multiplyScalar(rs);
            sp.m.material.opacity=Math.max(0, sp.life*1.7);
          } else if(sp.kind==='decal'){
            sp.m.material.opacity=Math.max(0, Math.min(0.55, sp.life*0.35));
          } else if(sp.kind==='smoke'){
            sp.m.quaternion.copy(camera.quaternion);
            sp.m.position.addScaledVector(sp.v,dt); sp.v.multiplyScalar(Math.pow(0.25,dt));
            var grow=1+dt*2.6; sp.m.scale.multiplyScalar(grow);
            sp.m.material.opacity=Math.max(0, Math.min(0.5, sp.life*0.8));
          } else if(sp.kind==='fxflash'){
            sp.m.material.opacity=Math.max(0,sp.life/0.07)*0.95;
          } else if(sp.kind==='colsmoke'){
            sp.m.quaternion.copy(camera.quaternion);
            sp.m.position.addScaledVector(sp.v,dt); sp.v.multiplyScalar(Math.pow(0.82,dt)); // column smoke keeps rising
            sp.m.scale.multiplyScalar(1+dt*0.55);
            sp.m.material.opacity=Math.max(0, Math.min(0.4, sp.life*0.5));
          } else if(sp.kind==='shell'){
            sp.v.y-=9.5*dt; sp.m.position.addScaledVector(sp.v,dt);
            sp.m.rotation.x+=(sp.spin||10)*dt; sp.m.rotation.z+=(sp.spin||10)*0.7*dt;
            if(sp.m.position.y<0.03){ sp.m.position.y=0.03; sp.v.y*=-0.3; sp.v.x*=0.6; sp.v.z*=0.6; }
          } else {
            sp.v.y-=7*dt; sp.m.position.addScaledVector(sp.v,dt);
            sp.m.scale.setScalar(Math.max(0.01,sp.life/0.32));
          }
          if(sp.life<=0){ scene.remove(sp.m); if(sp.m.geometry) sp.m.geometry.dispose(); if(sp.m.material) sp.m.material.dispose(); sparks.splice(s,1); }
        }
      }
      function step(dt, now){
        // idle camera drift on menu
        if(G.state!=='playing'){
          var t=now*0.07;
          if(G.state==='cine'){ cineTick(CINE.hold?0:dt); return; } // CINE.hold freezes the clock — frame-exact captures drive cineTick manually
          if(G.state==='over' && G.killcamT>0 && G.lastKC && performance.now()<G.killcamEnd){ var ka=(2.8-(G.killcamEnd-performance.now())/1000)*0.3+0.4; camera.position.set(G.lastKC.x+Math.sin(ka)*4.4, 2.2, G.lastKC.z+Math.cos(ka)*4.4); camera.lookAt(G.lastKC.x,0.8,G.lastKC.z); gun.visible=false; for(var kci=bots.length-1;kci>=0;kci--) updateBot(bots[kci],dt*0.3); fxDecay(dt); return; }
          if(G.state==='over' && G.podium){ camera.position.set(G.podium.x+Math.sin(t*3)*0.4, 1.5, G.podium.z+5.4); camera.lookAt(G.podium.x,1.05,G.podium.z); gun.visible=false; for(var pdi=0;pdi<bots.length;pdi++) updateBot(bots[pdi],dt); fxDecay(dt); return; }
          camera.position.set(Math.sin(t)*15, 5.0, Math.cos(t)*15);
          camera.lookAt(0,1.1,0);
          gun.visible=true; gun.position.set(0.28,-0.26,-0.45); gun.rotation.set(Math.sin(now*0.8)*0.01,Math.sin(now*0.5)*0.02,0);
          // still animate bots if any remain on the end screen
          for(var i=bots.length-1;i>=0;i--){ if(updateBot(bots[i],0)){} }
          fxDecay(dt); return;
        }
        if(G._pendEnd!=null){ G.slowmoT-=dt; if(G.slowmoT<=0){ var _pw2=G._pendEnd; G._pendEnd=null; _endGameReal(_pw2); return; } dt*=0.3; } // match-ending kill breathes in slow-mo, then the horn
        gun.visible=true;
        if(G.paused){ return; }
        // pre-match lobby — aerial orbit, class menu open, clock/bots/player frozen via countdown
        if(G.prematch>0||G.countdown>0) G.deployT=(G.deployT||0)+dt;
        if(G.prematch>0){
          G.prematch-=dt;
          var pmS=Math.max(1,Math.ceil(G.prematch));
          var pmn=document.getElementById('pmNum'); if(pmn) pmn.textContent=pmS;
          var pmt=document.getElementById('pmTNum'); if(pmt) pmt.textContent=pmS;
          var ptm=document.getElementById('pmTimer'); if(ptm) ptm.style.display = G.prematch>4.6 ? 'block' : 'none';
          if(G.prematch<=0){ hidePm(); if(ptm) ptm.style.display='none'; }
        }
        // match countdown 3 · 2 · 1 · GO — ticks inside the flyover's final seconds so deploy reads as ONE sequence, not two screens
        if(G.countdown>0 && G.prematch<=4.6){
          G.countdown-=dt;
          var cdNum=Math.ceil(G.countdown-0.4);
          var cdEl=document.getElementById('countdown');
          if(cdEl && !G.dropping){
            if(G.countdown<=0.4){ if(G.cdShown!==0){ G.cdShown=0; cdEl.innerHTML='GO!<small>'+(MODECFG[G.mode]?MODECFG[G.mode].goal:'')+'</small>'; cdEl.classList.remove('pop'); void cdEl.offsetWidth; cdEl.classList.add('pop'); sBeep(880,0.16,0.12,'square'); sRadio('go'); setMusic('combat'); showSpawnObjective(); } }
            else if(cdNum!==G.cdShown && cdNum>=1 && cdNum<=3){ G.cdShown=cdNum; cdEl.innerHTML=cdNum+'<small>'+(MODECFG[G.mode]?MODECFG[G.mode].label:'MATCH')+' · '+(MAPCFG[G.map]?MAPCFG[G.map].label:'')+'</small>'; cdEl.classList.remove('pop'); void cdEl.offsetWidth; cdEl.classList.add('pop'); sBeep(440+(3-cdNum)*110,0.1,0.1,'square'); }
          }
        }
        // timer
        if(G.countdown<=0 && G.mode!=='practice' && G.mode!=='ops') G.time-=dt;
        timerEl.textContent=G.mode==='practice'?'∞':(G.mode==='ops'?fmtTime(MSN?MSN.t:0):fmtTime(G.time));
        if(G.time<=30 && G.time>29.4) centerMessage('30 SECONDS — HOLD THE LINE', 1100);
        // match point — leader closing on the score limit
        if(!G.matchPoint){ var _tgt=(G.mode==='tdm'?40:G.mode==='ffa'?30:G.mode==='duel'?10:0);
          if(_tgt && Math.max(G.teamKills,G.enemyKills)>=_tgt-5){ G.matchPoint=true; centerMessage('MATCH POINT',1400); sBeep(520,0.15,0.1,'square'); sRadio('warn'); feedMsg('<b>MATCH POINT</b> — close it out'); } }
        // host's scoreboard sync — absolute side kills + clock + overtime + duel kill ledger.
        // Guests adopt it so every client sees the same numbers the verdict is computed from.
        if(G.mp&&NET.open&&mpIsHost()&&G.state==='playing'){ G._scoreT=(G._scoreT||0)-dt; if(G._scoreT<=0){ G._scoreT=2;
          var _ak=NET.team===0?[G.teamKills,G.enemyKills]:[G.enemyKills,G.teamKills];
          NET.send({t:'score',k:_ak,time:+G.time.toFixed(1),ot:G.overtime?1:0,kb:NET.killsBy||null}); } }
        // overtime — tied at the horn: sudden death, next score wins. MP: only the host calls it —
        // guests mirror G.overtime from the 'score' sync and the verdict from 'over'.
        // NET.serverV<3 = old relay drops 'over'/'score' — fall back to per-client evals like before.
        if(G.overtime && G.teamKills!==G.enemyKills && (!G.mp||NET.serverV<3||mpIsHost())){ G.time=0; if(!G.mp||NET.serverV<3) endGame(G.teamKills>G.enemyKills); else mpEndMatch(G.teamKills>G.enemyKills?NET.team:1-NET.team); return; }
        if(G.time<=0){
          if(!G.mp||NET.serverV<3||mpIsHost()||(!NET.scoreSeen&&(G._pinT||0)>8)){ // last clause: pinned at 0 for 8s with no 'score' sync ever = the host is on pre-sync code — self-eval rather than wait forever
            if(!G.overtime && (G.mode==='tdm'||G.mode==='ffa'||G.mode==='duel') && G.teamKills===G.enemyKills){
              G.overtime=true; G.time=25; centerMessage('OVERTIME — SUDDEN DEATH',2200); sBeep(660,0.2,0.12,'sawtooth'); sRadio('warn'); feedMsg('<b>OVERTIME</b> — next score wins');
            } else { G.time=0;
              if(G.mp){ if(NET.mode==='coop') mpEndMatch(0); // co-op survives the clock together — every human wins on 'over'
                else if(NET.mode==='duel'){ var _wp3=null,_wk=-1; for(var _wi3 in NET.killsBy){ if(NET.killsBy[_wi3]>_wk){ _wk=NET.killsBy[_wi3]; _wp3=+_wi3; } } mpEndMatch(null,_wp3||NET.id); } // most frags takes the duel — teamKills stays 0 in MP duel so the ledger is the judge
                else mpEndMatch(G.teamKills>=G.enemyKills?NET.team:1-NET.team); }
              else endGame(G.mode==='waves' ? true : G.mode==='royale' ? (G.spect?false:aliveBots()===0) : G.mode==='infected' ? true : G.mode==='duel' ? G.kills>G.enemyKills : G.mode==='hardpoint' ? G.hpPoints>(G.hpRed||0) : G.mode==='gungame' ? G.kills>=6 : (G.teamKills>=G.enemyKills)); return; }
          } else { G.time=0; G._pinT=(G._pinT||0)+dt; } } // guests don't self-end — the host's 'over' lands within a packet
        // waves — self-healing progression: if the kill-path trigger was missed (host migration,
        // env deaths), an empty field with no queued spawns still rolls the next wave. Guests in
        // co-op never run this — they mirror the host's 'wave' broadcast
        if(G.mode==='waves'&&G.betweenT<=0&&!spawnQ.length&&aliveBots()===0&&(!G.mp||NET.mode!=='coop'||mpIsHost())) checkWave();
        if(G.betweenT>0){ G.betweenT-=dt; if(G.betweenT<=0) startWave(G.wave+1); }
        // co-op squad wipe — the host watches the wire rigs; when every human is dead
        // OR downed (nobody left to pick them up) the room loses together
        if(NET.mode==='coop'&&G.mp&&mpIsHost()&&(player.hp<=0||G.downed)){
          G._wipeT=(G._wipeT||0)-dt;
          if(G._wipeT<=0){ G._wipeT=1;
            var _allGone=true;
            for(var _wi=0;_wi<NET.roster.length;_wi++){ var _wp=NET.roster[_wi]; if(_wp.id===NET.id) continue; var _wr=NET.remotes[_wp.id]; if(_wr&&!_wr.dead&&!_wr.down&&_wr.hp>0){ _allGone=false; break; } }
            if(_allGone&&G.state==='playing'){ NET.send({t:'wave',lost:1}); endGame(false); } } }
        function _losBl(r){ _v1.set(player.pos.x,G.eyeH+player.y,player.pos.z); _v2.set(r.pos.x,0.9,r.pos.z); return lineBlocked(_v1,_v2); }
        // DBNO bleed clock — time and incoming hits drain it; at zero the downed
        // becomes a real death through the normal damage path (sends 'dead')
        if(G.downed){ G.bleedT-=dt; bleedFill(Math.max(0,G.bleedT)/20);
          if(G.bleedT<=0){ G.downed=false; bleedHud(false); G._bleedOut=true; damagePlayer(2,null); G._bleedOut=false; } }
        // revive — stand by a downed squadmate, hold F (or tap the prompt) for 2.2s
        G.revTgt=null;
        if(NET.mode==='coop'&&G.mp&&G.state==='playing'&&!G.downed&&G.respawnT<=0){
          var _rv=null,_rd=3.2;
          for(var _rk in NET.remotes){ var _rr=NET.remotes[_rk]; if(_rr.down&&!_rr.dead){ var _dd2=Math.hypot(player.pos.x-_rr.pos.x,player.pos.z-_rr.pos.z);
            if(_dd2<_rd && (_dd2<1.2 || !_losBl(_rr))){ _rd=_dd2; _rv=_rr; _rv._key=_rk; } } } // past arm's reach, revive needs line of sight — no picking mates up through walls
          if(_rv){ G.revTgt=_rv; var _ipr=document.getElementById('interactPrompt');
            if(keys['KeyF']||G._revHold){ G.revT=(G.revT||0)+dt;
              if(_ipr){ _ipr.textContent='REVIVING '+(_rv.name||'SQUADMATE')+' · '+Math.min(100,(G.revT/2.2*100)|0)+'%'; _ipr.style.display='block'; }
              if(G.revT>=2.2){ G.revT=0; G._revHold=false; NET.send({t:'rev',id:+_rv._key}); } }
            else { G.revT=0; if(_ipr&&!nearWeap){ _ipr.textContent=(isTouch?'TAP — ':'HOLD F — ')+'REVIVE '+(_rv.name||'SQUADMATE'); _ipr.style.display='block'; } } }
          else { G.revT=0; G._revHold=false; } }
        else { G.revT=0; }
        // respawn (TDM/Dom)
        if(G.respawnT>0){ G.respawnT-=dt; gun.visible=false; if(G.respawnT<=0){ player.hp=maxHp(); updateHealthHUD(); var _rsp=playerRespawnPos(); player.pos.set(_rsp[0],0,_rsp[1]); player.yaw=(MAPCFG[pickMap]&&MAPCFG[pickMap].face)||0; player.y=0; player.vy=0; G.mvVx=G.mvVz=0; G.weapRaise=1; gun.visible=true; G.spawnProt=1.4; centerMessage('BACK IN — GO',900); if(!locked) tryLock(); } }
        if(G.spawnProt>0) G.spawnProt-=dt;
        if(G.medT>0){ if(G.respawnT>0||player.hp<=0) G.medT=0; // dying mid-channel loses the heal — kit already spent
          else { G.weapRaise=Math.max(G.weapRaise,0.55); G.medT-=dt;
            if(G.medT<=0){ player.hp=Math.min(maxHp(),player.hp+35); updateHealthHUD(); sBeep(880,0.08,0.05,'triangle'); sBeep(1180,0.06,0.05,'triangle'); feedMsg('<b>MEDKIT</b> — +35 HP'); } } }
        if(G.uavT>0) G.uavT-=dt;
        // supply-drop cadence — host owns the clock in MP; royale/waves/infected/ops keep their own economies
        if(G.careT>0&&(G.mode==='tdm'||G.mode==='dom'||G.mode==='hardpoint'||G.mode==='ffa'||G.mode==='kc'||G.mode==='ctf'||G.mp)&&G.prematch<=0&&G.countdown<=0){ G.careT-=dt;
          if(G.careT<=0){ G.careT=55+Math.random()*15; if(!G.mp||mpIsHost()) fireCarePack(); } }
        if(G.empT>0){ G.empT-=dt; if(G.empT<=0){ var _eb=document.getElementById('empBtn'); if(_eb) _eb.classList.remove('ready'); } }
        updateHeli(dt,now);
        // low-HP heartbeat — tempo tightens as hp drops (1.1s at 35hp → 0.55s at 10hp)
        if(player.hp>0 && player.hp<=35 && G.respawnT<=0 && G.countdown<=0 && !G.spect){ G.heartT=(G.heartT||0)+dt;
          if(G.heartT>0.55+player.hp*0.017){ G.heartT=0; sHeart(); } } else G.heartT=0;
        updateNades(dt); updateDomination(dt); updateHardpoint(dt); updateZone(dt); updateCTF(dt); updateMission(dt);
        updateRoyaleLoot(dt); updateGulag(dt); updateBuyStations(dt);
        // no passive regen — health only comes back through medkits (royale plates absorb, never heal)
        if(G.heat) G.heat*=Math.pow(0.5,dt/60); // adaptive difficulty drifts back toward neutral over ~a minute
        if(G.mode==='royale'){
          var cdE2=document.getElementById('countdown');
          if(G.dropping && cdE2){ var alt=Math.round(player.y); if(cdE2._alt!==alt){ cdE2._alt=alt; cdE2.innerHTML='ALT '+alt+'m<small>WASD TO STEER · LAND ON A POI</small>'; } }
        }
        G.objT-=dt; if(G.objT<=0){ G.objT=0.25; if((G.mode==='hardpoint'||G.mode==='royale'||G.mode==='duel'||G.mode==='ctf'||G.mode==='infected'||G.mode==='ops'||G.mode==='practice') && G.countdown<=0) updateObjHUD(); }
        if(cloudGroup){ for(var cci=0; cci<cloudGroup.children.length; cci++){ var cld=cloudGroup.children[cci]; cld.position.x+=dt*(0.5+cci*0.07); if(cld.position.x>75) cld.position.x=-75; for(var cp=0;cp<cld.children.length;cp++) cld.children[cp].quaternion.copy(camera.quaternion); } }
        for(var mai=0;mai<MAPANIM.length;mai++){ if(MAPANIM[mai].map===G.map) MAPANIM[mai].fn(dt,now); }
        updateAmbient(dt,now);
        // footsteps — stride-length pacing from real velocity, on any surface not just y=0
        var _stSpd=Math.hypot(G.mvVx||0,G.mvVz||0);
        if(_stSpd>0.9 && !G._air){ G.stepT-=dt; if(G.stepT<=0){ G.stepT=Math.max(0.22,Math.min(0.7,2.3/_stSpd)); sStep(sprintRef.sprint);
          if(sprintRef.sprint) puffSmoke(_v2.set(player.pos.x,0.12,player.pos.z),1,0xcabfa4); } } // sprint kicks up dust
        vmUnapply();
        // reload
        if(G.reloading>0){ G.reloading-=dt;
          if(G.reloading<=0){ finishReload(); } }
        if(G.cookT>0){ G.cookT+=dt; if(G.cookT>=2.8){ G.cookT=0; G.nades=Math.max(0,G.nades-1); var _nn3=document.getElementById('nadeNum'); if(_nn3) _nn3.textContent=G.nades; explode(player.pos.clone(),4.6,130,true); damagePlayer(70); centerMessage('COOKED TOO LONG',900); } }
        // movement input
        var fwd=0, str=0;
        if(keys['KeyW']||keys['ArrowUp']) fwd+=1;
        if(keys['KeyS']||keys['ArrowDown']) fwd-=1;
        if(keys['KeyA']) str-=1;
        if(keys['KeyD']) str+=1;
        if(stick.active){ str+=stick.dx; fwd-=stick.dy; }
        if(lookHold.l) player.yaw+=dt*1.9;
        if(lookHold.r) player.yaw-=dt*1.9;
        if(lookHold.l||lookHold.r) manualLookUntil=performance.now()+90;
        if((G.countdown>0 && !G.dropping) || G.mantleT>0 || G.spect){ fwd=0; str=0; }
        // Touch sprint: stick pushed almost fully forward = sprint, same as holding Shift
        var touchSprint=stick.active && Math.hypot(stick.dx,stick.dy)>0.92 && fwd>0.3;
        var sprint=((keys['ShiftLeft']||keys['ShiftRight'])||touchSprint) && fwd>0 && !G.ads && !G.crouch && !G.downed; sprintRef.sprint=sprint;
        if(!sprint&&G._wasSprint) G.sprintOut=0.12; // dropped the run — weapon raises before the next shot can land
        G._wasSprint=sprint;
        var speed=(G.crouch?2.8:(sprint?8.3:5.2))*(LO.op==='recon'?1.04:1)*(curW().mv||1)*(G.ads?0.62:1)*(G.downed?0.26:1); // aiming costs footing — no full-speed strafe-dancing on ADS; downed crawls
        if(sprint && G.tacT>0){ G.tacT-=dt; speed*=1.18; } else if(!sprint) G.tacT=0;
        var sin=Math.sin(player.yaw), cos=Math.cos(player.yaw);
        var mx=( -sin*fwd + cos*str ), mz=( -cos*fwd - sin*str );
        var ml=Math.hypot(mx,mz); if(ml>1){ mx/=ml; mz/=ml; }
        // momentum model — velocity eases toward the command instead of snapping to it:
        // quick accel, short glide on release, weak authority while airborne
        var _vr=Math.min(1,(G._air?3.4:(ml>0.1?15:11))*dt);
        G.mvVx=(G.mvVx||0)+(mx*speed-(G.mvVx||0))*_vr;
        G.mvVz=(G.mvVz||0)+(mz*speed-(G.mvVz||0))*_vr;
        player.pos.x+=G.mvVx*dt; player.pos.z+=G.mvVz*dt;
        // slide momentum (sprint + C)
        if(G.slideT>0){ G.slideT-=dt; player.pos.x+=G.slideVx*dt; player.pos.z+=G.slideVz*dt; var sdecay=Math.pow(0.02,dt); G.slideVx*=sdecay; G.slideVz*=sdecay; if(G.slideT<=0 && !keys['KeyC'] && !keys['ControlLeft']) G.crouch=false; }
        if(G.mantleT>0){ G.mantleT=Math.max(0,G.mantleT-dt); G.mvVx=G.mvVz=0; var mq=1-G.mantleT/0.5, me=vEase(mq), mty=G.mantleToY||0;
          player.pos.x=G.mantleFrom.x+(G.mantleTo.x-G.mantleFrom.x)*me; player.pos.z=G.mantleFrom.z+(G.mantleTo.z-G.mantleFrom.z)*me;
          player.y=mty*me+Math.sin(mq*Math.PI)*Math.max(0.12,1.1-mty*me); player.vy=0; if(G.mantleT<=0){ player.y=mty; G.landDip=0.6; } }
        else { var _wx0=player.pos.x, _wz0=player.pos.z; collide(player.pos, player.radius, player.y);
          // corner assist — wedged diagonally (both axes eaten by push-out)? slide out along the wall tangent
          var _ix=Math.abs((G.mvVx||0)*dt), _iz=Math.abs((G.mvVz||0)*dt);
          if(_ix>1e-4&&_iz>1e-4&&ml>0.5&&Math.abs(player.pos.x-_wx0)<_ix*0.3&&Math.abs(player.pos.z-_wz0)<_iz*0.3){
            G._wedgeT=(G._wedgeT||0)+dt; var _ws=(Math.floor(G._wedgeT*3)%2)*2-1;
            player.pos.x+=(-mz/ml)*speed*dt*0.7*_ws; player.pos.z+=(mx/ml)*speed*dt*0.7*_ws;
            collide(player.pos, player.radius, player.y);
          } else G._wedgeT=0; }
        if(G.slideT>0){ G.slDust=(G.slDust||0)-dt; if(G.slDust<=0){ G.slDust=0.07; try{ puffSmoke(new THREE.Vector3(player.pos.x,0.15,player.pos.z),1,0xcbbfa8); }catch(e){} } }
        // crouch eye height eases down / up
        var targetEye=G.downed?0.62:(G.crouch?1.02:1.62); G.eyeH += (targetEye-G.eyeH)*Math.min(1,dt*11);
        // jump / gravity — floors are surfaces now: land on box tops, roofs, stairs — not just y=0
        var flY=floorAt(player.pos.x,player.pos.z,player.y);
        G._air=player.y>flY+0.02||player.vy>0.01;
        if(G.mantleT<=0){
          if(player.vy<=0 && player.y>flY && player.y-flY<0.55) player.y=flY; // glued downhill — stays planted on stairs/ramps
          if(player.y>flY || player.vy>0){
            player.vy-=16*dt;
            if(G.dropping){ player.vy=Math.max(player.vy,-24); player.pos.x+=mx*speed*0.9*dt; player.pos.z+=mz*speed*0.9*dt; }
            player.y+=player.vy*dt;
            if(G.airVx||G.airVz){ player.pos.x+=G.airVx*dt; player.pos.z+=G.airVz*dt; var ad=Math.pow(0.3,dt); G.airVx*=ad; G.airVz*=ad; }
            var flL=floorAt(player.pos.x,player.pos.z,player.y);
            if(player.y<=flL){ if(player.vy<-3.2){ G.landDip=Math.min(1.5,-player.vy/6.5); sLand(); } player.y=flL; player.vy=0; G.airVx=G.airVz=0;
              if(G.dropping){ G.dropping=false; G.weapRaise=1; centerMessage('BOOTS DOWN — LOOT UP',1400); sBeep(170,0.13,0.1,'triangle'); } }
          } else if(player.y<flY){ player.y+=(flY-player.y)*Math.min(1,dt*16); if(flY-player.y<0.02) player.y=flY; } // stepped up — eased, not teleported
          if(G.dropping && player.vy<=0 && player.y<=flY+0.01){ G.dropping=false; G.weapRaise=1; centerMessage('BOOTS DOWN — LOOT UP',1400); sBeep(170,0.13,0.1,'triangle'); } // glued-landing also ends the drop
        }
        // head bob — driven by REAL speed so it dies out on walls, matches footfall pace
        var vSpd=Math.hypot(G.mvVx||0,G.mvVz||0), moving=vSpd>0.9; mlRef.moving=moving;
        G.bobT+= dt*(moving? (2.0+vSpd*1.32) : 0); // ~one bob cycle per stride pair — matches the 2.3m footstep cadence
        var bobY=(moving&&!reduced)? Math.sin(G.bobT)*0.035*Math.min(1,vSpd/6) : 0;
        // auto aim: pull the gun target onto the nearest hostile in the crosshair cone
        applyAimAssist(dt);
        // camera
        G.shake=Math.max(0,G.shake-dt*0.05);
        var shX=(Math.random()-0.5)*G.shake, shY=(Math.random()-0.5)*G.shake;
        // ADS: tighten FOV + centre the M4 (COD feel)
        var targetFov = G.ads? curW().adsFov+(LO.optic==='reddot'?7:0) : (sprint? 78 : 74) + (G.fovAdj||0) + (G.slideT>0?4:0);
        if(!G.firing && (G.recoilAcc||0)>0.0004){ var _rda=G.recoilAcc*Math.min(1,dt*5); G.recoilAcc-=_rda; player.pitch-=_rda*0.38; } // recoil settle — the camera eases back ~40% of the climb
        document.body.classList.toggle('scoped', G.ads && G.weapon==='sniper');
        gun.visible = !(G.ads && G.weapon==='sniper') && G.respawnT<=0 && (!G.tps || G._tpsNear);
        if(Math.abs(camera.fov-targetFov)>0.2){ camera.fov += (targetFov-camera.fov)*Math.min(1,dt*12); camera.updateProjectionMatrix(); }
        // dynamic crosshair — gap tracks spread: bloom on fire, widen with movement/air, tighten ADS+crouch
        var _ch=document.getElementById('crosshair'); if(_ch){ var _xg=4+(G.ads?2:7)+(moving?2:0)+(sprint?3:0)+(G.crouch?-1.5:0)+(G.slideT>0?2:0)+(!G.grounded?6:0)+(G.fireT||0)*9+(G.reloading>0?4:0); _xg=Math.max(3,Math.min(30,_xg)); _ch.style.setProperty('--xg',_xg.toFixed(1)+'px'); }
        var gx = G.ads? 0 : 0.26, gy = G.ads? -0.148 : -0.24;
        gun.position.x += (gx-gun.position.x)*Math.min(1,dt*14);
        // compass strip follows yaw
        var cs=document.getElementById('compassStrip'); if(cs){ var deg=(((-player.yaw*180/Math.PI)%360)+360)%360; cs.style.transform='translateX(calc(-50% + '+(180-deg)*1.1+'px))'; }
        var leanIn=((keys['KeyE']?1:0)-(keys['KeyQ']?1:0)); if((sprint&&moving)||G.slideT>0||G.mantleT>0) leanIn=0;
        G.lean=(G.lean||0)+(leanIn-(G.lean||0))*Math.min(1,dt*10);
        var lnX=Math.cos(player.yaw)*G.lean*0.42, lnZ=-Math.sin(player.yaw)*G.lean*0.42, eyeY=G.eyeH+player.y+bobY+shY-(G.landDip?G.landDip*0.10:0);
        var _dk=(G.respawnT>0&&G.respawnT<2)? Math.max(0,Math.min(1,(1.6-G.respawnT)/0.55)):0; _dk*=_dk; // death drop — the camera slumps to the dirt (spectate uses 1e9 — excluded)
        if(_dk>0) eyeY-=(G.eyeH+player.y-0.40)*_dk;
        if(Math.abs(G.lean)>0.05){ _mO.set(player.pos.x,eyeY,player.pos.z); _mD.set(player.pos.x+lnX*1.4,eyeY,player.pos.z+lnZ*1.4); if(lineBlocked(_mO,_mD)){ G.lean*=0.8; lnX*=0.3; lnZ*=0.3; } }
        camera.position.set(player.pos.x+lnX, eyeY, player.pos.z+lnZ);
        camera.rotation.order='YXZ';
        camera.rotation.y=player.yaw+shX; camera.rotation.x=player.pitch*(1-_dk*0.8); camera.rotation.z=(G.slideT>0?-0.06:0)-str*0.018+(G.camRoll||0)-(G.lean||0)*0.12+_dk*0.42; G.camRoll=(G.camRoll||0)*Math.pow(0.002,dt);
        /* ---- third-person camera (DEATHBOX FPS|TPS toggle): over-shoulder pull-back,
           collision-shrunk so it never sits inside geometry; gun viewmodel hides and
           the real operator model poses + aims where you look ---- */
        if(G.tps && _dk<=0 && tpsEnsure()){
          camera.updateMatrixWorld(true);
          camera.getWorldDirection(_tF); _tR.setFromMatrixColumn(camera.matrixWorld,0).normalize();
          var _dist=G.ads?1.35:2.15, _sh=(G.ads?0.50:0.62)*(G.tpsSh||1);
          var px=player.pos.x+_tR.x*_sh, py=eyeY+0.02, pz=player.pos.z+_tR.z*_sh;
          var cx=px-_tF.x*_dist, cy=py-_tF.y*_dist, cz=pz-_tF.z*_dist;
          _tA.set(px,py,pz); _tB.set(cx,cy,cz);
          if(lineBlocked(_tA,_tB)){ var tt=0.85;
            for(;tt>0.14;tt-=0.13){ _tB.set(px+(cx-px)*tt,py+(cy-py)*tt,pz+(cz-pz)*tt); if(!lineBlocked(_tA,_tB)) break; }
            cx=px+(cx-px)*tt; cy=py+(cy-py)*tt; cz=pz+(cz-pz)*tt; }
          cy=Math.max(cy,floorAt(cx,cz)+0.22);
          camera.position.set(cx,cy,cz);
          tpsDrive(dt, G.mvVx||0, G.mvVz||0, sprint&&moving);
          // camera pushed inside the body — fade the operator out and fall back to the
          // FPS viewmodel, otherwise you'd see a lone gun floating out of an invisible chest
          G._tpsNear = camera.position.distanceTo(_tA)<1.05;
          if(G._tpsNear && tpsBot) tpsBot.mesh.visible=false;
        } else { if(tpsBot) tpsBot.mesh.visible=false; G._tpsNear = G.tps && _dk<=0 && !tpsBot; } // rig still loading — fall back to the FPS viewmodel rather than leaving the player naked
        /* ---- infil swoop: deploy opens high behind your spawn, dives a descending
           arc over the field, and settles exactly on your eyes as control hands off —
           one continuous shot with letterbox bars, not a parked orbit ---- */
        var _dep=(G.prematch>0||G.countdown>0)&&!G.dropping;
        document.body.classList.toggle('deploying', !!_dep);
        if(_dep){ if(!G._whooshed){ G._whooshed=true; sWhoosh(340,920,1.7,0.10); }
          var dp=Math.min(1,(G.deployT||0)/(G.deployTotal||6.5)), t=dp<0.5?2*dp*dp:1-Math.pow(-2*dp+2,2)/2, u=1-t;
          var fx=-Math.sin(player.yaw), fz=-Math.cos(player.yaw), rx=-fz, rz=fx;
          var ex=player.pos.x, ey=eyeY, ez=player.pos.z;
          // quadratic arc: high-behind-side → low over the field → just behind your eyes
          var px2=u*u*(ex+fx*-15+rx*12)+2*u*t*(ex+fx*8)+t*t*(ex+fx*-3.4);
          var py2=u*u*(ey+34)+2*u*t*(ey+10)+t*t*(ey+1.9);
          var pz2=u*u*(ez+fz*-15+rz*12)+2*u*t*(ez+fz*8)+t*t*(ez+fz*-3.4);
          var w=Math.min(1,Math.max(0,(dp-0.86)/0.14)); w=w*w*(3-2*w); // final 14% blends to the exact eye pose
          camera.position.set(px2+(ex-px2)*w, Math.max(py2,floorAt(px2,pz2)+0.3)+(ey-Math.max(py2,floorAt(px2,pz2)+0.3))*w, pz2+(ez-pz2)*w); // never dive through a roof
          var lt=Math.min(1,dp*1.7); lt=lt*lt*(3-2*lt); // look drifts from the mid-field down to your line of sight
          _fqE.copy(camera.quaternion);
          camera.lookAt(ex+fx*20, (1-lt)*9+lt*1.55, ez+fz*20);
          camera.quaternion.copy(_fqE.slerp(camera.quaternion,w));
          camera.rotation.z+=Math.sin(dp*Math.PI)*-0.055; // bank into the dive
          if(dp<0.94) gun.visible=false;
        } else G._whooshed=false;
        /* ---- death killcam: while the respawn counter runs the camera lifts off the corpse
           and tracks your killer — you see exactly who got you before you redeploy ---- */
        if(G.respawnT>0 && G.deathSpot){ var _dkc=(1.6-Math.max(0,G.respawnT))*0.9+0.5;
          var _kA=G.lastAttackerBot && !G.lastAttackerBot.dead && performance.now()-(G.lastAttackT||0)<5000;
          var _kx=_kA? G.lastAttackerBot.pos.x : G.deathSpot.x;
          var _kz=_kA? G.lastAttackerBot.pos.z : G.deathSpot.z;
          camera.position.set(G.deathSpot.x+Math.sin(_dkc)*3.0, 2.35, G.deathSpot.z+Math.cos(_dkc)*3.0);
          camera.lookAt(_kx, 1.15, _kz); gun.visible=false; }
        if(G.spect){ spectCam(); gun.visible=false; }
        // gun sway / recoil recovery
        if(!G.ads){ gun.position.y=-0.24 + Math.abs(Math.sin(G.bobT))*(moving?0.008:0) + Math.sin(now*1.5)*0.0035; gun.rotation.z=Math.sin(now*0.9)*0.006; gun.rotation.y*=0.8; } else { gun.position.y += (gy-gun.position.y)*Math.min(1,dt*14); gun.rotation.z*=0.8; gun.rotation.z+=str*0.02; gun.rotation.y=Math.sin(now*0.62)*0.0038; }
        gun.position.z += (-0.45-gun.position.z)*Math.min(1,dt*14);
        if(G.weapRaise>0){ G.weapRaise=Math.max(0,G.weapRaise-dt*3.4); gun.position.y-=G.weapRaise*0.30; gun.rotation.x+=G.weapRaise*0.85; }
        if(sprintRef.sprint && mlRef.moving && !G.ads && G.reloading<=0){ gun.rotation.z-=0.26; gun.rotation.x-=0.10; gun.position.x-=0.045; }
        if(G.landDip>0) G.landDip=Math.max(0,G.landDip-dt*3.6);
        document.body.classList.toggle('sprinting', !!(sprintRef.sprint && mlRef.moving && G.slideT<=0));
        gun.rotation.x += (0-gun.rotation.x)*Math.min(1,dt*12);
        vmAnimate(dt, now);
        flash.material.opacity*=Math.pow(0.0001,dt*3);
        flashLight.intensity*=Math.pow(0.0001,dt*3);
        // firing
        if(G.sprintOut>0) G.sprintOut-=dt;
        if(G.firing && G.respawnT<=0 && G.countdown<=0 && G.meleeT<=0 && G.cookT<=0 && !G.spect && !G.downed) playerShoot(now*1000);
        if(!TUT.rewarded && !G.mp && !G.spect){ // first-use nudges for boot-camp skippers — each fires once per profile, then never again
          if(G.ammo<=6&&G.ammo>0&&G.reloading<=0) hintOnce('rl','LOW ON AMMO — '+(isTouch?'TAP RELOAD':'PRESS R'));
          if(sprint&&moving){ G._sprintAcc=(G._sprintAcc||0)+dt; if(G._sprintAcc>2.5) hintOnce('sl','AT FULL SPRINT — '+(isTouch?'TAP SLIDE':'TAP C')+' TO SLIDE'); } else G._sprintAcc=0;
          if(G.kills>=1&&(G.nades||0)>0) hintOnce('fg','G THROWS A FRAG — ARC IT OVER COVER');
        }
        if(G.autoFire && !G.firing && G.respawnT<=0 && G.countdown<=0 && G.prematch<=0 && G.meleeT<=0 && G.cookT<=0 && !G.spect && !G.downed && !G.buyOpen){
          G._afT=(G._afT||0)-dt; if(G._afT<=0){ G._afT=0.09; camera.getWorldPosition(_v1); camera.getWorldDirection(_v2); var _ah=botHitTest(_v1,_v2); if(_ah.bot){ G.shotLatch=false; playerShoot(now*1000); } } } // crosshair on a hostile pulls the trigger — shotLatch reset makes semi-autos cycle
        if(G.mp&&NET.open&&now-(NET.sendT||0)>0.083){ NET.sendT=now;
          if(now-(NET.pingT||0)>4000){ NET.pingT=now; NET.send({t:'ping',t0:Date.now()}); }
          NET.send({t:'s',p:[+player.pos.x.toFixed(2),+(player.y||0).toFixed(2),+player.pos.z.toFixed(2)],yaw:+player.yaw.toFixed(3),pitch:+player.pitch.toFixed(2),hp:Math.max(0,player.hp|0),pp:G.spawnProt>0?1:0,dn:G.downed?1:0}); // pp = spawn protection — remote rigs draw the shield shimmer; dn = DBNO flag for mid-match joiners
          var _bs=null; // host: stream fill-bot states; the same tick sweeps for unreported bot deaths
          for(var _bid in NET.myBots){ var _mb=NET.myBots[_bid];
            if(_mb.dead){ if(!_mb._mpSent){ _mb._mpSent=1; // one report, whatever killed it — combat, zone, nades
                var _kby=(performance.now()-(_mb._mpKillerT||0)<4000)?(_mb._mpKillerId||0):0;
                var _kbR=(_kby&&_kby!==NET.id)?NET.remotes[_kby]:null;
                var _kbS=_kby===NET.id?NET.team:(_kbR?(_kbR._pinfo?_kbR._pinfo.team:(_kbR._mpSide!=null?_kbR._mpSide:null)):(_mb._mpKillerS!=null?_mb._mpKillerS:null)); // killer's server side — keeps the frag scored if its id is already gone from the room
                var _bas=[], _ban=performance.now(); if(_mb._atkLog) for(var _bai in _mb._atkLog){ if(_ban-_mb._atkLog[_bai]<5000&&_bai!==String(_kby)) _bas.push(isNaN(+_bai)?_bai:+_bai); } // bot assists ride the same wire field as player deaths
                NET.send({t:'bdead',id:_bid,by:_kby,byS:_kbS,byN:_kby===NET.id?null:(_kbR?(_kbR.name||null):null),p:[+_mb.pos.x.toFixed(2),+_mb.pos.z.toFixed(2)],dk:!!_mb._kitDrop,ld:_mb._lootDrop||null,as:_bas.length?_bas:null}); (NET.botIdQ[_mb._mpSide]=NET.botIdQ[_mb._mpSide]||[]).push(_bid); // recycled id revives the remote rig on respawn
                delete NET.myBots[_bid]; delete NET.remotes[_bid]; mpFillSoon(); } continue; } // fill is the only spawner in MP — the dead slot respawns through it
            _bs=_bs||{}; _bs[_bid]={p:[+_mb.pos.x.toFixed(2),+(_mb.pos.y||0).toFixed(2),+_mb.pos.z.toFixed(2)],yaw:+(_mb.aimYaw||_mb.bodyYaw||0).toFixed(3),pitch:0,hp:Math.max(0,_mb.hp|0)}; }
          if(_bs) NET.send({t:'bs',s:_bs}); }
        // bots
        drainSpawnQ();
        for(var i=bots.length-1;i>=0;i--){
          var _rm=false;
          try{ _rm=!!updateBot(bots[i], dt); }
          catch(e){ if(!bots[i]._errT){ bots[i]._errT=1; console.warn('updateBot error', e); } } // skip this bot's frame — removing it would trigger respawn churn if the error persists
          if(_rm){ removeBotMesh(bots[i]); bots.splice(i,1); }
        }
        updateTags(dt); updTeamHUD();
        fxDecay(dt); // tracers & sparks
        if(dustPts) dustPts.rotation.y += dt*0.01;
        if(typeof emberPts!=='undefined' && emberPts){ emberPts.rotation.y-=dt*0.02; emberPts.position.y=Math.sin(now*0.5)*0.35; }
        warTick(dt, now);
        // minimap ~8fps
        mmT-=dt; if(mmT<=0){ mmT=0.12; drawMinimap(); }
      }
      var lastW=window.innerWidth, lastH=window.innerHeight;
      function fitCanvas(){
        var w=window.innerWidth, h=window.innerHeight;
        if(w===lastW&&h===lastH) return;
        lastW=w; lastH=h;
        camera.aspect=w/h;
        camera.updateProjectionMatrix();
        renderer.setSize(w,h);
      }
      window.addEventListener('resize', fitCanvas);
      window.addEventListener('orientationchange', fitCanvas);
      if(window.visualViewport) window.visualViewport.addEventListener('resize', fitCanvas);

      /* ================= v12: FRONT DOOR — sign-in, intro, boot camp ================= */
      var ACCT={signedIn:false, provider:null, handle:'', name:'Luckywemo', guest:true, introSeen:false, linkMode:false};
      function playerName(){ return ACCT.name||'Luckywemo'; }
      var toastT=null;
      function lmToast(msg){ var t=el('lmToast'); if(!t) return; t.textContent=msg; t.style.display='block'; clearTimeout(toastT); toastT=setTimeout(function(){ t.style.display='none'; },3600); }
      function hintOnce(id,msg){ G._hintsDone=G._hintsDone||{}; if(G._hintsDone[id]) return; G._hintsDone[id]=1; lmToast(msg); saveProgress(); }
      var _gyPrev=null;
      window.addEventListener('deviceorientation', function(e){
        if(!G.gyro||G.state!=='playing'||G.paused||G.respawnT>0||G.spect){ _gyPrev=null; return; }
        if(e.alpha==null){ _gyPrev=null; return; }
        if(_gyPrev){
          var _ao=(window.screen&&screen.orientation&&screen.orientation.angle!=null)?screen.orientation.angle:(window.orientation||0);
          var dA=(e.alpha-_gyPrev.a+540)%360-180, dB=e.beta-_gyPrev.b, dG=e.gamma-_gyPrev.g;
          var s=0.0045; // aim rad per degree of tilt delta — delta mode needs no compass baseline
          if(_ao===90){ player.yaw+=dB*s; player.pitch=Math.max(-1.5,Math.min(1.5,player.pitch+dG*s)); }
          else if(_ao===-90||_ao===270){ player.yaw-=dB*s; player.pitch=Math.max(-1.5,Math.min(1.5,player.pitch-dG*s)); }
          else { player.yaw-=dA*s; player.pitch=Math.max(-1.5,Math.min(1.5,player.pitch+dB*s)); }
        }
        _gyPrev={a:e.alpha,b:e.beta,g:e.gamma};
      }, true);
      function applyIdentity(){
        var nm=playerName();
        var set=function(id,txt){ var e=document.getElementById(id); if(e) e.textContent=txt; };
        set('lobbyName',nm); set('rosterYou',nm+' (You)'); set('cpName','OPERATOR · '+nm.toUpperCase()); set('hudName',nm);
        var av=document.getElementById('menuAvatar'); if(av) av.textContent=nm.charAt(0).toUpperCase();
        var chip=el('acctChip');
        if(chip){ if(ACCT.signedIn){ chip.textContent='𝕏 @'+ACCT.handle+' · SIGN OUT'; chip.classList.add('linked'); } else { chip.textContent='LINK ACCOUNT — SAVE PROGRESS'; chip.classList.remove('linked'); } }
        set('acctStatusT', ACCT.signedIn? 'SIGNED IN WITH X · @'+ACCT.handle : 'PLAYING AS GUEST');
        set('acctStatusS', ACCT.signedIn? 'Your callsign, level and unlocks are saved to your account.' : 'Progress lasts for this session only — link X to save it.');
        var lb=el('linkBtn'); if(lb) lb.textContent=ACCT.signedIn? 'SIGNED IN ✓':'LINK X ACCOUNT';
        var gl=el('guideLinkBtn'); if(gl) gl.textContent=ACCT.signedIn? 'SIGNED IN WITH X ✓':'𝕏  LINK X ACCOUNT — SAVE PROGRESS';
      }
      function showLobby(){
        var so=el('startOverlay'); if(so) so.style.display='flex';
        try{ renderCareer(); }catch(e){}
        try{ renderLastMatch(); }catch(e){}
        try{ refreshPills(); refreshUnlocks(); }catch(e){}
        applyIdentity();
      }
      function authView(which){
        var m=el('authMain'), n=el('authName'), b=el('authBoot');
        if(m) m.style.display=which==='main'?'block':'none';
        if(n) n.style.display=which==='name'?'block':'none';
        if(b) b.style.display=which==='boot'?'block':'none';
      }
      /* ================= Opening cinematic — engine-rendered cold open =================
         Plays while plStart() streams the battlefield in the background: the first-run
         download hides behind the story entirely. Camera rides a waypoint track over the
         real yard; six vignette bots fight it out through the normal AI (G.mode='tdm' →
         botsFight). Skippable — any key, click, or the SKIP button. */
      var CINE={on:false,t:0,bots:[],cap:-1,endT:22};
      var CINE_CAM=[ // {t0, from, to, look} — position lerps from→to, lookAt eases to `look`
        {t0:0,   from:[0,17,37],   to:[0,13,27],    look:[0,1,0]},
        {t0:5.5, from:[-17,1.7,15],to:[-9,1.5,5],   look:[0,1.2,-8]},
        {t0:11.5,from:[8,1.8,19],  to:[3,1.7,11],   look:[-2,1.2,-4]},
        {t0:18,  from:[3,4,11],    to:[0,23,35],    look:[0,0,0]},
      ];
      var CINE_CAP=[ // {t, kicker, line}
        {t:0.8,  k:'SEASON 1 · FIRST DROP', line:'REGION ZERO · TRAINING YARD — 0547 HOURS'},
        {t:6.0,  k:'THE SITUATION', line:'THE MILITIA TOOK THIS GROUND LAST NIGHT.\nEIGHT WENT IN. NONE CAME OUT.'},
        {t:12.0, k:'INSERTION', line:'TODAY, IT TAKES SOMEONE LUCKY.'},
      ];
      /* capture hooks — tools/cinecapture.cjs drives frame-exact renders of the real vignette into the mp4 mobile plays */
      window.__cineStep=function(dt){ cineTick(dt); };
      window.__cineCap=function(v){ CINE.hold=!!v; };
      function cineStart(){
        if(CINE.on) return; CINE.on=true; CINE.t=0; CINE.cap=-1; CINE.hold=false;
        CINE.lite=!!PL_LIGHT; // touch: no live vignette — map+six skinned rigs decoding in one burst jetsam-kills iOS tabs. Story card over the keyart instead; same beats, zero GLB cost.
        var bo=el('bootOverlay'); if(bo) bo.style.display='none'; // the canvas IS the screen now
        var ov=el('cineOverlay'); if(ov){ ov.style.display='block'; ov.classList.remove('endcard'); ov.classList.toggle('lite',CINE.lite); }
        var cap=el('cineCap'); if(cap){ cap.classList.remove('on'); cap.innerHTML=''; }
        if(!CINE.lite){
          applyMap('yard');
          G.mode='tdm'; // botsFight() → the vignette squads hunt each other through the normal AI
          G.respawnT=1e9; // pickTarget never considers the player — all fire stays bot-vs-bot
          CINE.bots.length=0;
          var marks=[[-6,0,20],[0,0,22],[6,0,19],[-4,0,-8],[3,0,-11],[9,0,-6]];
          for(var i=0;i<6;i++){
            spawnBot(1, i<3?0:1); var b=bots[bots.length-1]; if(!b) continue;
            b.pos.set(marks[i][0],0,marks[i][2]); b.mesh.position.copy(b.pos);
            b.hp=b.maxHp=600; b._cine=true; CINE.bots.push(b); // tanky — corpses are dressing, but the firefight must survive to beat 3
          }
          player.pos.set(0,0,21); player.y=0; player.hp=maxHp(); // parked inside the blue line — stray enemy fire reads as aimed at the squad
          gun.visible=false;
        }
        G.state='cine'; document.body.classList.add('cine'); // HUD chrome off — the canvas + letterbox are the whole screen
        setMusic('tense');
        if(CINE.lite){ var vid=el('cineVid'); if(vid){ vid.setAttribute('src','assets/cine_lite.mp4'); var _vp=vid.play(); if(_vp&&_vp.catch) _vp.catch(function(){}); vid._ok=true; if(ov) ov.classList.add('liteVid');
          vid.onloadedmetadata=function(){ if(vid.duration) CINE.endT=Math.min(CINE.endT,vid.duration); }; // footage owns the clock — don't out-wait it
          vid.onended=function(){ cineEnd(); };
          vid.onerror=function(){ vid._ok=false; if(ov) ov.classList.remove('liteVid'); }; } } // no mp4 (or decode fail) → the static poster + DOM captions still run
        window.__cineDbg=function(){ return {t:+CINE.t.toFixed(2),on:CINE.on,endT:CINE.endT,cap:CINE.cap,state:G.state,pl:PL.done+'/'+PL.total,nBots:CINE.bots.length,err:(el('errBox')||{}).textContent}; };
        setTimeout(function(){ // skip binds — delayed so the deploy click itself can't skip
          var sk=el('cineSkip'); if(sk) sk.addEventListener('click', cineSkip);
          document.addEventListener('keydown', cineKey); document.addEventListener('mousedown', cineKey);
        },500);
      }
      function cineKey(e){ if(e.type==='mousedown'&&e.target&&e.target.id==='cineSkip') return; cineSkip(); }
      function cineSkip(){ if(!CINE.on) return; CINE.endT=Math.min(CINE.endT,CINE.t+0.9); var ov=el('cineOverlay'); if(ov) ov.classList.add('endcard'); var vid=el('cineVid'); if(CINE.lite&&vid&&vid._ok&&vid.duration) vid.currentTime=Math.max(vid.currentTime||0,vid.duration-2.4); } // fast-fade to the title card, then out — video seeks into its baked endcard
      function cineTick(dt){
        var _vid=el('cineVid');
        if(CINE.lite&&_vid&&_vid._ok) CINE.t=Math.max(CINE.t,_vid.currentTime||0); // the mp4 owns the clock — captions/endcard/endT track the real footage
        else CINE.t+=dt;
        if(!CINE.lite){
        var seg=CINE_CAM[0];
        for(var i=0;i<CINE_CAM.length;i++){ if(CINE.t>=CINE_CAM[i].t0) seg=CINE_CAM[i]; }
        var t0=seg.t0, t1=CINE.endT;
        for(var j=0;j<CINE_CAM.length;j++){ if(CINE_CAM[j]===seg&&j+1<CINE_CAM.length) t1=CINE_CAM[j+1].t0; }
        var f=Math.max(0,Math.min(1,(CINE.t-t0)/Math.max(0.1,t1-t0))); f=f*f*(3-2*f); // smoothstep ease
        camera.position.set(seg.from[0]+(seg.to[0]-seg.from[0])*f, seg.from[1]+(seg.to[1]-seg.from[1])*f, seg.from[2]+(seg.to[2]-seg.from[2])*f);
        camera.lookAt(seg.look[0],seg.look[1],seg.look[2]);
        gun.visible=false;
        for(var k=0;k<CINE.bots.length;k++){ if(!CINE.bots[k].dead||CINE.bots[k].fallT>0) updateBot(CINE.bots[k],dt); }
        fxDecay(dt); // vignette tracers/sparks fade like real fire — otherwise they accumulate at full opacity
        }
        var cap=el('cineCap');
        for(var c=0;c<CINE_CAP.length;c++){ if(CINE.t>=CINE_CAP[c].t) CINE.cap=c; }
        if(cap){ var cur=CINE_CAP[CINE.cap], want=cur?('<i>'+cur.k+'</i>'+cur.line.replace(/\n/g,'<br>')):'';
          if(cap._want!==want){ cap._want=want; cap.innerHTML=want; }
          var lastCap=CINE_CAP[CINE_CAP.length-1];
          cap.classList.toggle('on', !!cur && CINE.t < lastCap.t+6); }
        if(CINE.t>=19.5){ var ov=el('cineOverlay'); if(ov) ov.classList.add('endcard'); }
        if(CINE.t>=CINE.endT) cineEnd();
      }
      function cineEnd(){
        if(!CINE.on) return; CINE.on=false;
        document.removeEventListener('keydown', cineKey); document.removeEventListener('mousedown', cineKey);
        var sk=el('cineSkip'); if(sk) sk.removeEventListener('click', cineSkip);
        var ov=el('cineOverlay'); if(ov){ ov.style.display='none'; ov.classList.remove('liteVid'); }
        var vid=el('cineVid'); if(vid){ vid.pause(); vid._ok=false; }
        for(var i=0;i<CINE.bots.length;i++){ var b=CINE.bots[i]; var ix=bots.indexOf(b); if(ix>-1) bots.splice(ix,1); removeBotMesh(b); }
        CINE.bots.length=0; G.respawnT=0; G.state='menu'; document.body.classList.remove('cine'); setMusic('menu');
        fxDecay(999); // no vignette FX crosses into the lobby
        var frac=PL.total? PL.done/PL.total : 1;
        if(frac>=1){ enterDone(); } // assets finished under the story — straight to the lobby
        else { var bo=el('bootOverlay'); if(bo){ bo.style.display='flex'; bo.classList.remove('gone'); } } // still loading — hand back to the progress bar
      }
      function enterDone(){
        setTimeout(function(){
          var bo=el('bootOverlay'); if(bo) bo.classList.add('gone');
          setTimeout(function(){ if(bo) bo.style.display='none'; },420);
          if(!ACCT.introSeen){ var io=el('introOverlay'); if(io) io.style.display='flex'; }
          else showLobby();
        },300);
      }
      function enterGame(){
        authView('boot');
        try{ plStart(); }catch(e){}
        var fill=el('bootFill'), stage=el('bootStage'), note=el('bootNote');
        var t0=performance.now(), done=false;
        if(fill) fill.style.width='0%';
        var iv=setInterval(function(){
          var frac=PL.total? PL.done/PL.total : 1;
          var p=Math.min(100,Math.round(frac*100));
          if(fill) fill.style.width=p+'%';
          if(stage) stage.textContent = frac<1 ? ('DOWNLOADING BATTLEFIELD · '+PL.done+' / '+PL.total+' FILES') : 'BATTLEFIELD READY';
          if(done) return;
          if(frac>=1){ done=true; clearInterval(iv); cineStart(); } // every asset's on disk — the cold open plays fully rendered, enterDone fires when it closes
          else if(performance.now()-t0>90000){ done=true; clearInterval(iv); enterDone(); } // stalled download — don't play a half-loaded scene
        },120);
      }
      /* Guest flow — one click: callsign lives inline on the entry card, Enter or the button deploys straight in */
      function guestEnter(){
        var gi=el('guestName'), v=gi?(gi.value||'').trim():'';
        ACCT.name=v||'Recruit-'+(100+((Math.random()*900)|0)); ACCT.guest=true; ACCT.signedIn=false; ACCT.provider=null; ACCT.handle='';
        enterGame();
      }
      var gb=el('guestBtn'); if(gb) gb.addEventListener('click', function(){ audio(); guestEnter(); });
      var gn=el('guestName'); if(gn) gn.addEventListener('keydown', function(e){ if(e.key==='Enter'){ e.preventDefault(); guestEnter(); } e.stopPropagation(); });
      /* Popular-now chips pre-select mode + map in the lobby pickers */
      var chips=document.querySelectorAll('.popChip');
      for(var ci2=0; ci2<chips.length; ci2++){ chips[ci2].addEventListener('click', function(){
        var mb=document.querySelector('#modePick button[data-v="'+this.getAttribute('data-mode')+'"]'); if(mb) mb.click();
        var pb=document.querySelector('#mapPick button[data-v="'+this.getAttribute('data-map')+'"]'); if(pb) pb.click();
        lmToast('Match pre-selected: '+(MODECFG[this.getAttribute('data-mode')]||{}).label+' · '+(MAPCFG[this.getAttribute('data-map')]||{}).label+' — sign in or play as guest to drop in.');
      }); }
      /* Featured playlist tiles — one click picks mode + map (or the op), same as drilling the lists.
         Each card wears its map's real screenshot thumb; double-click deploys instantly. */
      var feats=document.querySelectorAll('.featCard');
      for(var fc=0; fc<feats.length; fc++){ feats[fc].addEventListener('click', function(){
        audio();
        if(this.getAttribute('data-mp')){ netJoin(); return; }
        var ov=this.getAttribute('data-ops');
        if(ov){ var ob=document.querySelector('#opsPick button[data-v="'+ov+'"]'); if(ob) ob.click(); }
        else {
          var mb=document.querySelector('#modePick button[data-v="'+this.getAttribute('data-mode')+'"]'); if(mb) mb.click();
          var pb=document.querySelector('#mapPick button[data-v="'+this.getAttribute('data-map')+'"]'); if(pb) pb.click();
        }
        var sb=el('startBtn'); if(sb) sb.focus({preventScroll:true});
      });
        var fm=feats[fc].getAttribute('data-map')||'yard'; if(feats[fc].getAttribute('data-ops')) fm=(MISSIONS[feats[fc].getAttribute('data-ops')]||{}).map||'yard';
        feats[fc].style.setProperty('--ft','url("assets/ui/thumbs/'+fm+'.png")');
        feats[fc].addEventListener('dblclick', function(){ if(this.getAttribute('data-mp')){ netJoin(); return; } tryLandscapeLock(); startGame(); });
      }
      var mpd=el('mpDeploy'); if(mpd) mpd.addEventListener('click', function(){ audio(); mpDeploy(); });
      var mpl=el('mpLeave'); if(mpl) mpl.addEventListener('click', function(){ audio(); mpLeaveRoom(); });
      var mmt=el('mpModeTdm'); if(mmt) mmt.addEventListener('click', function(){ audio(); mpPickMode('tdm'); });
      var mmd=el('mpModeDuel'); if(mmd) mmd.addEventListener('click', function(){ audio(); mpPickMode('duel'); });
      var mmc=el('mpModeCoop'); if(mmc) mmc.addEventListener('click', function(){ audio(); mpPickMode('coop'); });
      var mbb=el('mpTeamBlue'); if(mbb) mbb.addEventListener('click', function(){ audio(); mpPickTeam(0); });
      var mrr=el('mpTeamRed'); if(mrr) mrr.addEventListener('click', function(){ audio(); mpPickTeam(1); });
      /* ENTER deploys from anywhere in the lobby (not while typing, mid-match, or under a modal) */
      window.addEventListener('keydown', function(e){
        if(e.code!=='Enter'||e.repeat) return;
        var ov=el('startOverlay'); if(!ov||ov.style.display==='none') return;
        if(G.state==='playing'||G.state==='loading') return;
        var t=e.target; if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA')) return;
        var blocked=[].some.call(document.querySelectorAll('.overlay'), function(o){
          return o!==ov && getComputedStyle(o).display!=='none'; });
        if(blocked) return;
        e.preventDefault(); tryLandscapeLock(); startGame();
      });
      /* hovering a map in the list previews it in the brief visual; leaving restores the pick */
      (function(){ var mp=el('mapPick'); if(!mp) return;
        mp.addEventListener('mouseover', function(e){ var b=e.target.closest('button[data-v]'); if(!b) return;
          var bv=document.querySelector('.briefVisual'); if(!bv) return;
          bv.style.backgroundImage='linear-gradient(180deg,rgba(4,10,18,.10) 30%,rgba(3,9,16,.78) 82%),url("assets/ui/thumbs/'+b.getAttribute('data-v')+'.png")'; });
        mp.addEventListener('mouseleave', function(){ var bv=document.querySelector('.briefVisual'); if(!bv) return;
          bv.style.backgroundImage='linear-gradient(180deg,rgba(4,10,18,.10) 30%,rgba(3,9,16,.78) 82%),url("assets/ui/thumbs/'+pickMap+'.png")'; });
      })();
      /* Footer links */
      var flinks=document.querySelectorAll('.bootLinks button');
      var linkMsgs={privacy:'Privacy: LuckyMilitia collects nothing on this page — guest play and the preview X sign-in never send your data anywhere.',terms:'Terms: free to play, bots only, no purchases. Play fair and have fun.',support:'Support: open the GUIDE tab in the lobby for controls, Boot Camp and account help.',discord:'The LuckyMilitia Discord opens with the full account launch — X sign-in and ranked arrive with it.'};
      for(var fi=0; fi<flinks.length; fi++){ flinks[fi].addEventListener('click', function(){ lmToast(linkMsgs[this.getAttribute('data-link')]||''); }); }
      /* X sign-in / link flow */
      function openAcct(linkMode){
        ACCT.linkMode=!!linkMode;
        var s1=el('acctStep1'), s2=el('acctStep2'); if(s1) s1.style.display='block'; if(s2) s2.style.display='none';
        var ab=el('xAuthBtn'); if(ab){ ab.disabled=false; ab.textContent='AUTHORIZE ON X'; }
        var ov=el('acctOverlay'); if(ov) ov.style.display='flex';
      }
      function closeAcct(){ var ov=el('acctOverlay'); if(ov) ov.style.display='none'; }
      var xb=el('xBtn'); if(xb) xb.addEventListener('click', function(){ audio(); openAcct(false); });
      var xc=el('xCancel'); if(xc) xc.addEventListener('click', closeAcct);
      var xab=el('xAuthBtn'); if(xab) xab.addEventListener('click', function(){
        var h=((el('xHandle').value||'').trim().replace(/^@+/,'')||'luckywemo');
        ACCT.handle=h;
        xab.disabled=true; xab.textContent='OPENING X…';
        setTimeout(function(){
          el('acctStep1').style.display='none'; el('acctStep2').style.display='block';
          var w=el('xWelcome'); if(w) w.textContent='Signed in as @'+h;
          var xn2=el('xName'); if(xn2) xn2.value=ACCT.linkMode? playerName() : h;
          var ln=el('xLinkNote'); if(ln) ln.style.display=ACCT.linkMode?'block':'none';
          sBeep(784,0.14,0.1,'triangle');
        },900);
      });
      var xh=el('xHandle'); if(xh) xh.addEventListener('keydown', function(e){ e.stopPropagation(); });
      var xnm=el('xName'); if(xnm) xnm.addEventListener('keydown', function(e){ e.stopPropagation(); if(e.key==='Enter'){ e.preventDefault(); el('xGo').click(); } });
      var xgo=el('xGo'); if(xgo) xgo.addEventListener('click', function(){
        var v=((el('xName').value||'').trim())||ACCT.handle||'Luckywemo';
        var wasLink=ACCT.linkMode; ACCT.linkMode=false;
        ACCT.name=v; ACCT.signedIn=true; ACCT.guest=false; ACCT.provider='x';
        closeAcct();
        if(wasLink){ applyIdentity(); lmToast('Account linked — @'+ACCT.handle+' is now saving your progress. Everything you earned as a guest carried over.'); }
        else enterGame();
      });
      /* Lobby account chip + link buttons */
      var chip=el('acctChip'); if(chip) chip.addEventListener('click', function(){
        if(ACCT.signedIn){
          ACCT.signedIn=false; ACCT.provider=null; ACCT.guest=true;
          G.state='menu';
          el('startOverlay').style.display='none';
          var bo=el('bootOverlay'); if(bo){ bo.style.display='flex'; bo.classList.remove('gone'); }
          authView('main'); applyIdentity();
          lmToast('Signed out. Your session progress stays as guest until you close this page.');
        } else openAcct(true);
      });
      var linkBtn=el('linkBtn'); if(linkBtn) linkBtn.addEventListener('click', function(){ if(ACCT.signedIn) lmToast('Already signed in with X as @'+ACCT.handle+'.'); else openAcct(true); });
      var glink=el('guideLinkBtn'); if(glink) glink.addEventListener('click', function(){ if(ACCT.signedIn) lmToast('Already signed in with X as @'+ACCT.handle+'.'); else openAcct(true); });

      /* ---- Boot camp: briefing → interactive range → reward ---- */
      var TUT={active:false, step:0, moveT:0, kills0:0, reloads:0, prevDiff:'regular', step3T:0, rewarded:false};
      var TUTSTEPS=[
        {lbl:'BOOT CAMP · STEP 1 OF 4', txt:'MOVE OUT — WASD or the left stick moves you. Shift sprints, Space jumps, C crouches and slides. Get moving around the yard.'},
        {lbl:'BOOT CAMP · STEP 2 OF 4', txt:'ENGAGE — mouse or drag aims, click / FIRE shoots, right-click / ADS zooms in tight. Drop one hostile — headshots end fights fast.'},
        {lbl:'BOOT CAMP · STEP 3 OF 4', txt:'RELOAD — press R (or RLD on touch) to reload. Never start a fight on an empty mag.'},
        {lbl:'BOOT CAMP · FINAL STEP', txt:'STREAKS WIN MATCHES — 3 eliminations without going down calls a UAV, 5 calls an airstrike [X]. One more elimination and you graduate.'}
      ];
      function tutShow(){
        var s=TUTSTEPS[TUT.step]; if(!s) return;
        var l=el('tutStepLbl'); if(l) l.textContent=s.lbl;
        var t=el('tutText'); if(t) t.textContent=s.txt;
        var f=el('tutFill'); if(f) f.style.width=Math.round(TUT.step/TUTSTEPS.length*100)+'%';
        sBeep(660,0.09,0.09,'triangle');
      }
      var _startReloadV12=startReload;
      startReload=function(){ _startReloadV12(); if(TUT.active && G.reloading>0) TUT.reloads++; };
      var _resetGameV12=resetGame;
      resetGame=function(){ _resetGameV12(); if(TUT.active && !TUT.starting) tutAbort(); };
      function startTutorial(){
        ACCT.introSeen=true;
        var io=el('introOverlay'); if(io) io.style.display='none';
        var so=el('startOverlay'); if(so) so.style.display='none';
        var eo=el('endOverlay'); if(eo) eo.style.display='none';
        var ec=el('endCard'); if(ec) ec.style.display='none';
        var td=el('tutDoneOverlay'); if(td) td.style.display='none';
        TUT.prevDiff=pickDiff; TUT.active=true; TUT.step=0; TUT.moveT=0; TUT.reloads=0; TUT.step3T=0; TUT.rewarded=false;
        audio();
        TUT.starting=true; resetGame(); TUT.starting=false;
        G.mode='tdm'; G.diff='recruit'; G.state='playing'; G.time=600; document.body.classList.add('inMatch');
        applyMap('yard');
        spawnLater(1,undefined,3);
        waveLbl.textContent='BOOT CAMP · FIRING RANGE';
        TUT.kills0=G.kills;
        var tc=el('tutCard'); if(tc) tc.style.display='block';
        tutShow();
        tryLock();
      }
      function tutAbort(){
        TUT.active=false;
        var tc=el('tutCard'); if(tc) tc.style.display='none';
        pickDiff=TUT.prevDiff;
        var db=document.querySelector('#diffPick button[data-v="'+TUT.prevDiff+'"]'); if(db) db.click();
      }
      function finishTutorial(){
        TUT.active=false;
        var tc=el('tutCard'); if(tc) tc.style.display='none';
        if(document.exitPointerLock) document.exitPointerLock();
        G.state='menu'; G.firing=false; document.body.classList.remove('inMatch'); document.body.classList.remove('hc');
        pickDiff=TUT.prevDiff;
        var db=document.querySelector('#diffPick button[data-v="'+TUT.prevDiff+'"]'); if(db) db.click();
        if(!TUT.rewarded){ TUT.rewarded=true; CAREER.xp+=100; try{ renderCareer(); refreshUnlocks(); }catch(e){} }
        var dn=el('tutDoneName'); if(dn) dn.textContent=playerName();
        var td=el('tutDoneOverlay'); if(td) td.style.display='flex';
        sBeep(523,0.14,0.11,'triangle'); setTimeout(function(){ sBeep(784,0.2,0.11,'triangle'); },150);
      }
      setInterval(function(){
        if(!TUT.active) return;
        if(G.state==='menu'){ tutAbort(); return; }
        if(G.state!=='playing' || G.paused) return;
        if(TUT.step<3 && aliveBots()===0) spawnBot(1);
        if(TUT.step===0){
          if(keys['KeyW']||keys['KeyA']||keys['KeyS']||keys['KeyD']||stick.active) TUT.moveT+=0.15;
          if(TUT.moveT>=1.2){ TUT.step=1; TUT.kills0=G.kills; tutShow(); }
        } else if(TUT.step===1){
          if(G.kills>TUT.kills0){ TUT.step=2; tutShow(); }
        } else if(TUT.step===2){
          if(TUT.reloads>0){ TUT.step=3; TUT.kills0=G.kills; TUT.step3T=0; tutShow(); }
        } else if(TUT.step===3){
          TUT.step3T+=0.15;
          if(G.kills>TUT.kills0 || TUT.step3T>=20) finishTutorial();
        }
      },150);
      var tsb=el('tutStartBtn'); if(tsb) tsb.addEventListener('click', startTutorial);
      var tsk=el('tutSkipBtn'); if(tsk) tsk.addEventListener('click', function(){ ACCT.introSeen=true; var io=el('introOverlay'); if(io) io.style.display='none'; showLobby(); });
      var gtb=el('guideTutBtn'); if(gtb) gtb.addEventListener('click', startTutorial);
      var tlb=el('tutLobbyBtn'); if(tlb) tlb.addEventListener('click', function(){ el('tutDoneOverlay').style.display='none'; showLobby(); });
      var tmb=el('tutMatchBtn'); if(tmb) tmb.addEventListener('click', function(){
        el('tutDoneOverlay').style.display='none';
        var mb=document.querySelector('#modePick button[data-v="tdm"]'); if(mb) mb.click();
        var pb=document.querySelector('#mapPick button[data-v="yard"]'); if(pb) pb.click();
        el('startOverlay').style.display='flex';
        showLoading(function(){ /* loader already ran the boot steps — startGame() would double them */ });
      });
      applyIdentity();

      /* ================= Persistence — career, loadout, settings and account saved to localStorage ================= */
      var SAVE_KEY='lm_save_v1', SAVED=null, acctCleared=false;
      try{ SAVED=JSON.parse((window.localStorage&&localStorage.getItem(SAVE_KEY))||'null'); }catch(e){}
      function saveProgress(){
        try{
          var keepAcct=!acctCleared && (ACCT.signedIn || (ACCT.name && ACCT.name!=='Luckywemo'));
          var S={v:1, savedAt:Date.now(),
            career:CAREER, lo:LO,
            pick:{mode:pickMode,map:pickMap,weap:pickWeap,diff:pickDiff},
            settings:{sens:G.sens,autoAim:G.autoAim,muted:MUTED,qual:qualHigh,qp:qPreset,vol:{m:VOL.master,s:VOL.sfx,a:VOL.amb,mu:VOL.mus,v:VOL.vox},rs:G.rs||1,hudS:G.hudS||1,invY:!!G.invY,rm:!!reduced,dn:G.dmgNums!==false,af:!!G.autoFire,gy:!!G.gyro,tps:!!G.tps,tpsSh:G.tpsSh||1,tpsV:2},
            acct:keepAcct?{name:ACCT.name,signedIn:ACCT.signedIn,provider:ACCT.provider,handle:ACCT.handle}:null,
            last:G.lastMatch||null,
            tutDone:TUT.rewarded, hints:G._hintsDone||{}};
          localStorage.setItem(SAVE_KEY, JSON.stringify(S));
          apiPush(S);
        }catch(e){}
      }
      // everything worth keeping flows through one of these — wrap once, save on every change
      var _svPills=refreshPills; refreshPills=function(){ _svPills(); saveProgress(); };
      var _svUnlock=refreshUnlocks; refreshUnlocks=function(){ _svUnlock(); saveProgress(); };
      var _svCareer=renderCareer; renderCareer=function(){ _svCareer(); saveProgress(); };
      var _svIdent=applyIdentity; applyIdentity=function(){ _svIdent(); saveProgress(); };
      var _svEnter=enterGame; enterGame=function(){ acctCleared=false; _svEnter(); apiEnsure(); };
      var _sr2=el('sensRange'); if(_sr2) _sr2.addEventListener('input', saveProgress);
      ['aaBtn','muteBtn','qualBtn'].forEach(function(id){ var b=el(id); if(b) b.addEventListener('click', function(){ setTimeout(saveProgress,0); }); });
      var _chip2=el('acctChip'); if(_chip2) _chip2.addEventListener('click', function(){ setTimeout(function(){ if(!ACCT.signedIn){ acctCleared=true; saveProgress(); } },0); });
      window.addEventListener('beforeunload', saveProgress);
      function restoreSave(S, withAuth){
        if(!S) return;
        try{
          if(S.career) for(var ck in S.career) CAREER[ck]=S.career[ck];
          if(S.tutDone) TUT.rewarded=true;
          if(S.hints) G._hintsDone=S.hints;
          var st=S.settings||{};
          if(st.sens){ G.sens=st.sens; var sr=el('sensRange'); if(sr) sr.value=Math.round(st.sens*100); var sv=el('sensVal'); if(sv) sv.textContent=Math.round(st.sens*100)+'%'; }
          if(typeof st.autoAim==='boolean'){ G.autoAim=st.autoAim; var ab2=el('aaBtn'); if(ab2) ab2.textContent='AUTO AIM: '+(G.autoAim?'ON':'OFF'); }
          if(st.muted){ MUTED=true; var mb2=el('muteBtn'); if(mb2) mb2.textContent='SOUND: OFF'; }
          if(st.qp&&QDEF[st.qp]) applyPreset(st.qp);
          else if(typeof st.qual==='boolean' && st.qual!==qualHigh) applyPreset(st.qual?'HIGH':'LOW');
          if(st.vol){ VOL.master=st.vol.m==null?1:st.vol.m; VOL.sfx=st.vol.s==null?1:st.vol.s; VOL.amb=st.vol.a==null?1:st.vol.a; VOL.mus=st.vol.mu==null?0.8:st.vol.mu; VOL.vox=st.vol.v==null?1:st.vol.v; applyVolSliders(VOL.master,VOL.sfx,VOL.amb,VOL.mus,VOL.vox); applyVol(); }
          if(st.rs){ G.rs=st.rs; var rr=el('rsRange'); if(rr) rr.value=Math.round(st.rs*100); var rv=el('rsVal'); if(rv) rv.textContent=Math.round(st.rs*100)+'%'; }
          setPx();
          if(st.hudS){ G.hudS=st.hudS; var hr=el('hudScale'); if(hr) hr.value=Math.round(st.hudS*100); var hv=el('hudScaleVal'); if(hv) hv.textContent=Math.round(st.hudS*100)+'%'; applyHudScale(); }
          if(st.invY){ G.invY=true; var ib=el('invYBtn'); if(ib) ib.textContent='INVERT LOOK Y: ON'; }
          if(st.rm){ reduced=true; var rb2=el('rmBtn'); if(rb2) rb2.textContent='REDUCED MOTION: ON'; }
          if(st.dn===false){ G.dmgNums=false; var db2=el('dnBtn'); if(db2) db2.textContent='DAMAGE NUMBERS: OFF'; }
          if(st.af){ G.autoFire=true; var af2=el('afBtn'); if(af2) af2.textContent='AUTO FIRE: ON'; }
          if(st.gy){ G.gyro=true; var gy2=el('gyroBtn'); if(gy2) gy2.textContent='GYRO AIM: ON'; }
          G.tps = st.tpsV===2 ? !!st.tps : true; setTpsBtn(); // default TPS — v2 migrates old saves once, explicit toggles stick after
          if(st.tpsSh) G.tpsSh=st.tpsSh;
          var pk=S.pick||{}, lo=S.lo||{};
          [['modePick',pk.mode],['mapPick',pk.map],['diffPick',pk.diff],['weapPick',pk.weap],
           ['opticPick',lo.optic],['magPick',lo.mag],['gripPick',lo.grip],['perkPick',lo.perk],['nadePick',lo.nade],['opPick',lo.op],['charPick',lo.char]]
            .forEach(function(pp){ if(!pp[1]) return; var b=document.querySelector('#'+pp[0]+' button[data-v="'+pp[1]+'"]'); if(b) b.click(); });
          if(lo.skin) LO.skin=lo.skin;
          refreshPills(); refreshUnlocks(); renderCareer();
          try{ applySkin(); renderSkinPick(); }catch(e){}
          var ac=S.acct;
          if(withAuth && ac && ac.name){
            ACCT.name=ac.name; ACCT.signedIn=!!ac.signedIn; ACCT.provider=ac.provider||null;
            ACCT.handle=ac.handle||''; ACCT.guest=!ACCT.signedIn; ACCT.introSeen=true;
            applyIdentity(); enterGame();
          }
        }catch(e){ console.warn('Save restore failed.', e); }
      }
      restoreSave(SAVED,true);

      /* ================= Server sync — pushes saves to the API when reachable, pulls newer saves back ================= */
      var API_BASE=(window.LM_API||''), _pushT=null, _pushS=null;
      function apiToken(){ try{ return localStorage.getItem('lm_token')||null; }catch(e){ return null; } }
      function acctId(){ return ACCT.signedIn&&ACCT.handle? 'x:'+ACCT.handle : 'g:'+ACCT.name; }
      function apiCall(method,url,body){
        if(!window.fetch) return Promise.reject('no fetch');
        return fetch(API_BASE+url,{method:method,headers:Object.assign({'content-type':'application/json'},apiToken()?{authorization:'Bearer '+apiToken()}:{}),body:body?JSON.stringify(body):undefined})
          .then(function(r){ return r.json().catch(function(){ return {}; }); });
      }
      function apiEnsure(){
        var id=acctId(), prev=null;
        try{ prev=localStorage.getItem('lm_acct'); }catch(e){}
        if(apiToken() && prev===id) return;
        apiCall('POST','/api/auth/session',{id:id,prev:prev,name:ACCT.name,provider:ACCT.provider,guest:ACCT.guest})
          .then(function(r){ if(r&&r.token){ try{ localStorage.setItem('lm_token',r.token); localStorage.setItem('lm_acct',id); }catch(e){} apiPull(); } }).catch(function(){});
      }
      function apiPush(S){
        _pushS=S; if(_pushT) return;
        _pushT=setTimeout(function(){ _pushT=null; if(!apiToken()) return; apiCall('PUT','/api/progress',_pushS).catch(function(){}); },1500);
      }
      function apiPull(){
        if(!apiToken()) return;
        apiCall('GET','/api/progress').then(function(r){
          if(!r||!r.save) return;
          var remoteT=(r.save&&r.save.savedAt)||r.updated||0, localT=(SAVED&&SAVED.savedAt)||0;
          if(remoteT>localT && G.state!=='playing'){ SAVED=r.save; restoreSave(r.save,false); }
        }).catch(function(){});
      }
      // real X OAuth return: the callback bounces back to /#xt=<token>&xh=<handle>
      var _xh=(location.hash||'').match(/xt=([a-f0-9]+)&xh=([^&]+)/);
      if(_xh){ try{ localStorage.setItem('lm_token',_xh[1]); localStorage.setItem('lm_acct','x:'+decodeURIComponent(_xh[2])); }catch(e){}
        ACCT.name=decodeURIComponent(_xh[2]); ACCT.handle=ACCT.name; ACCT.signedIn=true; ACCT.provider='x'; ACCT.guest=false; ACCT.introSeen=true;
        if(window.history&&history.replaceState) history.replaceState(null,'',location.pathname);
        applyIdentity(); enterGame(); }
      // when the server has X creds configured, the sign-in buttons use real OAuth instead of the preview flow
      apiCall('GET','/api/config').then(function(c){
        if(!c||!c.xOAuth) return;
        ['xBtn','xAuthBtn'].forEach(function(id){ var b=el(id); if(b) b.addEventListener('click',function(e){ e.stopImmediatePropagation(); location.href=API_BASE+'/api/auth/x/start'; },true); });
      }).catch(function(){});
      apiPull();

      // PWA — register the app-shell service worker (silent; failure just means no offline)
      try{ if('serviceWorker' in navigator && /^https?:$/.test(location.protocol)){
        navigator.serviceWorker.register('/sw.js').catch(function(){}); } }catch(e){}

      // dev screenshot hook — index.html#shot=<mode>.<map> auto-deploys and hides DOM chrome
      // (headless captures for visual/benchmark QA; e.g. chrome --headless --screenshot "…#shot=tdm.yard")
      try{ var _shot=(location.hash||'').match(/shot=([a-z]+)\.([a-z]+)(?:\.([a-z]+))?(?:\.(-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+))?/);
        if(_shot){ pickMode=_shot[1]; pickMap=_shot[2];
          if(_shot[3]&&QDEF[_shot[3].toUpperCase()]) qPreset=_shot[3].toUpperCase();
          var _sv=_shot[4]!==undefined?[+_shot[4],+_shot[5],+_shot[6],+_shot[7]]:null; // x,z,yaw,pitch
          setTimeout(function(){ try{ if(typeof applyPreset==='function') applyPreset(qPreset); startGame();
            if(_sv){ player.pos.set(_sv[0],0,_sv[1]); player.yaw=_sv[2]; player.pitch=_sv[3];
              setTimeout(function(){ player.pos.set(_sv[0],0,_sv[1]); player.yaw=_sv[2]; player.pitch=_sv[3]; },800); }
            var bd=document.body?document.body.children:[];
            for(var bi2=0;bi2<bd.length;bi2++){ if(bd[bi2].id!=='scene'&&bd[bi2].tagName!=='SCRIPT') bd[bi2].style.display='none'; }
            window.__shotInfo=function(){ return {env:!!scene.environment, envI:('environmentIntensity' in scene)?scene.environmentIntensity:-1,
              pr:renderer.getPixelRatio(), calls:(renderer.info&&renderer.info.render)?renderer.info.render.calls:-1,
              tris:(renderer.info&&renderer.info.render)?renderer.info.render.triangles:-1,
              geo:(renderer.info&&renderer.info.memory)?renderer.info.memory.geometries:-1,
              tex:(renderer.info&&renderer.info.memory)?renderer.info.memory.textures:-1,
              gmNormal:!!gunMat.normalMap, gmColor:'#'+gunMat.color.getHexString(), gndMap:!!ground.material.map, gndNorm:!!ground.material.normalMap, preset:qPreset,
              state:G.state, mode:G.mode, map:G.map, dropping:G.dropping, spect:G.spect, prematch:+(G.prematch||0).toFixed(1), cd:+(G.countdown||0).toFixed(1),
              alive:aliveBots(), botsN:bots.length, modN:bots.filter(function(b){return !!(b.mesh.userData&&b.mesh.userData.model);}).length, hp:Math.round(player.hp),
              zoneR:Math.round(G.zoneR||0), zonePhase:G.zonePhase, kills:G.kills, gulag:G.gulag, t:Math.round(G.time),
              tk:G.teamKills, ek:G.enemyKills, score:G.score, wave:G.wave, deaths:G.deaths||0,
              hpPts:G.hpPoints, hpRed:G.hpRed, ctf:CTF?{b:CTF.b.caps,r:CTF.r.caps,bc:CTF.b.carrier,rc:CTF.r.carrier}:null,
              msn:MSN?{id:MSN.id,wave:MSN.wave,stage:MSN.stage}:null, prac:G.tgtHits||0, respawn:+(G.respawnT||0).toFixed(1),
              val:(typeof validateMap==='function')?validateMap(G.map):null, fl:floors.length, flT:floors.filter(function(f2){return f2.y>2.5||f2.y1>2.5;}).length,
              mmE:G._mmE||0, hdw:document.querySelectorAll('.hdW').length, hdwOn:document.querySelectorAll('.hdW.on').length,
              heli:+(G.heliT||0).toFixed(1), smkN:smokeClouds.length, ping:(G.pingPt?1:0),
              drops:royaleLoot.length, nearWeap:!!nearWeap,
              tps:G.tps, tpsNear:!!G._tpsNear, tpsV:!!(tpsBot&&tpsBot.mesh.visible), gunV:gun.visible}; };
            window.__net=function(){ return {open:NET.open,id:NET.id,team:NET.team,mp:!!G.mp,inRoom:!!NET.inRoom,roster:NET.roster.map(function(r){return{id:r.id,name:r.name,team:r.team};}),n:Object.keys(NET.remotes).length,log:NET.log,
              remotes:Object.keys(NET.remotes).map(function(id){ var b=NET.remotes[id]; return {id:+id===+id?+id:id,name:b.name,team:b.team,dead:!!b.dead,hp:b.hp,p:[+b.pos.x.toFixed(1),+b.pos.y.toFixed(1),+b.pos.z.toFixed(1)],t:b.npT?[+b.npT.x.toFixed(1),+b.npT.y.toFixed(1),+b.npT.z.toFixed(1)]:null,spd:+((b.npSpd||0)).toFixed(1),kind:b.mesh.userData.kind}; }),
              me:[+player.pos.x.toFixed(1),+(player.y||0).toFixed(1),+player.pos.z.toFixed(1)],yaw:+player.yaw.toFixed(2),deadSeen:NET.deadSeen||0,revived:NET.revived||0,lastFeed:NET.lastFeed||''}; };
            window.__netJoin=function(){ netJoin(); };
            window.__wipeProbe=function(){ var _dp=null; for(var _dk in NET.remotes){ var _dr=NET.remotes[_dk]; if(_dr.down&&!_dr.dead){ _dp=[+_dr.pos.x.toFixed(1),+_dr.pos.z.toFixed(1)]; break; } } return {mode:NET.mode,mp:!!G.mp,host:mpIsHost(),hp:player.hp,spect:!!G.spect,downed:!!G.downed,bleed:+(G.bleedT||0).toFixed(1),state:G.state,paused:!!G.paused,respawnT:G.respawnT,wipeT:G._wipeT||0,dpos:_dp,roster:NET.roster.map(function(p){return p.id}),rdead:NET.roster.map(function(p){var r=NET.remotes[p.id];return p.id+':'+(r?(r.dead?'dead':r.down?'down':'alive'):'norig')})}; };
            window.__testTp=function(x,z){ player.pos.x=x; player.pos.z=z; }; // revive-range probes — walk without the nav headache
            window.__testNade=function(x,z){ var _gm=new THREE.Mesh(nadeGeo,nadeMat); _gm.position.set(x,1.2,z); scene.add(_gm); nades.push({m:_gm,v:new THREE.Vector3(0,0,0),t:8,hostile:true}); return nades.length; }; // threat-indicator probes — park a live hostile frag anywhere
            window.__testKey=function(c,on){ keys[c]=!!on; };
            window.__testTime=function(t){ G.time=t; }; // match-end probes — jump the clock without waiting it out
            window.__testCap=function(n){ G.teamKills=n; }; // score-cap probes — park one frag from the limit
            window.__mpShootAt=function(id){ var b=NET.remotes[id]; if(!b) return 'no remote'; // park 7m north of the rig, face it, fire once
              player.pos.set(b.pos.x,0,b.pos.z+7); player.yaw=0; player.pitch=0; player.hp=Math.max(player.hp,50);
              camera.position.set(b.pos.x,1.62,b.pos.z+7); camera.rotation.order='YXZ'; camera.rotation.set(0,0,0); camera.updateMatrixWorld(true);
              G.ammo=30; G.reloading=0; G.shotLatch=false; G.lastShot=0; G.countdown=0; G.spawnProt=0;
              var _o=camera.getWorldPosition(new THREE.Vector3()), _d=camera.getWorldDirection(new THREE.Vector3());
              var _ht=botHitTest(_o,_d);
              playerShoot(performance.now()+1000);
              return {rayHit:!!_ht.bot,rayHead:!!_ht.head,rayDist:+_ht.dist.toFixed(1),rig:[+b.pos.x.toFixed(1),+b.pos.z.toFixed(1)],rigHp:b.hp,myHp:player.hp,spawnProtB:null}; };
            window.__mpProbe=function(){ return {hp:player.hp,prot:G.spawnProt,respawnT:G.respawnT,state:G.state,pend:G._pendEnd==null?null:!!G._pendEnd,slow:+(G.slowmoT||0).toFixed(2),kc:+(G.killcamT||0).toFixed(1)}; };
            window.__spawnProbe=function(n){ var out=[]; for(var i=0;i<(n||6);i++){ var p=playerRespawnPos(); out.push([Math.round(p[0]),Math.round(p[1])]); } return out; }; // N hypothetical respawns — recency fade should make them differ
            window.__testHeli=function(){ G.heliT=42; G.heliUsed=true; };
            window.__testWeap=function(k){ try{ switchWeapon(k,true); }catch(e){} };
            window.__gun=function(){ var u=gun.userData, kids=gun.children.filter(function(c){return c.visible;}).length; return {glbW:u.glbW, glb:!!u.glb, kids:kids, hr:u.handR?u.handR.position.toArray().map(function(v){return +v.toFixed(2);}):null, hrV:!!(u.handR&&u.handR.visible), hl:u.handL?u.handL.position.toArray().map(function(v){return +v.toFixed(2);}):null, hlV:!!(u.handL&&u.handL.visible)}; };
            window.__testTps=function(){ G.tps=true; };
            window.__tpsSh=function(v){ G.tpsSh=v||-1; };
            window.__testRun=function(on){ keys['KeyW']=!!on; keys['ShiftLeft']=!!on; };
            window.__setChar=function(v){ LO.char=v; if(tpsBot){ scene.remove(tpsBot.mesh); tpsBot=null; } tpsEnsure(); if(tpsBot) window.__tpsU=tpsBot.mesh.userData; return tpsBot?tpsBot.charId:'null'; };
            window.__gunProbe=function(){ var m=null,i; for(i=0;i<bots.length;i++){ var b=bots[i]; if(b.mesh.userData.model&&!b.mesh.userData.op&&!b.dead){ m=b; break; } } if(!m) return 'nomodel';
              var u=m.mesh.userData,b=u.gun; b.updateWorldMatrix(true,false);
              var ax=new THREE.Vector3(1,0,0).applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()));
              var gp=b.getWorldPosition(new THREE.Vector3());
              return JSON.stringify({ax:[+ax.x.toFixed(2),+ax.y.toFixed(2),+ax.z.toFixed(2)],want:[+(BT.x-gp.x).toFixed(1),+(BT.y+1.3-gp.y).toFixed(1),+(BT.z-gp.z).toFixed(1)],gw:+(u.gw||0).toFixed(2),lq:[+b.quaternion.x.toFixed(2),+b.quaternion.y.toFixed(2),+b.quaternion.z.toFixed(2),+b.quaternion.w.toFixed(2)],yaw:+m.bodyYaw.toFixed(2)}); };
            window.__testTp=function(x,z,yaw){ player.pos.set(x,0,z); player.yaw=yaw||0; };
            window.__testGod=function(on){ player.hp=on?9999:100; updateHealthHUD(); }; // tracking probes: fill bots must not frag the subject mid-poll
            window.__testStun=function(s){ for(var i=0;i<bots.length;i++) bots[i].stunT=s||8; }; // freeze this client's sim bots — regen probes need a quiet window
            window.__testProt=function(s){ G.spawnProt=(s==null?60:s); }; // damagePlayer no-ops while protected — 0 must actually clear it, not falsy-fall to 60
            window.__testHurt=function(dmg,dx,dz){ G.spawnProt=0; damagePlayer(dmg||10,{x:player.pos.x+(dx||5),y:player.y+1.4,z:player.pos.z+(dz||0)}); return document.querySelectorAll('.hdW.on').length; };
            window.__testWound=function(hp){ if(G.state!=='playing'||G.respawnT>0||player.hp<=0) return false; player.hp=Math.min(hp||60,player.hp); G.lastHurtT=performance.now(); updateHealthHUD(); return true; }; // deterministic wound for regen probes — bypasses damage guards but stamps lastHurtT like a real hit
            window.__testAdpt=function(){ return {heat:+(G.heat||0).toFixed(3),mul:+adpt().toFixed(3)}; }; // adaptive-difficulty probes — heat should rise on kills, fall on deaths, drift to 0
            window.__testBots=function(on){ G.__botsOff=!!on; }; // freeze all sim AI — stun only covers live bots, respawned fill arrives hot
            window.__botTgt=function(){ return bots.map(function(b){ return {id:b._mpId||b.id||null, np:!!b.np, dead:!!b.dead, team:b.team, tgt:b.tgt===player?'player':(b.tgt?(b.tgt._mpId||b.tgt.id||'bot'):null), stun:+((b.stunT||0).toFixed(1))}; }); }; // which sim is hunting whom — co-op probes need to see horde targeting
            window.__testReset=function(){ G.heat=0; G.streak=0; G.spawnProt=0; G.mkCount=0; G.uavT=0; G.uavUsed=false; G.airReady=false; G.empT=0; G.empUsed=false; G.heliT=0; G.heliUsed=false; }; // zero the adaptive + streak state between probe phases — DPS numbers must not inherit heat
            window.__soldier=function(){ return {gltf:!!SOLDIER.gltf, loading:SOLDIER.loading, clips:Object.keys(SOLDIER.clips).length, parts:!!SOLDIER.parts, gunInfo:SOLDIER.gunInfo?Object.keys(SOLDIER.gunInfo):null, extra:SOL_EXTRA.map(function(d){return {url:d.url.split('/').pop(), gltf:!!d.dst.gltf, needGun:!!d.dst.needGun, h:d.dst._h||0};})}; };
            window.__lookMod=function(ri,ox,oz,aim){ var m=null,b,i;
              if(ri!=null&&SOL_EXTRA[ri]&&SOL_EXTRA[ri].dst.gltf){ for(i=0;i<bots.length;i++){ b=bots[i]; if(!b.dead){ removeBotMesh(b); b.mesh=makeModelBot(SOL_EXTRA[ri].dst); scene.add(b.mesh); b.mesh.position.copy(b.pos); m=b; break; } } }
              if(!m) for(i=0;i<bots.length;i++){ b=bots[i]; if(b.mesh.userData&&b.mesh.userData.model&&!b.dead){ m=b; break; } }
              if(!m&&pickSolRig()){ for(i=0;i<bots.length;i++){ b=bots[i]; if(!b.dead&&!(b.mesh.userData&&b.mesh.userData.model)){ removeBotMesh(b); b.mesh=makeModelBot(pickSolRig()); scene.add(b.mesh); b.mesh.position.copy(b.pos); m=b; break; } } }
              if(!m) return null; for(i=0;i<bots.length;i++) bots[i].stunT=aim?0:8; m.tgt=aim?player:null; m.canSee=(aim===1||aim===4); m.lkpT=m.canSee?2:0; if(aim){ m.stunT=0; m.burstT=9; m.shootT=9; m.speed=(aim===2||aim===4)?0.001:m.speed; } G._hideBody=(aim===3||aim===4); player.hp=9999; player.hitT=0;
              var sp=null, bestA=0, bestD=-1;
              for(i=0;i<spawnPoints.length;i++){ var s=spawnPoints[i];
                for(var a=0;a<12;a++){ var yaw=a*Math.PI/6, fx=-Math.sin(yaw), fz=-Math.cos(yaw), d=0;
                  while(d<6){ _v1.set(s.x,1.4,s.z); _v2.set(s.x+fx*(d+0.6),1.2,s.z+fz*(d+0.6)); if(lineBlocked(_v1,_v2)) break; d+=0.6; }
                  if(d>bestD){ bestD=d; bestA=yaw; sp=s; } } }
              if(sp){ player.pos.set(sp.x,0,sp.z); var dd=Math.max(1.6,Math.min(bestD-0.4,3.4))+(oz||0);
                player.yaw=bestA-Math.atan2((ox||0),Math.max(1.2,dd))*0.9; // camera looks AT the offset bot — the TPS shoulder clears it
                m.pos.set(sp.x-Math.sin(bestA)*dd+Math.cos(bestA)*(ox||0),0,sp.z-Math.cos(bestA)*dd-Math.sin(bestA)*(ox||0)); }
              else m.pos.set(player.pos.x-Math.sin(player.yaw)*3,0,player.pos.z-Math.cos(player.yaw)*3);
              m.mesh.position.copy(m.pos); m.bodyYaw=m.aimYaw=Math.atan2(player.pos.x-m.pos.x, player.pos.z-m.pos.z);
              player.pitch=0.02; m.mesh.updateMatrixWorld(true); var _bb=new THREE.Box3().setFromObject(m.mesh), _sz=_bb.getSize(new THREE.Vector3());
              return m.name+' d'+bestD.toFixed(1)+' sz'+_sz.x.toFixed(1)+','+_sz.y.toFixed(1)+','+_sz.z.toFixed(1); };
            window.__botScan=function(){ var out=[]; for(var i=0;i<bots.length;i++){ var b=bots[i],u=b.mesh.userData; if(b.dead) continue;
              var spd=Math.hypot(b.vx||0,b.vz||0), dp=Math.hypot(b.pos.x-player.pos.x,b.pos.z-player.pos.z);
              out.push(b.name.split(' ').pop()+(u.model?(u.op?'-op':'-mdl'):'-caps')+' d'+dp.toFixed(0)+' v'+spd.toFixed(1)+' L'+(u.legs||'-').slice(4)+' A'+(u.arms||'-').slice(4)+' y'+b.bodyYaw.toFixed(1)+' c'+(b.canSee?1:0)+' b'+(b.burst||0)+' cv'+(b.cover?b.cover.phase:'-')+' ch'+(b.crouchHold>0?1:0)+' sl'+(b.slideT>0?1:0)+' r'+(b.reloadT>0?1:0)); }
              return out.join('\n'); };
            window.__gunScan=function(){ var out=[]; for(var i=0;i<bots.length;i++){ var b=bots[i],u=b.mesh.userData; if(!u.model||b.dead) continue;
              var gs='nogun'; if(u.gun){ b.mesh.updateMatrixWorld(true); var gb=new THREE.Box3().setFromObject(u.gun).getSize(new THREE.Vector3()); gs=Math.max(gb.x,gb.y,gb.z).toFixed(2); }
              out.push(b.name.split(' ').pop()+(u.op?'-op':'')+' w'+(u.wrist?1:0)+' g'+gs+' gi'+(u.gi?1:0)+' gn'+(u.gunName||'-')); }
              return out.join(' | ')||'none'; };
            window.__modScan=function(){ var m=null; for(var i=0;i<bots.length;i++){ if(bots[i].mesh.userData&&bots[i].mesh.userData.model&&!bots[i].dead){ m=bots[i]; break; } } if(!m) return 'none';
              var out=[]; m.mesh.updateMatrixWorld(true);
              m.mesh.traverse(function(o){ if(o.isSkinnedMesh){ try{ if(o.computeBoundingBox) o.computeBoundingBox(); var r=o.boundingSphere?o.boundingSphere.radius:(o.boundingBox?o.boundingBox.getSize(new THREE.Vector3()).length():-1); out.push(o.name+'~'+Math.round(r)); }catch(e){ out.push(o.name+'!'); } }
                else if(o.isMesh&&o.name){ var b2=new THREE.Box3().setFromObject(o), s2=b2.getSize(new THREE.Vector3()); out.push(o.name+'['+Math.round(s2.x)+','+Math.round(s2.y)+','+Math.round(s2.z)+']'); } });
              return out.join(' '); };
            // autopilot for QA — plays like a sloppy player: aims at nearest hostile, bursts,
            // strafes, sprints, reloads, throws nades/smoke, pings, swaps weapons, sometimes TPS
            window.__daily=function(){ return {picks:dailyPicks(),state:JSON.parse(JSON.stringify(dailyState())),xp:CAREER.xp,bump:function(w){ return dailyBump(!!w); },set:function(k,v){ dailyState().prog[k]=v; }}; };
            window.__botPlay=function(on){
              if(!on){ if(window.__bpIv){clearInterval(window.__bpIv);window.__bpIv=null;} for(var k in keys)keys[k]=false; G.firing=false; return; }
              if(window.__bpIv) return;
              var ph=0;
              window.__bpIv=setInterval(function(){
                try{
                  if(G.state!=='playing'||G.respawnT>0||G.spect||G.paused){ G.firing=false; return; }
                  for(var k in keys)keys[k]=false;
                  ph++;
                  var best=null,bd=1e9;
                  for(var i=0;i<bots.length;i++){var b=bots[i]; if(!b||b.dead)continue; if(teamMode()&&b.team===0)continue;
                    var d=Math.hypot(b.pos.x-player.pos.x,b.pos.z-player.pos.z); if(d<bd){bd=d;best=b;} }
                  if(best){
                    var dx=best.pos.x-player.pos.x,dz=best.pos.z-player.pos.z;
                    var dy=(1.35+(best.pos.y||0))-(player.y+G.eyeH);
                    var wantY=Math.atan2(-dx,-dz), wantP=Math.max(-1.2,Math.min(1.2,Math.atan2(dy,Math.hypot(dx,dz))));
                    player.yaw+=(wrapA(wantY-player.yaw))*0.55; player.pitch+=(wantP-player.pitch)*0.45;
                    if(Math.random()<0.7){ G.firing=true; setTimeout(function(){G.firing=false;},220+Math.random()*320); }
                    if(bd<3&&Math.random()<0.2) meleeAttack();
                    if(G.ammo<=2&&G.reloading<=0&&typeof startReload==='function') startReload();
                    if(Math.random()<0.04) G.ads=true; else if(Math.random()<0.12) G.ads=false;
                  } else player.yaw+=0.05;
                  keys['KeyW']=ph%8<5; keys['KeyA']=(ph%8===5||ph%8===6); keys['KeyD']=(ph%8===7);
                  keys['ShiftLeft']=ph%8<3;
                  if(Math.random()<0.03){ startCook(); setTimeout(function(){try{releaseCook();}catch(e){}},450); }
                  if(Math.random()<0.03){ if((G.stuns||0)>0) throwStun(); else if((G.smokes||0)>0) throwSmoke(); }
                  if(Math.random()<0.04) pingMark();
                  if(Math.random()<0.015) switchWeapon(['m4','smg','sniper','shotgun','pistol','revolver'][(Math.random()*6)|0],true);
                  if(Math.random()<0.02){ G.tps=!G.tps; }
                  if(Math.random()<0.015) keys['Space']=true;
                  if(Math.random()<0.015){ keys['KeyC']=true; setTimeout(function(){keys['KeyC']=false;G.crouch=false;},350); }
                }catch(e){}
              },120);
            };
            window.__probeGuns=function(){ var out={orphans:[],tps:null,pp:[+player.pos.x.toFixed(1),+player.pos.z.toFixed(1)],cam:[+camera.position.x.toFixed(1),+camera.position.y.toFixed(1),+camera.position.z.toFixed(1)]};
              scene.traverse(function(o){ if(o.userData&&o.userData.gi&&o.parent===scene){ var p=o.getWorldPosition(new THREE.Vector3()); out.orphans.push([+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),o.visible?1:0]); } });
              if(tpsBot){ var u=tpsBot.mesh.userData, gp=u.gunHolder.getWorldPosition(new THREE.Vector3()); out.tps={vis:tpsBot.mesh.visible,gp:[+gp.x.toFixed(2),+gp.y.toFixed(2),+gp.z.toFixed(2)],inScene:u.gunHolder.parent===scene}; }
              out.cols=colliders.filter(function(c){return Math.max(c.hw,c.hd)>1.5&&(c.top||0)>2.4;}).map(function(c){return [c.x,c.z,+c.hw.toFixed(1),+c.hd.toFixed(1),+c.top.toFixed(1)];});
              return out; };
            window.__testAim=function(){ var iv=setInterval(function(){G.ads=true;},60); setTimeout(function(){clearInterval(iv);G.ads=false;},3200); };
            window.__testPing=pingMark;
            window.__testSmoke=function(){ G.smokes=2; throwSmoke(); };
            window.__shotPerf=function(ms){ return new Promise(function(res){
              var frames=[], t0=performance.now(), last=t0;
              function tick(t){ frames.push(t-last); last=t; if(t-t0<ms) requestAnimationFrame(tick);
                else { frames.shift(); var s=frames.slice().sort(function(a,b){return a-b;}), avg=0;
                  for(var i=0;i<s.length;i++) avg+=s[i]; avg/=s.length;
                  res({frames:s.length, avgMs:+avg.toFixed(2), fps:+(1000/avg).toFixed(1),
                    p95:+s[Math.floor(s.length*0.95)].toFixed(2), p99:+s[Math.floor(s.length*0.99)].toFixed(2),
                    heap:(performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):-1)}); } }
              requestAnimationFrame(tick); }); };
          }catch(e2){} }, 600);
        }
      }catch(e){}
      // shared-room link — index.html#room=CODE drops straight into the private lobby
      try{ var _rk=(location.hash||'').match(/room=([A-Za-z0-9-]{2,16})/);
        if(_rk) setTimeout(function(){ try{ NET.privCode=_rk[1].toUpperCase(); netJoin(); }catch(e3){} },1200); }catch(e){}

      // silent asset preload — starts the moment the engine does; the entry card,
      // boot sequence and lobby all sit on top while ~200MB of assets warm behind them
      try{ plStart(); }catch(e){}

      requestAnimationFrame(frame);
    })();
    