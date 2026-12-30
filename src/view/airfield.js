/** Apron, taksi yolu, pistler, uçaklar ve yer araçları. */
import * as THREE from 'three';
import { AIR, TILE } from '../data/world.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { FACILITIES, isGate } from '../data/facilities.js';
import { airlineById } from '../data/airlines.js';
import { gateCenterX } from '../sim/flights.js';
import { Kit, KIT_MAT } from './kit.js';
import { C } from './palette.js';
import { clamp, lerp, lerpAngle, smooth } from '../core/math.js';

const flat = (w, d, x, z, y, color) => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color }));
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
    this.lightMat = new THREE.MeshBasicMaterial({ color: '#ffe9b0', transparent: true });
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
    g.add(flat(330, 78, 0, -39, 0.0, C.apron));
    g.add(flat(AIR.exitX - AIR.holdX + 26, 24, (AIR.exitX + AIR.holdX) / 2, L, 0.03, C.apron2));
    const zEnd = S.site.runway2 ? AIR.rw2Z : R;
    g.add(flat(24, L - zEnd, AIR.exitX, (L + zEnd) / 2, 0.02, C.apron2), flat(24, L - R, AIR.holdX, (L + R) / 2, 0.02, C.apron2));
    // boya: tek geometri
    const k = new Kit();
    const P = (w, d, x, z, c = C.paint) => k.box(w, 0.03, d, x, 0.07, z, c, 0.001);
    const lights = [];
    const runway = (z, half) => {
      g.add(flat(half * 2, 32, 0, z, 0.05, C.runway));
      for (let x = -half + 60; x < half - 60; x += 26) P(14, 0.9, x, z);
      for (const s of [-1, 1]) {
        P(half * 2 - 8, 0.6, 0, z + s * 14.6);
        for (let i = 0; i < 4; i++) for (const e of [-1, 1]) P(20, 1.7, e * (half - 18), z + s * (2.4 + i * 3.1));
        P(26, 3, -half + 88, z + s * 6);
        for (let x = -half; x <= half; x += 26) lights.push([x, z + s * 16.6]);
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
      for (const s of [-1, 1]) for (let z = -5; z > -d; z -= 6) P(0.4, 3.4, x + s * (w / 2 - 0.4), z - 1.7);
      lights.push([x - w / 2, -3], [x + w / 2, -3]);
    }
    const mesh = k.mesh(KIT_MAT);
    mesh.castShadow = false;
    g.add(mesh);
    const lg = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 6, 4), this.lightMat, lights.length);
    const m = new THREE.Matrix4();
    lights.forEach(([x, z], i) => lg.setMatrixAt(i, m.makeTranslation(x, 0.5, z)));
    g.add(lg);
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
    this.lightMat.opacity = 0.25 + this.stage.night.value * 0.75;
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
      this.cars(sim, fl, v, gdt);
      r.visible = Math.abs(v.x) < 1150;
    }
    for (const [id, v] of this.craft) if (!seen.has(id)) {
      v.it.root.removeFromParent();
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
    // çekici
    if (fl.st === 'push') {
      if (!v.tug) {
        v.tug = this.assets.instance('vehicle.tug');
        v.it.root.add(v.tug.root);
        v.tug.root.position.set(0, 0, T.len / 2 + 0.8);
        v.tug.root.rotation.y = Math.PI;
      }
    } else if (v.tug) {
      v.tug.root.removeFromParent();
      v.tug = null;
    }
  }
}
