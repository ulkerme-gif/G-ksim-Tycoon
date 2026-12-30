/** Sefer planlama ve uçuş yaşam döngüsü (kapı tarafı). */
import { DAY, OPS_START, OPS_END, PAX_PER_AGENT, GW, TILE } from '../data/world.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { FACILITIES, SIZE_RANK, isGate } from '../data/facilities.js';
import { airlineById } from '../data/airlines.js';
import { BALANCE } from '../data/balance.js';
import { rand } from '../core/rng.js';
import { clamp, smooth } from '../core/math.js';
import { earn, pay } from './economy.js';
import { approachMinutes, beginApproach, canApproach, laneClear, startPush, tickAircraft } from './airside.js';
import { missFlight, spawnArrival, spawnDeparture } from './passengers.js';

export const FLIGHT_STATUS = {
  sched: 'Planlandı', hold: 'Havada bekliyor', approach: 'Yaklaşıyor', goaround: 'Pas geçti', rollout: 'İndi', taxiin: 'Kapıya geliyor',
  deboard: 'Yolcu iniyor', service: 'Hazırlanıyor', board: 'Biniş', ready: 'Kalkışa hazır', push: 'Geri itiliyor', taxiout: 'Piste gidiyor',
  holdshort: 'Kalkış sırasında', lineup: 'Piste giriyor', takeoff: 'Kalkıyor', gone: 'Kalktı', cancel: 'İptal',
};

export const gatesFor = (sim, size) => sim.S.facilities.filter((f) => isGate(f.type) && f.on && SIZE_RANK[FACILITIES[f.type].size] >= SIZE_RANK[size]);

/**
 * Günlük tarifeye yer arar. Kapı çakışması ve pist aralığı gözetilir.
 * @returns {Array<{gate:number,arr:number,dep:number}>|null}
 */
export function planSlots(sim, size, perDay, ignoreContract = 0, firstAt = null) {
  const S = sim.S, T = AIRCRAFT[size];
  if (S.site.runway < T.runway) return null;
  const gates = gatesFor(sim, size).sort((a, b) => SIZE_RANK[FACILITIES[a.type].size] - SIZE_RANK[FACILITIES[b.type].size] || a.id - b.id);
  if (!gates.length) return null;
  const used = [];
  for (const c of S.contracts) if (c.id !== ignoreContract) for (const s of c.slots) used.push(s);
  // pist kullanım aralıkları (dk); kalkış, geri itme ve taksiden sonra ~50 dk gecikmeyle piste ulaşır
  const two = S.site.runway2, arrGap = sim.mod('sepMul') < 1 ? 18 : 21, depGap = 15, TO = 50;
  const ok = (g, arr) => {
    const dep = arr + T.block;
    for (const u of used) {
      if (u.gate === g && arr - 30 < u.dep + 6 && u.arr - 30 < dep + 6) return false;
      if (Math.abs(u.arr - arr) < arrGap || Math.abs(u.dep - dep) < depGap) return false;
      if (!two && (Math.abs(u.dep + TO - arr) < 14 || Math.abs(u.arr - dep - TO) < 14)) return false;
    }
    return true;
  };
  const span = OPS_END - T.block - OPS_START;
  const out = [];
  for (let k = 0; k < perDay; k++) {
    const want = k===0 && firstAt!==null ? firstAt : OPS_START + ((k + 0.5) / perDay) * span;
    let hit = null;
    for (let d = 0; d <= span && !hit; d += 5) {
      for (const sg of d ? [1, -1] : [1]) {
        const arr = Math.round(want + d * sg);
        if (arr < OPS_START || arr > OPS_START + span) continue;
        const g = gates.find((x) => ok(x.id, arr));
        if (g) {
          hit = { gate: g.id, arr, dep: arr + T.block };
          break;
        }
      }
    }
    if (!hit) return null;
    used.push(hit);
    out.push(hit);
  }
  return out.sort((a, b) => a.arr - b.arr);
}

