/** Gezen personel: temizlikçi ve teknisyen. */
import { GW, INNER, idx, toTX, toTZ, inside, tileX, tileZ } from '../data/world.js';
import { FACILITIES } from '../data/facilities.js';
import { walk } from './passengers.js';
import { repair } from './service.js';

export function hireStaff(sim, role) {
  const S = sim.S, d = sim.grid.doors[0] || { tx: 44, tz: INNER - 1 };
  const s = { id: S.seq++, role, x: tileX(d.tx), z: tileZ(d.tz), h: 0, st: 'idle', tgt: 0, t: 0.5, sp: 4, ox: 0, oz: 0, wx: 0, wz: 0, wp: 0, done: 0 };
  S.staff.push(s);
  return s;
}
function findJob(sim, s) {
  const S = sim.S, G = sim.grid;
  const tx = toTX(s.x), tz = toTZ(s.z);
  if (s.role === 'tech') {
    let best = null, bs = Infinity;
    for (const f of S.facilities) {
      if (!FACILITIES[f.type].wear) continue;
      if (!f.broken && f.cond > 55) continue;
      if (S.staff.some((o) => o !== s && o.role === 'tech' && o.st !== 'idle' && o.tgt === f.id)) continue;
      const sc = Math.hypot(f.x - tx, f.z - tz) + (f.broken ? 0 : 100 + f.cond);
      if (sc < bs) bs = sc, best = f;
    }
    if (!best) return false;
    s.tgt = best.id;
  } else {
    let best = -1, bs = 25;
    for (let k = 0; k < GW * INNER; k++) {
      if (S.dirt[k] < 30 || !G.walk[k]) continue;
      const x = k % GW, z = (k / GW) | 0;
      const sc = S.dirt[k] - Math.hypot(x - tx, z - tz) * 1.5;
      if (sc > bs && !S.staff.some((o) => o !== s && o.role === 'cleaner' && o.st !== 'idle' && Math.hypot((o.tgt % GW) - x, ((o.tgt / GW) | 0) - z) < 3)) bs = sc, best = k;
    }
    if (best < 0) return false;
    s.tgt = best;
  }
  s.st = 'go';
  s.wp = 0;
  return true;
}
export function tickStaff(sim, dt) {
  const S = sim.S, G = sim.grid;
  for (const s of S.staff) {
    if (s.st === 'idle') {
      s.t -= dt;
      if (s.t <= 0) {
        s.t = 1.5;
        findJob(sim, s);
      }
      continue;
    }
    const f = s.role === 'tech' ? G.byId.get(s.tgt) : null;
    if (s.role === 'tech' && !f) {
      s.st = 'idle';
      continue;
    }
    if (s.st === 'go') {
      const t = f ? G.info(f).access : { tx: s.tgt % GW, tz: (s.tgt / GW) | 0 };
      const r = walk(sim, s, G.field(t.tx, t.tz), dt);
      if (r === 1) {
        s.st = 'work';
        s.t = f ? (f.broken ? 5 : 3) : 2.2 / sim.mod('cleanMul');
      } else if (r < 0) {
        s.st = 'idle';
        s.t = 3;
        if (!f) S.dirt[s.tgt] = 0;      // ulaşılamayan kare
      }
      continue;
    }
    s.t -= dt;
    if (s.t <= 0) {
      s.done++;
      if (f) repair(sim, f);
      else cleanAround(sim, s.tgt % GW, (s.tgt / GW) | 0, 2, 200);
      s.st = 'idle';
      s.t = 0.4;
    }
  }
}
export function cleanAround(sim, tx, tz, r, v) {
  for (let z = tz - r; z <= tz + r; z++) for (let x = tx - r; x <= tx + r; x++) {
    if (inside(x, z)) sim.S.dirt[idx(x, z)] = Math.max(0, sim.S.dirt[idx(x, z)] - v);
  }
}
