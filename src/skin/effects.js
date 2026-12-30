/** Pooled visual feedback, original procedural weather; no new shadow lights. */
export function createEffects({ THREE:T, scene, bus }) {
  const root=new T.Group();root.name='ufuk_fx';scene.add(root);
  const smokeGeo=new T.SphereGeometry(1,7,5);
  const pool=[],rings=[];
  for(let i=0;i<30;i++){
    const m=new T.Mesh(smokeGeo,new T.MeshBasicMaterial({color:'#dae1df',transparent:true,opacity:0,depthWrite:false}));m.visible=false;root.add(m);pool.push({m,t:99,life:1,s:1,vx:0,vz:0,vy:0});
  }
  const ringGeo=new T.RingGeometry(.90,1,40).rotateX(-Math.PI/2);
  for(let i=0;i<5;i++){const m=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:'#50c9b2',transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));m.visible=false;root.add(m);rings.push({m,t:99,life:.8,s:4});}
  const choose=(list)=>list.find(p=>!p.m.visible)||list.reduce((a,b)=>a.t>b.t?a:b);
  function puff(x,z,count,size,colour,velocity=1.8,spread=3){
    for(let i=0;i<count;i++){
      const p=choose(pool);p.m.visible=true;p.m.material.color.set(colour);p.m.material.opacity=.38;
      p.m.position.set(x+(Math.random()-.5)*spread,.3+Math.random()*.3,z+(Math.random()-.5)*spread);
      Object.assign(p,{t:0,life:.72+Math.random()*.55,s:size*(.65+Math.random()*.55),vx:(Math.random()-.5)*velocity,vz:(Math.random()-.5)*velocity,vy:.8+Math.random()*1.2});
    }
  }
  const ring=(x,z,c,s=5)=>{const r=choose(rings);r.t=0;r.s=s;r.m.visible=true;r.m.material.color.set(c);r.m.position.set(x,.16,z);};
  bus.on('touchdown',e=>puff(e.x,e.z,e.size==='L'?11:7,e.size==='L'?2.4:1.5,'#d6e0df',4,6));
  bus.on('built',e=>{if(e.x!==undefined){ring(e.x,e.z,'#44d8bb',7);puff(e.x,e.z,5,.8,'#cfd9d3',1.8,5);}});
  bus.on('repaired',e=>{if(e.x!==undefined)ring(e.x,e.z,'#68d9b2');});
  // Rain is one dynamic buffer; no per-drop meshes.
  const N=1000, data=new Float32Array(N*6),drops=[];
  for(let i=0;i<N;i++)drops.push({x:(Math.random()-.5)*230,y:Math.random()*100,z:(Math.random()-.5)*230,v:38+Math.random()*16});
  const geom=new T.BufferGeometry(),attr=new T.BufferAttribute(data,3);attr.setUsage(T.DynamicDrawUsage);geom.setAttribute('position',attr);
  const rain=new T.LineSegments(geom,new T.LineBasicMaterial({color:'#dfedf5',transparent:true,opacity:.38,depthWrite:false}));rain.frustumCulled=false;rain.visible=false;root.add(rain);
  return{update(dt,info){
    for(const p of pool){if(!p.m.visible)continue;p.t+=dt;const u=p.t/p.life;if(u>=1){p.m.visible=false;continue;}
      p.m.scale.setScalar(p.s*(.45+u*1.7));p.m.position.x+=p.vx*dt;p.m.position.z+=p.vz*dt;p.m.position.y+=p.vy*dt;p.m.material.opacity=.36*(1-u)*(1-u);}
    for(const p of rings){if(!p.m.visible)continue;const u=(p.t+=dt)/p.life;if(u>=1){p.m.visible=false;continue;}p.m.scale.setScalar(p.s*(.25+u*.7));p.m.material.opacity=.72*(1-u);}
    rain.visible=info.weather==='storm';if(rain.visible){rain.position.set(info.target.x,0,info.target.z);
      for(let i=0;i<N;i++){const d=drops[i];d.y-=d.v*dt;d.x+=dt*4;if(d.y<0)d.y+=100;if(d.x>115)d.x-=230;data.set([d.x,d.y,d.z,d.x-.21,d.y+2.5,d.z],i*6);}attr.needsUpdate=true;}
  }};
}
