/** Yolcu davranışı: adımlar, istekler, yürüme, ruh hâli. */
import { GW, INNER, GD, idx, tileX, tileZ, toTX, toTZ, inside, PAX_PER_AGENT, AIR } from '../data/world.js';
import { FACILITIES } from '../data/facilities.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { BALANCE } from '../data/balance.js';
import { rand, randInt } from '../core/rng.js';
import { clamp } from '../core/math.js';
import { earn } from './economy.js';

/** Yolcu düşünceleri: sorun teşhisi için arayüzde listelenir. */
export const THOUGHTS = {
  q_checkin: 'Check-in kuyruğu çok uzun', q_security: 'Güvenlik kuyruğu çok uzun', q_passport: 'Pasaport kuyruğu çok uzun', q_baggage: 'Bagaj bekleyişi uzun',
  q_gate: 'Biniş yavaş', q_food: 'Yemek kuyruğu uzun', q_wc: 'Tuvalet kuyruğu var',
  no_checkin: 'Check-in yapacak yer yok', no_security: 'Güvenlik hattı yok', no_passport: 'Pasaport kontrol yok', no_baggage: 'Bagajımı alamıyorum', no_gate: 'Kapıya ulaşamıyorum',
  no_wc: 'Tuvalet yok', no_food: 'Yiyecek bir şey yok', no_seat: 'Oturacak yer yok',
  dirty: 'Burası kirli', crowded: 'Çok kalabalık', late: 'Uçuşum gecikti', missed: 'Uçağı kaçırdım', pretty: 'Burası çok güzel', good: 'Hizmet hızlı',
};
export function think(sim, a, key) {
  if (a.th === key) return;
  a.th = key;
  sim.S.thoughts[key] = (sim.S.thoughts[key] || 0) + 1;
}

const SPEED = 4.8;

function base(sim, fl, dir, x, z) {
  const S = sim.S;
  const a = {
    id: S.seq++, fl: fl.id, dir, st: 'free', goal: '', f: 0, x, z, h: 0, sp: +(SPEED * (0.85 + rand(S) * 0.3)).toFixed(2),
    ox: +((rand(S) - 0.5) * 1.6).toFixed(2), oz: +((rand(S) - 0.5) * 1.6).toFixed(2), wx: 0, wz: 0, wp: 0, mood: randInt(S, 64, 80), w: 0, t: 0,
    look: Math.floor(rand(S) * 1000), bag: rand(S) < 0.62 ? 1 : 0, wish: [], ci: 0, sec: 0, pp: fl.intl ? 0 : 1, bg: 0, th: '',
  };
  S.agents.push(a);
  sim.rt.agents.set(a.id, a);
  return a;
}
export function spawnDeparture(sim, fl) {
  const S = sim.S, G = sim.grid;
  if (!G.doors.length) return;
  const door = G.doors[Math.floor(rand(S) * G.doors.length)];
  const tx = clamp(door.tx + randInt(S, -9, 9), 0, GW - 1);
  const a = base(sim, fl, 'dep', tileX(tx), tileZ(GD - 1));
  if (rand(S) < 0.15 + sim.mod('online')) a.ci = a.bag ? 2 : 1;       // 2: yalnızca bagaj bırakacak (hızlı)
  const want = (k, p) => rand(S) < p && a.wish.push(k);
  want('wc', 0.38);
  want('food', 0.5);
  want('shop', 0.4);
  if (fl.intl) want('duty', 0.55);
  if (fl.size !== 'S') want('lounge', fl.intl ? 0.1 : 0.04);
}
export function spawnArrival(sim, fl) {
  const S = sim.S;
  const p = doorPos(sim, fl);
  const a = base(sim, fl, 'arr', p.x, p.z);
  a.st = 'plane';
  if (rand(S) < 0.16) a.wish.push('wc');
}
/** Uçağın ön kapısının yerdeki izdüşümü. */
export function doorPos(sim, fl) {
  const T = AIRCRAFT[fl.size], g = sim.gateX(fl.gate);
  return { x: g + T.doorSide + 1.2, z: AIR.stopZ - T.noseToDoor };
}

