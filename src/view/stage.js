/** Sahne, ışık, gün döngüsü ve grafik kalitesi. */
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

export const QUALITY = {
  low: { name: 'Pil dostu', dpr: 1, shadow: 0, fps: 30 },
  mid: { name: 'Dengeli', dpr: 1.5, shadow: 2048, fps: 60 },
  high: { name: 'Yüksek', dpr: 2, shadow: 4096, fps: 60 },
};
const KEYS = [
  // saat, gök, ufuk, güneş rengi, güneş şiddeti, ortam
  [0, '#1b2a44', '#33466a', '#8fa9e0', 0.55, 1.05],
  [5, '#2a3b5c', '#5d6688', '#a9b6e0', 0.55, 1.1],
  [6.4, '#8fb0c9', '#f3c9a4', '#ffc58c', 1.7, 1.35],
  [9, '#a9d3e2', '#dcebe6', '#fff0d8', 2.6, 1.55],
  [15, '#a5d0e0', '#e0ece4', '#fff3df', 2.7, 1.55],
  [18.6, '#9fb4c9', '#f5c08f', '#ffb06e', 1.9, 1.35],
  [20.2, '#4a5a86', '#b98a94', '#e59a86', 0.8, 1.15],
  [22, '#1f2f4c', '#3b4c70', '#8fa9e0', 0.55, 1.05],
  [24, '#1b2a44', '#33466a', '#8fa9e0', 0.55, 1.05],
];
const a = new THREE.Color(), b = new THREE.Color();
const mix = (out, x, y, t) => out.copy(a.set(x)).lerp(b.set(y), t);

export class Stage {
  constructor(canvas, quality) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog(0xffffff, 500, 1900);
    this.camera = new THREE.PerspectiveCamera(34, 1, 4, 3200);
    this.hemi = new THREE.HemisphereLight('#ffffff', '#cfc4ab', 1);
    this.sun = new THREE.DirectionalLight('#ffffff', 2);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.35;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    /** 0 gündüz … 1 gece; malzemeler ve ChatGPT efektleri okuyabilir. */
    this.night = { value: 0 };
    this.setQuality(quality);
    this.shadowT = 0;
  }
  setQuality(k) {
    const q = QUALITY[k] || QUALITY.mid;
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.dpr));
    this.renderer.shadowMap.enabled = q.shadow > 0;
    this.sun.castShadow = q.shadow > 0;
    if (q.shadow && this.sun.shadow.mapSize.x !== q.shadow) {
      this.sun.shadow.mapSize.setScalar(q.shadow);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.traverse((o) => o.material && [].concat(o.material).forEach((m) => (m.needsUpdate = true)));
    this.resize();
  }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  light(time, weather, target, dist) {
    const h = (time % 1440) / 60;
    let i = 0;
    while (KEYS[i + 1][0] < h) i++;
    const p = KEYS[i], q = KEYS[i + 1], t = (h - p[0]) / (q[0] - p[0]);
    mix(this.scene.background, p[2], q[2], t);
    this.scene.fog.color.copy(this.scene.background);
    mix(this.hemi.color, p[1], q[1], t).lerp(b.set('#ffffff'), 0.6);
    mix(this.sun.color, p[3], q[3], t);
    const dull = weather === 'storm' ? 0.35 : weather === 'fog' ? 0.6 : 1;
    this.sun.intensity = lerp(p[4], q[4], t) * dull * 1.35;
    this.hemi.intensity = lerp(p[5], q[5], t) * 1.5 * (weather === 'storm' ? 0.8 : 1);
    const fogT = weather === 'fog' ? 0.32 : weather === 'storm' ? 0.55 : 1;
    this.fogK = lerp(this.fogK ?? 1, fogT, 0.03);
    this.scene.fog.near = 420 * this.fogK + dist * (weather === 'fog' ? 0.2 : 0.6);
    this.scene.fog.far = (weather === 'fog' ? 900 : 1900) * this.fogK + dist;
    if (weather === 'storm') this.scene.background.lerp(b.set('#5d6b74'), 0.6);
    this.night.value = clamp(1 - Math.min(h - 5.6, 20.4 - h) / 1.4, 0, 1);
    const az = lerp(-1.1, 1.1, clamp((h - 6) / 13, 0, 1));
    const el = 0.75 + 0.35 * Math.sin(clamp((h - 6) / 13, 0, 1) * Math.PI);
    const S = clamp(dist * 0.95, 60, 420);
    this.sun.position.set(target.x + Math.sin(az) * 380, el * 420, target.z + 210);
    this.sun.target.position.copy(target);
    const c = this.sun.shadow.camera;
    if (Math.abs(c.right - S) > S * 0.08) {
      c.left = c.bottom = -S;
      c.right = c.top = S;
      c.near = 20;
      c.far = 1100;
      c.updateProjectionMatrix();
    }
  }
  /** @param {number} t @param {boolean} [moving] */
  render(t, moving) {
    if (this.quality.shadow && (moving || t - this.shadowT > 60)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowT = t;
    }
    this.renderer.render(this.scene, this.camera);
  }
}
