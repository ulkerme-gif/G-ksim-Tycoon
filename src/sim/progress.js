/** Kademe, görev, günlük hedef, araştırma ve olay sistemleri. */
import { DAY } from '../data/world.js';
import { TIERS, MISSIONS, DAILY } from '../data/progression.js';
import { FACILITIES, isGate } from '../data/facilities.js';
import { researchById } from '../data/research.js';
import { EVENTS } from '../data/events.js';
import { projectById } from '../data/career.js';
import { rand } from '../core/rng.js';
import { avgIncome, earn, pay } from './economy.js';

export function metric(sim, key) {
  const S = sim.S;
  if (key.startsWith('n:')) return S.facilities.filter((f) => f.type === key.slice(2)).length;
  if (key.startsWith('u:')) return Math.max(0,...S.facilities.filter(f=>f.type===key.slice(2)).map(f=>f.lv));
  const gates = (min) => S.facilities.filter((f) => isGate(f.type) && 'SML'.indexOf(FACILITIES[f.type].size) >= min).length;
  switch (key) {
    case 'paxTotal': return S.totals.pax;
    case 'rating': return sim.rating();
    case 'gates': return gates(0);
    case 'gatesM': return gates(1);
    case 'gatesL': return gates(2);
    case 'research': return S.research.done.length;
    case 'contracts': return S.contracts.length;
    case 'contractsIntl': return S.contracts.filter((c) => c.intl).length;
    case 'contractsM': return S.contracts.filter(c=>c.size!=='S').length;
    case 'runway2': return +!!S.site.runway2;
    case 'clean': return Math.round(cleanliness(sim)*100);
    case 'retailPeak': return Math.max(S.today.inc.retail||0,...S.history.map(h=>h.incBy.retail||0),0);
    case 'dayPax': return Math.max(S.today.pax, ...S.history.map((h) => h.pax), 0);
    case 'comfortSet': return Math.min(1, metric(sim, 'n:toilet')) + Math.min(1, metric(sim, 'n:seats'));
    case 'staffSet': return +S.staff.some((s) => s.role === 'cleaner') + +S.staff.some((s) => s.role === 'tech');
    case 'flightsTotal': return S.totals.flights;
    case 'tier': return S.tier;
    case 'runway': return S.site.runway;
    // günlük
    case 'pax': return S.today.pax;
    case 'ontime': return S.today.ontime;
    case 'retail': return Math.round(S.today.inc.retail || 0);
    case 'happy': return S.today.happy;
    default: return 0;
  }
}
export function tierNeeds(sim, n) {
  const t = TIERS[n - 1];
  return t ? Object.entries(t.need).map(([key, want]) => ({ key, want, have: metric(sim, key), ok: metric(sim, key) >= want })) : [];
}
export function newDaily(sim) {
  const S = sim.S;
  const flights = S.contracts.reduce((a, c) => a + c.slots.length, 0);
  const last = S.history[S.history.length - 1];
  const pool = [...DAILY];
  S.daily = [];
  while (S.daily.length < 3 && pool.length) {
    const d = pool.splice(Math.floor(rand(S) * pool.length), 1)[0];
    let n = d.base;
    if (d.share) n = Math.max(2, flights * d.share);
    else if (last) n = Math.max(d.base, ({ pax: last.pax, retail: last.incBy.retail || 0, happy: last.pax * 0.6 })[d.key] * d.grow);
    n = Math.max(d.round, Math.round(n / d.round) * d.round);
    S.daily.push({ key: d.key, n, reward: Math.round((avgIncome(sim) * 0.06) / 500) * 500, done: 0 });
  }
}
export const dailyText = (g) => DAILY.find((d) => d.key === g.key).text(g.n);

export function tickProgress(sim) {
  const S = sim.S;
  // görev zinciri
  const m = MISSIONS[S.mission];
  if (m && metric(sim, m.key) >= m.n) {
    S.mission++;
    earn(sim, m.reward, 'bonus');
    sim.log(`Görev tamam: ${m.text}`, 'good');
    sim.bus.emit('mission', { id: m.id, reward: m.reward });
  }
  for (const g of S.daily) {
    if (g.done || metric(sim, g.key) < g.n) continue;
    g.done = 1;
    earn(sim, g.reward, 'bonus');
    sim.log(`Günlük hedef: ${dailyText(g)}`, 'good');
    sim.bus.emit('daily', { key: g.key, reward: g.reward });
  }
  // Optional career project: progress comes from the live simulation.
  const active=projectById(S.career?.active);
  if(active && !S.career.done.includes(active.id) && active.needs.every(([key,n])=>metric(sim,key)>=n)){
    S.career.done.push(active.id);
    S.career.active=null;
    earn(sim,active.grant,'bonus');
    sim.refreshMods();
    sim.log(`Yatırım tamamlandı: ${active.name} · ${active.benefit}`,'good');
    sim.bus.emit('project',{id:active.id,reward:active.grant});
  }
  // kademe
  if (S.tier < TIERS.length && tierNeeds(sim, S.tier + 1).every((n) => n.ok)) {
    S.tier++;
    const t = TIERS[S.tier - 1];
    earn(sim, t.reward, 'bonus');
    sim.log(`Yeni kademe: ${t.name}`, 'good');
    sim.bus.emit('tier', { tier: S.tier });
    if (S.tier === TIERS.length) S.won = true;
  }
  // araştırma
  const R = S.research;
  if (R.cur && S.time >= R.cur.until) {
    const r = researchById(R.cur.id);
    R.done.push(r.id);
    R.cur = null;
    sim.refreshMods();
    sim.log(`Araştırma tamamlandı: ${r.name}`, 'good');
    sim.bus.emit('research', { id: r.id });
  }
}

