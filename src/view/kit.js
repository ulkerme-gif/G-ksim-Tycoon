/** Kodla model kurma takımı: pahlı kutu, silindir, döndürülmüş gövde → tek geometri, köşe renkleri. */
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Color();
const ONE = new THREE.Vector3(1, 1, 1);

/** Pahlı kutunun üçgenleri (düz gölgeleme, 44 üçgen). */
function chamferTris(w, h, d, c) {
  const E = [w / 2, h / 2, d / 2];
  c = Math.min(c, E[0] * 0.98, E[1] * 0.98, E[2] * 0.98);
  const P = (s, a) => s.map((v, i) => v * (i === a ? E[i] : E[i] - c));
  const T = [];
  const tri = (a, b, q) => {
    const n = [(b[1] - a[1]) * (q[2] - a[2]) - (b[2] - a[2]) * (q[1] - a[1]), (b[2] - a[2]) * (q[0] - a[0]) - (b[0] - a[0]) * (q[2] - a[2]), (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0])];
    const o = n[0] * (a[0] + b[0] + q[0]) + n[1] * (a[1] + b[1] + q[1]) + n[2] * (a[2] + b[2] + q[2]);
    T.push(...(o >= 0 ? [a, b, q] : [a, q, b]));
  };
  const quad = (a, b, q, r) => (tri(a, b, q), tri(a, q, r));
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3, v = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const k = (x, y) => { const g = [0, 0, 0]; g[a] = s; g[u] = x; g[v] = y; return P(g, a); };
      quad(k(-1, -1), k(1, -1), k(1, 1), k(-1, 1));
      for (const t of [-1, 1]) {
        const e = (x, ax) => { const g = [0, 0, 0]; g[a] = s; g[u] = t; g[v] = x; return P(g, ax); };
        quad(e(-1, a), e(1, a), e(1, u), e(-1, u));
      }
    }
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(P([x, y, z], 0), P([x, y, z], 1), P([x, y, z], 2));
  return T;
}

