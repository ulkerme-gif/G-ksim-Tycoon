/** Uygulama kabuğu: simülasyon, görünüm ve arayüzü birbirine bağlar. */
import * as THREE from 'three';
import { Bus } from './core/bus.js';
import { Sim } from './sim/sim.js';
import { createState } from './sim/state.js';
import { STARTER } from './data/presets.js';
import * as world from './data/world.js';
import { FACILITIES } from './data/facilities.js';
import { centerOf } from './sim/grid.js';
import { SaveStore, normalize, serialize } from './save/store.js';
import { AssetRegistry } from './view/assets.js';
import { Kit, KIT_MAT } from './view/kit.js';
import { C } from './view/palette.js';
import { Stage, QUALITY } from './view/stage.js';
import { CameraRig } from './view/camera.js';
import { TerminalView } from './view/terminal.js';
import { CrowdView } from './view/crowd.js';
import { AirfieldView } from './view/airfield.js';
import { Builder } from './view/builder.js';
import { createEnvironment } from './skin/environment.js';
import { createEffects } from './skin/effects.js';
import { createAudio } from './skin/audio.js';
import { UI } from './ui/ui.js';

const PREF = 'ufuk.pref';
function storage() {
  try {
    localStorage.setItem('ufuk.t', '1');
    localStorage.removeItem('ufuk.t');
    return localStorage;
  } catch {
    return null;
  }
}

