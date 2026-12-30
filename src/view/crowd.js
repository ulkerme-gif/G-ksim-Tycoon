/** Yolcular ve personel. Yolcular tek çizim çağrısında çoğaltılır; konumlar adımlar arasında yumuşatılır. */
import * as THREE from 'three';
import { CLOTHES, SKIN } from './palette.js';
import { lerpAngle, clamp } from '../core/math.js';

const MAX = 900;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
const SCALE = 1.25;

export class CrowdView {
  constructor(scene, assets) {
    this.assets = assets;
    this.group = new THREE.Group();
    scene.add(this.group);
    const mk = (slot) => assets.parts(slot).map((x) => {
      const im = new THREE.InstancedMesh(x.geometry, x.material, MAX);
      im.count = 0;
      im.castShadow = true;
      im.frustumCulled = false;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3).fill(1), 3);
      this.group.add(im);
      return { im, tint: x.tint };
    });
    this.body = mk('passenger');
    this.bags = mk('luggage');
    this.vis = new Map();          // id → { x, z, h, walk }
    this.staff = new Map();
  }
  /** @param {number} dt gerçek süre */
  update(sim, dt) {
    const S = sim.S;
    let n = 0, b = 0;
    const seen = new Set();
    const k = 1 - Math.exp(-dt * 14 * Math.max(1, this.speed || 1));
    for (const a of S.agents) {
      if (n >= MAX) break;
      seen.add(a.id);
      let v = this.vis.get(a.id);
      if (!v) this.vis.set(a.id, (v = { x: a.x, z: a.z, h: a.h, w: 0, c: CLOTHES[a.look % CLOTHES.length], k: SKIN[(a.look >> 3) % SKIN.length], sz: 0.92 + (a.look % 17) / 100 }));
      const dx = a.x - v.x, dz = a.z - v.z;
      const mv = Math.hypot(dx, dz);
      if (mv > 14) v.x = a.x, (v.z = a.z);
      v.x += dx * k;
      v.z += dz * k;
      v.h = lerpAngle(v.h, a.h, k);
      const walking = clamp(mv * 3, 0, 1);
      v.w += dt * 11 * walking;
      const sit = a.st === 'sv' && a.goal === 'seat';
      const y = a.st === 'plane' && a.z < -3 ? 0 : 0.05;
      e.set(0, v.h, walking * Math.sin(v.w) * 0.07);
      p.set(v.x, y + Math.abs(Math.sin(v.w)) * 0.14 * walking + (sit ? -0.12 : 0), v.z);
      m4.compose(p, q.setFromEuler(e), s.setScalar(SCALE * v.sz));
      for (const part of this.body) {
        part.im.setMatrixAt(n, m4);
        if (part.tint) part.im.setColorAt(n, col.set(part.tint === 'skin' ? v.k : v.c));
      }
      if ((a.bag && a.dir === 'dep') || a.carry) {
        p.set(v.x - Math.sin(v.h - 0.5) * 0.95, y, v.z - Math.cos(v.h - 0.5) * 0.95);
        m4.compose(p, q.setFromEuler(e.set(0, v.h, 0)), s.setScalar(SCALE));
        for (const part of this.bags) {
          part.im.setMatrixAt(b, m4);
          if (part.tint) part.im.setColorAt(b, col.set(CLOTHES[(a.look >> 2) % CLOTHES.length]));
        }
        b++;
      }
      n++;
    }
    for (const [set, c] of [[this.body, n], [this.bags, b]]) for (const { im, tint } of set) {
      im.count = c;
      im.instanceMatrix.needsUpdate = true;
      if (tint) im.instanceColor.needsUpdate = true;
    }
    if (this.vis.size > n + 40) for (const id of this.vis.keys()) if (!seen.has(id)) this.vis.delete(id);
    // personel
    const live = new Set();
    for (const w of S.staff) {
      live.add(w.id);
      let it = this.staff.get(w.id);
      if (!it) {
        it = this.assets.instance(`staff.${w.role === 'tech' ? 'tech' : 'cleaner'}`);
        it.root.position.set(w.x, 0.05, w.z);
        it.root.scale.setScalar(SCALE);
        this.group.add(it.root);
        this.staff.set(w.id, it);
      }
      const P = it.root.position;
      it.set({ work: w.st === 'work' });
      const mv = Math.hypot(w.x - P.x, w.z - P.z);
      P.x += (w.x - P.x) * k;
      P.z += (w.z - P.z) * k;
      it.root.rotation.y = lerpAngle(it.root.rotation.y, w.h + (w.st === 'work' ? Math.sin(it.t * 6) * 0.35 : 0), k);
      P.y = 0.05 + Math.abs(Math.sin(it.t * 9)) * 0.12 * clamp(mv * 3, 0, 1);
      it.update(dt);
    }
    for (const [id, it] of this.staff) if (!live.has(id)) it.root.removeFromParent(), this.staff.delete(id);
  }
}