const speedOf = { checkin: 'checkinMul', security: 'securityMul', passport: 'passportMul', baggage: 'baggageMul' };
export function serviceTime(sim, f, a) {
  const F = FACILITIES[f.type];
  let t = F.time / (1 + BALANCE.levelSpeed * (f.lv - 1));
  if (speedOf[F.stage]) t /= sim.mod(speedOf[F.stage]);
  if (F.stage === 'checkin' && a && a.ci === 2) t *= 0.55;
  return t;
}
export const servers = (sim, f) => {
  const F = FACILITIES[f.type];
  if (F.through) return 1;
  return Math.min(F.servers, sim.grid.info(f).spots.length);
};
/** Tahmini bekleme (sn). */
export const waitEstimate = (sim, f) => ((f.q.length + f.sv.length + (sim.rt.inbound.get(f.id) || 0)) / Math.max(1, servers(sim, f))) * serviceTime(sim, f);

/** Bir adım için en iyi tesisi seçer. */
export function choose(sim, a, stage, near) {
  const G = sim.grid;
  const tx = toTX(a.x), tz = toTZ(a.z);
  let best = null, bs = Infinity;
  for (const f of sim.S.facilities) {
    const F = FACILITIES[f.type];
    if (F.stage !== stage || !f.on) continue;
    if (F.noBag && a.bag) continue;
    if (F.intl && a.pp === 1 && !sim.rt.flights.get(a.fl)?.intl) continue;
    if (stage === 'gate' && f.id !== near) continue;
    const ac = G.info(f).access;
    const D = G.field(ac.tx, ac.tz);
    let d = D[idx(tx, clamp(tz, 0, GD - 1))];
    if (d === Infinity && !G.walk[idx(tx, clamp(tz, 0, GD - 1))]) {
      const n = G.nearestWalk(tx, tz);
      if (n >= 0) d = D[n] + 2;
    }
    if (d === Infinity) continue;
    if (stage === 'seat') {
      if (f.sv.length + (sim.rt.inbound.get(f.id) || 0) >= F.servers) continue;
      if (near) {
        const g = G.byId.get(near);
        if (g) d = d * 0.3 + Math.hypot(f.x - g.x, f.z - g.z);
      }
      if (d < bs) bs = d, best = f;
      continue;
    }
    const s = (d * 3) / SPEED + waitEstimate(sim, f) * 1.15 + (f.broken ? 45 : 0) - (F.price ? F.price / 260 : 0);
    if (s < bs) bs = s, best = f;
  }
  return best;
}
function goTo(sim, a, f, stage) {
  a.f = f.id;
  a.goal = stage;
  a.st = 'go';
  a.w = 0;
  a.wp = 0;
  sim.rt.inbound.set(f.id, (sim.rt.inbound.get(f.id) || 0) + 1);
}
/** Kuyruktan ya da hizmetten çıkar. */
export function release(sim, a) {
  const f = a.f && sim.grid.byId.get(a.f);
  if (f) {
    let i = f.q.indexOf(a.id);
    if (i >= 0) f.q.splice(i, 1);
    i = f.sv.findIndex((s) => s.a === a.id);
    if (i >= 0) f.sv.splice(i, 1);
  }
  a.f = 0;
  a.wp = 0;
}
function need(sim, a, stage, near) {
  const f = choose(sim, a, stage, near);
  if (f) return goTo(sim, a, f, stage);
  a.st = 'stuck';
  a.goal = stage;
  a.t = 2.5;
  think(sim, a, 'no_' + stage);
}
export function decide(sim, a) {
  const S = sim.S;
  const fl = sim.rt.flights.get(a.fl);
  a.f = 0;
  a.goal = '';
  if (a.dir === 'arr') {
    if (a.wish.length) {
      const k = a.wish.pop(), f = choose(sim, a, k);
      if (f) return goTo(sim, a, f, k);
    }
    if (!a.pp) return need(sim, a, 'passport');
    if (a.bag && !a.bg) return need(sim, a, 'baggage');
    return leave(sim, a);
  }
  if (a.dir === 'out' || !fl) return leave(sim, a);
  if (a.ci !== 1) return need(sim, a, 'checkin');
  if (!a.sec) return need(sim, a, 'security');
  if (!a.pp) return need(sim, a, 'passport');
  if (fl.st === 'board') return need(sim, a, 'gate', fl.gate);
  const left = fl.dep + fl.exp - S.time;
  while (a.wish.length && left > 38) {
    const k = a.wish.shift();
    const f = choose(sim, a, k);
    if (!f) {
      if (k === 'wc' || k === 'food') {
        a.mood -= k === 'wc' ? 14 : 7;
        think(sim, a, 'no_' + k);
      }
      continue;
    }
    if (FACILITIES[f.type].price) {
      if (waitEstimate(sim, f) > 24) {
        think(sim, a, 'q_food');
        continue;
      }
      if (rand(S) > BALANCE.prices[S.policy.price].want) continue;
    }
    return goTo(sim, a, f, k);
  }
  const seat = choose(sim, a, 'seat', fl.gate);
  if (seat) return goTo(sim, a, seat, 'seat');
  think(sim, a, 'no_seat');
  a.st = 'stand';
  a.t = 5 + rand(S) * 3;
  a.goal = 'near';
}
function leave(sim, a) {
  a.st = 'out';
  a.goal = 'door';
  a.wp = 0;
}

