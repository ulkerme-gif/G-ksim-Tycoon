/** Original airfield district — textured surfaces, landscaped lots, realistic road vehicles. */
import { surfaceMaterial } from "../view/surfaces.js";
export function createEnvironment({ THREE:T, scene, Kit, KIT_MAT, colors:C, world }) {
  const root=new T.Group();root.name='ufuk_coastal_district';scene.add(root);
  let seed=917;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
  const {AIR}=world, curb=AIR.curbZ;
  // A gently mottled meadow with large land parcels (one material).
  const ground=new T.PlaneGeometry(4200,3400,54,46).rotateX(-Math.PI/2);
  const colors=[],ca=new T.Color(C.grass),cb=new T.Color(C.grass2),cc=new T.Color();
  for(let i=0;i<ground.attributes.position.count;i++){
    const x=ground.attributes.position.getX(i),z=ground.attributes.position.getZ(i);
    colors.push(...cc.copy(ca).lerp(cb,Math.max(0,Math.min(1,.50+.22*Math.sin(x/130)+.17*Math.cos(z/170)+(rnd()-.5)*.18))).toArray());
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));const lawn=new T.Mesh(ground,surfaceMaterial("grass","#ffffff",4200,3400,true));lawn.position.set(0,-.16,-200);lawn.receiveShadow=true;root.add(lawn);
  const k=new Kit(), p=(w,d,x,z,c,y=-.09)=>k.box(w,.09,d,x,y,z,c,.012), line=(w,d,x,z,c=C.paint,y=.012)=>k.box(w,.021,d,x,y,z,c,.003);
  const plane=(w,d,x,z,y,type,color)=>{const m=new T.Mesh(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2),surfaceMaterial(type,color,w,d));m.position.set(x,y,z);m.receiveShadow=true;root.add(m);};
  // Ground-side concourse, covered drop-off, pedestrian crossings and driveways.
  p(302,10,0,curb+5,'#c2cecf');p(1500,13,0,curb+16,C.road);
  plane(302,9.9,0,curb+5,.004,'concrete','#b6c2c4');plane(1500,12.95,0,curb+16,.004,'asphalt',C.road);
  line(1500,.22,0,curb+10.1);line(1500,.22,0,curb+21.9);
  for(let x=-744;x<744;x+=17)line(7,.26,x,curb+16,'#c4d0cd');
  for(let x of [-72,0,72])for(let i=0;i<8;i++)line(.48,11,x-2.45+i*.7,curb+16,'#f1f2e8',.02);
  p(206,37,0,curb+42,'#87969a');p(12,55,-104,curb+42,C.road);p(12,55,104,curb+42,C.road);
  plane(205.9,36.9,0,curb+42,.005,'asphalt','#7d8788');
  // Three landscaped islands, sidewalk borders and staggered parking rows.
  for(let x of [-75,0,75]){
    p(5.5,33,x,curb+43,'#c4cfc9',.025);p(4.6,31.9,x,curb+43,'#557f65',.12);
    for(let z of [curb+30,curb+49,curb+56]){k.cyl(.21,.16,2.6,x,.2,z,'#73715b',6).ball(1.75,x,3.5,z,'#54845f',1.3,8);}
  }
  const bodyColors=['#d7e1df','#acb7ba','#2b5069','#d7b374','#ae7161','#4d777d','#608397'];
  const car=(kit,x,z,col,bus=false)=>{const w=bus?2.45:1.93,d=bus?8.2:4.2,h=bus?1.55:.7;
    kit.box(w*.99,.03,d*.99,x,.005,z,'#3d4a4b',.005);
    kit.box(w,h,d,x,.24,z,col,.19).box(w*.86,bus?.74:.53,bus?d*.91:d*.48,x,.24+h,z-.14,'#385362',.14);
    kit.box(w*.81,.075,bus?d*.85:d*.42,x,.24+h+(bus?.74:.53),z-.14,col,.045);
    for(let side of [-1,1])for(let zz of [-d*.31,d*.31]){
      kit.at(x+side*w*.45,.24,z+zz,0,0,Math.PI/2).cyl(bus?.41:.29,bus?.41:.29,.22,0,-.11,0,'#28383c',8).at();
    }
    kit.box(w*.67,.11,.055,x,.45,z+d/2+.025,'#dfddd0',.01).box(w*.67,.11,.055,x,.45,z-d/2-.025,'#c26451',.01);
  };
  for(let r=0;r<4;r++)for(let i=0;i<40;i++){
    const x=-98+i*5.02,z=curb+27+r*9.7;if(Math.min(Math.abs(x),Math.abs(x-75),Math.abs(x+75))<3.6)continue;
    line(.13,5.4,x-2.3,z);if(rnd()<.66)car(k,x,z,bodyColors[Math.floor(rnd()*bodyColors.length)]);
  }
  // Landside buses and taxi pickup shelters. Keep the first 81m clear.
  for(let x of [-45,45]){
    for(let s of [-1,1])k.box(.20,3.0,.20,x+s*4.6,.01,curb+4.1,'#647982');
    k.box(10.2,.21,3.2,x,3.01,curb+4.1,'#227c8b',.045);
    k.box(9.5,.12,.24,x,3.22,curb+2.55,'#f3d18b',.012);
    k.box(6.3,.48,.45,x,.12,curb+3.0,'#c0ced0');
  }
  // Freestanding trim/lighting poles; no additional real-time lights, only emissive meshes.
  const lightPos=[];
  for(let x=-125;x<=125;x+=25){
    const z=curb+9.05;k.cyl(.11,.11,5.6,x,0,z,'#687f87',6).box(2.1,.18,.23,x,5.6,z,'#a6b6b9',.02);lightPos.push([x-.8,5.57,z],[x+.8,5.57,z]);
  }
  // Airport hotel/office district sits far outside the simulation and flight paths.
  for(let i=0;i<8;i++){
    const x=(i-3.5)*34,z=curb+85+(i%2)*25,h=5+rnd()*7,w=17+rnd()*7;
    p(w+8,22,x,z,'#aabbb5');k.box(w,h,15,x,0,z,'#d2dbd7',.16).box(w+.5,.35,15.5,x,h,z,'#8daba7',.08);
    for(let floor=1;floor<h-1;floor+=2.3)for(let j=1;j<w-1;j+=3.2)k.box(1.7,1.1,.07,x-w/2+j,floor,z+7.53,'#789da7',.02);
    k.box(4.2,2.9,.12,x,0,z+7.63,'#416b79',.035);
  }
  // Security fence beyond the runway reserve; no intersection with runway/flight paths.
  for(let x=-455;x<=455;x+=7){k.box(.17,1.85,.17,x,0,-273,'#78878b',.018);}
  k.box(910,.09,.09,0,1.73,-273,'#7b8d90',.005);
  k.box(910,.075,.075,0,.52,-273,'#7b8d90',.005);
  // Additional industrial airport buildings outside the playable rectangle.
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=side*(508+i*95),z=25+(i%2)*30;
    plane(76,56,x,z,.007,'concrete','#abb5b6');
    k.box(62,12,42,x,0,z,'#98aab0',.16).box(64,.48,44,x,12,z,'#4f6472',.08);
    k.box(49,8.5,.17,x,.2,z+21.09,'#617888',.03);
    for(let j=-23;j<=23;j+=4) k.box(.09,8.6,.13,x+j,.1,z+21.16,'#b3c2c6',.006);
    for(let j=-27;j<=27;j+=6)k.box(3.5,1.5,.1,x+j,10,z+21.16,'#8fc0cf',.04);
  }
  const districtMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.72,metalness:.03});
  const streets=k.mesh(districtMat);streets.castShadow=false;streets.receiveShadow=true;root.add(streets);
  // Tree clusters concentrated off the runway centreline, instanced for iPad.
  const tree=new Kit().cyl(.31,.21,2.55,0,0,0,'#756348',7)
    .ball(1.85,-.75,3.45,.4,'#42674a',1.2,10).ball(1.85,.90,3.72,.2,'#547b4d',1.08,10)
    .ball(1.68,.05,4.75,-.7,'#66874f',1.22,10).ball(1.05,.45,5.5,.5,'#78975b',1.05,8).geometry();
  const conifer=new Kit().cyl(.28,.21,1.9,0,0,0,'#776d55',6).cyl(2.05,.07,3.9,0,1,0,'#587860',9).cyl(1.46,.06,3.4,0,3.1,0,'#75936d',9).geometry();
  const m=new T.Matrix4(),q=new T.Quaternion(),v=new T.Vector3(),scale=new T.Vector3(),up=new T.Vector3(0,1,0);
  for(const [geo,count] of [[tree,230],[conifer,120]]){
    const forest=new T.InstancedMesh(geo,KIT_MAT,count);let n=0;
    while(n<count){const x=(rnd()-.5)*1600,z=(rnd()-.5)*1480-90;
      if(Math.abs(x)<475&&z>-285&&z<curb+130)continue;
      if(Math.abs(z-AIR.rw1Z)<65||Math.abs(z-AIR.rw2Z)<62||Math.abs(z-(curb+16))<12)continue;
      const s=.75+rnd()*1.5;v.set(x,0,z);scale.setScalar(s);q.setFromAxisAngle(up,rnd()*Math.PI*2);forest.setMatrixAt(n++,m.compose(v,q,scale));
    }forest.castShadow=false;root.add(forest);
  }
  const roadside=new T.InstancedMesh(tree,KIT_MAT,28);
  for(let i=0;i<28;i++){const x=-240+i*18,z=curb+67;v.set(x,0,z);scale.setScalar(.72+(i%4)*.075);q.setFromAxisAngle(up,i*.83);roadside.setMatrixAt(i,m.compose(v,q,scale));}
  roadside.castShadow=true;root.add(roadside);
  const hills=new Kit();for(let i=0;i<21;i++){const t=i/21*Math.PI*2;if(Math.abs(Math.sin(t))>.85)continue;const d=1300+rnd()*270;hills.ball(170+rnd()*160,Math.sin(t)*d,-35,Math.cos(t)*d-100,i%2?'#85a493':'#769986',.33+rnd()*.17,11);}
  const hillMesh=hills.mesh(KIT_MAT);hillMesh.castShadow=false;root.add(hillMesh);
  const lightMat=new T.MeshBasicMaterial({color:'#fff1b7',transparent:true,opacity:.05,depthWrite:false});
  const lamps=new T.InstancedMesh(new T.SphereGeometry(.27,6,4),lightMat,lightPos.length);
  lightPos.forEach(([x,y,z],i)=>lamps.setMatrixAt(i,m.makeTranslation(x,y,z)));root.add(lamps);
  const traffic=[];
  for(let i=0;i<10;i++){const veh=new Kit();car(veh,0,0,i%4===0?'#e9ded0':bodyColors[i%bodyColors.length],i%4===0);const carMesh=veh.mesh(districtMat),dir=i%2?1:-1;
    carMesh.position.set(-720+rnd()*1440,0,curb+16+dir*3);carMesh.rotation.y=dir*Math.PI/2;root.add(carMesh);traffic.push([carMesh,dir*(10+rnd()*8)]);}
  return {update(dt,info){lightMat.opacity=.08+info.night*.9;for(const [v,s] of traffic){v.position.x+=s*dt;if(Math.abs(v.position.x)>745)v.position.x=-Math.sign(s)*745;}},dispose(){root.removeFromParent();const geos=new Set(),mats=new Set();root.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material&&o.material!==KIT_MAT&&!o.material.map)mats.add(o.material);});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}};
}