// ---------------------------------------------------------------- olaylar
export function cleanliness(sim) {
  const G = sim.grid, D = sim.S.dirt;
  let n = 0, bad = 0;
  for (let k = 0; k < D.length; k++) if (G.walk[k] && k < 96 * 24) n++, bad += Math.min(1, D[k] / 90);
  return n ? Math.max(0, 1 - (bad / n) * 5) : 1;
}
export function tickEvents(sim) {
  const S = sim.S;
  if (S.weather.k !== 'clear' && S.time >= S.weather.until) {
    S.weather = { k: 'clear', until: 0 };
    sim.log('Hava açıldı', 'info');
    sim.bus.emit('weather', { k: 'clear' });
  }
  if (S.event && S.time >= S.event.until) answerEvent(sim, EVENTS.find((e) => e.id === S.event.id).choices.length - 1);
  if (S.event || S.time < S.nextEvent) return;
  const day = Math.floor(S.time / DAY);
  S.nextEvent = (day + 1 + Math.floor(rand(S) * 2)) * DAY + 420 + Math.floor(rand(S) * 600);
  if (!S.contracts.length) return;
  const pool = EVENTS.filter((e) => e.tier <= S.tier && e.id !== S.lastEvent);
  let r = rand(S) * pool.reduce((a, e) => a + e.weight, 0);
  const e = pool.find((x) => (r -= x.weight) <= 0) || pool[0];
  startEvent(sim, e);
}
export function startEvent(sim, e) {
  const S = sim.S;
  S.lastEvent = e.id;
  if (e.auto) {
    S.weather = { k: e.auto.weather, until: S.time + e.auto.min };
    if (e.auto.weather === 'storm') for (const f of S.flights) if (['sched', 'hold', 'deboard', 'service', 'board', 'ready'].includes(f.st) && f.arr < S.time + e.auto.min + 60) f.wx = (f.wx || 0) + e.auto.min;
    sim.log(`${e.title}: ${e.text}`, 'warn');
    sim.bus.emit('weather', { k: e.auto.weather });
  } else S.event = { id: e.id, until: S.time + 240 };
  sim.bus.emit('event', { id: e.id });
}
export function answerEvent(sim, i) {
  const S = sim.S;
  const e = S.event && EVENTS.find((x) => x.id === S.event.id);
  const c = e && e.choices[i];
  if (!c) return { ok: false, reason: 'Geçerli bir olay yok' };
  const x = c.fx, inc = avgIncome(sim);
  if (x.money < 0 && S.money < -x.money * inc) return { ok: false, reason: 'Yeterli para yok' };
  S.event = null;
  if (x.money > 0) earn(sim, x.money * inc, 'event');
  if (x.money < 0) pay(sim, -x.money * inc, 'event');
  const mod = (m) => S.mods.push({ k: m.k, v: m.v, until: S.time + m.min, src: e.title });
  if (x.mod) mod(x.mod);
  if (x.rel) for (const id of Object.keys(S.rel)) sim.addRel(id, x.rel);
  if (x.clean) S.dirt.fill(0);
  let note = '';
  if (x.gamble) {
    const win = sim.rating() >= x.gamble.minRating;
    mod(win ? x.gamble.win : x.gamble.lose);
    note = win ? 'Çekim çok beğenildi' : 'Yorumlar olumsuz';
  }
  if (x.cleanCheck) {
    const ok = cleanliness(sim) > 0.7;
    if (ok) earn(sim, x.cleanCheck * inc, 'event');
    else pay(sim, x.cleanCheck * inc, 'event');
    note = ok ? 'Denetim başarılı' : 'Denetimden ceza çıktı';
  }
  sim.refreshMods();
  sim.log(`${e.title}: ${note || c.label}`, 'info');
  return { ok: true, note };
}
