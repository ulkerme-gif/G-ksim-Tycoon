/**
 * Hava tarafı: pist, taksi, park, pushback. Taksi yolu tek yönlüdür (doğu → batı) ve bir uçak
 * ancak kapısı ayrılmışsa inişe başlar; bu iki kural kilitlenmeyi tasarım gereği engeller.
 */
import { AIR, MIN_PER_SEC } from '../data/world.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { clamp, wrapPi } from '../core/math.js';

const TAXI = 22, PUSH = 8, APP = 58, EXIT_V = 20;
const AT_GATE = new Set(['approach', 'goaround', 'rollout', 'taxiin', 'deboard', 'service', 'board', 'ready']);
const cache = new Map();

/** Köşeleri yuvarlatılmış yol: eşit aralıklı örnekler [x, z, uzunluk]. */
function buildPath(key, pts, r) {
  let P = cache.get(key);
  if (P) return P;
  const out = [];
  const add = (x, z) => {
    const l = out[out.length - 1];
    const d = l ? Math.hypot(x - l[0], z - l[1]) : 0;
    if (!l || d > 0.01) out.push([x, z, l ? l[2] + d : 0]);
  };
  add(...pts[0]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], [cx, cz] = pts[i + 1];
    const l1 = Math.hypot(ax - bx, az - bz), l2 = Math.hypot(cx - bx, cz - bz);
    const k = Math.min(r, l1 * 0.5, l2 * 0.5);
    const p = [bx + ((ax - bx) / l1) * k, bz + ((az - bz) / l1) * k], q = [bx + ((cx - bx) / l2) * k, bz + ((cz - bz) / l2) * k];
    for (let u = 0; u <= 1.0001; u += 0.125) {
      const v = 1 - u;
      add(v * v * p[0] + 2 * u * v * bx + u * u * q[0], v * v * p[1] + 2 * u * v * bz + u * u * q[1]);
    }
  }
  add(...pts[pts.length - 1]);
  P = { pts: out, len: out[out.length - 1][2] };
  if (cache.size > 200) cache.clear();
  cache.set(key, P);
  return P;
}
function at(P, s) {
  const a = P.pts;
  s = clamp(s, 0, P.len);
  let lo = 0, hi = a.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (a[m][2] <= s) lo = m;
    else hi = m;
  }
  const p = a[lo], q = a[hi];
  const u = q[2] > p[2] ? (s - p[2]) / (q[2] - p[2]) : 0;
  return { x: p[0] + (q[0] - p[0]) * u, z: p[1] + (q[1] - p[1]) * u, h: Math.atan2(q[0] - p[0], q[1] - p[1]) };
}
const stopCenter = (size) => AIR.stopZ - AIRCRAFT[size].len / 2;
const rwZ = (i) => (i ? AIR.rw2Z : AIR.rw1Z);

function pathFor(sim, fl) {
  const gx = sim.gateX(fl.gate), z0 = rwZ(fl.rw), E = AIR.exitX, L = AIR.laneZ, sc = stopCenter(fl.size);
  switch (fl.st) {
    case 'taxiin': return buildPath(`i${gx},${z0},${sc}`, [[E - 30, z0], [E, z0], [E, L], [gx, L], [gx, sc]], 18);
    case 'push': return buildPath(`p${gx},${sc}`, [[gx, sc], [gx, L], [gx + 34, L]], 20);
    case 'taxiout': return buildPath(`o${gx}`, [[gx + 34, L], [AIR.holdX, L], [AIR.holdX, AIR.rw1Z + 27]], 18);
    case 'lineup': return buildPath('l', [[AIR.holdX, AIR.rw1Z + 27], [AIR.holdX, AIR.rw1Z], [AIR.holdX + 36, AIR.rw1Z]], 16);
    default: return null;
  }
}
const ON_GROUND = new Set(['rollout', 'taxiin', 'push', 'taxiout', 'holdshort', 'lineup']);

export function rolloutDist(size) {
  const T = AIRCRAFT[size];
  return (T.vTouch * T.vTouch - EXIT_V * EXIT_V) / (2 * T.decel);
}
/** İnen uçağın pisti boşaltma süresi + arkadaki uçağın karar payı (sn). */
const occupancy = (size) => (AIRCRAFT[size].vTouch - EXIT_V) / AIRCRAFT[size].decel + 4.2;
function touchX(size) {
  return AIR.exitX - 30 - rolloutDist(size);
}
/** Yaklaşma süresi (dk): fl.arr tekerlerin piste değdiği andır. */
export const approachMinutes = () => (AIR.approach / APP) * MIN_PER_SEC;

