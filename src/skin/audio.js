// Original effects are local WAV assets. Unlock on gesture for iOS Safari.
export function createAudio({bus,sounds,base}){
 let ctx=null,master=null,muted=false,started=false;
 const buffers=new Map(),last=new Map(),loops=new Map();
 function play(k){
   const s=sounds[k],b=buffers.get(k);if(!ctx||!s||!b||ctx.state!=='running')return;
   if(s.loop&&loops.has(k))return;
   if(last.has(k)&&ctx.currentTime-last.get(k)<(s.gap??.1))return;
   last.set(k,ctx.currentTime);
   const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=b;source.loop=!!s.loop;gain.gain.value=s.volume??.5;
   source.connect(gain).connect(master);source.onended=()=>{source.disconnect();gain.disconnect();};
   source.start();if(s.loop)loops.set(k,source);
 }
 async function unlock(){
   try {
     if(!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=new AC();master=ctx.createGain();master.gain.value=muted?0:1;master.connect(ctx.destination);}
     if(ctx.state==='suspended')await ctx.resume();
     if(!started){started=true;
       await Promise.all(Object.entries(sounds).map(async ([k,s])=>{try{const r=await fetch(base+s.url);if(!r.ok)throw Error(r.status);buffers.set(k,await ctx.decodeAudioData(await r.arrayBuffer()));if(s.loop)play(k);}catch(e){console.warn('[audio]',k,e.message);}}));
     }
     for(const [k,s] of Object.entries(sounds))if(s.loop)play(k);
   }catch(e){console.warn('[audio] unlock:',e.message);}
 }
 window.addEventListener('pointerdown',unlock);
 window.addEventListener('keydown',unlock);
 bus.on('*',(_,type)=>play(type));
 return{play,setMuted(v){muted=!!v;if(master)master.gain.setTargetAtTime(muted?0:1,ctx.currentTime,.04);}};
}
