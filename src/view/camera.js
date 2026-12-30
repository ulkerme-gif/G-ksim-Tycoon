/** Yörünge kamerası: fare, klavye, trackpad ve dokunma. Parmağın altındaki zemin noktası parmakla gider. */
import * as THREE from 'three';
import { clamp, wrapPi } from '../core/math.js';

const MIN = 32, MAX = 620;
export class CameraRig {
  constructor(camera, dom) {
    this.cam = camera;
    this.dom = dom;
    this.target = new THREE.Vector3(0, 0, 30);
    this.goal = this.target.clone();
    this.dist = this.distGoal = 150;
    this.yaw = this.yawGoal = 0;
    this.pitch = this.pitchGoal = 0.86;
    this.ptr = new Map();
    this.keys = new Set();
    this.follow = null;
    this.onTap = null;             // (x, y, type)
    this.onHover = null;           // (x, y)
    this.dragFilter = null;        // (evre, x, y, type) → true ise sürükleme inşa aracına aittir
    this.ray = new THREE.Raycaster();
    this.bind();
    this.place();
  }
  bind() {
    const d = this.dom;
    d.addEventListener('contextmenu', (e) => e.preventDefault());
    d.addEventListener('wheel', (e) => {
      e.preventDefault();
      const u = e.deltaMode === 1 ? 16 : 1;
      this.zoom(Math.exp(clamp(e.deltaY * u, -300, 300) * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX, e.clientY);
    }, { passive: false });
    d.addEventListener('pointerdown', (e) => {
      d.setPointerCapture?.(e.pointerId);
      const own = this.ptr.size === 0 && e.button === 0 && !!this.dragFilter?.('down', e.clientX, e.clientY, e.pointerType);
      this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, type: e.pointerType, moved: false, own });
      this.pinch = null;
      if (this.ptr.size > 1) for (const p of this.ptr.values()) p.moved = true;
    });
    d.addEventListener('pointermove', (e) => {
      const p = this.ptr.get(e.pointerId);
      if (!p) return this.onHover?.(e.clientX, e.clientY, e.pointerType);
      const px = p.x, py = p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (!p.moved && Math.hypot(p.x - p.x0, p.y - p.y0) > (p.type === 'mouse' ? 4 : 9)) p.moved = true;
      if (!p.moved) return;
      if (this.ptr.size === 1) {
        if (p.own) return this.dragFilter('move', p.x, p.y, p.type);
        if (p.b === 2 || p.b === 1 || e.shiftKey) this.orbit((p.x - px) * -0.005, (p.y - py) * 0.004);
        else this.pan(px, py, p.x, p.y);
      } else if (this.ptr.size === 2) this.gesture();
    });
    const up = (e) => {
      const p = this.ptr.get(e.pointerId);
      if (!p) return;
      this.ptr.delete(e.pointerId);
      this.pinch = null;
      if (p.own) this.dragFilter?.('up', p.x, p.y, p.type);
      if (!p.moved && e.type === 'pointerup' && p.b === 0) this.onTap?.(p.x, p.y, p.type);
    };
    d.addEventListener('pointerup', up);
    d.addEventListener('pointercancel', up);
    window.addEventListener('keydown', (e) => !e.target.closest?.('input,textarea') && !e.ctrlKey && !e.metaKey && this.keys.add(e.code));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    // iOS Safari sayfayı büyütmesin
    for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, (e) => e.preventDefault(), { passive: false });
  }
  /** Ekran noktasının zemindeki karşılığı. */
  ground(x, y) {
    const r = this.dom.getBoundingClientRect();
    this.ray.setFromCamera({ x: ((x - r.left) / r.width) * 2 - 1, y: -((y - r.top) / r.height) * 2 + 1 }, this.cam);
    const o = this.ray.ray.origin, v = this.ray.ray.direction;
    if (v.y > -0.03) return null;
    const t = -o.y / v.y;
    return t < 2500 ? { x: o.x + v.x * t, z: o.z + v.z * t } : null;
  }
  clampGoal() {
    this.goal.x = clamp(this.goal.x, -330, 330);
    this.goal.z = clamp(this.goal.z, -260, 130);
  }
  pan(x0, y0, x1, y1) {
    const a = this.ground(x0, y0), b = this.ground(x1, y1);
    if (!a || !b) return;
    this.follow = null;
    this.goal.x += a.x - b.x;
    this.goal.z += a.z - b.z;
    this.clampGoal();
    this.target.copy(this.goal);
    this.place();
  }
  orbit(dy, dp) {
    this.yaw = this.yawGoal = wrapPi(this.yaw + dy);
    this.pitch = this.pitchGoal = clamp(this.pitch + dp, 0.3, 1.45);
    this.place();
  }
  zoom(k, x, y) {
    const old = this.distGoal;
    this.distGoal = clamp(old * k, MIN, MAX);
    const g = x === undefined || this.follow ? null : this.ground(x, y);
    if (g) {
      const f = 1 - this.distGoal / old;
      this.goal.x += (g.x - this.goal.x) * f;
      this.goal.z += (g.z - this.goal.z) * f;
      this.clampGoal();
    }
  }
  gesture() {
    const [p, q] = [...this.ptr.values()];
    const now = { d: Math.hypot(q.x - p.x, q.y - p.y), a: Math.atan2(q.y - p.y, q.x - p.x), x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const o = this.pinch;
    this.pinch = now;
    if (!o) {
      this.turn = 0;
      this.tilt = 0;
      return;
    }
    const da = wrapPi(now.a - o.a);
    this.turn += da;
    // iki parmak birlikte dikey kayarsa eğ; belirgin çevrilirse döndür
    const same = Math.abs(now.d - o.d) < 3 && Math.abs(da) < 0.02;
    if (same) this.tilt += now.y - o.y;
    if (Math.abs(this.tilt) > 22 && same) this.orbit(0, (now.y - o.y) * 0.005);
    else this.pan(o.x, o.y, now.x, now.y);
    if (Math.abs(this.turn) > 0.17) this.orbit(da, 0);
    if (Math.abs(now.d - o.d) > 0.5 && o.d > 10) {
      this.zoom(o.d / now.d, now.x, now.y);
      this.dist = this.distGoal;
      this.target.copy(this.goal);
      this.place();
    }
  }
  focus(x, z, dist) {
    this.follow = null;
    this.goal.set(x, 0, z);
    this.clampGoal();
    if (dist) this.distGoal = dist;
  }
  place() {
    const c = Math.cos(this.pitch) * this.dist;
    this.cam.position.set(this.target.x + Math.sin(this.yaw) * c, Math.sin(this.pitch) * this.dist, this.target.z + Math.cos(this.yaw) * c);
    this.cam.lookAt(this.target);
    this.cam.updateMatrixWorld();
  }
  update(dt) {
    const K = this.keys, s = dt * this.dist * 0.9;
    let mx = 0, mz = 0;
    if (K.has('KeyW') || K.has('ArrowUp')) mz -= 1;
    if (K.has('KeyS') || K.has('ArrowDown')) mz += 1;
    if (K.has('KeyA') || K.has('ArrowLeft')) mx -= 1;
    if (K.has('KeyD') || K.has('ArrowRight')) mx += 1;
    if (mx || mz) {
      this.follow = null;
      this.goal.x += (mx * Math.cos(this.yaw) + mz * Math.sin(this.yaw)) * s;
      this.goal.z += (-mx * Math.sin(this.yaw) + mz * Math.cos(this.yaw)) * s;
      this.clampGoal();
    }
    if (K.has('KeyQ')) this.yaw = this.yawGoal = this.yaw - dt * 1.4;
    if (K.has('KeyE')) this.yaw = this.yawGoal = this.yaw + dt * 1.4;
    const f = this.follow?.();
    if (f) this.goal.set(f.x, 0, f.z);
    else if (this.follow) this.follow = null;
    const k = 1 - Math.exp(-dt * 11);
    const before = this.cam.position.clone();
    this.target.lerp(this.goal, k);
    this.dist += (this.distGoal - this.dist) * k;
    this.yaw += wrapPi(this.yawGoal - this.yaw) * k;
    this.pitch += (this.pitchGoal - this.pitch) * k;
    this.place();
    return before.distanceToSquared(this.cam.position) > 0.0004;
  }
}
