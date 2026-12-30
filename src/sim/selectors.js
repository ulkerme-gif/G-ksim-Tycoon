/**
 * Arayüz için salt okunur görünüm verileri. Arayüz S'yi doğrudan yorumlamak yerine bunları kullanmalı;
 * böylece simülasyonun iç yapısı değişse de arayüz bozulmaz.
 */
import { DAY, PCOLS, PROWS } from '../data/world.js';
import { FACILITIES, isGate } from '../data/facilities.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { airlineById } from '../data/airlines.js';
import { RESEARCH, researchById } from '../data/research.js';
import { TIERS, MISSIONS, METRIC_NAMES } from '../data/progression.js';
import { BALANCE } from '../data/balance.js';
import { EVENTS } from '../data/events.js';
import { PROJECTS } from '../data/career.js';
import { FLIGHT_STATUS } from './flights.js';
import { THOUGHTS, waitEstimate } from './passengers.js';
import { dailyCosts, facilityUpkeep, sum } from './economy.js';
import { canUpgrade, expressOption, parcelCost, sellValue, unlocked, upgradeCost } from './commands.js';
import { offerChecks } from './contracts.js';
import { cleanliness, dailyText, metric, tierNeeds } from './progress.js';

const GOOD = new Set(['pretty', 'good']);