class App {
  async boot() {
    this.db = storage();
    let pref = {};
    try {
      pref = JSON.parse(this.db?.getItem(PREF) || '{}');
    } catch { /* bozuk tercih */ }
    this.quality = QUALITY[pref.quality] ? pref.quality : navigator.maxTouchPoints > 0 ? 'mid' : 'high';
    this.muted = !!pref.muted;
    this.store = new SaveStore(this.db);
    this.bus = new Bus();
    const canvas = document.getElementById('view');
    this.stage = new Stage(canvas, this.quality);
    const q = new URLSearchParams(location.search);
    this.assets = await new AssetRegistry().load((p) => (document.getElementById('boot-t').textContent = `Modeller yükleniyor %${Math.round(p * 100)}`), q.has('placeholder'));
    this.thumbs = this.makeThumbs();
    this.stage.resize();

    const auto = this.store.load('auto');
    this.sim = new Sim(auto.ok ? auto.state : createState({ seed: (Math.random() * 2 ** 31) | 0 }), this.bus);
    this.rig = new CameraRig(this.stage.camera, canvas);
    const { scene } = this.stage;
    this.terminal = new TerminalView(scene, this.assets, this.stage);
    this.airfield = new AirfieldView(scene, this.assets, this.stage);
    this.crowd = new CrowdView(scene, this.assets);
    this.builder = new Builder(scene, this.assets, this.sim, this.bus);
    this.env = createEnvironment({ THREE, scene, Kit, KIT_MAT, colors: C, stage: this.stage, world });
    this.fx = createEffects({ THREE, scene, bus: this.bus, stage: this.stage, project: (x, y, z) => this.project(x, y, z) });
    this.audio = createAudio({ bus: this.bus, sounds: this.assets.audio, base: this.assets.base });
    this.audio.setMuted(this.muted);
    this.speed = 1;
    this.lastSpeed = 1;
    this.held = false;
    this.ui = new UI(this);
    this.sync();
    for (const e of ['layout', 'site', 'upgraded', 'sold']) this.bus.on(e, () => this.sync());
    this.bus.on('newDay', () => this.save('auto'));
    this.bindInput();
    window.addEventListener('resize', () => this.stage.resize());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save('auto');
      this.last = performance.now();
    });
    window.addEventListener('pagehide', () => this.save('auto'));
    document.getElementById('boot').remove();
    this.playing = auto.ok;
    this.ui.start(auto.ok);
    this.last = performance.now();
    this.acc = this.uiT = this.saveT = this.lastDraw = 0;
    this.stage.renderer.setAnimationLoop((t) => this.frame(t));
  }
  sync() {
    this.terminal.sync(this.sim.S);
    this.airfield.sync(this.sim.S);
  }
  bindInput() {
    const { rig, builder } = this;
    rig.dragFilter = (ph, x, y) => {
      const g = rig.ground(x, y);
      if (!g || !builder.tool || builder.tool.kind === 'parcel') return false;
      if (ph === 'down') return (this.dragging = builder.hitGhost(g.x, g.z));
      if (ph === 'move') builder.moveTo(g.x, g.z);
      else this.dragging = false;
      return true;
    };
    rig.onHover = (x, y, type) => {
      if (type !== 'mouse' || !builder.tool || builder.tool.kind === 'parcel') return;
      const g = rig.ground(x, y);
      if (g) builder.moveTo(g.x, g.z);
    };
    rig.onTap = (x, y, type) => {
      const g = rig.ground(x, y);
      if (builder.tool) {
        if (!g) return;
        if (builder.tool.kind === 'parcel') return builder.pickLot(g.x, g.z);
        builder.moveTo(g.x, g.z);
        // farede tek tık kurar; dokunmada onay düğmesi beklenir
        if (type === 'mouse') builder.confirm();
        return;
      }
      this.ui.select(this.pick(x, y, g));
    };
  }
  /** Dokunulan yerdeki yolcu, uçak ya da tesis. */
  pick(x, y, g) {
    const S = this.sim.S;
    if (this.rig.dist < 130) {
      let best = null, bd = 17;
      for (const a of S.agents) {
        const p = this.project(a.x, 1.4, a.z);
        const d = p ? Math.hypot(p.x - x, p.y - y) : 99;
        if (d < bd) bd = d, best = a;
      }
      if (best) return { kind: 'passenger', id: best.id };
    }
    if (g && g.z < 0) {
      let best = null, bd = 34;
      for (const f of S.flights) if (f.ac) {
        const d = Math.hypot(f.ac.x - g.x, f.ac.z - g.z);
        if (d < bd) bd = d, best = f;
      }
      if (best) return { kind: 'flight', id: best.id };
    }
    if (g) {
      const tx = world.toTX(g.x), tz = world.toTZ(g.z);
      const id = world.inside(tx, tz) ? this.sim.grid.occ[world.idx(tx, tz)] : 0;
      if (id) return { kind: 'facility', id };
    }
    return null;
  }
  project(x, y, z) {
    const v = new THREE.Vector3(x, y, z).project(this.stage.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null;
    return { x: ((v.x + 1) / 2) * window.innerWidth, y: ((1 - v.y) / 2) * window.innerHeight };
  }

  // ---------------------------------------------------------------- arayüzün kullandığı işlemler
  setSpeed(s) {
    if (s) this.lastSpeed = s;
    this.speed = s;
  }
  hold(v) {
    this.held = v;
  }
  build(type) {
    this.ui.select(null);
    const z = FACILITIES[type].cat === 'gate' ? 3 : this.rig.goal.z;
    this.builder.start(type, { x: this.rig.goal.x, z });
  }
  follow(id) {
    this.rig.follow = () => this.sim.rt.flights.get(id)?.ac;
    this.rig.distGoal = Math.min(this.rig.distGoal, 170);
  }
  show(id) {
    const f = this.sim.grid.byId.get(id);
    if (!f) return;
    const c = centerOf(f);
    this.rig.focus(c.x, c.z, Math.min(this.rig.distGoal, 95));
    this.ui.select({ kind: 'facility', id });
  }
  setQuality(k) {
    this.quality = k;
    this.stage.setQuality(k);
    this.pref();
  }
  setMuted(v) {
    this.muted = v;
    this.audio.setMuted(v);
    this.pref();
  }
  pref() {
    try {
      this.db?.setItem(PREF, JSON.stringify({ quality: this.quality, muted: this.muted }));
    } catch { /* depolama dolu */ }
  }
  save(slot) {
    if (!this.playing || (slot === 'auto' && this.sim.S.over)) return { ok: false, reason: 'Kaydedilecek oyun yok' };
    return this.store.save(slot, this.sim.S);
  }
  load(slot) {
    const r = this.store.load(slot);
    if (r.ok) this.setState(r.state);
    return r;
  }
  setState(S) {
    this.sim = new Sim(S, this.bus);
    this.builder.setSim(this.sim);
    this.ui.select(null);
    this.playing = true;
    this.sync();
  }
  newGame(ready) {
    this.setState(createState({ seed: (Math.random() * 2 ** 31) | 0 }));
    if (ready) for (const c of STARTER) this.sim.dispatch({ type: 'build', ...c });
    this.setSpeed(1);
    this.rig.focus(0, 22, 151);
    this.rig.yawGoal = -0.32;
  }
  exportFile() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([serialize(this.sim.S)], { type: 'application/json' }));
    a.download = `ufuk-${this.sim.day()}-gun.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  importFile() {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = '.json,application/json';
    i.onchange = async () => {
      try {
        this.setState(normalize(await i.files[0].text()));
        this.ui.toast('Kayıt açıldı', 'good');
      } catch (e) {
        this.ui.toast(e instanceof SyntaxError ? 'Dosya okunamadı' : e.message, 'bad');
      }
    };
    i.click();
  }

  // ---------------------------------------------------------------- döngü
  frame(t) {
    if (t - this.lastDraw < 1000 / this.targetFps() - 3) return;
    this.lastDraw = t;
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    const run = this.speed && !this.held && this.playing && !this.sim.S.over;
    // gece, terminal boşken zaman kendiliğinden hızlanır
    const hour=this.sim.S.time%1440;
    const nightFast=(hour>=1410||hour<300)&&this.sim.quiet()&&this.sim.S.contracts.length;
    const sp = run ? this.speed * (nightFast ? 5 : 1) : 0;
    this.acc += dt * sp;
    let n = 0;
    while (this.acc >= world.DT && n++ < 60) {
      this.sim.tick();
      this.acc -= world.DT;
    }
    if (n >= 60) this.acc = 0;
    const gdt = dt * Math.min(sp, 6);
    this.crowd.speed = this.airfield.speed = sp || 1;
    const moving = this.rig.update(dt);
    const S = this.sim.S;
    this.terminal.update(this.sim, dt, gdt);
    this.crowd.update(this.sim, dt);
    this.airfield.update(this.sim, dt, gdt);
    const info = { time: S.time, night: this.stage.night.value, weather: S.weather.k, speed: sp, target: this.rig.target };
    this.env.update(gdt, info);
    this.fx.update(dt, info);
    this.stage.light(S.time, S.weather.k, this.rig.target, this.rig.dist);
    this.stage.render(t, moving);
    this.uiT -= dt;
    if (this.uiT <= 0) {
      this.uiT = 0.25;
      this.ui.refresh();
    }
    this.saveT += dt;
    if (this.saveT > 45) {
      this.saveT = 0;
      this.save('auto');
    }
  }
  targetFps() {
    return this.stage.quality.fps;
  }
  /** İnşa kartları için modellerden küçük resim üretir; yeni model gelince kendiliğinden güncellenir. */
  makeThumbs() {
    const { renderer } = this.stage, W = 256, H = 156, out = {};
    const sc = new THREE.Scene();
    sc.background = new THREE.Color('#dcebe8');
    sc.add(new THREE.HemisphereLight('#ffffff', '#cbb994', 1.7));
    const l = new THREE.DirectionalLight('#fff3df', 2.4);
    l.position.set(3, 6, 5);
    sc.add(l);
    const cam = new THREE.PerspectiveCamera(26, W / H, 0.5, 200), c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d'), pr = renderer.getPixelRatio();
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    for (const type of Object.keys(FACILITIES)) {
      const it = this.assets.instance(`facility.${type}`);
      const box = new THREE.Box3().setFromObject(it.root), m = box.getCenter(new THREE.Vector3()), r = box.getBoundingSphere(new THREE.Sphere()).radius;
      cam.position.set(m.x + r * 1.6, m.y + r * 2.2, m.z + r * 3.1);
      cam.lookAt(m);
      sc.add(it.root);
      renderer.render(sc, cam);
      g.drawImage(renderer.domElement, 0, 0);
      out[type] = c.toDataURL('image/jpeg', 0.82);
      it.root.removeFromParent();
    }
    renderer.setPixelRatio(pr);
    return out;
  }
}
const app = new App();
window.ufuk = app;            // hata ayıklama ve otomatik testler için
app.boot().catch((e) => {
  console.error(e);
  const b = document.getElementById('boot-t');
  if (b) b.textContent = 'Oyun başlatılamadı: ' + e.message;
});