function setPath(fl, st) {
  fl.st = st;
  fl.ac.s = 0;
  fl.ac.stop = 0;
}

export function canApproach(sim, fl) {
  const S = sim.S;
  if (S.weather.k === 'storm') return false;
  const gate = sim.grid.byId.get(fl.gate);
  if (!gate) return false;
  const rw = S.site.runway2 ? 1 : 0;
  const fog = S.weather.k === 'fog' && !sim.mod('fogProof') ? 9 : 0;
  let lane = 0;
  for (const o of S.flights) {
    if (o === fl || !o.ac) continue;
    if (o.gate === fl.gate && AT_GATE.has(o.st)) return false;
    if (o.st === 'approach') {
      if (AIR.approach - o.ac.d < (occupancy(o.size) + 4 * sim.mod('sepMul') + fog) * APP) return false;
      lane++;
    } else if (ON_GROUND.has(o.st)) lane++;
    // uzun süredir bekleyen kalkışa öncelik ver
    if (!rw && o.st === 'holdshort' && o.ac.wait > 5) return false;
  }
  return lane < 5;
}
export function beginApproach(sim, fl) {
  const rw = sim.S.site.runway2 ? 1 : 0;
  fl.rw = rw;
  fl.st = 'approach';
  fl.ac = { d: AIR.approach, s: 0, v: APP, x: 0, y: 0, z: rwZ(rw), h: Math.PI / 2, p: 0, wait: 0, stop: 0, gear: 1 };
  placeApproach(fl);
}
function placeApproach(fl) {
  const A = fl.ac;
  A.x = touchX(fl.size) - A.d;
  A.y = A.d < 30 ? (A.d / 30) ** 2 * 2.2 : 2.2 + (A.d - 30) * 0.085;
  A.p = A.d < 60 ? -0.07 : -0.03;
}

/** Yolun önünde başka uçak var mı? */
function blocked(sim, fl, P) {
  const A = fl.ac, half = AIRCRAFT[fl.size].len / 2;
  for (const o of sim.S.flights) {
    if (o === fl || !o.ac || !ON_GROUND.has(o.st)) continue;
    const r = AIRCRAFT[o.size].len / 2 + 7;
    // geri itilen uçağın çıkacağı taksi yolu bölümü de dolu sayılır
    const px = o.st === 'push' ? sim.gateX(o.gate) : null;
    if (px === null && Math.hypot(o.ac.x - A.x, o.ac.z - A.z) > r + half + 60) continue;
    // bakış mesafesi fren mesafesini de kapsar
    for (let d = half + 3; d < half + 22 + (A.v * A.v) / 12; d += 7) {
      if (A.s + d > P.len) break;
      const p = at(P, A.s + d);
      if (Math.hypot(p.x - o.ac.x, p.z - o.ac.z) < r) return true;
      if (px !== null && Math.abs(p.z - AIR.laneZ) < 12 && p.x > px - r && p.x < px + 34 + r) return true;
    }
  }
  return false;
}
function curveSpeed(P, s) {
  const a = at(P, s + 2).h, b = at(P, s + 16).h;
  return Math.abs(wrapPi(b - a)) > 0.12 ? 13 : TAXI;
}