/** Tesis hizmeti tamamlandı. */
export function complete(sim, f, a) {
  const S = sim.S, F = FACILITIES[f.type], k = F.stage;
  const G = sim.grid;
  if (F.through) {
    const e = G.info(f).exit;
    a.x = tileX(e.tx);
    a.z = tileZ(e.tz);
  }
  a.wp = 0;
  if (a.w < 8 && (k === 'security' || k === 'checkin')) a.mood += 2;
  if (k === 'checkin') a.ci = 1, a.bag = a.dir === 'dep' ? 0 : a.bag;
  else if (k === 'security') a.sec = 1;
  else if (k === 'passport') a.pp = 1;
  else if (k === 'baggage') a.bg = 1, a.carry = 1;
  else if (k === 'wc') a.mood += 5;
  else if (k === 'lounge') a.mood += 12, sim.addRel(sim.rt.flights.get(a.fl)?.al, 0.15);
  if (F.price) {
    const P = BALANCE.prices[S.policy.price];
    const amt = F.price * P.mul * sim.mod('spendMul') * (0.7 + rand(S) * 0.6) * (1 + 0.2 * (f.lv - 1)) * (0.6 + a.mood / 190);
    earn(sim, amt, 'retail', { x: a.x, z: a.z });
    f.inc = (f.inc || 0) + Math.round(amt);
    a.mood += (k === 'food' ? 6 : 3) + (f.type === 'bistro' ? 4 : 0) + P.mood;
    if (F.litter && rand(S) < F.litter) addDirt(sim, a.x, a.z, 45);
  }
  if (k === 'gate') {
    a.st = 'plane';
    a.goal = 'board';
    a.f = 0;
    const fl = sim.rt.flights.get(a.fl);
    if (fl) fl.boarded++;
    finish(sim, a, a.mood);
    return;
  }
  decide(sim, a);
}
export function addDirt(sim, x, z, v) {
  const tx = toTX(x), tz = toTZ(z);
  if (!inside(tx, tz) || tz >= INNER || !sim.grid.walk[idx(tx, tz)]) return;
  const k = idx(tx, tz);
  sim.S.dirt[k] = Math.min(255, sim.S.dirt[k] + v);
}
/** Yolcunun nihai memnuniyeti puana işlenir. */
function finish(sim, a, mood) {
  const S = sim.S;
  const m = clamp(mood, 0, 100);
  S.sat += (m - S.sat) / 160;
  S.today.satSum += m;
  S.today.satN++;
  if (m >= 70) S.today.happy += PAX_PER_AGENT;
  S.today.pax += PAX_PER_AGENT;
  S.totals.pax += PAX_PER_AGENT;
}
export function missFlight(sim, a) {
  release(sim, a);
  a.dir = 'out';
  a.mood = 5;
  think(sim, a, 'missed');
  finish(sim, a, 0);
  leave(sim, a);
}

