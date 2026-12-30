/**
 * Yerleşim ızgarası ve yol bulma. Kaydedilmez; S.facilities ve S.parcels değişince yeniden kurulur.
 */
import { GW, GD, INNER, PARCEL, PCOLS, PROWS, TILE, DOOR_COLS, idx, inside, parcelAt, tileX, tileZ, toTX, toTZ } from '../data/world.js';
import { FACILITIES, isGate } from '../data/facilities.js';
import { Heap } from '../core/heap.js';

const N = GW * GD;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Döndürülmüş ayak izi. */
export function dims(type, r) {
  const F = FACILITIES[type];
  return r % 2 ? { w: F.d, d: F.w } : { w: F.w, d: F.d };
}
/** Tesisin dünya merkezi. */
export function centerOf(f) {
  const s = dims(f.type, f.r);
  return { x: (f.x + s.w / 2 - GW / 2) * TILE, z: (f.z + s.d / 2) * TILE };
}
/** Tesis yerel koordinatı (m, rot 0'da ön = +z) → dünya. */
export function toWorld(f, lx, lz) {
  const c = centerOf(f);
  const cs = [1, 0, -1, 0][f.r], sn = [0, 1, 0, -1][f.r];
  return { x: c.x + lx * cs + lz * sn, z: c.z - lx * sn + lz * cs };
}
function sideTile(f, sign) {
  const F = FACILITIES[f.type];
  const ox = F.w % 2 ? 0 : -0.5;
  const p = toWorld(f, ox * TILE, sign * (F.d / 2 + 0.5) * TILE);
  return { tx: toTX(p.x), tz: toTZ(p.z) };
}
export const accessTile = (f) => sideTile(f, 1);
export const exitTile = (f) => sideTile(f, -1);
/** Kapının apron üzerindeki aralığı (kare). */
export function gateSpan(f) {
  const F = FACILITIES[f.type];
  const c = f.x + F.w / 2;
  return { a: c - F.span / 2, b: c + F.span / 2 };
}

export class Grid {
  constructor(S) {
    this.S = S;
    this.occ = new Int32Array(N);
    this.walk = new Uint8Array(N);
    this.decor = new Float32Array(N);
    this.crowd = new Uint8Array(N);
    this.version = 0;
    this.rebuild();
  }

  owned(tx, tz) {
    const p = parcelAt(tx, tz);
    return p >= 0 && tx >= 0 && tz >= 0 && tx < GW && this.S.parcels[p] === 1;
  }
  isDoorCol(tx) {
    return DOOR_COLS.includes(((tx % PARCEL) + PARCEL) % PARCEL);
  }

