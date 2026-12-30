/** Apron, taksi yolu, pistler, uçaklar ve yer araçları. */
import * as THREE from 'three';
import { AIR, TILE } from '../data/world.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { FACILITIES, isGate } from '../data/facilities.js';
import { airlineById } from '../data/airlines.js';
import { gateCenterX } from '../sim/flights.js';
import { Kit, KIT_MAT } from './kit.js';
import { C } from './palette.js';
import { surfaceMaterial, signMesh } from './surfaces.js';
import { clamp, lerp, lerpAngle, smooth } from '../core/math.js';

const flat = (w, d, x, z, y, color, type='asphalt') => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), surfaceMaterial(type,color,w,d));
  m.position.set(x, y, z);
  m.receiveShadow = true;
  return m;
};
const PARKED = new Set(['deboard', 'service', 'board', 'ready']);

export class AirfieldView {
  constructor(scene, assets, stage) {
    this.assets = assets;
    this.stage = stage;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.craft = new Map();
    this.jet = new Map();
    this.lightMat = new THREE.MeshBasicMaterial({ color: '#fff1cf', transparent: true,depthWrite:false });
    this.taxiLightMat = new THREE.MeshBasicMaterial({ color: '#4dccff', transparent:true,depthWrite:false });
    this.thresholdMat = new THREE.MeshBasicMaterial({color:'#62ed9c',transparent:true,depthWrite:false});
    const t = assets.instance('structure.tower');
    t.root.position.set(192, 0, -18);
    t.set({ spin: 0.8 });
    this.tower = t;
    this.root.add(t.root);
  }
  buildGround(S) {
    const key = JSON.stringify([S.site, S.facilities.filter((f) => isGate(f.type)).map((f) => [f.type, f.x])]);
    if (key === this.key) return;
    this.key = key;
    this.ground?.traverse((o) => o.geometry?.dispose());
    this.ground?.removeFromParent();
    const g = (this.ground = new THREE.Group());
    const L = AIR.laneZ, R = AIR.rw1Z;
    // Concrete slab apron and darker asphalt taxi lanes.
    g.add(flat(334,82,0,-39,-.008,'#747b7d','asphalt'));
    g.add(flat(330,78,0,-39,0.0,C.apron,'concrete'));
    g.add(flat(AIR.exitX - AIR.holdX + 26, 24, (AIR.exitX + AIR.holdX) / 2, L, 0.03, C.apron2));
    const zEnd = S.site.runway2 ? AIR.rw2Z : R;
    g.add(flat(24, L - zEnd, AIR.exitX, (L + zEnd) / 2, 0.02, C.apron2), flat(24, L - R, AIR.holdX, (L + R) / 2, 0.02, C.apron2));
    // boya: tek geometri
    const k = new Kit();
    const P = (w, d, x, z, c = C.paint) => k.box(w, 0.03, d, x, 0.07, z, c, 0.001);
    const lights=[],taxiLights=[],threshold=[];
    // Marked ground service road alongside the terminal and pavement transition.
    P(326,.32,0,-2.6,'#f2e7d3');
    for(let x=-159;x<160;x+=8)P(4.0,.18,x,-5.1,'#ebece5');
    P(327,.42,0,-77.2,'#e0d9bd');
    for(let x=AIR.holdX-4;x<=AIR.exitX+4;x+=12)for(let s of [-1,1])taxiLights.push([x,L+s*12.7]);
    // Number and directional labels use high-resolution generated vector text.
    const groundLabel=(label,x,z,w,d,rotation=0,bg='transparent')=>{
      const m=signMesh(label,w,d,{bg,fg:'#f3f1e7',width:512,height:256});
      if(m){m.rotation.x=-Math.PI/2;m.rotateZ(rotation);m.position.set(x,.115,z);g.add(m);}
    };
    const runway = (z, half) => {
      g.add(flat(half*2+16,40,0,z,.012,'#727b80','asphalt'));
      g.add(flat(half * 2, 32, 0, z, 0.05, C.runway,'asphalt'));
      groundLabel('09',-half+48,z,9,7,Math.PI/2);
      groundLabel('27',half-48,z,9,7,-Math.PI/2);
      // rubber scuffs near touchdown and takeoff zones, soft nonrepeating elongated patches.
      for(const s of [-1,1]){
        for(let i=0;i<16;i++){
          const dx=-half+64+i*7.6;P(4.2+(i%5),.22,dx,z+s*(1.6+(i%3)*.38),'#40484b');
          P(3.2+(i%4),.19,half-68-i*6.7,z+s*(1.8+(i%4)*.27),'#40484b');
        }
        P(half*2+2,.23,0,z+s*19.0,'#999d97');
      }
      for (let x = -half + 60; x < half - 60; x += 26) P(14, 0.9, x, z);
      for (const s of [-1, 1]) {
        P(half * 2 - 8, 0.6, 0, z + s * 14.6);
        for (let i = 0; i < 4; i++) for (const e of [-1, 1]) P(20, 1.7, e * (half - 18), z + s * (2.4 + i * 3.1));
        P(26, 3, -half + 88, z + s * 6);
        for (let x = -half; x <= half; x += 15) lights.push([x, z + s * 16.6]);
        for(let i=0;i<8;i++) threshold.push([-half,z-13+i*3.7],[half,z-13+i*3.7]);
      }
    };
    const half = AIR.halfLen[S.site.runway];
    runway(R, half);
    if (S.site.runway2) runway(AIR.rw2Z, half);
    P(AIR.exitX - AIR.holdX, 0.5, (AIR.exitX + AIR.holdX) / 2, L, C.yellow);
    P(0.5, L - zEnd, AIR.exitX, (L + zEnd) / 2, C.yellow);
    P(0.5, L - R, AIR.holdX, (L + R) / 2, C.yellow);
    for (const [x, z] of [[AIR.holdX, R + 22], [AIR.exitX, R + 22]]) P(22, 0.7, x, z, C.yellow), P(22, 0.4, x, z + 1.6, C.yellow);
    for (const f of S.facilities) {
      if (!isGate(f.type)) continue;
      const F = FACILITIES[f.type], x = gateCenterX(f), w = F.span * TILE, A = AIRCRAFT[F.size];
      P(0.5, AIR.stopZ - L, x, (AIR.stopZ + L) / 2, C.yellow);
      P(5, 0.5, x, AIR.stopZ - 0.4, C.yellow);
      const d = A.len + 14;
      // Stand marking, equipment exclusion boundary and assigned gate numeral.
      const gNo=S.facilities.filter(v=>isGate(v.type)).sort((a,b)=>a.x-b.x).findIndex(v=>v.id===f.id)+1;
      groundLabel('G'+String(gNo).padStart(2,'0'),x-w*.27,-4.0,5.1,2.7,0);
      for(const s of [-1,1]){
        P(.35,Math.min(d,65),x+s*(w*.5-.85),-Math.min(d,65)/2,'#b85c44');
        P(4,.38,x+s*(w*.5-2.6),-d,'#c47755');
      }
      for (const s of [-1, 1]) for (let z = -5; z > -d; z -= 6) P(0.4, 3.4, x + s * (w / 2 - 0.4), z - 1.7);
      lights.push([x - w / 2, -3], [x + w / 2, -3]);
    }
    const mesh = k.mesh(KIT_MAT);
    mesh.castShadow = false;
    g.add(mesh);
    const m=new THREE.Matrix4();
    const markers=(positions,mat,r)=>{if(!positions.length)return;const lg=new THREE.InstancedMesh(new THREE.SphereGeometry(r,8,5),mat,positions.length);
      positions.forEach(([x,z],i)=>lg.setMatrixAt(i,m.makeTranslation(x,.18,z)));lg.castShadow=false;g.add(lg);};
    markers(lights,this.lightMat,.36);markers(taxiLights,this.taxiLightMat,.32);markers(threshold,this.thresholdMat,.38);
    this.root.add(g);
  }
  sync(S) {
    this.buildGround(S);
    // köprüler
    const live = new Set();
    for (const f of S.facilities) {
      if (!isGate(f.type) || f.lv < 2) continue;
      live.add(f.id);
      if (!this.jet.has(f.id)) {
        const j = this.assets.instance('structure.jetway');
        this.root.add(j.root);
        this.jet.set(f.id, { it: j, ext: 0 });
      }
    }
    for (const [id, j] of this.jet) if (!live.has(id)) j.it.root.removeFromParent(), this.jet.delete(id);
  }
  make(fl) {
    const al = airlineById(fl.al);
    const it = this.assets.instance(`aircraft.${fl.size}`).setLivery(al.color, al.color2);
    it.root.userData.flight = fl.id;
    this.root.add(it.root);
    return { it, x: fl.ac.x, y: fl.ac.y, z: fl.ac.z, h: fl.ac.h, p: 0, cars: null };
  }
  update(sim, dt, gdt) {
    const S = sim.S;
    this.lightMat.opacity = 0.40 + this.stage.night.value * 0.60;
    this.taxiLightMat.opacity=.40+this.stage.night.value*.60;
    this.thresholdMat.opacity=.42+this.stage.night.value*.58;
    this.tower.update(dt);
    const seen = new Set(), k = 1 - Math.exp(-dt * 14 * Math.max(1, this.speed || 1));
    for (const fl of S.flights) {
      const A = fl.ac;
      if (!A) continue;
      seen.add(fl.id);
      let v = this.craft.get(fl.id);
      if (!v) this.craft.set(fl.id, (v = this.make(fl)));
      if (Math.hypot(A.x - v.x, A.z - v.z) > 90) v.x = A.x, (v.y = A.y), (v.z = A.z);
      v.x += (A.x - v.x) * k;
      v.y += (A.y - v.y) * k;
      v.z += (A.z - v.z) * k;
      v.h = lerpAngle(v.h, A.h, k);
      v.p = lerp(v.p, A.p || 0, k * 0.6);
      const r = v.it.root;
      r.position.set(v.x, v.y + 0.05, v.z);
      r.rotation.set(-v.p, v.h, 0, 'YXZ');
      const parked = PARKED.has(fl.st) && fl.st !== 'ready';
      v.it.set({ gear: A.gear !== 0, work: !parked, spin: parked ? 0 : fl.st === 'takeoff' || A.y > 1 ? 34 : 18 });
      v.it.update(gdt);
      this.updateTug(sim, fl, v, gdt);
      this.cars(sim, fl, v, gdt);
      r.visible = Math.abs(v.x) < 1150;
    }
    for (const [id, v] of this.craft) if (!seen.has(id)) {
      v.it.root.removeFromParent();
      v.tug?.it.root.removeFromParent();
      v.cars?.forEach((c) => c.it.root.removeFromParent());
      this.craft.delete(id);
    }
    for (const [id, j] of this.jet) {
      const g = sim.grid.byId.get(id);
      if (!g) continue;
      const fl = S.flights.find((f) => f.gate === id && PARKED.has(f.st));
      j.ext = clamp(j.ext + (fl && fl.st !== 'ready' ? gdt : -gdt) * 0.6, 0, 1);
      const x = gateCenterX(g), sz = fl?.size || FACILITIES[g.type].size, T = AIRCRAFT[sz];
      const len = lerp(4, -AIR.stopZ + T.noseToDoor + 1, smooth(j.ext));
      j.it.root.position.set(x + 3.6, 0, -len / 2);
      j.it.root.scale.z = len / 10;
      j.it.root.rotation.y = 0;
    }
  }
  /** Yer araçları yalnızca görseldir; uçuş durumundan türetilir. */
  cars(sim, fl, v, dt) {
    const T = AIRCRAFT[fl.size], gx = sim.gateX(fl.gate), at = PARKED.has(fl.st);
    if (at && !v.cars) {
      const g = sim.grid.byId.get(fl.gate), half = T.span / 2, L = T.len;
      const list = [['vehicle.fuel', gx - half * 0.55, -7 - L * 0.62, 0.2, 0.6], ['vehicle.baggage', gx + half * 0.36, -7 - L * 0.36, Math.PI / 2, 0.2]];
      if (!g || g.lv < 2) list.push(['vehicle.stairs', gx + T.doorSide + 3.4, AIR.stopZ - T.noseToDoor, -Math.PI / 2, 0]);
      v.cars = list.map(([slot, x, z, h, delay], i) => {
        const it = this.assets.instance(slot);
        if (slot === 'vehicle.stairs') it.root.scale.y = { S: 0.62, M: 0.86, L: 1.28 }[fl.size];
        this.root.add(it.root);
        return { it, x, z, h, u: -delay, x0: gx + (i === 0 ? -1 : 1) * (half + 1), z0: -4 };
      });
    }
    if (!v.cars) return;
    const stay = fl.st === 'deboard' || fl.st === 'service' || (fl.st === 'board' && fl.boarded < fl.depN);
    let gone = true;
    for (const c of v.cars) {
      c.u = clamp(c.u + (stay ? dt : -dt) * 0.4, stay ? -2 : 0, 1);
      const u = smooth(clamp(c.u, 0, 1)), R = c.it.root;
      if (c.u > 0) gone = false;
      R.visible = c.u > 0.01;
      const nx = lerp(c.x0, c.x, u), nz = lerp(c.z0, c.z, Math.min(1, u * 1.15));
      R.position.set(nx, 0.05, nz);
      const drive = Math.atan2(c.x - c.x0, c.z - c.z0) + (stay ? 0 : Math.PI);
      R.rotation.y = lerpAngle(drive, c.h, smooth(clamp((u - 0.75) * 4, 0, 1)));
    }
    if (gone && !stay) {
      v.cars.forEach((c) => c.it.root.removeFromParent());
      v.cars = null;
    }
  }
  /** Pushback çekicisi her zaman zemindedir; servis araçlarının yaşam döngüsünden bağımsızdır. */
  updateTug(sim, fl, v, dt) {
    const A = fl.ac, T = AIRCRAFT[fl.size];
    if (fl.st === 'push' && A && A.y < 0.2) {
      if (!v.tug) {
        const it = this.assets.instance('vehicle.tug');
        this.root.add(it.root); // ASLA uçağın child nesnesi olmasın
        v.tug = { it, retreat: 0 };
      }
      const tug = v.tug.it.root, dist = T.len / 2 + 0.8;
      tug.position.set(v.x + Math.sin(v.h) * dist, 0.05, v.z + Math.cos(v.h) * dist);
      tug.rotation.set(0, v.h + Math.PI, 0);
      v.tug.retreat = 0;
      return;
    }
    if (!v.tug) return;
    // Ayrıldıktan sonra apron kenarına çekilir. Uçak taksiye/kalkışa geçse bile y=0.
    const t = v.tug, r = t.it.root;
    if (!t.retreat) {
      t.startX = r.position.x; t.startZ = r.position.z;
      t.endX = sim.gateX(fl.gate) + T.span * 0.55;
      t.endZ = -12;
    }
    t.retreat += Math.max(0, dt);
    const u = smooth(clamp(t.retreat / 4.5, 0, 1));
    r.position.set(lerp(t.startX, t.endX, u), 0.05, lerp(t.startZ, t.endZ, u));
    r.rotation.set(0, Math.atan2(t.endX-t.startX, t.endZ-t.startZ), 0);
    if (t.retreat >= 4.5) { r.removeFromParent(); v.tug = null; }
  }
}