/** Doğrusal hareket; hedefe varınca true. */
export function moveTo(a, x, z, step) {
  const dx = x - a.x, dz = z - a.z, d = Math.hypot(dx, dz);
  if (d > 0.05) a.h = Math.atan2(dx, dz);
  if (d <= step) {
    a.x = x;
    a.z = z;
    return true;
  }
  a.x += (dx / d) * step;
  a.z += (dz / d) * step;
  return false;
}
/** Uzaklık alanını izleyerek yürür. 1: vardı, 0: yolda, -1: yol yok. */
export function walk(sim, a, D, dt) {
  const G = sim.grid;
  if (!a.wp) {
    const tx = clamp(toTX(a.x), 0, GW - 1), tz = clamp(toTZ(a.z), 0, GD - 1);
    const n = G.next(D, tx, tz);
    if (n === -1) return 1;
    if (n === -2) return -1;
    a.wp = 1;
    a.wx = tileX(n % GW) + a.ox;
    a.wz = tileZ((n / GW) | 0) + a.oz;
  }
  if (moveTo(a, a.wx, a.wz, a.sp * dt)) a.wp = 0;
  return 0;
}

export function tickPassengers(sim, dt) {
  const S = sim.S, G = sim.grid;
  let dead = 0;
  for (const a of S.agents) {
    const fl = sim.rt.flights.get(a.fl);
    // biniş açıldıysa bekleyen yolcuyu kapıya çağır
    if (a.dir === 'dep' && fl && fl.st === 'board' && a.sec && a.pp && a.goal !== 'gate' && a.goal !== 'board' && a.ci === 1
      && (a.st === 'stand' || a.st === 'go' || a.st === 'q' || (a.st === 'sv' && a.goal === 'seat'))) {
      release(sim, a);
      need(sim, a, 'gate', fl.gate);
    }
    switch (a.st) {
      case 'free':
        decide(sim, a);
        break;
      case 'go': {
        const f = G.byId.get(a.f);
        if (!f || !f.on) {
          decide(sim, a);
          break;
        }
        const ac = G.info(f).access;
        const D = G.field(ac.tx, ac.tz);
        const r = walk(sim, a, D, dt);
        if (r < 0) {
          decide(sim, a);
          break;
        }
        const d = D[idx(clamp(toTX(a.x), 0, GW - 1), clamp(toTZ(a.z), 0, GD - 1))];
        if (r === 1 || d <= 2.5 + f.q.length * 0.5) {
          a.wp = 0;
          a.st = 'q';
          a.t = 0;
          f.q.push(a.id);
        }
        break;
      }
      case 'stand': {
        const g = fl && G.byId.get(fl.gate);
        if (g) {
          const ac = G.info(g).access, D = G.field(ac.tx, ac.tz);
          const d = D[idx(clamp(toTX(a.x), 0, GW - 1), clamp(toTZ(a.z), 0, GD - 1))];
          if (d > 3 + (a.look % 7)) walk(sim, a, D, dt);
        }
        a.t -= dt;
        if (a.t <= 0) decide(sim, a);
        break;
      }
      case 'stuck':
        a.t -= dt;
        a.mood -= 1.2 * dt;
        a.w += dt;
        if (a.t <= 0) {
          if (a.dir === 'arr' && a.w > 7) {
            if (a.goal === 'baggage') a.bg = 1;
            if (a.goal === 'passport') a.pp = 1;
            a.mood -= 22;
            a.w = 0;
          }
          decide(sim, a);
        }
        break;
      case 'plane': {
        // uçak ile kapı arasındaki yürüyüş
        const g = fl && G.byId.get(fl.gate);
        if (!g) {
          a.st = 'dead';
          break;
        }
        if (a.dir === 'arr') {
          const gx = sim.gateX(g.id);
          if (a.z < -1 ? moveTo(a, gx + 3, -0.5, a.sp * dt) : moveTo(a, gx + 7.2, 4.5, a.sp * dt)) {
            if (a.z > 0) decide(sim, a);
          }
        } else {
          const p = doorPos(sim, fl);
          const gx = sim.gateX(g.id);
          if (a.z > 4.6) moveTo(a, gx + 7.2, 4.5, a.sp * dt);
          else if (a.z > 0) moveTo(a, gx + 3, -0.2, a.sp * dt);
          else if (moveTo(a, p.x, p.z, a.sp * dt)) a.st = 'dead';
        }
        break;
      }
      case 'out': {
        if (a.z >= tileZ(INNER) - 1) {
          const x = tileX(clamp(toTX(a.x) + ((a.look % 2) * 2 - 1) * 3, 0, GW - 1));
          if (a.t !== -9) {
            if (a.dir === 'arr') finish(sim, a, a.mood);
            a.t = -9;
            a.wx = x;
          }
          if (moveTo(a, a.wx, tileZ(GD - 1) + 1.5, a.sp * dt)) a.st = 'dead';
          break;
        }
        let D = null, bd = Infinity;
        const tx = clamp(toTX(a.x), 0, GW - 1), tz = clamp(toTZ(a.z), 0, GD - 1);
        for (const dr of G.doors) {
          const F = G.field(dr.tx, INNER);
          const d = G.walk[idx(tx, tz)] ? F[idx(tx, tz)] : 0;
          if (d < bd) bd = d, D = F;
        }
        if (!D || walk(sim, a, D, dt) < 0) a.st = 'dead';
        break;
      }
      default:
    }
    if (a.st === 'dead') dead++;
  }
  if (S.tick % 5 === 0) moods(sim, dt * 5);
  if (dead) {
    S.agents = S.agents.filter((a) => a.st !== 'dead' || (sim.rt.agents.delete(a.id), false));
  }
}

