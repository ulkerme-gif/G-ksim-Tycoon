/** Tesis işleyişi: kuyruk, hizmet, aşınma, arıza. */
import { FACILITIES } from '../data/facilities.js';
import { rand } from '../core/rng.js';
import { pay } from './economy.js';
import { lerp } from '../core/math.js';
import { complete, moveTo, serviceTime, servers, choose, decide, release } from './passengers.js';

export function tickFacilities(sim, dt) {
  const S = sim.S, G = sim.grid;
  for (const f of S.facilities) {
    const F = FACILITIES[f.type];
    if (!F.stage) continue;
    if (f.broken) {
      f.down = (f.down || 0) + dt;
      // teknisyen yoksa oyun kilitlenmesin: dış servis pahalıya onarır
      if (f.down > 75) {
        pay(sim, F.cost * 0.06 + 1500, 'repair');
        repair(sim, f, 70);
      }
    }
    if (!f.q.length && !f.sv.length) continue;
    const g = G.info(f);
    const n = servers(sim, f);
    // hizmet
    for (let i = f.sv.length - 1; i >= 0; i--) {
      const s = f.sv[i];
      const a = sim.rt.agents.get(s.a);
      if (!a) {
        f.sv.splice(i, 1);
        continue;
      }
      if (F.through) {
        const u = 1 - Math.max(0, s.t) / s.t0;
        const p0 = g.spots[0], p1 = g.spots[1];
        a.h = Math.atan2(p1.x - p0.x, p1.z - p0.z);
        a.x = lerp(p0.x, p1.x, u);
        a.z = lerp(p0.z, p1.z, u);
      } else {
        const p = g.spots[s.k] || g.spots[0];
        if (p && moveTo(a, p.x, p.z, a.sp * dt)) {
          // hizmet yönü: bankoya dön; koltukta sırtını ortaya ver
          const back = F.stage === 'seat' && s.k >= F.servers / 2;
          a.h = (f.r * Math.PI) / 2 + (back ? 0 : Math.PI);
        }
      }
      if (F.stage === 'seat' || f.broken) continue;
      s.t -= dt;
      if (s.t <= 0) {
        f.sv.splice(i, 1);
        f.served = (f.served || 0) + 1;
        if (F.wear) wearDown(sim, f, F);
        a.f = 0;
        complete(sim, f, a);
      }
    }
    // kuyruk
    if (!f.on) {
      for (const id of [...f.q]) {
        const a = sim.rt.agents.get(id);
        if (a) release(sim, a), decide(sim, a);
      }
      f.q.length = 0;
      continue;
    }
    for (let i = 0; i < f.q.length; i++) {
      const a = sim.rt.agents.get(f.q[i]);
      if (!a) {
        f.q.splice(i--, 1);
        continue;
      }
      const p = g.slots[Math.min(i, g.slots.length - 1)];
      if (p) moveTo(a, p.x + a.ox * 0.2, p.z + a.oz * 0.2, a.sp * dt);
      a.t += dt;
      // arada bir daha kısa kuyruk var mı diye bak
      if (a.t > 5 && i > 3) {
        a.t = 0;
        if (F.stage !== 'gate' && F.stage !== 'seat') {
          const b = choose(sim, a, F.stage);
          if (b && b !== f && b.q.length + 3 < i) {
            release(sim, a);
            decide(sim, a);
            i--;
          }
        }
      }
    }
    if (f.broken) continue;
    while (f.sv.length < n && f.q.length) {
      const a = sim.rt.agents.get(f.q[0]);
      const p = g.slots[0];
      if (!a || !p || Math.hypot(a.x - p.x, a.z - p.z) > 1.9) break;
      f.q.shift();
      let k = 0;
      while (f.sv.some((s) => s.k === k)) k++;
      const t = serviceTime(sim, f, a);
      f.sv.push({ a: a.id, t, t0: t, k });
      a.st = 'sv';
    }
  }
}
function wearDown(sim, f, F) {
  const S = sim.S;
  f.cond = Math.max(0, f.cond - F.wear);
  if (f.cond < 82 && rand(S) < 0.0045 * F.wear * (1 + (82 - f.cond) / 12) * sim.mod('breakMul')) {
    f.broken = 1;
    f.down = 0;
    sim.log(`${F.name} arızalandı`, 'warn', { facility: f.id });
    sim.bus.emit('broken', { id: f.id, type: f.type });
  }
}
export function repair(sim, f, cond = 100) {
  const was = f.broken;
  f.broken = 0;
  f.down = 0;
  f.cond = cond;
  if (was) sim.bus.emit('repaired', { id: f.id, type: f.type });
}
