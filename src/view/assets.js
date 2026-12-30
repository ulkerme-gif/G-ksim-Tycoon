/**
 * Varlık kayıt defteri. Her yuva için sıra: manifest'teki model → yoksa/bozuksa yer tutucu.
 * Oyun hiçbir zaman eksik model yüzünden durmaz.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { PLACEHOLDERS } from './placeholders.js';
import { SLOTS } from './slots.js';
import { Kit, KIT_MAT } from './kit.js';
import { C } from './palette.js';

/** Sahnedeki tek bir model kopyası; ad kurallarına göre canlanır. */
export class Instance {
  constructor(slot, root, clips, updater) {
    this.slot = slot;
    this.root = root;
    this.updater = updater;
    this.state = { work: false, on: true, broken: false, level: 1, gear: 1, spin: 0 };
    this.t = Math.random() * 10;
    this.spin = [];
    this.blink = [];
    this.orbit = [];
    this.byLevel = [];
    this.gear = [];
    this.brokenN = [];
    this.lamps = [];
    this.livery = { livery: [], livery2: [] };
    root.traverse((o) => {
      const n = o.name || '';
      const s = /^spin_([xyz])_/.exec(n);
      if (s) this.spin.push([o, s[1]]);
      else if (n.startsWith('blink_')) this.blink.push(o);
      else if (n.startsWith('orbit_')) this.orbit.push(o);
      else if (n.startsWith('gear_')) this.gear.push(o);
      else if (n.startsWith('broken_')) this.brokenN.push(o);
      else if (n.startsWith('work_')) this.lamps.push(o);
      const l = /^lv([23])_/.exec(n);
      if (l) this.byLevel.push([o, +l[1]]);
      if (o.isMesh && o.material && this.livery[o.material.name]) this.livery[o.material.name].push(o);
    });
    if (clips?.length) {
      this.mixer = new THREE.AnimationMixer(root);
      this.clips = Object.fromEntries(clips.map((c) => [c.name.toLowerCase(), this.mixer.clipAction(c)]));
    }
    for (const o of this.orbit) if (o.userData.orbit) orbit(o, this.t);
    this.apply();
  }
  setLivery(c1, c2) {
    for (const [k, c] of [['livery', c1], ['livery2', c2]]) for (const m of this.livery[k]) {
      m.material = m.material.clone();
      m.material.color.set(c);
    }
    return this;
  }
  set(patch) {
    let ch = false;
    for (const k in patch) if (this.state[k] !== patch[k]) this.state[k] = patch[k], (ch = true);
    if (ch) this.apply();
  }
  apply() {
    const s = this.state;
    for (const [o, l] of this.byLevel) o.visible = s.level >= l;
    for (const o of this.gear) o.visible = !!s.gear;
    for (const o of this.brokenN) o.visible = !!s.broken;
    for (const o of this.lamps) o.visible = !!s.work && !s.broken;
    if (this.mixer) {
      const want = (s.broken && this.clips.broken) || (s.work && this.clips.work) || this.clips.idle || null;
      if (want !== this.cur) {
        this.cur?.fadeOut(0.25);
        want?.reset().fadeIn(0.25).play();
        this.cur = want;
      }
    }
  }
  update(dt) {
    this.t += dt;
    const s = this.state;
    if (s.spin) for (const [o, a] of this.spin) o.rotation[a] += dt * s.spin;
    for (const o of this.blink) o.visible = (this.t * 0.8) % 1 < 0.14;
    if (s.work) for (const o of this.orbit) orbit(o, this.t);
    this.mixer?.update(dt);
    this.updater?.(dt, s);
  }
}
/** Çocukları yarış pisti biçimli bant üzerinde dolaştırır (a: düz yarı uzunluk, r: yarıçap). */
function orbit(o, t) {
  const { a, r } = o.userData.orbit || { a: 4.9, r: 1.95 };
  const per = 4 * a + 2 * Math.PI * r, arc = Math.PI * r;
  for (const c of o.children) {
    let d = (((c.userData.u ?? 0) * per + t * 1.1) % per + per) % per;
    const p = c.position;
    if (d < 2 * a) p.x = -a + d, p.z = r, (c.rotation.y = 0);
    else if ((d -= 2 * a) < arc) p.x = a + Math.sin(d / r) * r, p.z = Math.cos(d / r) * r, (c.rotation.y = d / r);
    else if ((d -= arc) < 2 * a) p.x = a - d, p.z = -r, (c.rotation.y = Math.PI);
    else (d -= 2 * a), (p.x = -a - Math.sin(d / r) * r), (p.z = -Math.cos(d / r) * r), (c.rotation.y = Math.PI + d / r);
  }
}

