/** İnşa etkileşimi: hayalet model, geçerlilik, dokunmatik onay, parsel alma. Kararları sim.dispatch verir. */
import * as THREE from 'three';
import { FACILITIES, isGate } from '../data/facilities.js';
import { GW, INNER, PARCEL, PCOLS, TILE, toTX, toTZ, tileX, tileZ } from '../data/world.js';
import { centerOf, dims, accessTile, exitTile, gateSpan } from '../sim/grid.js';
import { buyable } from '../sim/selectors.js';
import { clamp } from '../core/math.js';

const OK = new THREE.Color('#3fae86'), BAD = new THREE.Color('#e2553d');

export class Builder {
  constructor(scene, assets, sim, bus) {
    this.assets = assets;
    this.sim = sim;
    this.bus = bus;                // arayüz olayları: tool, ghost
    this.root = new THREE.Group();
    scene.add(this.root);
    this.tool = null;
    this.mat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.72, depthWrite: false });
    const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.tiles = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), 700);
    this.tiles.count = 0;
    this.tiles.frustumCulled = false;
    this.tiles.renderOrder = 3;
    this.root.add(this.tiles);
    this.grid = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#2f5d61', transparent: true, opacity: 0.16 }));
    this.grid.visible = false;
    this.root.add(this.grid);
    this.lots = new THREE.Group();
    this.root.add(this.lots);
  }
  setSim(sim) {
    this.cancel();
    this.sim = sim;
  }
  start(type, at) {
    this.cancel();
    const c = at || { x: 0, z: 36 };
    this.tool = { kind: 'place', type, x: 0, z: 0, r: 0 };
    this.makeGhost(type);
    this.moveTo(c.x, c.z);
    // açılışta ekranın ortasındaki geçerli en yakın yeri öner
    this.suggest();
    this.bus.emit('tool', this.tool);
  }
  startMove(id) {
    const f = this.sim.grid.byId.get(id);
    if (!f) return;
    this.cancel();
    this.tool = { kind: 'move', id, type: f.type, x: f.x, z: f.z, r: f.r };
    this.makeGhost(f.type);
    this.refresh();
    this.bus.emit('tool', this.tool);
  }
  startParcels() {
    this.cancel();
    this.tool = { kind: 'parcel', p: null };
    this.drawLots();
    this.bus.emit('tool', this.tool);
  }
  cancel() {
    if (!this.tool) return;
    this.tool = null;
    this.ghost?.root.removeFromParent();
    this.ghost = null;
    this.tiles.count = 0;
    this.grid.visible = false;
    this.lots.clear();
    this.bus.emit('tool', null);
  }
  makeGhost(type) {
    this.ghost = this.assets.instance(`facility.${type}`);
    this.ghost.root.traverse((o) => o.isMesh && ((o.material = this.mat), (o.castShadow = false), (o.renderOrder = 4)));
    this.root.add(this.ghost.root);
    const S = this.sim.S, p = [];
    for (let i = 0; i < S.parcels.length; i++) {
      if (!S.parcels[i]) continue;
      const x = ((i % PCOLS) * PARCEL - GW / 2) * TILE, z = Math.floor(i / PCOLS) * PARCEL * TILE, W = PARCEL * TILE;
      for (let k = 0; k <= PARCEL; k++) p.push(x + k * TILE, 0.12, z, x + k * TILE, 0.12, z + W, x, 0.12, z + k * TILE, x + W, 0.12, z + k * TILE);
    }
    this.grid.geometry.dispose();
    this.grid.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    this.grid.visible = true;
  }
  get check() {
    const t = this.tool;
    if (!t || t.kind === 'parcel') return null;
    const p = this.sim.grid.canPlace(t.type, t.x, t.z, t.r, t.kind === 'move' ? t.id : 0);
    if (p.ok && t.kind === 'place' && this.sim.S.money < FACILITIES[t.type].cost) return { ok: false, reason: 'Yeterli para yok' };
    return p;
  }
  /** Dünya konumuna göre hayaleti taşır. */
  moveTo(wx, wz) {
    const t = this.tool;
    if (!t || t.kind === 'parcel') return;
    const s = dims(t.type, t.r);
    let x = Math.round(wx / TILE + GW / 2 - s.w / 2), z = Math.round(wz / TILE - s.d / 2);
    if (isGate(t.type)) {
      z = 0;
      t.r = 0;
      const off = FACILITIES[t.type].span / 2 - 2;
      x = Math.round((x - off) / 4) * 4 + off;
    }
    x = clamp(x, 0, GW - s.w);
    z = clamp(z, 0, INNER - s.d);
    if (x === t.x && z === t.z && this.shown) return;
    t.x = x;
    t.z = z;
    this.refresh();
  }
  suggest() {
    const t = this.tool, G = this.sim.grid;
    if (G.canPlace(t.type, t.x, t.z, t.r).ok) return;
    let best = null, bd = Infinity;
    for (let z = 0; z < INNER; z++) for (let x = 0; x < GW; x++) {
      const d = Math.hypot(x - t.x, z - t.z);
      if (d >= bd || !G.canPlace(t.type, x, z, t.r).ok) continue;
      if (isGate(t.type) && (x + 2 - FACILITIES[t.type].span / 2) % 4) continue;
      bd = d;
      best = { x, z };
    }
    if (best) Object.assign(t, best), this.refresh();
  }
  rotate() {
    const t = this.tool;
    if (!t || t.kind === 'parcel' || isGate(t.type)) return;
    const c = centerOf(t);
    t.r = (t.r + 1) % 4;
    this.shown = false;
    this.moveTo(c.x, c.z);
  }
  refresh() {
    const t = this.tool;
    this.shown = true;
    const ck = this.check;
    const c = centerOf(t);
    this.ghost.root.position.set(c.x, 0.1, c.z);
    this.ghost.root.rotation.y = (t.r * Math.PI) / 2;
    this.mat.color.copy(ck.ok ? OK : BAD).lerp(new THREE.Color('#ffffff'), 0.35);
    // ayak izi + giriş/çıkış kareleri + kapı aralığı
    const m = new THREE.Matrix4();
    let n = 0;
    const put = (x, z, w, d, col) => {
      m.makeScale(w, 1, d).setPosition(x, 0.16, z);
      this.tiles.setMatrixAt(n, m);
      this.tiles.setColorAt(n++, col);
    };
    const s = dims(t.type, t.r), F = FACILITIES[t.type];
    put(c.x, c.z, s.w * TILE - 0.2, s.d * TILE - 0.2, ck.ok ? OK : BAD);
    const Y = new THREE.Color('#f2b83c');
    if (F.stage) {
      const a = accessTile(t);
      put(tileX(a.tx), tileZ(a.tz), 1.7, 1.7, Y);
      put(tileX(a.tx), tileZ(a.tz), 2.6, 2.6, Y);
      if (F.through) {
        const e = exitTile(t);
        put(tileX(e.tx), tileZ(e.tz), 2.4, 2.4, new THREE.Color('#5cb8b2'));
      }
    }
    if (F.span) {
      const g = gateSpan(t);
      put(((g.a + g.b) / 2 - GW / 2) * TILE, -24, F.span * TILE - 1, 44, ck.ok ? OK : BAD);
    }
    this.tiles.count = n;
    this.tiles.instanceMatrix.needsUpdate = true;
    this.tiles.instanceColor.needsUpdate = true;
    this.bus.emit('ghost', { ...t, check: ck });
  }
  confirm() {
    const t = this.tool;
    if (!t) return null;
    if (t.kind === 'parcel') {
      if (t.p === null) return null;
      const r = this.sim.dispatch({ type: 'buyParcel', p: t.p });
      t.p = null;
      this.drawLots();
      this.bus.emit('tool', t);
      return r;
    }
    const r = t.kind === 'place' ? this.sim.dispatch({ type: 'build', ftype: t.type, x: t.x, z: t.z, r: t.r }) : this.sim.dispatch({ type: 'move', id: t.id, x: t.x, z: t.z, r: t.r });
    if (r.ok) {
      if (t.kind === 'move') this.cancel();
      else {
        this.suggest();
        this.refresh();
      }
    }
    return r;
  }
  drawLots() {
    this.lots.clear();
    const W = PARCEL * TILE;
    for (const p of buyable(this.sim)) {
      const on = this.tool.p === p;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W - 1, W - 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: on ? '#ef6a4b' : '#3fae86', transparent: true, opacity: on ? 0.75 : 0.42, depthWrite: false }));
      m.position.set(((p % PCOLS) * PARCEL + PARCEL / 2 - GW / 2) * TILE, 0.2, (Math.floor(p / PCOLS) + 0.5) * W);
      m.renderOrder = 3;
      this.lots.add(m);
    }
  }
  pickLot(wx, wz) {
    const c = Math.floor(toTX(wx) / PARCEL), r = Math.floor(toTZ(wz) / PARCEL), p = r * PCOLS + c;
    this.tool.p = c >= 0 && c < PCOLS && buyable(this.sim).includes(p) ? p : null;
    this.drawLots();
    this.bus.emit('tool', this.tool);
  }
  /** Parmak hayaletin üstünde mi (sürükleme başlangıcı)? */
  hitGhost(wx, wz) {
    const t = this.tool;
    if (!t || t.kind === 'parcel') return false;
    const c = centerOf(t), s = dims(t.type, t.r);
    return Math.abs(wx - c.x) < (s.w * TILE) / 2 + 3 && Math.abs(wz - c.z) < (s.d * TILE) / 2 + 3;
  }
}