export class Kit {
  constructor() {
    this.pos = [];
    this.nor = [];
    this.col = [];
    this.mat = new THREE.Matrix4();
  }
  /** Sonraki parçalar için yerel dönüşüm. */
  at(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    this.mat.compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), ONE);
    return this;
  }
  _tri(pts, color, normals) {
    _c.set(color);
    const nm = new THREE.Matrix3().getNormalMatrix(this.mat);
    for (let i = 0; i < pts.length; i += 3) {
      const [a, b, c] = [pts[i], pts[i + 1], pts[i + 2]];
      if (!normals) _n.set((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).applyMatrix3(nm).normalize();
      for (let k = 0; k < 3; k++) {
        const p = pts[i + k];
        _v.set(p[0], p[1], p[2]).applyMatrix4(this.mat);
        this.pos.push(_v.x, _v.y, _v.z);
        if (normals) _n.set(...normals[i + k]).applyMatrix3(nm).normalize();
        this.nor.push(_n.x, _n.y, _n.z);
        this.col.push(_c.r, _c.g, _c.b);
      }
    }
    return this;
  }
  /** Tabanı y'de duran pahlı kutu. */
  box(w, h, d, x, y, z, color, bevel = 0.06) {
    const T = chamferTris(w, h, d, bevel);
    return this._tri(T.map((p) => [p[0] + x, p[1] + y + h / 2, p[2] + z]), color);
  }
  /** Tabanı y'de duran silindir/koni. */
  cyl(r0, r1, h, x, y, z, color, seg = 12) {
    const T = [], N = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2, b = ((i + 1) / seg) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      const A = [x + ca * r0, y, z + sa * r0], B = [x + cb * r0, y, z + sb * r0], C = [x + cb * r1, y + h, z + sb * r1], D = [x + ca * r1, y + h, z + sa * r1];
      const k = (r0 - r1) / h, na = [ca, k, sa], nb = [cb, k, sb];
      T.push(A, C, B, A, D, C);
      N.push(na, nb, nb, na, na, nb);
      T.push([x, y + h, z], C, D, [x, y, z], A, B);
      N.push([0, 1, 0], [0, 1, 0], [0, 1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]);
    }
    return this._tri(T, color, N);
  }
  ball(r, x, y, z, color, sy = 1, seg = 10) {
    const T = [], N = [], R = Math.max(4, seg >> 1);
    const P = (i, j) => {
      const t = (i / R) * Math.PI, f = (j / seg) * Math.PI * 2;
      return [Math.sin(t) * Math.cos(f), Math.cos(t), Math.sin(t) * Math.sin(f)];
    };
    for (let i = 0; i < R; i++) for (let j = 0; j < seg; j++) {
      const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)];
      for (const k of i === 0 ? [[0, 2, 3]] : i === R - 1 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]) for (const v of k) {
        T.push([x + q[v][0] * r, y + q[v][1] * r * sy, z + q[v][2] * r]);
        N.push(q[v]);
      }
    }
    return this._tri(T, color, N);
  }
  /** z boyunca kesitlerden gövde: [[z, yarıçap, yMerkez, xÖlçek?]]; colorFn(açı, u) ile bölgesel renk. */
  loft(sections, seg, colorFn) {
    const ring = (s) => Array.from({ length: seg }, (_, j) => {
      const a = (j / seg) * Math.PI * 2;
      return { p: [Math.sin(a) * s[1] * (s[3] || 1), s[2] + Math.cos(a) * s[1], s[0]], n: [Math.sin(a), Math.cos(a), 0] };
    });
    const rs = sections.map(ring);
    for (let i = 0; i < rs.length - 1; i++) {
      const slope = (sections[i][1] - sections[i + 1][1]) / Math.max(0.01, sections[i + 1][0] - sections[i][0]);
      for (let j = 0; j < seg; j++) {
        const k = (j + 1) % seg;
        const q = [rs[i][j], rs[i + 1][j], rs[i + 1][k], rs[i][k]];
        const nn = (v) => [v.n[0], v.n[1], slope];
        this._tri([q[0].p, q[1].p, q[2].p, q[0].p, q[2].p, q[3].p], colorFn((j + 0.5) / seg, i), [nn(q[0]), nn(q[1]), nn(q[2]), nn(q[0]), nn(q[2]), nn(q[3])]);
      }
    }
    return this;
  }
  /** Kanat/kuyruk gibi yassı parça: kök ve uç profili [x,y,z] ön, arka + kalınlık. */
  slab(a0, a1, b0, b1, t0, t1, color, axis = 1) {
    const o = (p, t) => p.map((v, i) => (i === axis ? v + t : v));
    const A = [o(a0, t0 / 2), o(a1, t0 / 2), o(b1, t1 / 2), o(b0, t1 / 2)], B = [o(a0, -t0 / 2), o(a1, -t0 / 2), o(b1, -t1 / 2), o(b0, -t1 / 2)];
    const c = [0, 1, 2].map((i) => [...A, ...B].reduce((s, p) => s + p[i], 0) / 8);
    const T = [];
    const quad = (p, q, r, s) => {
      for (const [x, y, z] of [[p, q, r], [p, r, s]]) {
        const n = [(y[1] - x[1]) * (z[2] - x[2]) - (y[2] - x[2]) * (z[1] - x[1]), (y[2] - x[2]) * (z[0] - x[0]) - (y[0] - x[0]) * (z[2] - x[2]), (y[0] - x[0]) * (z[1] - x[1]) - (y[1] - x[1]) * (z[0] - x[0])];
        const out = n[0] * (x[0] - c[0]) + n[1] * (x[1] - c[1]) + n[2] * (x[2] - c[2]) >= 0;
        T.push(...(out ? [x, y, z] : [x, z, y]));
      }
    };
    quad(...A);
    quad(...B);
    for (let i = 0; i < 4; i++) quad(A[i], A[(i + 1) % 4], B[(i + 1) % 4], B[i]);
    return this._tri(T, color);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
  mesh(material = KIT_MAT, name = '') {
    const m = new THREE.Mesh(this.geometry(), material);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
/** Tüm yer tutucuların ortak malzemesi (tek program, az durum değişimi). */
export const KIT_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const GLASS_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false });
