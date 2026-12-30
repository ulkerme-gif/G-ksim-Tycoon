import { FACILITIES } from '../data/facilities.js';
import { BALANCE } from '../data/balance.js';
import { blankDay } from './state.js';

export const INCOME = { landing: 'İniş ücretleri', pax: 'Yolcu ücretleri', retail: 'Mağaza ve yeme içme', bonus: 'Ödül ve primler', event: 'Olaylar', sale: 'Satış' };
export const EXPENSE = { build: 'İnşaat', upkeep: 'Tesis giderleri', wages: 'Maaşlar', research: 'Araştırma', site: 'Saha', penalty: 'Cezalar', interest: 'Faiz', event: 'Olaylar', repair: 'Dış onarım', operations: 'Ek yer hizmetleri' };

export function earn(sim, amount, cat, at) {
  const S = sim.S;
  amount = Math.round(amount);
  if (!amount) return;
  S.money += amount;
  S.today.inc[cat] = (S.today.inc[cat] || 0) + amount;
  S.totals.earned += amount;
  sim.bus.emit('money', { amount, cat, ...at });
}
export function pay(sim, amount, cat) {
  const S = sim.S;
  amount = Math.round(amount);
  if (!amount) return;
  S.money -= amount;
  S.today.exp[cat] = (S.today.exp[cat] || 0) + amount;
  sim.bus.emit('money', { amount: -amount, cat });
}
/** Oyuncunun isteyerek yaptığı harcama: para yetmezse reddedilir. */
export function trySpend(sim, amount, cat) {
  if (sim.S.money < amount) return false;
  pay(sim, amount, cat);
  return true;
}

export const facilityUpkeep = (f) => FACILITIES[f.type].upkeep * (1 + 0.35 * (f.lv - 1)) * (f.on ? 1 : 0.25);
export function dailyCosts(sim) {
  const S = sim.S;
  let fac = 0;
  for (const f of S.facilities) fac += facilityUpkeep(f);
  fac += S.parcels.reduce((a, b) => a + b, 0) * BALANCE.parcelUpkeep;
  fac += BALANCE.runwayUpkeep[S.site.runway] + (S.site.runway2 ? BALANCE.runway2Upkeep : 0);
  return {
    upkeep: Math.round(fac * sim.mod('upkeepMul')),
    wages: S.staff.reduce((a, s) => a + BALANCE.staff[s.role].wage, 0),
    interest: Math.round(S.loan * BALANCE.loanRate),
  };
}
/** Giderler saat başı ödenir; gece yarısı tek seferde büyük kesinti olmaz. */
export function hourly(sim) {
  const c = dailyCosts(sim);
  pay(sim, c.upkeep / 24, 'upkeep');
  pay(sim, c.wages / 24, 'wages');
  pay(sim, c.interest / 24, 'interest');
}
export const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
export function closeDay(sim, day) {
  const S = sim.S, T = S.today;
  const rec = { day, inc: sum(T.inc), exp: sum(T.exp), pax: T.pax, flights: T.flights, ontime: T.ontime, missed: T.missed, sat: T.satN ? Math.round(T.satSum / T.satN) : null, incBy: T.inc, expBy: T.exp };
  S.history.push(rec);
  if (S.history.length > 60) S.history.shift();
  S.today = blankDay();
  S.redDays = S.money < 0 ? S.redDays + 1 : 0;
  if (S.redDays >= BALANCE.bankruptDays && !S.over) {
    S.over = 'bankrupt';
    sim.bus.emit('gameOver', { why: 'bankrupt' });
  } else if (S.money < 0) sim.log(`Kasa ekside. ${BALANCE.bankruptDays - S.redDays} gün içinde toparlanmazsa havalimanı kapanır.`, 'bad');
  sim.bus.emit('dayEnd', rec);
}
/** Son günlerin ortalama geliri (olay ve hedef ölçeklemesi için). */
export function avgIncome(sim) {
  const h = sim.S.history.slice(-3);
  if (!h.length) return 40_000;
  return Math.max(40_000, h.reduce((a, d) => a + d.inc, 0) / h.length);
}
