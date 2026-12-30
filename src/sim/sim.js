/**
 * Simülasyonun tek giriş kapısı. DOM, Three.js ve gerçek zamandan bağımsızdır.
 *   sim.tick()            sabit 0,1 sn adım
 *   sim.dispatch(cmd)     oyuncu komutu → { ok, reason?, ... }
 *   sim.bus.on(tip, fn)   olaylar
 * Durum (sim.S) dışarıdan YALNIZCA okunur.
 */
import { Bus } from '../core/bus.js';
import { DAY, DT, MIN_PER_SEC } from '../data/world.js';
import { FACILITIES } from '../data/facilities.js';
import { researchById } from '../data/research.js';
import { projectById } from '../data/career.js';
import { clamp } from '../core/math.js';
import { createState } from './state.js';
import { Grid } from './grid.js';
import { closeDay, hourly } from './economy.js';
import { tickPassengers } from './passengers.js';
import { tickFacilities } from './service.js';
import { tickStaff } from './staff.js';
import { gateCenterX, onDocked, rollFlights, tickFlights } from './flights.js';
import { dailyContracts, refreshOffers } from './contracts.js';
import { newDaily, tickEvents, tickProgress } from './progress.js';
import { COMMANDS } from './commands.js';

/** Değiştirici anahtarları ve başlangıç değerleri. */
const MOD_BASE = {
  checkinMul: 1, securityMul: 1, passportMul: 1, baggageMul: 1, serviceMul: 1, sepMul: 1, spendMul: 1, upkeepMul: 1, breakMul: 1, landingMul: 1, cleanMul: 1,
  load: 0, online: 0, offers: 0, fogProof: 0,
};

export class Sim {
  constructor(state = createState(), bus = new Bus()) {
    this.S = state;
    state.career ||= {active:null,done:[]};
    this.bus = bus;
    this.grid = new Grid(state);
    // hızlı erişim dizinleri; kaydedilmez
    this.rt = {
      agents: new Map(state.agents.map((a) => [a.id, a])),
      flights: new Map(state.flights.map((f) => [f.id, f])),
      inbound: new Map(),
    };
    this.refreshMods();
    if (!state.offers.length && state.tick === 0) {
      refreshOffers(this);
      newDaily(this);
    }
  }
  F(f) {
    return FACILITIES[f.type];
  }
  gateX(id) {
    const f = this.grid.byId.get(id);
    return f ? gateCenterX(f) : 0;
  }
  mod(k) {
    return this.mods[k];
  }
  refreshMods() {
    const m = { ...MOD_BASE };
    const put = (k, v) => (m[k] = k.endsWith('Mul') ? m[k] * v : m[k] + v);
    for (const id of this.S.research.done) for (const [k, v] of Object.entries(researchById(id)?.effects || {})) put(k, v);
    for (const id of this.S.career?.done||[]) for (const [k,v] of Object.entries(projectById(id)?.effects||{})) put(k,v);
    for (const x of this.S.mods) put(x.k, x.v);
    this.mods = m;
  }
  day() {
    return Math.floor(this.S.time / DAY) + 1;
  }
  /** 0–5 yıldız. */
  rating() {
    const S = this.S;
    const variety = new Set(S.facilities.map((f) => f.type)).size;
    return clamp((S.sat / 100) * 3.3 + S.punct * 1.1 + Math.min(0.6, variety * 0.045), 0, 5);
  }
  addRel(al, v) {
    if (al && this.S.rel[al] !== undefined) this.S.rel[al] = clamp(this.S.rel[al] + v, 0, 100);
  }
  log(text, kind = 'info', ref) {
    const e = { t: Math.floor(this.S.time), text, kind, ...ref };
    this.S.log.unshift(e);
    if (this.S.log.length > 40) this.S.log.pop();
    this.bus.emit('log', e);
  }
  onDocked(fl) {
    onDocked(this, fl);
  }
  layoutChanged() {
    this.grid.rebuild();
    for (const a of this.S.agents) a.wp = 0;
    for (const s of this.S.staff) s.wp = 0;
    this.bus.emit('layout', {});
  }
  /** @param {{type:string}} cmd */
  dispatch(cmd) {
    const fn = COMMANDS[cmd.type];
    if (!fn) return { ok: false, reason: `Bilinmeyen komut: ${cmd.type}` };
    if (this.S.over && cmd.type !== 'rename') return { ok: false, reason: 'Oyun bitti' };
    const r = fn(this, cmd);
    this.bus.emit(r.ok ? 'command' : 'rejected', { cmd, result: r });
    return r;
  }
  /** Terminal boş ve yakında uçuş yoksa gece hızlı geçilebilir. */
  quiet() {
    const S = this.S;
    return !S.agents.length && !S.flights.some((f) => f.ac || (f.st !== 'gone' && f.st !== 'cancel' && f.dep - 195 < S.time + 5));
  }
  tick() {
    const S = this.S;
    if (S.over) return;
    S.tick++;
    const h0 = Math.floor(S.time / 60), d0 = Math.floor(S.time / DAY);
    S.time = S.tick * DT * MIN_PER_SEC + 360;
    const inb = this.rt.inbound;
    inb.clear();
    for (const a of S.agents) if (a.st === 'go' && a.f) inb.set(a.f, (inb.get(a.f) || 0) + 1);
    if (S.mods.length && S.mods.some((m) => m.until <= S.time)) {
      S.mods = S.mods.filter((m) => m.until > S.time);
      this.refreshMods();
    }
    const h1 = Math.floor(S.time / 60), d1 = Math.floor(S.time / DAY);
    if (h1 !== h0) {
      hourly(this);
      for (const k of Object.keys(S.thoughts)) {
        S.thoughts[k] *= 0.88;
        if (S.thoughts[k] < 0.4) delete S.thoughts[k];
      }
      if (h1 % 24 === 6) refreshOffers(this, true);
      else if (h1 % 6 === 0) refreshOffers(this);
    }
    if (d1 !== d0) {
      closeDay(this, d1);
      if (S.over) return;
      dailyContracts(this);
      rollFlights(this, d1);
      newDaily(this);
      this.bus.emit('newDay', { day: d1 + 1 });
    }
    tickFlights(this, DT);
    tickPassengers(this, DT);
    tickFacilities(this, DT);
    tickStaff(this, DT);
    if (S.tick % 5 === 0) {
      tickProgress(this);
      tickEvents(this);
    }
  }
}