export class AssetRegistry {
  constructor(base = 'assets/') {
    this.base = base;
    this.proto = new Map();
    this.report = [];          // { slot, ok, why }
    this.audio = {};
  }
  /** Manifest'i ve içindeki modelleri yükler. */
  async load(onProgress = () => {}, usePlaceholders = false) {
    let man = { slots: {}, audio: {} };
    if (!usePlaceholders) {
      try {
        const r = await fetch(this.base + 'manifest.json', { cache: 'no-cache' });
        if (r.ok) man = await r.json();
      } catch {
        // tek dosyalık sürümde ya da file:// altında manifest olmayabilir
      }
    }
    this.audio = man.audio || {};
    const list = Object.entries(man.slots || {});
    let n = 0;
    await Promise.all(list.map(async ([slot, e]) => {
      try {
        if (!SLOTS[slot]) throw new Error('bilinmeyen yuva');
        this.proto.set(slot, await this.fetchModel(e));
        this.report.push({ slot, ok: true });
      } catch (err) {
        console.warn(`[varlık] ${slot}: ${err.message}; yer tutucu kullanılıyor`);
        this.report.push({ slot, ok: false, why: err.message });
      }
      onProgress(++n / list.length);
    }));
    return this;
  }
  async fetchModel(e) {
    const url = this.base + e.url;
    let object, clips = [], updater = null;
    if (e.type === 'module') {
      const m = await import(new URL(url, document.baseURI).href);
      const r = await m.default({ THREE, Kit, KIT_MAT, colors: C });
      object = r.isObject3D ? r : r.object;
      clips = r.clips || [];
      updater = r.createUpdater || null;       // (root) => (dt, state) => void
    } else {
      this.gltf ||= new GLTFLoader();
      const g = await this.gltf.loadAsync(url);
      object = g.scene;
      clips = g.animations || [];
    }
    if (!object?.isObject3D) throw new Error('model Object3D döndürmedi');
    const wrap = new THREE.Group();
    object.scale.multiplyScalar(e.scale ?? 1);
    object.rotation.y += ((e.yaw ?? 0) * Math.PI) / 180;
    if (e.offset) object.position.add(new THREE.Vector3(...e.offset));
    wrap.add(object);
    wrap.traverse((o) => {
      if (o.isMesh) o.castShadow = o.castShadow || e.type !== 'module', (o.receiveShadow = true);
    });
    return { object: wrap, clips, updater };
  }
  get(slot) {
    let p = this.proto.get(slot);
    if (!p) {
      if (!PLACEHOLDERS[slot]) throw new Error(`Yuva yok: ${slot}`);
      p = { object: PLACEHOLDERS[slot](), clips: [], updater: null, placeholder: true };
      this.proto.set(slot, p);
    }
    return p;
  }
  /** Yeni sahne kopyası; geometri ve malzemeler paylaşılır. */
  instance(slot) {
    const p = this.get(slot);
    const root = skClone(p.object);
    root.traverse((o) => {
      if (o.userData.orbit === undefined && o.name.startsWith('orbit_')) o.userData.orbit = { a: 4.9, r: 1.95 };
    });
    const i = new Instance(slot, root, p.clips, p.updater ? p.updater(root) : null);
    i.update(0.001);
    return i;
  }
  /** Çok kopyalı çizim (yolcular) için: [{ geometry, material, tint }] */
  parts(slot) {
    const p = this.get(slot);
    p.object.updateMatrixWorld(true);
    const out = [];
    p.object.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      out.push({ geometry: g, material: o.material, tint: /^(tint|skin)_/.exec(o.name)?.[1] || null });
    });
    return out;
  }
}
