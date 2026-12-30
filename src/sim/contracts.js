/** Havayolu teklifleri ve anlaşmalar. */
import { DAY, OPS_END } from '../data/world.js';
import { AIRLINES, airlineById, DOMESTIC, FOREIGN, LONGHAUL } from '../data/airlines.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { pick, rand, randInt } from '../core/rng.js';
import { earn } from './economy.js';
import { createFlights, gatesFor, planSlots } from './flights.js';

const BONUS = { S: 4_000, M: 14_000, L: 45_000 };

function makeOffer(sim, forceSize) {
  const S = sim.S;
  const pool = AIRLINES.filter((a) => a.tier <= S.tier && S.rel[a.id] > 20 && (!forceSize || a.sizes.includes(forceSize)));
  if (!pool.length) return null;
  const al = pick(S, pool);
  const sizes = al.sizes.filter((s) => (s === 'S' || (s === 'M' && S.tier >= 2) || (s === 'L' && S.tier >= 4)) && (!forceSize || s === forceSize));
  if (!sizes.length) return null;
  const size = forceSize || pick(S, sizes);
  const intl = size === 'L' || (S.tier >= 3 && size === 'M' && rand(S) < 0.55);
  const perDay = size === 'S' ? randInt(S, 2, S.tier === 1 ? 3 : 4) : size === 'M' ? randInt(S, 2, 4) : randInt(S, 1, 3);
  const fee = +(al.fee * (0.92 + rand(S) * 0.2) * (1 + (sim.rating() - 3) * 0.06) * (1 + (S.rel[al.id] - 50) / 500)).toFixed(2);
  return { id: S.seq++, al: al.id, size, intl, city: pick(S, size === 'L' ? LONGHAUL : intl ? FOREIGN : DOMESTIC), perDay, days: randInt(S, 4, 8), fee, bonus: Math.round((perDay * BONUS[size] * (0.8 + rand(S) * 0.5)) / 500) * 500, until: S.time + randInt(S, 1300, 2300) };
}
export function refreshOffers(sim, full = false) {
  const S = sim.S;
  S.offers = S.offers.filter((o) => o.until > S.time);
  const max = 4 + sim.mod('offers');
  if (full && S.offers.length >= max) S.offers.splice(0, 2);
  let guard = 0;
  while (S.offers.length < max && guard++ < 20) {
    // en az bir teklif mevcut kapılara uysun
    const fits = S.offers.some((o) => gatesFor(sim, o.size).length && S.site.runway >= AIRCRAFT[o.size].runway);
    const o = makeOffer(sim, fits ? null : gatesFor(sim, 'M').length && S.site.runway > 1 && S.tier > 1 && rand(S) < 0.7 ? 'M' : 'S');
    if (o) S.offers.push(o);
  }
  sim.bus.emit('offers', {});
}
/** Teklifin koşulları; arayüz eksikleri gösterir. */
export function offerChecks(sim, o) {
  const S = sim.S;
  const has = (k) => S.facilities.some((f) => sim.F(f).stage === k);
  const list = [
    { ok: has('checkin'), text: 'Check-in' }, { ok: has('security'), text: 'Güvenlik' }, { ok: has('baggage'), text: 'Bagaj bandı' },
    { ok: S.site.runway >= AIRCRAFT[o.size].runway, text: `${AIRCRAFT[o.size].runway}. kademe pist` },
    { ok: gatesFor(sim, o.size).length > 0, text: `${o.size} sınıfı kapı` },
  ];
  if (o.intl) list.push({ ok: has('passport'), text: 'Pasaport kontrol' });
  if (list.every((c) => c.ok)) list.push({ ok: !!planSlots(sim, o.size, o.perDay), text: 'Tarifede boş yer' });
  return list;
}
export function acceptOffer(sim, id) {
  const S = sim.S;
  const o = S.offers.find((x) => x.id === id);
  if (!o) return { ok: false, reason: 'Teklif artık geçerli değil' };
  const miss = offerChecks(sim, o).filter((c) => !c.ok);
  if (miss.length) return { ok: false, reason: 'Eksik: ' + miss.map((m) => m.text).join(', ') };
  const first=!S.contracts.length&&!S.totals.flights&&!S.flights.some(f=>f.ac||f.st==='sched');
  const soon=Math.ceil(((S.time%DAY)+70)/5)*5;
  const early=first && soon+AIRCRAFT[o.size].block<=OPS_END;
  const slots=(early?planSlots(sim,o.size,o.perDay,0,soon):null)||planSlots(sim,o.size,o.perDay);
  S.offers = S.offers.filter((x) => x !== o);
  const day = Math.floor(S.time / DAY);
  const c = { id: S.seq++, al: o.al, size: o.size, intl: o.intl, city: o.city, fee: o.fee, days: o.days, left: o.days, slots };
  S.contracts.push(c);
  earn(sim, o.bonus, 'bonus');
  createFlights(sim, c, day, S.time + (early?60:192));
  sim.log(`${airlineById(o.al).name} ile anlaşma: günde ${o.perDay} ${o.city} seferi`, 'good');
  sim.bus.emit('contract', { id: c.id });
  return { ok: true, id: c.id };
}
export function endContract(sim, c, why, byPlayer) {
  const S = sim.S;
  S.contracts = S.contracts.filter((x) => x !== c);
  S.flights = S.flights.filter((f) => !(f.cid === c.id && f.st === 'sched' && f.spawned === 0 && (sim.rt.flights.delete(f.id), true)));
  if (byPlayer) sim.addRel(c.al, -15);
  sim.log(`${airlineById(c.al).name} (${c.city}): ${why}`, byPlayer ? 'info' : 'warn');
}
export function dailyContracts(sim) {
  const S = sim.S;
  // kırılan ilişkiler zamanla onarılır; hiçbir havayolu sonsuza dek küsmez
  for (const id of Object.keys(S.rel)) if (S.rel[id] < 50) S.rel[id] = Math.min(50, S.rel[id] + 3);
  for (const c of [...S.contracts]) {
    if (S.rel[c.al] < 15) {
      endContract(sim, c, 'hizmetten memnun değil, anlaşmayı bitirdi');
      continue;
    }
    if (--c.left > 0) continue;
    if (S.rel[c.al] >= 45) {
      c.left = c.days;
      c.fee = +(c.fee * (S.rel[c.al] >= 75 ? 1.05 : 1.01)).toFixed(2);
      sim.log(`${airlineById(c.al).name} (${c.city}) anlaşmayı yeniledi`, 'good');
    } else endContract(sim, c, 'anlaşma süresi doldu, yenilenmedi');
  }
}