export function hud(sim) {
  const S = sim.S;
  const needs = tierNeeds(sim, S.tier + 1);
  return {
    name: S.name, money: S.money, net: sum(S.today.inc) - sum(S.today.exp), day: sim.day(), time: S.time % DAY, rating: sim.rating(), sat: S.sat, punct: S.punct,
    tier: S.tier, tierName: TIERS[S.tier - 1].name, tierProgress: needs.length ? needs.reduce((a, n) => a + Math.min(1, n.have / n.want), 0) / needs.length : 1,
    weather: S.weather.k, pax: S.agents.length * 5, over: S.over, won: S.won,
  };
}
export function mission(sim) {
  const m = MISSIONS[sim.S.mission];
  return m ? { ...m, have: metric(sim, m.key), index: sim.S.mission + 1, total: MISSIONS.length } : null;
}
export function buildCatalog(sim) {
  return Object.entries(FACILITIES).map(([type, F]) => {
    const u = unlocked(sim, type);
    return { type, name: F.name, cat: F.cat, desc: F.desc, cost: F.cost, upkeep: F.upkeep, w: F.w, d: F.d, span: F.span, locked: u.ok ? null : u.reason, affordable: sim.S.money >= F.cost };
  });
}
/** Sorunlar önem sırasıyla: { id, kind, text, facility? } */
export function alerts(sim) {
  const S = sim.S, G = sim.grid, out = [];
  const add = (id, kind, text, extra) => out.push({ id, kind, text, ...extra });
  if (S.money < 0) add('debt', 'bad', 'Kasa ekside');
  for (const f of S.facilities) {
    const F = FACILITIES[f.type];
    if (f.broken) add('b' + f.id, 'bad', `${F.name} arızalı`, { facility: f.id });
    if (F.stage && f.on && G.doors.length) {
      const a = G.info(f).access;
      if (!G.doors.some((d) => G.field(a.tx, a.tz)[d.tz * 96 + d.tx] < Infinity)) add('u' + f.id, 'bad', `${F.name} girişine ulaşılamıyor`, { facility: f.id });
    }
    if (f.q.length >= 9) add('q' + f.id, 'warn', `${F.name}: ${f.q.length * 5} kişilik kuyruk`, { facility: f.id });
  }
  const hold = S.flights.filter((f) => f.st === 'hold').length;
  if (hold > 1) add('hold', 'warn', `${hold} uçak havada bekliyor`);
  if (cleanliness(sim) < 0.75) add('dirt', 'warn', 'Terminal kirli; temizlikçi alın');
  if (S.contracts.some((c) => c.intl) && !S.facilities.some((f) => f.type === 'passport')) add('pp', 'bad', 'Dış hat için pasaport kontrol yok');
  return out.sort((a, b) => (a.kind === 'bad' ? 0 : 1) - (b.kind === 'bad' ? 0 : 1)).slice(0, 5);
}
export function thoughts(sim, n = 5) {
  return Object.entries(sim.S.thoughts).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => ({ key: k, text: THOUGHTS[k] || k, n: Math.round(v), good: GOOD.has(k) }));
}
export function facility(sim, id) {
  const f = sim.grid.byId.get(id);
  if (!f) return null;
  const F = FACILITIES[f.type], up = canUpgrade(sim, f);
  const gate = isGate(f.type);
  const fl = gate ? sim.S.flights.filter((x) => x.gate === id && x.st !== 'gone' && x.st !== 'cancel').slice(0, 3).map((x) => flightRow(sim, x)) : null;
  return {
    id, type: f.type, name: F.name, desc: F.desc, level: f.lv, on: !!f.on, broken: !!f.broken, condition: Math.round(f.cond), upkeep: Math.round(facilityUpkeep(f)), served: (f.served || 0) * 5, income: f.inc || 0,
    queue: f.q.length * 5, serving: f.sv.length * 5, wait: F.stage && !gate && F.stage !== 'seat' ? Math.round(waitEstimate(sim, f) * 1.5) : null, wears: !!F.wear,
    upgrade: up.ok ? { cost: upgradeCost(f), ok: sim.S.money >= upgradeCost(f) } : { reason: up.reason }, sell: sellValue(f), flights: fl,
  };
}
export function flightRow(sim, f) {
  const al = airlineById(f.al);
  const T = Math.max(0, f.exp);
  return { id: f.id, code: f.code, airline: al.name, color: al.color, city: f.city, intl: f.intl, size: f.size, arr: f.arr, dep: f.dep, late: f.late || T, st: f.st, status: FLIGHT_STATUS[f.st], boarded: f.boarded * 5, pax: f.depN * 5, missed: f.missed * 5, gate: f.gate, gateNo: gateNo(sim, f.gate), flying: !!f.ac, express:expressOption(sim,f) };
}
export function gateNo(sim, id) {
  const g = sim.S.facilities.filter((f) => isGate(f.type)).sort((a, b) => a.x - b.x);
  return g.findIndex((f) => f.id === id) + 1;
}
/** Süren ve yaklaşan uçuşlar; ardından bugün kalkanlar. */
export function flightBoard(sim) {
  const act = (f) => f.st !== 'gone' && f.st !== 'cancel';
  const L = sim.S.flights;
  return { active: L.filter(act).slice(0, 24).map((f) => flightRow(sim, f)), done: L.filter((f) => !act(f)).slice(-8).reverse().map((f) => flightRow(sim, f)) };
}
export function offers(sim) {
  return sim.S.offers.map((o) => {
    const al = airlineById(o.al), checks = offerChecks(sim, o), T = AIRCRAFT[o.size];
    const per = T.landing * o.fee + T.seats * 0.8 * (o.intl ? BALANCE.paxFeeIntl : BALANCE.paxFee) * o.fee;
    return { ...o, airline: al.name, color: al.color, color2: al.color2, plane: T.name, checks, ok: checks.every((c) => c.ok), daily: Math.round(per * o.perDay), rel: Math.round(sim.S.rel[o.al]), left: Math.max(0, o.until - sim.S.time) };
  });
}
export function contracts(sim) {
  return sim.S.contracts.map((c) => {
    const al = airlineById(c.al);
    return { id: c.id, airline: al.name, color: al.color, color2: al.color2, city: c.city, intl: c.intl, size: c.size, perDay: c.slots.length, left: c.left, rel: Math.round(sim.S.rel[c.al]), slots: c.slots.map((s) => ({ arr: s.arr, dep: s.dep, gate: gateNo(sim, s.gate) })) };
  });
}
export function research(sim) {
  const S = sim.S, R = S.research;
  return RESEARCH.map((r) => {
    const done = R.done.includes(r.id), cur = R.cur?.id === r.id;
    const miss = r.req.find((q) => !R.done.includes(q));
    return { ...r, done, cur, progress: cur ? (S.time - R.cur.from) / (R.cur.until - R.cur.from) : 0, locked: done || cur ? null : S.tier < r.tier ? `${r.tier}. kademe` : miss ? `Önce: ${researchById(miss).name}` : R.cur ? 'Laboratuvar dolu' : null, affordable: S.money >= r.cost };
  });
}
export function goals(sim) {
  const S = sim.S, next = TIERS[S.tier];
  return {
    tier: S.tier, name: TIERS[S.tier - 1].name, next: next ? { ...next, needs: tierNeeds(sim, next.n).map((n) => ({ ...n, name: METRIC_NAMES[n.key] })) } : null,
    daily: S.daily.map((g) => ({ text: dailyText(g), n: g.n, have: metric(sim, g.key), reward: g.reward, done: !!g.done })), tiers: TIERS,
  };
}
export function projects(sim) {
 const S=sim.S;
 return PROJECTS.map(p=>({...p,done:S.career.done.includes(p.id),active:S.career.active===p.id,locked:S.tier<p.tier,
  goals:p.needs.map(([key,want,label])=>({key,label,want,have:metric(sim,key),ok:metric(sim,key)>=want}))}));
}
export function operations(sim) {
 const S=sim.S,open=S.flights.filter(f=>!['gone','cancel'].includes(f.st));
 const focus=open.find(f=>f.ac)||open.find(f=>f.arr>=S.time-30)||open[0];
 return {pax:S.agents.length*5,total:S.totals.pax,flights:S.today.flights,ontime:S.today.flights?S.today.ontime/S.today.flights:null,next:focus?{...flightRow(sim,focus),minutes:Math.max(0,Math.ceil(focus.arr-S.time))}:null,hasContract:S.contracts.length>0};
}
export function finance(sim) {
  const S = sim.S;
  return { today: S.today, history: S.history, costs: dailyCosts(sim), loan: S.loan, loanLimit: BALANCE.loanLimit[S.tier], loanRate: BALANCE.loanRate, price: S.policy.price, totals: S.totals };
}
export function site(sim) {
  const S = sim.S, n = S.site.runway + 1;
  return {
    runway: S.site.runway, next: n <= 3 ? { level: n, cost: BALANCE.runway[n], tier: n === 2 ? 2 : 4, locked: S.tier < (n === 2 ? 2 : 4), opens: n === 2 ? 'M sınıfı uçaklar inebilir' : 'L sınıfı uçaklar inebilir' } : null,
    runway2: { built: !!S.site.runway2, cost: BALANCE.runway2, locked: S.tier < 4 }, parcels: S.parcels.reduce((a, b) => a + b, 0), parcelMax: PCOLS * PROWS, parcelCost: parcelCost(sim), slots: S.contracts.reduce((a, c) => a + c.slots.length, 0),
  };
}
/** Satın alınabilir (bitişik) parseller. */
export function buyable(sim) {
  const P = sim.S.parcels, out = [];
  for (let p = 0; p < P.length; p++) {
    if (P[p]) continue;
    const c = p % PCOLS, r = Math.floor(p / PCOLS);
    if ((c && P[p - 1]) || (c < PCOLS - 1 && P[p + 1]) || (r && P[p - PCOLS]) || (r < PROWS - 1 && P[p + PCOLS])) out.push(p);
  }
  return out;
}
export function eventCard(sim) {
  const e = sim.S.event && EVENTS.find((x) => x.id === sim.S.event.id);
  return e ? { id: e.id, title: e.title, text: e.text, choices: e.choices.map((c) => ({ label: c.label, note: c.note })) } : null;
}
export function passenger(sim, id) {
  const a = sim.rt.agents.get(id);
  if (!a) return null;
  const fl = sim.rt.flights.get(a.fl);
  const DO = { go: 'Yürüyor', q: 'Kuyrukta', sv: 'Hizmet alıyor', stand: 'Bekliyor', stuck: 'Yolunu bulamıyor', out: 'Çıkışa gidiyor', plane: a.dir === 'arr' ? 'Uçaktan iniyor' : 'Uçağa biniyor' };
  const TO = { checkin: 'check-in', security: 'güvenlik', passport: 'pasaport', baggage: 'bagaj', gate: 'kapı', wc: 'tuvalet', food: 'yemek', shop: 'mağaza', duty: 'duty free', lounge: 'özel salon', seat: 'oturma' };
  return { id, mood: Math.round(a.mood), doing: DO[a.st] || '', target: TO[a.goal] || '', thought: THOUGHTS[a.th] || null, arriving: a.dir === 'arr', flight: fl ? flightRow(sim, fl) : null };
}