/** Bir uçuşun hava tarafı adımı. Kapı evreleri flights.js içindedir. */
export function tickAircraft(sim, fl, dt) {
  const S = sim.S, A = fl.ac, T = AIRCRAFT[fl.size];
  const R = S.runways;
  switch (fl.st) {
    case 'approach': {
      A.v = A.d < 200 ? Math.max(T.vTouch, A.v - 3 * dt) : APP;
      A.d -= A.v * dt;
      placeApproach(fl);
      if (A.d < 230 && R[fl.rw].busy !== fl.id) {
        if (!R[fl.rw].busy) R[fl.rw].busy = fl.id;
        else if (A.d < 110) {
          fl.st = 'goaround';
          A.t = 0;
          fl.go = (fl.go || 0) + 1;
          sim.log(`${fl.code} pas geçti: pist dolu`, 'warn', { flight: fl.id });
          return;
        }
      }
      if (A.d <= 0) {
        A.y = 0;
        A.p = 0;
        fl.st = 'rollout';
        sim.bus.emit('touchdown', { flight: fl.id, x: A.x, z: A.z, size: fl.size });
      }
      return;
    }
    case 'goaround':
      A.t += dt;
      A.v = Math.min(75, A.v + 4 * dt);
      A.x += A.v * dt;
      A.y += Math.min(14, A.t * 6) * dt;
      A.p = 0.16;
      // bölgeden çıkınca yeniden bekleme sırasına girer
      if (A.x > 1150) {
        fl.st = 'hold';
        fl.ac = null;
      }
      return;
    case 'rollout':
      A.v = Math.max(EXIT_V, A.v - T.decel * dt);
      A.x += A.v * dt;
      if (A.x >= AIR.exitX - 30) setPath(fl, 'taxiin');
      return;
    case 'taxiin':
    case 'taxiout':
    case 'lineup':
    case 'push': {
      const P = pathFor(sim, fl);
      const push = fl.st === 'push';
      let v = push ? PUSH : curveSpeed(P, A.s);
      if (fl.st === 'lineup') v = 14;       // durmadan kalkışa geçer
      else v = Math.min(v, Math.sqrt(2 * 1.6 * Math.max(0, P.len - A.s)) + 0.5);
      if (fl.st === 'taxiin' && P.len - A.s < 40) v = Math.min(v, 9);
      // ikinci pistten gelen uçak birinci pisti geçerken izin ister
      if (fl.st === 'taxiin' && fl.rw === 1) {
        if (A.z > AIR.rw1Z - 42 && A.z < AIR.rw1Z - 24 && R[0].busy !== fl.id) {
          if (!R[0].busy) R[0].busy = fl.id;
          else v = 0;
        }
        if (A.z > AIR.rw1Z + 26 && R[0].busy === fl.id) R[0].busy = 0;
      }
      if (!push && fl.st !== 'lineup' && A.stop < 60 && blocked(sim, fl, P)) v = 0;
      A.stop = v === 0 ? A.stop + dt : A.stop > 60 ? A.stop - dt * 8 : 0;
      A.v = v < A.v ? Math.max(v, A.v - 6 * dt) : Math.min(v, A.v + (fl.st === 'lineup' ? 5 : 3) * dt);
      A.s += A.v * dt;
      const p = at(P, A.s);
      A.x = p.x;
      A.z = p.z;
      A.h = push ? wrapPi(p.h + Math.PI) : p.h;
      if (fl.st === 'taxiin' && A.z > rwZ(fl.rw) + 20 && R[fl.rw].busy === fl.id) R[fl.rw].busy = 0;
      if (A.s >= P.len - 0.4) {
        if (fl.st !== 'lineup') A.v = 0;
        if (fl.st === 'taxiin') {
          A.x = sim.gateX(fl.gate);
          A.z = stopCenter(fl.size);
          A.h = 0;
          sim.onDocked(fl);
        } else if (push) setPath(fl, 'taxiout');
        else if (fl.st === 'taxiout') fl.st = 'holdshort', A.wait = 0;
        else {
          fl.st = 'takeoff';
          A.h = Math.PI / 2;
          sim.bus.emit('takeoff', { flight: fl.id, x: A.x, z: A.z, size: fl.size });
        }
      }
      return;
    }
    case 'holdshort': {
      A.wait += dt;
      if (S.weather.k === 'storm' || R[0].busy || S.tick * dt < R[0].free) return;
      for (const o of S.flights) if (o.ac && o.rw === 0 && o.st === 'approach' && o.ac.d / APP < 12) return;
      R[0].busy = fl.id;
      setPath(fl, 'lineup');
      return;
    }
    case 'takeoff':
      A.v = Math.min(95, A.v + T.accel * dt);
      A.x += A.v * dt;
      if (A.v >= T.vr) {
        A.vy = Math.min(15, (A.vy || 0) + 5 * dt);
        A.y += A.vy * dt;
        A.p = Math.min(0.22, A.p + 0.14 * dt);
        if (A.y > 12) A.gear = 0;
        if (R[0].busy === fl.id && A.y > 4) {
          R[0].busy = 0;
          R[0].free = S.tick * dt + 3 * sim.mod('sepMul');
        }
      }
      if (A.x > 1150) {
        fl.st = 'gone';
        fl.ac = null;
      }
      return;
    default:
  }
}
/** Pushback için taksi yolu boş mu? */
export function laneClear(sim, fl) {
  const gx = sim.gateX(fl.gate), half = AIRCRAFT[fl.size].len / 2;
  for (const o of sim.S.flights) {
    if (o === fl || !o.ac || !ON_GROUND.has(o.st)) continue;
    const r = half + AIRCRAFT[o.size].len / 2;
    if (o.ac.z < AIR.laneZ - 30) continue;
    if (o.ac.x > gx - r - 4 && o.ac.x < gx + 34 + r + 34) return false;
  }
  return true;
}
export function startPush(fl) {
  setPath(fl, 'push');
}
