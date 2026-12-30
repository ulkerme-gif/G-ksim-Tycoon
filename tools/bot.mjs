/** Denge ve dayanıklılık testi için basit oyuncu. Yalnızca dispatch() kullanır, hile yapmaz. */
import { FACILITIES, isGate } from '../src/data/facilities.js';
import { AIRCRAFT } from '../src/data/aircraft.js';
import { GW, INNER, PCOLS, PROWS } from '../src/data/world.js';
import { RESEARCH } from '../src/data/research.js';
import { BALANCE } from '../src/data/balance.js';
import { dims } from '../src/sim/grid.js';
import { offerChecks } from '../src/sim/contracts.js';
import { waitEstimate } from '../src/sim/passengers.js';
import { parcelCost, unlocked } from '../src/sim/commands.js';
import { dailyCosts } from '../src/sim/economy.js';

const ZONE = { checkin: [14, 21], kiosk: [14, 21], security: [8, 14], passport: [5, 12], baggage: [14, 21], toilet: [3, 20], seats: [3, 12], cafe: [3, 12], bistro: [3, 14], shop: [3, 14], duty: [3, 14], lounge: [3, 14], plant: [3, 20], art: [3, 20] };

export class Bot {
  /** Darboğazda yer yoksa ya da para bolsa tesisleri yükseltir. */
  upgrade(stage, reserve) {
    const f = this.sim.S.facilities.filter((x) => x.type === stage && x.lv < 3).sort((a, b) => a.lv - b.lv)[0];
    return !!f && this.sim.S.money > reserve * 2 + 60_000 && this.do({ type: 'upgrade', id: f.id });
  }
  constructor(sim, log = () => {}) {
    this.sim = sim;
    this.log = log;
  }
  do(cmd) {
    const r = this.sim.dispatch(cmd);
    if (r.ok) this.log(`${cmd.type} ${cmd.ftype || cmd.id || cmd.role || ''}`);
    return r.ok;
  }
  n(t) {
    return this.sim.S.facilities.filter((f) => f.type === t).length;
  }
  spot(type) {
    const G = this.sim.grid;
    if (isGate(type)) {
      for (let x = 0; x < GW; x++) if (G.canPlace(type, x, 0, 0).ok && (x + 2 - FACILITIES[type].span / 2) % 4 === 0) return { x, z: 0, r: 0 };
      return null;
    }
    const [z0, z1] = ZONE[type];
    for (let z = z0; z <= z1; z++) for (let x = 0; x < GW; x++) {
      const r = 0;
      const s = dims(type, r);
      // çevresinde bir kare koridor kalsın
      let ok = true;
      const back = FACILITIES[type].through ? 2 : 1, front = FACILITIES[type].stage && FACILITIES[type].stage !== 'seat' ? 3 : 1;
      for (let j = z - back; j < z + s.d + front && ok; j++) for (let i = x - 1; i <= x + s.w && ok; i++) {
        if (j < 2 || j >= INNER || i < 0 || i >= GW) continue;
        if (G.occ[j * GW + i]) ok = false;
      }
      if (ok && G.canPlace(type, x, z, r).ok) return { x, z, r };
    }
    return null;
  }
  build(type, reserve = 0) {
    const S = this.sim.S;
    if (!unlocked(this.sim, type).ok || S.money < FACILITIES[type].cost + reserve) return false;
    const p = this.spot(type);
    if (!p) {
      this.full = true;
      return false;
    }
    return this.do({ type: 'build', ftype: type, ...p });
  }
  parcel(reserve = 0) {
    const S = this.sim.S;
    if (S.money < parcelCost(this.sim) + reserve) return false;
    // sütun sütun genişle
    const own = [];
    for (let c = 0; c < PCOLS; c++) for (let r = 0; r < PROWS; r++) if (!S.parcels[r * PCOLS + c]) own.push({ p: r * PCOLS + c, s: Math.abs(c - 5.5) * 10 + r });
    own.sort((a, b) => a.s - b.s);
    return own.length > 0 && this.do({ type: 'buyParcel', p: own[0].p });
  }
  /** Saatte bir çağrılır. */
  step() {
    const sim = this.sim, S = sim.S;
    if (S.event) this.do({ type: 'answerEvent', choice: 0 }) || this.do({ type: 'answerEvent', choice: 1 });
    this.full = false;
    for (const [t, n] of [['checkin', 1], ['security', 1], ['gateS', 1], ['baggage', 1]]) if (this.n(t) < n) this.build(t);
    const reserve = 15_000 + dailyCosts(sim).upkeep * 0.5;
    if (!S.staff.some((s) => s.role === 'cleaner') && S.contracts.length) this.do({ type: 'hire', role: 'cleaner' });
    if (!S.staff.some((s) => s.role === 'tech') && S.totals.flights > 2) this.do({ type: 'hire', role: 'tech' });
    if (this.n('toilet') < 1) this.build('toilet');
    if (this.n('seats') < 1) this.build('seats');
    if (S.tier >= 3 && this.n('passport') < 1) this.build('passport', reserve);
    // anlaşmalar: ücreti yüksek olan önce
    for (const o of [...S.offers].sort((a, b) => b.fee - a.fee)) if (offerChecks(sim, o).every((c) => c.ok)) this.do({ type: 'acceptOffer', id: o.id });
    const seats = S.contracts.reduce((a, c) => a + c.slots.length * AIRCRAFT[c.size].seats, 0);
    // pist dolduğunda küçük uçak anlaşmalarını büyüklere yer açmak için bitir
    const ops = S.contracts.reduce((a, c) => a + c.slots.length, 0);
    if (ops >= (S.site.runway2 ? 40 : 19) && S.offers.some((o) => o.size !== 'S')) {
      const c = S.contracts.find((x) => x.size === 'S');
      if (c) this.do({ type: 'cancelContract', id: c.id });
    }
    // darboğazlar
    for (const st of ['checkin', 'security', 'passport', 'baggage']) {
      const fs = S.facilities.filter((f) => f.type === st);
      if (fs.length && Math.min(...fs.map((f) => waitEstimate(sim, f))) > (st === 'baggage' ? 9 : 12)) this.build(st, reserve) || this.upgrade(st, reserve);
    }
    if (this.n('cafe') < 1 + seats / 260) this.build('cafe', reserve);
    if (this.n('toilet') < 1 + seats / 350) this.build('toilet', reserve);
    if (this.n('seats') < 1 + seats / 55) this.build('seats', reserve);
    if (this.n('plant') < 3 + seats / 90) this.build('plant', reserve);
    if (this.n('shop') < seats / 260) this.build('shop', reserve);
    if (S.contracts.some((c) => c.intl) && this.n('duty') < 1 + seats / 700) this.build('duty', reserve);
    if (this.n('art') < seats / 260) this.build('art', reserve);
    if (S.tier >= 4 && this.n('lounge') < 1) this.build('lounge', reserve);
    if (S.tier >= 4) for (const f of S.facilities) if (isGate(f.type) && f.lv < 2 && S.money > 700_000) this.do({ type: 'upgrade', id: f.id });
    if (S.staff.filter((s) => s.role === 'cleaner').length < 1 + seats / 260) this.do({ type: 'hire', role: 'cleaner' });
    if (S.staff.filter((s) => s.role === 'tech').length < 1 + S.facilities.length / 45) this.do({ type: 'hire', role: 'tech' });
    if (!S.research.cur) {
      const r = RESEARCH.filter((x) => x.tier <= S.tier && !S.research.done.includes(x.id) && x.req.every((q) => S.research.done.includes(q))).sort((a, b) => a.cost - b.cost)[0];
      if (r && S.money > r.cost + reserve) this.do({ type: 'research', id: r.id });
    }
    if (S.site.runway < 2 && S.tier >= 2 && S.money > BALANCE.runway[2] + reserve) this.do({ type: 'upgradeRunway' });
    if (S.site.runway === 2 && S.tier >= 4 && S.site.runway2 && S.money > BALANCE.runway[3] + reserve) this.do({ type: 'upgradeRunway' });
    if (S.tier >= 4 && !S.site.runway2 && S.money > BALANCE.runway2 + reserve) this.do({ type: 'buildRunway2' });
    // kapılar: kullanım yüksekse yenisi
    const used = S.contracts.reduce((a, c) => a + c.slots.length, 0);
    const gates = S.facilities.filter((f) => isGate(f.type)).length;
    const saving = S.tier >= 4 && !S.site.runway2;
    const wantGate = S.tier >= 4 && S.site.runway >= 3 && this.n('gateL') < 3 ? 'gateL' : S.tier >= 2 && S.site.runway >= 2 ? 'gateM' : 'gateS';
    if (saving && gates >= 5) return;
    if ((used >= gates * 3 || !this.n(wantGate)) && !(wantGate === 'gateS' && gates >= 2 && S.tier >= 2)) {
      if (!this.build(wantGate, reserve) && this.full) this.parcel(FACILITIES[wantGate].cost * 0.6 + reserve);
    } else if (this.full) this.parcel(reserve * 2);
  }
}