function moods(sim, dt) {
  const S = sim.S, G = sim.grid;
  G.crowd.fill(0);
  for (const a of S.agents) {
    const tx = toTX(a.x), tz = toTZ(a.z);
    if (inside(tx, tz)) G.crowd[idx(tx, tz)]++;
  }
  for (const a of S.agents) {
    if (a.st === 'plane' || a.st === 'dead') continue;
    const tx = toTX(a.x), tz = toTZ(a.z);
    if (!inside(tx, tz) || tz >= INNER) continue;
    const k = idx(tx, tz);
    let m = 0;
    if (a.st === 'q') {
      a.w += dt;
      if (a.w > 9) {
        m -= 0.75;
        think(sim, a, 'q_' + a.goal);
      }
    } else if (a.st === 'stand') m -= 0.3;
    const decor = Math.min(20, G.decor[k]);
    if (decor > 6) {
      m += decor * 0.022;
      if (a.mood > 80 && !a.th) think(sim, a, 'pretty');
    }
    if (S.dirt[k] > 70) {
      m -= 0.35 + S.dirt[k] / 500;
      think(sim, a, 'dirty');
    }
    if (G.crowd[k] > 4) {
      m -= 0.25;
      if (G.crowd[k] > 6) think(sim, a, 'crowded');
    }
    a.mood = clamp(a.mood + m * dt, 0, 100);
    if (rand(S) < 0.0035 * dt * 2) addDirt(sim, a.x, a.z, 30);
  }
}