/** Bir anlaşmanın verilen gündeki uçuşlarını oluşturur. */
export function createFlights(sim, c, day, notBefore = 0) {
  const S = sim.S;
  c.slots.forEach((s, i) => {
    const arr = day * DAY + s.arr;
    if (arr < notBefore) return;
    if (S.flights.some((f) => f.cid === c.id && f.slot === i && f.day === day)) return;
    const T = AIRCRAFT[c.size];
    const load = clamp(0.6 + S.sat / 400 + (S.tier - 1) * 0.015 + sim.mod('load'), 0.45, 1);
    const n = () => Math.max(2, Math.round(T.seats * clamp(load + (rand(S) - 0.5) * 0.14, 0.4, 1)));
    const f = {
      id: S.seq++, cid: c.id, slot: i, day, al: c.al, code: `${airlineById(c.al).code}${100 + ((c.id * 17 + i * 2) % 800)}`, city: c.city, intl: c.intl, size: c.size,
      gate: s.gate, arr, dep: day * DAY + s.dep, exp: 0, st: 'sched', rw: 0, ac: null, depN: n(), arrN: n(), spawned: 0, boarded: 0, off: 0, t: 0, fee: c.fee, late: 0, missed: 0,
    };
    S.flights.push(f);
    sim.rt.flights.set(f.id, f);
  });
  S.flights.sort((a, b) => a.arr - b.arr);
}

