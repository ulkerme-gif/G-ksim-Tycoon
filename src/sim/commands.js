/** Oyuncu komutları. Her biri { ok:true,... } ya da { ok:false, reason } döndürür; durum yalnızca buradan değişir. */
import { PARCEL, PCOLS, PROWS } from '../data/world.js';
import { FACILITIES, MAX_LEVEL, isGate } from '../data/facilities.js';
import { BALANCE } from '../data/balance.js';
import { researchById } from '../data/research.js';
import { earn, trySpend } from './economy.js';
import { centerOf } from './grid.js';
import { replan } from './flights.js';
import { acceptOffer, endContract } from './contracts.js';
import { answerEvent } from './progress.js';
import { hireStaff } from './staff.js';
import { release } from './passengers.js';

const no = (reason) => ({ ok: false, reason });
const POOR = 'Yeterli para yok';
const get = (sim, id) => sim.grid.byId.get(id);

export function unlocked(sim, type) {
  const F = FACILITIES[type];
  if (sim.S.tier < F.tier) return { ok: false, reason: `${F.tier}. kademede açılır` };
  if (F.research && !sim.S.research.done.includes(F.research)) return { ok: false, reason: `Araştırma: ${researchById(F.research).name}` };
  return { ok: true };
}
export const parcelCost = (sim) => Math.round((BALANCE.parcelBase * BALANCE.parcelGrow ** (sim.S.parcels.reduce((a, b) => a + b, 0) - 6)) / 1000) * 1000;
export const upgradeCost = (f) => Math.round((FACILITIES[f.type].cost * BALANCE.upgradeCost * f.lv) / 500) * 500;
export const sellValue = (f) => Math.round(FACILITIES[f.type].cost * BALANCE.sellBack * (1 + 0.4 * (f.lv - 1)));
export function canUpgrade(sim, f) {
  const F = FACILITIES[f.type];
  if (f.lv >= (isGate(f.type) ? 2 : MAX_LEVEL)) return no('En üst kademe');
  if (f.type === 'seats') return no('Yükseltilemez');
  if (isGate(f.type)) {
    if (F.size === 'S') return no('S kapılarda köprü kullanılmaz');
    if (!sim.S.research.done.includes('jetway')) return no('Araştırma: Yolcu köprüsü');
  }
  return { ok: true };
}
/** Taşınan/kaldırılan tesisteki yolcuları serbest bırakır. */
function evict(sim, f) {
  for (const id of [...f.q, ...f.sv.map((s) => s.a)]) {
    const a = sim.rt.agents.get(id);
    if (a) release(sim, a), (a.st = 'free');
  }
  for (const a of sim.S.agents) if (a.f === f.id) a.f = 0, (a.st = 'free');
}
const busyGate = (sim, f) => isGate(f.type) && sim.S.flights.some((x) => x.gate === f.id && (x.ac || (x.spawned > 0 && x.st !== 'gone' && x.st !== 'cancel')));

/** Kapı devre dışı kalabiliyor mu: seferler öteki kapılara sığmalı. */
function freeGate(sim, f) {
  if (busyGate(sim, f)) return no('Kapıda uçuş var; önce kalkmasını bekleyin');
  const on = f.on;
  f.on = 0;
  if (!replan(sim, f.id)) {
    f.on = on;
    return no('Seferler öteki kapılara sığmıyor; önce bir anlaşmayı bitirin');
  }
  f.on = on;
  return { ok: true };
}

