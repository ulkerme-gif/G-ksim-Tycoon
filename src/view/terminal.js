/** Terminal: zemin, duvarlar, tesis kopyaları, katman haritası. */
import * as THREE from 'three';
import { GW, INNER, TILE, PARCEL, PCOLS, PROWS, DOOR_COLS, parcelAt } from '../data/world.js';
import { FACILITIES } from '../data/facilities.js';
import { centerOf } from '../sim/grid.js';
import { Kit, KIT_MAT, GLASS_MAT } from './kit.js';
import { C } from './palette.js';

const X = (tx) => (tx - GW / 2) * TILE;
function floorTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = C.floor;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = C.floor2;
  g.fillRect(0, 0, 64, 64);
  g.fillRect(64, 64, 64, 64);
  g.strokeStyle = 'rgba(120,105,80,.18)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, 64, 64);
  g.strokeRect(64, 64, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

export class TerminalView {
  constructor(scene, assets, stage) {
    this.scene = scene;
    this.assets = assets;
    this.stage = stage;
    this.root = new THREE.Group();
    scene.add(this.root);
    this.items = new Map();        // tesis id → Instance
    this.floorMat = new THREE.MeshLambertMaterial({ map: floorTexture(), emissive: '#ffdfae', emissiveIntensity: 0 });
    this.tex = new THREE.DataTexture(new Uint8Array(GW * INNER * 4), GW, INNER);
    this.tex.magFilter = THREE.LinearFilter;
    this.tex.flipY = false;
    this.overlay = new THREE.Mesh(new THREE.PlaneGeometry(GW * TILE, INNER * TILE).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, toneMapped: false }));
    // düzlemin v ekseni kuzeyde 1'dir; dizin sırasıyla eşleştir
    const uv = this.overlay.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    this.overlay.position.set(0, 0.14, (INNER * TILE) / 2);
    this.overlay.visible = false;
    this.overlay.renderOrder = 2;
    scene.add(this.overlay);
    this.mode = null;
  }
  /** Parseller değişince zemin ve duvarlar yeniden örülür. */
  buildShell(S) {
    const key = S.parcels.join('');
    if (key === this.key) return;
    this.key = key;
    this.shell?.traverse((o) => o.geometry?.dispose());
    this.shell?.removeFromParent();
    const g = (this.shell = new THREE.Group());
    const own = (c, r) => c >= 0 && r >= 0 && c < PCOLS && r < PROWS && S.parcels[r * PCOLS + c] === 1;
    const pos = [], uv = [], W = PARCEL * TILE;
    const wall = new Kit(), glass = new Kit();
    const seg = (x0, z0, x1, z1, h) => {
      const L = Math.hypot(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, side = x0 === x1;
      const w = side ? 0.3 : L, d = side ? L : 0.3;
      wall.box(w, 0.35, d, cx, 0, cz, C.white, 0.06).box(w, 0.16, d, cx, h, cz, C.teal, 0.04);
      glass.box(side ? 0.1 : L, h - 0.35, side ? L : 0.1, cx, 0.35, cz, C.glass, 0.01);
      const n = Math.max(1, Math.round(L / 6));
      for (let i = 0; i <= n; i++) wall.box(0.26, h, 0.26, x0 + ((x1 - x0) * i) / n, 0, z0 + ((z1 - z0) * i) / n, C.white, 0.03);
    };
    for (let r = 0; r < PROWS; r++) for (let c = 0; c < PCOLS; c++) {
      if (!own(c, r)) continue;
      const x = X(c * PARCEL), z = r * W;
      pos.push(x, 0.02, z, x, 0.02, z + W, x + W, 0.02, z + W, x, 0.02, z, x + W, 0.02, z + W, x + W, 0.02, z);
      const u = PARCEL / 2;
      uv.push(0, 0, 0, u, u, u, 0, 0, u, u, u, 0);
      if (!own(c - 1, r)) seg(x, z, x, z + W, 1.7);
      if (!own(c + 1, r)) seg(x + W, z, x + W, z + W, 1.7);
      if (!own(c, r - 1)) seg(x, z, x + W, z, r === 0 ? 3.2 : 1.7);
      if (r === PROWS - 1) {
        const a = x + DOOR_COLS[0] * TILE, b = x + (DOOR_COLS[1] + 1) * TILE;
        seg(x, z + W, a, z + W, 1.2);
        seg(b, z + W, x + W, z + W, 1.2);
        wall.box(0.5, 3, 0.7, a, 0, z + W, C.coral, 0.1).box(0.5, 3, 0.7, b, 0, z + W, C.coral, 0.1).box(b - a + 0.5, 0.6, 1.6, (a + b) / 2, 3, z + W, C.coral, 0.12);
      } else if (!own(c, r + 1)) seg(x, z + W, x + W, z + W, 1.2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const floor = new THREE.Mesh(geo, this.floorMat);
    floor.receiveShadow = true;
    const gm = glass.mesh(GLASS_MAT);
    gm.castShadow = false;
    g.add(floor, wall.mesh(KIT_MAT), gm);
    this.root.add(g);
  }
  sync(S) {
    this.buildShell(S);
    const live = new Set();
    for (const f of S.facilities) {
      live.add(f.id);
      let it = this.items.get(f.id);
      if (!it) {
        it = this.assets.instance(`facility.${f.type}`);
        it.pop = 0;
        this.root.add(it.root);
        this.items.set(f.id, it);
      }
      const c = centerOf(f);
      it.root.position.set(c.x, 0.03, c.z);
      it.root.rotation.y = (f.r * Math.PI) / 2;
    }
    for (const [id, it] of this.items) if (!live.has(id)) {
      it.root.removeFromParent();
      this.items.delete(id);
    }
  }
  update(sim, dt, gdt) {
    for (const f of sim.S.facilities) {
      const it = this.items.get(f.id);
      if (!it) continue;
      it.set({ work: f.sv.length > 0 && FACILITIES[f.type].stage !== 'seat', on: !!f.on, broken: !!f.broken, level: f.lv });
      if (it.pop < 1) {
        // yerleşme animasyonu
        it.pop = Math.min(1, it.pop + dt * 3.2);
        const k = it.pop - 1;
        it.root.scale.setScalar(1 + 2.2 * k * k * k + 1.2 * k * k);
      }
      if (gdt) it.update(gdt);
    }
    this.floorMat.emissiveIntensity = this.stage.night.value * 0.3;
    if (this.mode && (this.ovT = (this.ovT || 0) - dt) <= 0) {
      this.ovT = 0.4;
      this.paint(sim);
    }
  }
  setOverlay(mode) {
    this.mode = mode;
    this.overlay.visible = !!mode;
    this.ovT = 0;
    this.heat = null;
  }
  paint(sim) {
    const D = this.tex.image.data, G = sim.grid, S = sim.S;
    this.heat ||= new Float32Array(GW * INNER);
    for (let k = 0; k < GW * INNER; k++) {
      const own = S.parcels[parcelAt(k % GW, (k / GW) | 0)];
      let v = 0;
      if (this.mode === 'crowd') v = Math.min(1, G.crowd[k] / 4);
      else if (this.mode === 'dirt') v = Math.min(1, S.dirt[k] / 110);
      else v = Math.min(1, G.decor[k] / 18);
      this.heat[k] += (v - this.heat[k]) * (this.mode === 'crowd' ? 0.25 : 1);
      v = this.heat[k];
      const o = k * 4;
      const [r, g, b] = this.mode === 'comfort' ? [60, 170, 120] : this.mode === 'dirt' ? [150, 95, 40] : [235, 90, 60];
      D[o] = r;
      D[o + 1] = g;
      D[o + 2] = b;
      D[o + 3] = own ? 26 + v * 200 : 0;
    }
    this.tex.needsUpdate = true;
  }
}