export function tickFlights(sim, dt) {
  const S = sim.S, now = S.time;
  const lead = approachMinutes();
  for (const fl of S.flights) {
    if (fl.st === 'gone' || fl.st === 'cancel') continue;
    const T = AIRCRAFT[fl.size];
    // giden yolcular uçağın saatinden önce terminale gelmeye başlar
    if (fl.spawned < fl.depN) {
      const u = (now - (fl.dep - 190)) / 112;
      if (u > 0) {
        const want = Math.ceil(fl.depN * smooth(clamp(u, 0, 1)));
        while (fl.spawned < want) {
          fl.spawned++;
          spawnDeparture(sim, fl);
        }
      }
    }
    switch (fl.st) {
      case 'sched':
      case 'hold':
        if (now < fl.arr - lead) break;
        if (canApproach(sim, fl)) beginApproach(sim, fl);
        else {
          fl.st = 'hold';
          fl.exp = Math.max(fl.exp, Math.round(now + lead - fl.arr));
          // günün sonunda hâlâ inemeyen uçuş iptal olur
          if (now > fl.arr + 420) cancelFlight(sim, fl, 'kapı ya da pist boşalmadı');
        }
        break;
      case 'deboard':
        fl.t -= dt;
        if (fl.t <= 0 && fl.off < fl.arrN) {
          fl.off++;
          fl.t = 0.42 / gateSpeed(sim, fl);
          spawnArrival(sim, fl);
        }
        if (fl.off >= fl.arrN) fl.st = 'service', fl.t = (T.service / 1.5) * sim.mod('serviceMul');
        break;
      case 'service':
        fl.t -= dt;
        if (fl.t <= 0 && now >= fl.dep - ({ S: 34, M: 46, L: 62 })[fl.size]) {
          fl.st = 'board';
          fl.t = 0;
          sim.bus.emit('boarding', { flight: fl.id, gate: fl.gate });
        }
        break;
      case 'board': {
        fl.t += dt;
        const inPax = fl.boarded + fl.missed >= fl.depN && fl.spawned >= fl.depN;
        // son çağrı: kapıya gelmiş yolcu varsa biraz daha beklenir
        if (!fl.brd) fl.brd = now;
        const last = Math.max(fl.dep + 8, fl.brd + 36);
        const close = now > last + 28 || (now > last && !S.agents.some((a) => a.fl === fl.id && a.dir === 'dep' && a.goal === 'gate'));
        if ((inPax && now >= fl.dep - 6) || close) {
          for (const a of S.agents) {
            if (a.fl !== fl.id || a.dir !== 'dep' || a.goal === 'board') continue;
            missFlight(sim, a);
            fl.missed++;
          }
          fl.st = 'ready';
        }
        break;
      }
      case 'ready':
        if (S.weather.k !== 'storm' && laneClear(sim, fl)) depart(sim, fl);
        break;
      default:
        tickAircraft(sim, fl, dt);
    }
    if (fl.st !== 'gone' && now > fl.dep + fl.exp + 5 && ['deboard', 'service', 'board', 'ready'].includes(fl.st)) fl.exp = Math.round(now - fl.dep);
  }
}
const gateSpeed = (sim, fl) => {
  const g = sim.grid.byId.get(fl.gate);
  return (fl.size === 'S' ? 1 : fl.size === 'M' ? 1.35 : 2.1) * (g && g.lv > 1 ? 1.35 : 1);
};
export function onDocked(sim, fl) {
  fl.st = 'deboard';
  fl.t = 2.5;
  sim.bus.emit('docked', { flight: fl.id, gate: fl.gate });
}
function depart(sim, fl) {
  const S = sim.S, T = AIRCRAFT[fl.size];
  // hava koşulundan doğan gecikme havayoluna yazılmaz
  const late = Math.max(0, S.time - fl.dep - (fl.wx || 0));
  fl.late = Math.round(late);
  startPush(fl);
  const eff = Math.max(0, late - BALANCE.onTimeMin);
  const landing = T.landing * fl.fee * sim.mod('landingMul');
  earn(sim, landing, 'landing', { gate: fl.gate });
  earn(sim, fl.boarded * (fl.intl ? BALANCE.paxFeeIntl : BALANCE.paxFee) * fl.fee, 'pax');
  const pen = Math.min(landing * 0.8, landing * eff * BALANCE.delayPenalty) + fl.missed * BALANCE.missedPenalty;
  if (pen > 1) pay(sim, pen, 'penalty');
  S.today.flights++;
  S.totals.flights++;
  S.today.missed += fl.missed * PAX_PER_AGENT;
  S.totals.missed += fl.missed * PAX_PER_AGENT;
  if (!eff) S.today.ontime++;
  S.punct += ((eff ? Math.max(0, 0.6 - eff / 60) : 1) - S.punct) / 14;
  sim.addRel(fl.al, eff ? -Math.min(6, eff / 9) : 1.1);
  if (fl.missed) sim.addRel(fl.al, -Math.min(4, fl.missed * 0.5));
  if (eff > 25) sim.log(`${fl.code} ${fl.late} dk gecikti${fl.missed ? `, ${fl.missed * PAX_PER_AGENT} yolcu kaçırdı` : ''}`, 'warn', { flight: fl.id });
  sim.bus.emit('departed', { flight: fl.id, late: fl.late, missed: fl.missed });
}
export function cancelFlight(sim, fl, why) {
  const S = sim.S;
  fl.st = 'cancel';
  fl.ac = null;
  for (const r of S.runways) if (r.busy === fl.id) r.busy = 0;
  for (const a of S.agents) if (a.fl === fl.id && a.dir === 'dep') missFlight(sim, a);
  sim.addRel(fl.al, -8);
  S.punct += (0 - S.punct) / 14;
  sim.log(`${fl.code} iptal edildi: ${why}`, 'bad');
  sim.bus.emit('cancelled', { flight: fl.id });
}
/** Gece temizliği: eski uçuş kayıtlarını at, yeni günün uçuşlarını kur. */
export function rollFlights(sim, day) {
  const S = sim.S;
  S.flights = S.flights.filter((f) => {
    const keep = !((f.st === 'gone' || f.st === 'cancel') && f.day < day) || S.agents.some((a) => a.fl === f.id);
    if (!keep) sim.rt.flights.delete(f.id);
    return keep;
  });
  for (const c of S.contracts) createFlights(sim, c, day, S.time);
}
/** Kapı kapandığında/kaldırıldığında etkilenen anlaşmaları yeniden planlar. */
export function replan(sim, gateId) {
  const S = sim.S;
  const plans = [];
  for (const c of S.contracts) {
    if (!c.slots.some((s) => s.gate === gateId)) continue;
    const old = c.slots;
    const slots = planSlots(sim, c.size, c.slots.length, c.id);
    if (!slots) {
      for (const p of plans) p.c.slots = p.old;
      return false;
    }
    c.slots = slots;
    plans.push({ c, old });
  }
  for (const { c } of plans) {
    S.flights = S.flights.filter((f) => !(f.cid === c.id && f.st === 'sched' && f.spawned === 0 && (sim.rt.flights.delete(f.id), true)));
    createFlights(sim, c, Math.floor(S.time / DAY), S.time + 170);
  }
  return true;
}
export const gateCenterX = (f) => (f.x + FACILITIES[f.type].w / 2 - GW / 2) * TILE;