export const COMMANDS = {
  /** { ftype, x, z, r } */
  build(sim, { ftype, x, z, r = 0 }) {
    const F = FACILITIES[ftype];
    if (!F) return no('Bilinmeyen tesis');
    const u = unlocked(sim, ftype);
    if (!u.ok) return u;
    const p = sim.grid.canPlace(ftype, x, z, r);
    if (!p.ok) return p;
    if (!trySpend(sim, F.cost, 'build')) return no(POOR);
    const f = { id: sim.S.seq++, type: ftype, x, z, r, lv: 1, on: 1, cond: 100, broken: 0, down: 0, q: [], sv: [], served: 0, inc: 0 };
    sim.S.facilities.push(f);
    sim.layoutChanged();
    sim.bus.emit('built', { id: f.id, type: ftype, ...centerOf(f) });
    return { ok: true, id: f.id };
  },
  move(sim, { id, x, z, r = 0 }) {
    const f = get(sim, id);
    if (!f) return no('Tesis yok');
    const p = sim.grid.canPlace(f.type, x, z, r, id);
    if (!p.ok) return p;
    if (busyGate(sim, f)) return no('Kapıda uçuş var; önce kalkmasını bekleyin');
    const cost = Math.round(FACILITIES[f.type].cost * 0.05);
    if (!trySpend(sim, cost, 'build')) return no(POOR);
    evict(sim, f);
    Object.assign(f, { x, z, r });
    sim.layoutChanged();
    return { ok: true };
  },
  sell(sim, { id }) {
    const f = get(sim, id);
    if (!f) return no('Tesis yok');
    if (isGate(f.type)) {
      const g = freeGate(sim, f);
      if (!g.ok) return g;
    }
    evict(sim, f);
    sim.S.facilities = sim.S.facilities.filter((o) => o !== f);
    earn(sim, sellValue(f), 'sale');
    sim.layoutChanged();
    sim.bus.emit('sold', { id });
    return { ok: true };
  },
  upgrade(sim, { id }) {
    const f = get(sim, id);
    if (!f) return no('Tesis yok');
    const c = canUpgrade(sim, f);
    if (!c.ok) return c;
    if (!trySpend(sim, upgradeCost(f), 'build')) return no(POOR);
    f.lv++;
    f.cond = 100;
    f.broken = 0;
    sim.grid.rebuild();
    sim.bus.emit('upgraded', { id, lv: f.lv });
    return { ok: true };
  },
  toggle(sim, { id }) {
    const f = get(sim, id);
    if (!f) return no('Tesis yok');
    if (isGate(f.type) && f.on) {
      const g = freeGate(sim, f);
      if (!g.ok) return g;
    }
    f.on = f.on ? 0 : 1;
    if (!f.on) evict(sim, f);
    return { ok: true, on: f.on };
  },
  /** { p } parsel numarası (satır × 12 + sütun) */
  buyParcel(sim, { p }) {
    const S = sim.S;
    if (!(p >= 0 && p < PCOLS * PROWS) || S.parcels[p]) return no('Bu parsel alınamaz');
    const c = p % PCOLS, r = Math.floor(p / PCOLS);
    const near = [[c - 1, r], [c + 1, r], [c, r - 1], [c, r + 1]].some(([a, b]) => a >= 0 && b >= 0 && a < PCOLS && b < PROWS && S.parcels[b * PCOLS + a]);
    if (!near) return no('Parsel terminale bitişik olmalı');
    if (!trySpend(sim, parcelCost(sim), 'site')) return no(POOR);
    S.parcels[p] = 1;
    sim.layoutChanged();
    sim.bus.emit('parcel', { p, x: c * PARCEL, z: r * PARCEL });
    return { ok: true };
  },
  upgradeRunway(sim) {
    const S = sim.S, n = S.site.runway + 1;
    if (n > 3) return no('En üst kademe');
    if (S.tier < (n === 2 ? 2 : 4)) return no(`${n === 2 ? 2 : 4}. kademede açılır`);
    if (!trySpend(sim, BALANCE.runway[n], 'site')) return no(POOR);
    S.site.runway = n;
    sim.bus.emit('site', { runway: n });
    return { ok: true };
  },
  buildRunway2(sim) {
    const S = sim.S;
    if (S.site.runway2) return no('Zaten var');
    if (S.tier < 4) return no('4. kademede açılır');
    if (!trySpend(sim, BALANCE.runway2, 'site')) return no(POOR);
    S.site.runway2 = 1;
    sim.bus.emit('site', { runway2: 1 });
    return { ok: true };
  },
  hire(sim, { role }) {
    const R = BALANCE.staff[role];
    if (!R) return no('Bilinmeyen görev');
    if (!trySpend(sim, R.hire, 'wages')) return no(POOR);
    return { ok: true, id: hireStaff(sim, role).id };
  },
  fire(sim, { id }) {
    const n = sim.S.staff.length;
    sim.S.staff = sim.S.staff.filter((s) => s.id !== id);
    return n === sim.S.staff.length ? no('Personel yok') : { ok: true };
  },
  acceptOffer: (sim, { id }) => acceptOffer(sim, id),
  declineOffer(sim, { id }) {
    sim.S.offers = sim.S.offers.filter((o) => o.id !== id);
    return { ok: true };
  },
  cancelContract(sim, { id }) {
    const c = sim.S.contracts.find((x) => x.id === id);
    if (!c) return no('Anlaşma yok');
    endContract(sim, c, 'anlaşma sizin isteğinizle bitti', true);
    return { ok: true };
  },
  research(sim, { id }) {
    const S = sim.S, r = researchById(id);
    if (!r || S.research.done.includes(id)) return no('Araştırılamaz');
    if (S.research.cur) return no('Süren bir araştırma var');
    if (S.tier < r.tier) return no(`${r.tier}. kademede açılır`);
    const miss = r.req.find((q) => !S.research.done.includes(q));
    if (miss) return no(`Önce: ${researchById(miss).name}`);
    if (!trySpend(sim, r.cost, 'research')) return no(POOR);
    S.research.cur = { id, from: S.time, until: S.time + r.time };
    return { ok: true };
  },
  loan(sim, { amount = BALANCE.loanStep }) {
    const S = sim.S;
    if (!(amount > 0) || S.loan + amount > BALANCE.loanLimit[S.tier]) return no('Kredi sınırına ulaşıldı');
    S.loan += amount;
    S.money += amount;
    return { ok: true };
  },
  repay(sim, { amount = BALANCE.loanStep }) {
    const S = sim.S, a = Math.min(amount, S.loan);
    if (!(a > 0)) return no('Borç yok');
    if (S.money < a) return no(POOR);
    S.loan -= a;
    S.money -= a;
    return { ok: true };
  },
  answerEvent: (sim, { choice }) => answerEvent(sim, choice),
  setPrice(sim, { level }) {
    if (!BALANCE.prices[level]) return no('Bilinmeyen fiyat düzeyi');
    sim.S.policy.price = level;
    return { ok: true };
  },
  rename(sim, { name }) {
    const n = String(name || '').trim().slice(0, 32);
    if (!n) return no('Ad boş olamaz');
    sim.S.name = n;
    return { ok: true };
  },
};