  rebuild() {
    const { S, occ, walk, decor } = this;
    this.version++;
    this.fields = new Map();
    this.geo = new Map();          // tesis id → { access, exit, spots, slots }
    this.byId = new Map();
    occ.fill(0);
    decor.fill(0);
    for (const f of S.facilities) {
      this.byId.set(f.id, f);
      const s = dims(f.type, f.r);
      for (let z = f.z; z < f.z + s.d; z++) for (let x = f.x; x < f.x + s.w; x++) occ[idx(x, z)] = f.id;
      const F = FACILITIES[f.type];
      if (F.decor) {
        const cx = f.x + s.w / 2 - 0.5, cz = f.z + s.d / 2 - 0.5, R = F.radius;
        for (let z = Math.max(0, Math.floor(cz - R)); z <= Math.min(INNER - 1, cz + R); z++) {
          for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(GW - 1, cx + R); x++) {
            const d = Math.hypot(x - cx, z - cz);
            if (d <= R) decor[idx(x, z)] += F.decor * (1 - d / (R + 1)) * (1 + 0.3 * (f.lv - 1));
          }
        }
      }
    }
    for (let z = 0; z < GD; z++) for (let x = 0; x < GW; x++) {
      const k = idx(x, z);
      walk[k] = z >= INNER || (this.owned(x, z) && !occ[k]) ? 1 : 0;
    }
    this.doors = [];
    for (let c = 0; c < PCOLS; c++) {
      if (S.parcels[(PROWS - 1) * PCOLS + c]) for (const l of DOOR_COLS) this.doors.push({ tx: c * PARCEL + l, tz: INNER - 1 });
    }
  }

  /** İki komşu kare arasında yürünebilir mi (duvar ve köşe kesme kuralları). */
  canStep(x, z, nx, nz) {
    if (!inside(nx, nz) || !this.walk[idx(nx, nz)]) return false;
    if ((z === INNER - 1 && nz === INNER) || (z === INNER && nz === INNER - 1)) return x === nx && this.isDoorCol(x);
    if (x !== nx && z !== nz) return this.walk[idx(nx, z)] === 1 && this.walk[idx(x, nz)] === 1;
    return true;
  }

  /** Hedef kareye uzaklık alanı (Dijkstra); önbellekli. */
  field(tx, tz) {
    const key = idx(tx, tz);
    let D = this.fields.get(key);
    if (D) return D;
    if (this.fields.size > 260) this.fields.delete(this.fields.keys().next().value);
    D = new Float32Array(N).fill(Infinity);
    if (inside(tx, tz) && this.walk[key]) {
      const H = new Heap();
      D[key] = 0;
      H.push(0, key);
      while (H.size) {
        const d = H.k[0], k = H.pop();
        if (d > D[k] + 1e-4) continue;
        const x = k % GW, z = (k / GW) | 0;
        for (let i = 0; i < 8; i++) {
          const nx = x + DIRS[i][0], nz = z + DIRS[i][1];
          if (!this.canStep(x, z, nx, nz)) continue;
          const nk = idx(nx, nz), nd = D[k] + (i < 4 ? 1 : 1.4142);
          if (nd < D[nk] - 1e-4) {
            D[nk] = nd;
            H.push(nd, nk);
          }
        }
      }
    }
    this.fields.set(key, D);
    return D;
  }

  /** Alan üzerinde bir sonraki kare; hedefteyse -1, yol yoksa -2. */
  next(D, x, z) {
    const k = idx(x, z);
    if (D[k] === 0) return -1;
    let best = -2, bd = this.walk[k] ? D[k] : Infinity;
    for (let i = 0; i < 8; i++) {
      const nx = x + DIRS[i][0], nz = z + DIRS[i][1];
      if (!inside(nx, nz)) continue;
      // katı bir karede kalan (üstüne tesis kurulan) kişi en yakın boş kareye çıkar
      if (this.walk[k] ? !this.canStep(x, z, nx, nz) : !this.walk[idx(nx, nz)] || i > 3 || (z < INNER) !== (nz < INNER)) continue;
      const d = D[idx(nx, nz)];
      if (d < bd) {
        bd = d;
        best = idx(nx, nz);
      }
    }
    if (best === -2 && !this.walk[k]) best = this.nearestWalk(x, z);
    return best;
  }
  nearestWalk(x, z) {
    let best = -2, bd = Infinity;
    for (let dz = -8; dz <= 8; dz++) for (let dx = -8; dx <= 8; dx++) {
      const nx = x + dx, nz = z + dz;
      if (!inside(nx, nz) || nz >= INNER || !this.walk[idx(nx, nz)]) continue;
      const d = dx * dx + dz * dz;
      if (d < bd) {
        bd = d;
        best = idx(nx, nz);
      }
    }
    return best;
  }

  /** Tesisin hizmet noktaları ve kuyruk yerleri. */
  info(f) {
    let g = this.geo.get(f.id);
    if (g) return g;
    const F = FACILITIES[f.type];
    const access = accessTile(f), exit = F.through ? exitTile(f) : access;
    g = { access, exit, spots: this.spots(f, F), slots: this.slots(f, access) };
    this.geo.set(f.id, g);
    return g;
  }
  spots(f, F) {
    const out = [];
    const n = F.servers || 0, W = F.w * TILE, D = F.d * TILE;
    if (F.serve === 'front') {
      for (let k = 0; k < n; k++) out.push(toWorld(f, ((k + 0.5) / n - 0.5) * W, D / 2 + 0.7));
    } else if (F.serve === 'inside') {
      if (F.through) return [toWorld(f, 0, D / 2), toWorld(f, 0, -D / 2)];
      const cols = Math.ceil(Math.sqrt((n * W) / D)), rows = Math.ceil(n / cols);
      for (let k = 0; k < n; k++) out.push(toWorld(f, (((k % cols) + 0.5) / cols - 0.5) * W * 0.86, ((Math.floor(k / cols) + 0.5) / rows - 0.5) * D * 0.8));
    } else if (F.serve === 'around') {
      const add = (lx, lz, ox, oz) => {
        const p = toWorld(f, lx, lz), q = toWorld(f, lx + ox, lz + oz);
        const tx = toTX(q.x), tz = toTZ(q.z);
        if (inside(tx, tz) && this.walk[idx(tx, tz)] && tz < INNER) out.push(p);
      };
      for (let x = -W / 2 + 0.9; x < W / 2; x += 1.8) add(x, D / 2 + 0.6, 0, 0.9), add(x, -D / 2 - 0.6, 0, -0.9);
      for (let z = -D / 2 + 0.9; z < D / 2; z += 1.8) add(W / 2 + 0.6, z, 0.9, 0), add(-W / 2 - 0.6, z, -0.9, 0);
      out.length = Math.min(out.length, n);
    }
    return out;
  }
  /** Kuyruk: önce düz ileri, engel çıkınca yana kıvrılır. */
  slots(f, access) {
    const out = [];
    if (!inside(access.tx, access.tz) || !this.walk[idx(access.tx, access.tz)] || access.tz >= INNER) return out;
    const fx = [0, 1, 0, -1][f.r], fz = [1, 0, -1, 0][f.r];
    const seen = new Set([idx(access.tx, access.tz)]);
    const H = new Heap();
    H.push(0, idx(access.tx, access.tz));
    while (H.size && out.length < 56) {
      const c = H.k[0], k = H.pop();
      const x = k % GW, z = (k / GW) | 0;
      for (const o of [-0.7, 0.7]) out.push({ x: tileX(x) + fx * o, z: tileZ(z) + fz * o });
      for (let i = 0; i < 4; i++) {
        const nx = x + DIRS[i][0], nz = z + DIRS[i][1];
        const nk = idx(nx, nz);
        if (nz >= INNER || !inside(nx, nz) || seen.has(nk) || !this.canStep(x, z, nx, nz)) continue;
        seen.add(nk);
        H.push(c + (DIRS[i][0] === fx && DIRS[i][1] === fz ? 1 : 9), nk);
      }
    }
    return out;
  }

  /** Yerleştirme denetimi. ignore: taşınan tesisin id'si. */
  canPlace(type, x, z, r, ignore = 0) {
    const F = FACILITIES[type];
    if (!F) return { ok: false, reason: 'Bilinmeyen tesis' };
    if (isGate(type)) {
      if (z !== 0 || r !== 0) return { ok: false, reason: 'Kapılar kuzey duvarına kurulur' };
      const sp = gateSpan({ type, x });
      for (let t = sp.a; t < sp.b; t++) if (!this.owned(t, 0)) return { ok: false, reason: `Kuzeyde ${F.span} kare genişlik gerekli` };
      for (const o of this.S.facilities) {
        if (o.id === ignore || !isGate(o.type)) continue;
        const q = gateSpan(o);
        if (sp.a < q.b && q.a < sp.b) return { ok: false, reason: 'Komşu kapının park alanıyla çakışıyor' };
      }
    }
    const s = dims(type, r);
    for (let j = z; j < z + s.d; j++) for (let i = x; i < x + s.w; i++) {
      if (!inside(i, j) || j >= INNER) return { ok: false, reason: 'Terminal dışında' };
      if (!this.owned(i, j)) return { ok: false, reason: 'Bu parsel size ait değil' };
      const o = this.occ[idx(i, j)];
      if (o && o !== ignore) return { ok: false, reason: 'Alan dolu' };
      if (j >= INNER - 2 && this.isDoorCol(i)) return { ok: false, reason: 'Kapı girişi açık kalmalı' };
    }
    const free = (t) => {
      if (!inside(t.tx, t.tz) || t.tz >= INNER || !this.owned(t.tx, t.tz)) return false;
      const o = this.occ[idx(t.tx, t.tz)];
      return !o || o === ignore;
    };
    const g = { type, x, z, r };
    if (F.stage && !free(accessTile(g))) return { ok: false, reason: 'Ön tarafı kapalı; döndürmeyi deneyin' };
    if (F.through && !free(exitTile(g))) return { ok: false, reason: 'Arka çıkışı kapalı; döndürmeyi deneyin' };
    // başka bir tesisin girişini ya da çıkışını kapatma
    for (const o of this.S.facilities) {
      if (o.id === ignore || !FACILITIES[o.type].stage) continue;
      const tiles = FACILITIES[o.type].through ? [accessTile(o), exitTile(o)] : [accessTile(o)];
      for (const t of tiles) {
        if (t.tx >= x && t.tx < x + s.w && t.tz >= z && t.tz < z + s.d) return { ok: false, reason: `${FACILITIES[o.type].name} girişini kapatıyor` };
      }
    }
    return { ok: true };
  }
}
