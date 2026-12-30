// Ufuk — all meshes in this collection are original, constructed in metres.
// No imported models, trademarks, or third-party textures.
export function model(slot, { THREE: T, Kit, colors: C }) {
  const root = new T.Group();
  root.name = slot.replaceAll('.', '_');
  const std = new T.MeshStandardMaterial({vertexColors:true, roughness:.76, metalness:.02});
  const mat = (name, col, rough=.66) => new T.MeshStandardMaterial({name, color:col, roughness:rough, vertexColors:true});
  const W = '#e8eef1', N = '#234357', D = '#172c39', A = '#087c91', B = '#2ba9af',
    G = '#73949e', M = '#aab9bd', H = '#e8bf72', R = '#e37955', O = '#4b686f', F = '#97b3b9', P = '#e4d6bd';
  const k = new Kit();
  const box=(w,h,d,x,y,z,c,b=.045)=>k.box(w,h,d,x,y,z,c,b);
  const disk=(r0,r1,h,x,y,z,c,s=12)=>k.cyl(r0,r1,h,x,y,z,c,s);
  const ball=(r,x,y,z,c,sy=1,s=8)=>k.ball(r,x,y,z,c,sy,s);
  const finish=(q=k, material=std, name='', parent=root)=>{if(q.pos.length){const m=q.mesh(material,name);parent.add(m);return m;}};
  const add=(geo,col,name='',x=0,y=0,z=0,parent=root)=>{const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,roughness:.72}));m.name=name;m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
  const detail=(name,fn)=>{const u=new Kit();fn(u);return finish(u,std,name);};
  // Palette-coded floor markings and the small contrasting panels remain readable from above.
  const pad=(w,d,accent)=>{box(w-.18,.09,d-.18,0,0,0,'#c9d7d7',.025);box(w-.4,.025,.17,0,.092,d/2-.27,accent,.008);};
  const monitor=(x,y,z,w=1.1,h=.63)=>{box(w,h,.15,x,y,z,D,.04);box(w*.84,h*.70,.018,x,y+h*.15,z+.083,'#84d9da',.005);};
  const post=(x,z,h=1,c=M)=>{disk(.17,.17,.055,x,.09,z,D,8);disk(.055,.055,h,x,.145,z,c,8);};
  const chair=(x,z,dir=1,c=A)=>{box(.86,.16,.84,x,.66,z,c,.07);box(.84,.62,.15,x,.8,z-dir*.36,c,.06);box(.64,.09,.7,x,.56,z,D);box(.13,.47,.58,x-.25,.09,z,M);box(.13,.47,.58,x+.25,.09,z,M);};
  const counter=(x,z,w,d,c=A)=>{box(w,.92,d,x,.1,z,W,.09);box(w+.12,.13,d+.13,x,1.02,z,c,.045);box(w*.86,.42,.045,x,.31,z+d/2+.025,c,.018);};
  const signage=(x,z,w,c=A,y=2.33)=>{box(.12,y-.25,.14,x-w*.4,.1,z,M);box(.12,y-.25,.14,x+w*.4,.1,z,M);box(w,.42,.19,x,y,z,c,.04);
    for(let i=-1;i<=1;i++)box(.22,.055,.025,x+i*.32,y+.18,z+.105,W,.008);};
  const shelf=(x,z,w=1.6,d=.65,c=N)=>{box(w,.12,d,x,.1,z,c);box(.1,1.7,d,x-w/2+.06,.1,z,c);box(.1,1.7,d,x+w/2-.06,.1,z,c);for(let i=0;i<3;i++){box(w-.1,.09,d,x,.48+i*.57,z,c);for(let j=0;j<3;j++)box(.25,.25+(j%2)*.13,.36,x+(j-1)*w*.27,.58+i*.57,z,[H,R,B][(j+i)%3]);}};
  const planter=(x,z,r=.55)=>{disk(r,r*.88,.48,x,.08,z,W,9);disk(r*.78,r*.78,.04,x,.555,z,'#78664e',9);disk(.07,.05,.86,x,.59,z,'#746449',7);
    ball(r*.78,x,.95,z,'#377861',1.4);ball(r*.62,x-r*.32,1.24,z+.09,'#60a17c',1.1);ball(r*.62,x+r*.26,1.4,z-.08,'#7ab192',1.25);};
  const level=(n,x,z)=>detail('lv'+n+'_terminal',u=>{u.box(.45,.3,.42,x,1.16,z,n===2?H:B);});
  const indicators=(x,y,z)=>{detail('work_service',u=>u.box(.24,.12,.08,x,y,z,'#69f1b8',.014));detail('broken_service',u=>u.box(.25,.14,.09,x,y,z,'#f36150',.014));};
  if(slot.startsWith('facility.')){
    const type=slot.slice(9);
    switch(type){
    case 'checkin':
      pad(8.8,5.8,A);counter(0,-.82,5.9,1.18,A);box(1.3,.7,3.05,-3.35,.1,-.65,N);box(1.09,.055,2.86,-3.35,.81,-.65,D);
      for(let z=-1.9;z<.8;z+=.39)box(1.02,.065,.035,-3.35,.85,z,M,.006);
      monitor(-1.6,1.15,-.82);monitor(1.25,1.15,-.82);chair(-1.1,-2.05,-1,N);signage(0,-2.48,6,A,2.62);
      box(1.4,.09,.9,0,.1,2.15,A);for(let x of [-3.45,3.45])post(x,1.7,.8);level(2,2.2,-.8);level(3,2.75,-.8);indicators(0,1.16,-.12);break;
    case 'kiosk':
      pad(2.85,2.85,B);box(1.27,.2,.86,0,.08,-.22,N);box(.87,1.82,.55,0,.27,-.33,W,.09);
      box(1.04,.85,.18,0,1.34,.01,D,.07);box(.84,.62,.025,0,1.45,.115,'#93dce6',.015);box(.55,.075,.38,0,1.13,.14,A);
      indicators(.35,2.23,.06);break;
    case 'security':
      pad(8.8,11.8,H);
      for(const x of [-2.7,2.7]){
        box(1.45,.78,7.7,x,.11,.1,W,.07);box(1.35,.07,7.55,x,.91,.1,D);for(let z=-3.4;z<3.9;z+=.62)box(1.29,.032,.045,x,.99,z,M,.004);
        box(1.9,1.75,2.15,x,.1,-.85,A,.13);box(1.42,1.04,.09,x,.35,.265,D);box(1.42,1.04,.09,x,.35,-1.965,D);box(1.47,.23,1.86,x,1.85,-.85,W);
      }
      for(let s of [-1,1])box(.25,2.69,.48,s*1.14,.1,1.15,N,.03);
      box(2.54,.33,.48,0,2.79,1.15,A);box(1.75,.055,.32,0,3.13,1.15,'#71d6c8');
      for(let x of [-3.65,3.65]){post(x,4.85,.95);post(x,3.8,.95);}
      monitor(3.45,1.99,-.83,.75,.48);indicators(0,3.15,1.15);break;
    case 'passport':
      pad(8.8,5.8,'#507fb1');
      for(const x of [-2.52,0,2.52]){box(1.95,1.12,1.5,x,.1,-.7,W);box(1.95,.15,1.55,x,1.22,-.7,'#507fb1');box(1.87,.95,.13,x,1.39,-1.34,'#8ebdcd');box(.12,.95,1.4,x-.91,1.39,-.7,G);monitor(x,1.39,-.68,.7,.46);}
      signage(0,-2.4,7.5,'#507fb1');indicators(0,2.81,-2.4);break;
    case 'baggage':{
      pad(17.8,8.8,A);
      // Oval racetrack: straight sections + curved ends, leaving each edge open.
      // explicit straight edges and semicircular ends
      const rings=[];for(let side of [1,-1])for(let i=0;i<=12;i++){const a=side===1?-Math.PI/2+i*Math.PI/12:Math.PI/2+i*Math.PI/12;rings.push([Math.cos(a)*1.95+side*4.9,Math.sin(a)*1.95,a,side]);}
      // segments around centerline
      for(let i=0;i<rings.length;i++){const a=rings[i],b=rings[(i+1)%rings.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        k.at((a[0]+b[0])/2,.09,(a[1]+b[1])/2,Math.atan2(dx,dz)).box(1.44,.55,len+.15,0,0,0,W,.04).box(1.30,.07,len+.11,0,.56,0,D,.02);k.at();}
      box(9.3,.65,2,0,.09,0,M,.12);box(8.9,.13,1.6,0,.74,0,A,.06);
      signage(0,-.4,4.4,A,2.4);
      const orbit=new T.Group();orbit.name='orbit_luggage';orbit.userData.orbit={a:4.9,r:1.95};root.add(orbit);
      for(let i=0;i<5;i++){const q=new Kit().box(.76,.39,.47,0,.74,0,[A,H,R,N,G][i],.085).box(.4,.07,.09,0,1.13,0,D,.01);const m=q.mesh(std);m.userData.u=i/5;orbit.add(m);}
      break;}
    case 'gateS':case 'gateM':case 'gateL':{
      const col=type==='gateS'?A:type==='gateM'?'#5278b4':'#775994';
      pad(11.8,5.8,col);
      // the apron exit is kept at x~+3, rear (-Z).
      counter(-2.3,-.65,4.3,1.45,col);monitor(-2.3,1.23,-.6,1.2,.61);
      for(let x of [1.7,4.3]){box(.33,3.66,.45,x,.08,-2.58,N);box(.99,.1,2.2,x,.1,0,col);}
      box(2.95,.36,.5,3,3.74,-2.58,col,.04);
      box(.92,2.1,.14,-5.25,.11,-1.55,G);
      signage(-2.3,-2.38,5.5,col,3.05);
      // ticket scanners and queue lanes
      for(let x of [2.05,3.95]){box(.54,1.13,.68,x,.09,.65,W,.06);box(.52,.12,.51,x,1.22,.65,col);}
      level(2,-.9,-.7);level(3,-.3,-.7);indicators(3,3.4,-2.34);break;}
    case 'seats':
      pad(8.8,5.8,'#8ba8aa');for(let s of [-1,1])for(let x of [-2.58,0,2.58]){
        // Individual seats accurately match simulation anchor.
        chair(x,s*1.2,s,A);
        box(.10,.35,.61,x-.49,.78,s*1.2,M);box(.10,.35,.61,x+.49,.78,s*1.2,M);}
      box(7.5,.115,.23,0,.25,0,M);for(let x of [-3.65,3.65]){disk(.42,.42,.06,x,.1,0,D,10);disk(.055,.055,.7,x,.16,0,M,8);disk(.52,.52,.08,x,.86,0,W,12);}break;
    case 'toilet':
      pad(8.8,8.8,'#6b9cb8');box(8.4,2.65,.19,0,.09,-4.12,W);for(let s of [-1,1])box(.19,2.42,8.0,s*4.14,.09,-.04,W);box(2.8,2.42,.2,-2.66,.09,3.92,W);box(2.8,2.42,.2,2.66,.09,3.92,W);
      for(let x of [-2.75,0,2.75]){box(.12,2.02,2.85,x-1.15,.1,-2.52,G);box(1.85,.8,2.15,x,.11,-2.6,'#eaf1f1');disk(.52,.45,.18,x,.91,-2.28,W);disk(.3,.3,.02,x,1.09,-2.28,'#aabfc4');}
      for(let x of [-2.2,2.2]){counter(x,.65,2.9,.9,'#577c91');disk(.37,.37,.05,x,1.16,.65,'#9fbbc0');disk(.055,.055,.25,x,1.16,.33,M,8);}
      signage(0,3.7,2.42,'#6b9cb8',2.72);break;
    case 'cafe':
      pad(8.8,8.8,'#be815c');counter(0,1.05,6.7,1.4,'#9c664a');box(6.7,.17,1.0,0,1.03,-2.5,P);
      box(1.26,.99,.88,-1.9,.12,-2.5,D,.08);for(let i=0;i<3;i++){disk(.15,.12,.25,-.45+i*.43,1.17,-2.5,W,8);box(.34,.13,.31,-2.37+i*.45,1.17,1.04,H);}
      monitor(2.35,1.16,1.05,.92,.54);box(1.5,.58,.79,0,1.14,1.05,'#95c2ca');signage(0,-3.75,6.4,'#9c664a');planter(3.53,-3.4,.46);break;
    case 'shop':case 'duty':{
      const large=type==='duty', w=large?17.7:11.7,d=large?11.7:8.7,c=large?'#9466a1':'#607ab0';
      pad(w,d,c);box(w-.5,2.15,.22,0,.1,-d/2+.25,W);
      for(let x of large?[-6.8,-3.4,0,3.4,6.8]:[-3.6,0,3.6])shelf(x,-d/2+1.1,2.0,.85,c);
      for(let x of large?[-4.5,4.5]:[-2.5,2.5]){box(2.55,.75,1.35,x,.1,-.2,W);box(2.6,.1,1.4,x,.85,-.2,c);
        for(let j=0;j<4;j++)box(.35,.25,.35,x+(j-1.5)*.55,.95,-.2,[H,B,R,P][j]);}
      counter(w/2-2.2,d/2-1.55,3.2,1.05,c);monitor(w/2-2.2,1.17,d/2-1.55,.8,.46);signage(-w/4,-d/2+.35,4.3,c,2.6);break;}
    case 'bistro':case 'lounge':{
      const lounge=type==='lounge',w=lounge?17.7:14.7,d=11.7,c=lounge?'#6c6495':'#ad7857';pad(w,d,c);
      box(w-.6,2.3,.23,0,.1,-5.45,W);
      for(let x of [-4.6,0,4.6])for(let z of [-2.6,1.15]){
        if(lounge){box(2.7,.42,1.15,x,.11,z,c,.16);box(2.7,.67,.28,x,.53,z-.42,c,.12);box(.23,.47,1.1,x-1.25,.54,z,c);box(.23,.47,1.1,x+1.25,.54,z,c);disk(.54,.54,.09,x,.83,z+1.35,P,12);disk(.09,.09,.67,x,.12,z+1.35,M,8);}
        else{disk(.78,.78,.1,x,.88,z,P,12);disk(.12,.12,.76,x,.12,z,D,8);chair(x-1.42,z,1,c);chair(x+1.42,z,-1,c);}
      }
      counter(w/2-2.05,4.4,3.3,1.05,c);monitor(w/2-2.05,1.17,4.4,.75,.46);signage(0,-5.1,6.2,c,2.6);
      for(let x of [-w/2+.8,w/2-.8])planter(x,4.3,.5);break;}
    case 'plant':pad(2.82,2.82,'#739a75');disk(1.07,1.0,.43,0,.1,0,W,12);disk(.92,.92,.04,0,.53,0,'#6c6452',12);for(let i=0;i<5;i++){const a=i*2.4;const x=Math.sin(a)*.51,z=Math.cos(a)*.51;disk(.065,.04,.6+i*.11,x,.57,z,'#456d54',6);ball(.42,x,.99+i*.12,z,i%2?'#4f9877':'#75ae82',1.5,8);}break;
    case 'art':
      pad(5.8,5.8,B);disk(1.7,1.6,.29,0,.1,0,W,12);disk(1.4,1.4,.09,0,.39,0,N,12);
      // Original sculpture: three overlapping "wing" fins.
      for(let i=0;i<3;i++){const a=i*Math.PI*2/3;k.at(0,.48,0,a).slab([.12,0,0],[.7,0,0],[1.8,3.6,-.3],[1.6,1.6,.7],.13,.19,[A,H,B][i],2);k.at();}
      break;
    }
    finish();return root;
  }
  if(slot.startsWith('aircraft.')){
    const s=slot.at(-1), small=s==='S', large=s==='L', L=small?22:large?56:35, span=small?22:large?54:33, r=small?1.35:large?2.85:1.91, cy=small?2.55:large?5.6:3.8;
    const tail=-L*.5,nose=L*.5;
    // smooth tapered fuselage sections, accurate gear and swept planform
    const body=new Kit();
    const sections=[[tail,0.06,cy+r*.3],[tail+L*.05,r*.30,cy+r*.2],[tail+L*.15,r*.74,cy],[tail+L*.26,r,cy],[nose-L*.2,r,cy],[nose-L*.135,r*.96,cy],[nose-L*.092,r*.86,cy],[nose-L*.055,r*.66,cy+.02],[nose-L*.024,r*.38,cy+.005],[nose,0.04,cy-.04]];
    body.loft(sections,32,(u,i)=>i===5&&((u>.035&&u<.19)||(u>.81&&u<.965))?D:W);finish(body,mat('fuselage',0xffffff,.35));
    // thin livery ribbons are independent geometry, not a duplicate shell.
    const bands=new Kit();
    for(let side of [-1,1]){
      for(let i=2;i<=4;i++){
        const [z1,a1,y1]=sections[i], [z2,a2,y2]=sections[i+1];
        bands.slab([side*(a1*1.005),y1-r*.16,z1],[side*(a1*.98),y1-r*.41,z1],[side*(a2*1.005),y2-r*.16,z2],[side*(a2*.98),y2-r*.41,z2],.025,.025,'#ffffff',0);
      }
    }
    const wing=new Kit(), trim=new Kit(), tailKit=new Kit(), wheels=new Kit();
    for(let side of [-1,1]){
      const x=side*span/2,y=small?cy+r*.45:cy-r*.36;
      const rootFront=L*(small?.145:.13),rootRear=-L*(small?.125:.16),tipFront=L*(small?.07:large?-.105:-.065),tipRear=tipFront-L*(small?.105:.073);
      wing.slab([side*r*.75,y,rootFront],[side*r*.75,y,rootRear],[x,y+span*.043,tipFront],[x,y+span*.043,tipRear],r*.32,.12,'#cbd5d8');
      // flaps and small upturned winglets
      wing.slab([side*r*1.1,y+.03,rootRear+L*.043],[side*r*1.1,y+.03,rootRear+.01],[x*.83,y+span*.035,tipRear+L*.035],[x*.83,y+span*.035,tipRear],.09,.08,'#9aabb0');
      trim.slab([x*.91,y+span*.04,tipFront],[x*.91,y+span*.04,tipRear],[x,y+span*(small?.043:.075),tipFront],[x,y+span*(small?.043:.075),tipRear],.1,.075,'#ffffff');
      const tailY=small?cy+L*.169:cy+r*.38;wing.slab([side*r*.55,tailY,-L*.34],[side*r*.5,tailY,-L*.48],[side*span*.20,tailY+.22,-L*.42],[side*span*.20,tailY+.22,-L*.48],.3,.09,'#dce4e6');
      const ex=side*span*(small?.26:.235),ey=small?cy+.04:cy-r*.84,ez=L*.025,er=small?r*.45:r*.65,ln=small?L*.22:L*.155;
      const eng=new Kit().loft([[-ln*.58,.04,0],[-ln*.41,er*.76,0],[-ln*.18,er,0],[ln*.31,er,0],[ln*.50,er*.87,0]],18,()=>W);
      finish(eng,std,'engine_'+side).position.set(ex,ey,ez);
      const int=add(new T.CylinderGeometry(er*.72,er*.72,.14,18),D,'intake_'+side,ex,ey,ez+ln*.49);int.rotation.x=Math.PI/2;
      const hub=add(new T.CylinderGeometry(er*.22,er*.32,.32,12),M,'fan_hub_'+side,ex,ey,ez+ln*.59);hub.rotation.x=Math.PI/2;
      const prop=new T.Group();prop.position.set(ex,ey,ez+ln*.62);prop.name='spin_z_'+(small?'prop_':'fan_')+side;root.add(prop);
      for(let i=0;i<(small?4:9);i++){const a=i*2*Math.PI/(small?4:9);const blade=new T.Mesh(new T.BoxGeometry(er*.14,small?er*1.97:er*.42,.065),new T.MeshStandardMaterial({color:small?0x273c44:0x85989d}));blade.position.set(Math.sin(a)*er*(small?1.03:.43),Math.cos(a)*er*(small?1.03:.43),0);blade.rotation.z=-a;prop.add(blade);}
      if(!small){const pylon=new Kit().box(er*.58,cy-r*.35-ey,ln*.56,ex,ey,ez,M,.1);finish(pylon);}
      // main landing gear lowered to ground
      const gx=side*(small?span*.19:r*1.25),gz=-L*.065;
      wheels.at(gx,0,gz).cyl(.11,.13,cy-r*.55,0,.36,0,M,8).at();
      wheels.at(gx,.42,gz,0,0,Math.PI/2).cyl(.40,.40,.28,0,-.14,0,D,12).at();
      if(large)wheels.at(gx,.42,gz-.65,0,0,Math.PI/2).cyl(.40,.40,.28,0,-.14,0,D,12).at();
      const num=Math.floor(L*.51/(small?.92:1.1));
      for(let i=0;i<num;i++){let z=nose-L*.22-i*(small?.92:1.1);box(.065,.24,.37,side*r*.993,cy+r*.12,z,D,.015);}
      const dz=nose-(small?5:large?9:6);
      box(.055,r*.85,small?.72:1.05,side*r*.99,cy-r*.55,dz,'#aab9c0',.012);
    }
    const ty=cy+r*.60;
    tailKit.slab([0,ty,-L*.27],[0,ty,-L*.48],[0,cy+L*.22,-L*.425],[0,cy+L*.22,-L*.49],r*.25,.075,'#ffffff',0);
    finish(wing);finish(tailKit,mat('livery',0xffffff,.51));finish(bands,mat('livery',0xffffff,.45));finish(trim,mat('livery2',0xffffff,.48));
    wheels.cyl(.10,.12,cy-r*.78,0,.3,nose-L*.16,M,8).at(0,.36,nose-L*.16,0,0,Math.PI/2).cyl(.33,.33,.3,0,-.15,0,D,12).at();
    finish(wheels,std,'gear_main');finish();
    detail('blink_navigation',q=>q.ball(.13,0,cy+L*.22+.02,-L*.45,'#ff685c',1,8));
    return root;
  }
  if(slot==='passenger'||slot.startsWith('staff.')){
    const staff=slot.startsWith('staff'), tech=slot.endsWith('tech'), body=staff?(tech?'#e8a34b':'#3c9e9a'):'#ffffff';
    // Group independent tinted meshes; total 240 tris for passengers, instanced by the renderer.
    const outfit=new Kit().box(.47,.56,.28,0,.79,0,body,.065).box(.15,.52,.19,-.30,.78,.025,body,.04).box(.15,.52,.19,.30,.78,-.015,body,.04);
    finish(outfit, std, staff?'uniform':'tint_outfit');
    const head=new Kit().ball(.215,0,1.57,.01,staff?'#c99776':'#ffffff',1.09,8);
    finish(head,std,staff?'face':'skin_face');
    const pants=new Kit().box(.18,.69,.21,-.13,.12,.025,N,.045).box(.18,.69,.21,.13,.12,-.025,N,.045);
    finish(pants);
    for(let x of [-.13,.13])add(new T.BoxGeometry(.2,.12,.35),D,'shoe',x,.06,.075);
    if(staff){detail('cap',q=>q.cyl(.22,.23,.11,0,1.76,0,tech?H:A,8).box(.2,.04,.25,0,1.77,.14,tech?H:A));detail('work_tool',q=>q.box(.08,.8,.08,.48,.2,0,M).box(.28,.13,.22,.48,.08,0,tech?R:B));}
    return root;
  }
  if(slot==='luggage'){
    // 36 triangles: simple but recognisable rolling suitcase.
    add(new T.BoxGeometry(.57,.75,.37),0xffffff,'tint_shell',0,.46,0);
    add(new T.BoxGeometry(.36,.078,.10),D,'handle',0,.89,0);
    add(new T.BoxGeometry(.52,.13,.3),D,'wheels',0,.065,0);
    add(new T.BoxGeometry(.46,.62,.022),0xffffff,'tint_panel',0,.47,.194);
    return root;
  }
  if(slot.startsWith('vehicle.')){
    const kind=slot.slice(8);
    const tire=(x,z,rad=.38)=>{k.at(x,rad,z,0,0,Math.PI/2).cyl(rad,rad,.32,0,-.16,0,D,10).cyl(rad*.55,rad*.55,.34,0,-.17,0,M,10).at();};
    if(kind==='fuel'){
      box(2.4,.42,7.45,0,.45,0,N);box(2.46,1.9,2.12,0,.87,2.48,W,.18);box(2.28,.74,.08,0,1.97,3.57,D);box(2.45,.24,.18,0,.89,3.61,A);
      k.at(0,1.78,-1.15,0,Math.PI/2).cyl(1.04,1.04,4.2,0,-2.1,0,'#c0cdd1',16).at();box(.85,.11,3.4,0,2.82,-1.15,A);
      for(let s of [-1,1])for(let z of [2.63,-1.75,-2.75])tire(s*1.07,z,.42);detail('blink_beacon',u=>u.cyl(.17,.17,.13,0,2.77,2.45,H,8));
    }else if(kind==='baggage'){
      box(2.1,.35,2.25,0,.24,3.1,N);box(2.0,.86,1.5,0,.59,3.3,A);box(1.6,.18,1.2,0,1.45,3.3,W);box(1.6,.51,.075,0,.93,4.03,D);
      for(let s of [-1,1])for(let z of [2.37,3.9])tire(s*.89,z,.28);
      for(let z of [.45,-2.45]){box(2.13,.28,2.45,0,.23,z,M);box(2.09,.71,2.36,0,.51,z,'#a3b2b6');box(1.97,.17,2.25,0,1.22,z,A);for(let x of [-.85,.85])tire(x,z,.28);box(.13,.13,.47,0,.4,z+1.44,D);}
    }else if(kind==='stairs'){
      box(2.5,.38,5.9,0,.25,0,W);for(let s of [-1,1])for(let z of [-1.9,1.9])tire(s*1.02,z,.33);
      for(let i=0;i<8;i++){const z=-2.6+i*.59,y=.58+i*.35;box(1.92,.32,.63,0,y,z,W,.025);box(1.91,.035,.07,0,y+.32,z+.25,A,.004);if(i%2===0 || i===7)for(let s of [-1,1])box(.09,.75,.095,s*1.03,y+.32,z,M,.008);}
      box(2.08,.28,1.05,0,3.19,2.24,A);for(let s of [-1,1]){box(.08,.85,.98,s*1.04,3.47,2.24,M);k.at(s*1.03,2.75,-.1,0,-.53).box(.095,.095,5.1,0,0,0,A).at();}
    }else{
      box(2.33,.61,4.12,0,.25,0,N,.15);box(2.12,.55,1.69,0,.86,.67,A,.14);box(1.32,.45,.85,0,1.03,-.67,'#a5c8d0');for(let s of [-1,1])for(let z of [-1.3,1.3])tire(s*.99,z,.37);
      box(1.7,.13,.15,0,.71,2.1,H);
    }
    finish();return root;
  }
  if(slot==='structure.tower'){
    disk(6.2,6.2,.35,0,0,0,'#98a9aa',12);disk(3.2,2.3,24.2,0,.35,0,W,14);disk(2.67,3.35,2.1,0,24.55,0,N,14);disk(3.35,5.45,2.2,0,26.65,0,M,14);
    disk(5.48,5.8,4.6,0,28.85,0,'#517889',14);disk(5.85,5.85,.42,0,33.45,0,W,14);disk(3.1,2.6,1.25,0,33.87,0,N,14);
    for(let a=0;a<Math.PI*2;a+=Math.PI/7){const x=Math.sin(a)*5.52,z=Math.cos(a)*5.52;box(.15,4.6,.15,x,28.85,z,W);}
    disk(.24,.16,2.6,0,35.1,0,M,10);
    const radar=new T.Group();radar.name='spin_y_radar';radar.position.set(0,37.7,0);root.add(radar);finish(new Kit().box(6.0,.70,1.05,0,0,0,A).box(5.65,.19,.17,0,.74,0,H),std,'radar',radar);
    detail('blink_tower',u=>u.ball(.18,0,36.7,0,'#ff5b4c',1,8));finish();return root;
  }
  if(slot==='structure.jetway'){
    box(3.48,.36,9.9,0,2.12,0,N,.06);box(3.65,.32,9.9,0,5.12,0,W,.055);
    for(let side of [-1,1])for(let z=-4.2;z<=4.3;z+=1.2){box(.16,2.64,1.12,side*1.7,2.48,z,'#7a9daa',.018);box(.21,2.67,.1,side*1.73,2.48,z-.57,W,.015);}
    box(3.62,.44,.34,0,2.48,-4.78,D);box(3.62,.44,.34,0,4.68,-4.78,D);
    box(.47,2.1,.47,0,0,1.3,M);box(1.95,.25,.68,0,.05,1.3,D);finish();return root;
  }
  throw new Error('Unknown model '+slot);
}
