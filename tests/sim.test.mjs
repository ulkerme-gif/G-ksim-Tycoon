import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { createState } from '../src/sim/state.js';
import { FACILITIES } from '../src/data/facilities.js';
import { idx } from '../src/data/world.js';
import { rand } from '../src/core/rng.js';
import { COMMANDS } from '../src/sim/commands.js';
import { offerChecks } from '../src/sim/contracts.js';
import { cancelFlight } from '../src/sim/flights.js';
import { startEvent } from '../src/sim/progress.js';
import { EVENTS } from '../src/data/events.js';
import { starter, play } from './helpers.mjs';

function invariants(sim) {
  const S = sim.S;
  assert.ok(Number.isFinite(S.money) && Number.isInteger(S.money), 'para tam sayı');
  const seen = new Set();
  for (const f of S.facilities) {
    assert.ok(f.sv.length <= (FACILITIES[f.type].servers || 0), `${f.type} kapasite aşımı`);
    for (const id of [...f.q, ...f.sv.map((s) => s.a)]) {
      assert.ok(!seen.has(id), 'yolcu iki yerde birden');
      seen.add(id);
    }
  }
  for (const a of S.agents) {
    assert.ok(Number.isFinite(a.x) && Number.isFinite(a.z) && Number.isFinite(a.mood), 'yolcu konumu geçerli');
    if (a.st === 'q' || a.st === 'sv') assert.ok(seen.has(a.id), 'kuyruktaki yolcu listede yok: ' + a.st + a.goal);
  }
  // aynı kapıda aynı anda tek uçak
  const at = S.flights.filter((f) => ['deboard', 'service', 'board', 'ready'].includes(f.st)).map((f) => f.gate);
  assert.equal(new Set(at).size, at.length, 'kapıda iki uçak');
}

test('hazır terminalde ilk anlaşma uçuş ve gelir üretir', () => {
  const sim = starter();
  const o = sim.S.offers.find((x) => offerChecks(sim, x).every((c) => c.ok));
  assert.ok(o, 'uygun teklif var');
  assert.ok(sim.dispatch({ type: 'acceptOffer', id: o.id }).ok);
  for (let i = 0; i < 12000; i++) sim.tick();
  assert.ok(sim.S.totals.flights >= 1);
  assert.ok(sim.S.totals.pax > 50);
  const inc = sim.S.history.reduce((a, d) => a + (d.incBy.pax || 0), sim.S.today.inc.pax || 0);
  assert.ok(inc > 0);
});
test('aynı tohum ve komutlar aynı sonucu verir', () => {
  const a = play(new Sim(createState({ seed: 9 })), 3), b = play(new Sim(createState({ seed: 9 })), 3);
  assert.equal(JSON.stringify(a.S), JSON.stringify(b.S));
});
test('20 günde değişmezler korunur ve havalimanı büyür', () => {
  const sim = new Sim(createState({ seed: 21 }));
  play(sim, 20, (i) => i % 97 === 0 && invariants(sim));
  assert.equal(sim.S.over, null);
  assert.ok(sim.S.tier >= 3, `kademe ${sim.S.tier}`);
  assert.ok(sim.rating() > 3);
  assert.equal(sim.S.flights.filter((f) => f.st === 'hold' && sim.S.time > f.arr + 400).length, 0, 'havada takılan uçuş yok');
});
test('uçaklar yerde üst üste binmez', () => {
  const sim = new Sim(createState({ seed: 4 }));
  const ground = ['rollout', 'taxiin', 'taxiout', 'holdshort', 'lineup'];
  let bad = 0, n = 0;
  play(sim, 18, (i) => {
    if (i % 10) return;
    const g = sim.S.flights.filter((f) => f.ac && ground.includes(f.st));
    for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) {
      n++;
      if (Math.hypot(g[a].ac.x - g[b].ac.x, g[a].ac.z - g[b].ac.z) < 14) bad++;
    }
  });
  assert.ok(n > 100);
  assert.ok(bad / n < 0.002, `${bad}/${n}`);
});
test('yerleştirme kuralları', () => {
  const sim = new Sim(createState({ seed: 1 }));
  const b = (ftype, x, z, r = 0) => sim.dispatch({ type: 'build', ftype, x, z, r });
  assert.match(b('checkin', 10, 10).reason, /parsel/);
  assert.match(b('gateS', 42, 5).reason, /kuzey/);
  assert.match(b('gateM', 42, 0).reason, /kademede/);
  assert.ok(b('gateS', 42, 0).ok);
  assert.match(b('gateS', 46, 0).reason, /çakışıyor|dolu/);
  assert.match(b('seats', 42, 22).reason, /Kapı girişi/);
  assert.match(b('seats', 43, 2).reason, /girişini kapatıyor/);
  assert.match(b('security', 45, 20).reason, /Ön tarafı/);
  assert.ok(b('checkin', 46, 10, 2).ok);
  sim.S.money = 10;
  assert.match(b('toilet', 50, 10).reason, /para/);
});
test('yolcu duvardan geçemez, dışarı yalnızca kapıdan çıkar', () => {
  const sim = starter();
  const G = sim.grid;
  assert.equal(G.canStep(41, 23, 41, 24), false);
  assert.equal(G.canStep(43, 23, 43, 24), true);
  const D = G.field(42, 10);
  assert.equal(D[idx(10, 10)], Infinity);
  assert.ok(D[idx(20, 25)] < Infinity, 'kaldırımdan ulaşılabilir');
});
test('rastgele komut yağmuru oyunu bozmaz', () => {
  const sim = starter(77);
  const R = { rng: 1234 };
  const types = Object.keys(FACILITIES), names = Object.keys(COMMANDS);
  sim.S.money = 5e7;
  sim.S.tier = 5;
  for (let i = 0; i < 30000; i++) {
    if (i % 6 === 0) {
      const S = sim.S, any = (a) => a[Math.floor(rand(R) * a.length)];
      const type = any(names);
      const cmd = { type, ftype: any(types), x: Math.floor(rand(R) * 96), z: Math.floor(rand(R) * 24), r: Math.floor(rand(R) * 4), p: Math.floor(rand(R) * 36), role: any(['cleaner', 'tech', 'x']), choice: 0, level: any(['low', 'normal', 'high', 'q']), name: 'A' };
      const ids = { acceptOffer: S.offers, declineOffer: S.offers, cancelContract: S.contracts, fire: S.staff }[type] || S.facilities;
      cmd.id = type === 'research' ? any(['kiosk', 'ground', 'nope']) : any(ids)?.id;
      if (['sell', 'cancelContract', 'fire'].includes(type) && rand(R) < 0.8) continue;
      const r = sim.dispatch(cmd);
      assert.equal(typeof r.ok, 'boolean');
      if (!r.ok) assert.ok(r.reason);
    }
    sim.tick();
    if (i % 50 === 0) invariants(sim);
  }
});
test('kullanımdaki kapı satılamaz, boş kapının seferleri taşınır', () => {
  const sim = starter();
  sim.dispatch({ type: 'build', ftype: 'gateS', x: 50, z: 0, r: 0 });
  const o = sim.S.offers.find((x) => offerChecks(sim, x).every((c) => c.ok));
  sim.dispatch({ type: 'acceptOffer', id: o.id });
  const g = sim.S.contracts[0].slots[0].gate;
  const r = sim.dispatch({ type: 'sell', id: g });
  assert.ok(r.ok, r.reason);
  assert.ok(sim.S.contracts[0].slots.every((s) => s.gate !== g));
  assert.equal(sim.dispatch({ type: 'sell', id: sim.S.contracts[0].slots[0].gate }).ok, false);
});
test('tesis yokken yolcu sıkışıp kalmaz', () => {
  const sim = starter();
  const o = sim.S.offers.find((x) => offerChecks(sim, x).every((c) => c.ok));
  sim.dispatch({ type: 'acceptOffer', id: o.id });
  for (const t of ['security', 'baggage']) sim.dispatch({ type: 'sell', id: sim.S.facilities.find((f) => f.type === t).id });
  for (let i = 0; i < 14000; i++) sim.tick();
  assert.ok(sim.S.totals.missed > 0);
  assert.ok(sim.S.agents.length < 60);
  assert.ok(sim.S.thoughts.no_security > 0 || sim.S.totals.flights > 0);
});
test('fırtına uçuşları bekletir ama ilişkiyi cezalandırmaz; oyun toparlar', () => {
  const sim = new Sim(createState({ seed: 8 }));
  play(sim, 3);
  while (!sim.S.flights.some((f) => f.st === 'board')) sim.tick();
  startEvent(sim, EVENTS.find((e) => e.id === 'storm'));
  const n = sim.S.totals.flights;
  for (let i = 0; i < 400; i++) sim.tick();
  assert.ok(sim.S.totals.flights <= n + 1);
  play(sim, 1);
  assert.equal(sim.S.weather.k, 'clear');
  assert.ok(sim.S.totals.flights > n);
});
test('iflas: üç gün ekside kalan oyun biter ve komut kabul etmez', () => {
  const sim = new Sim(createState({ seed: 2 }));
  sim.S.money = -500_000;
  for (let i = 0; i < 9600 * 3.2; i++) sim.tick();
  assert.equal(sim.S.over, 'bankrupt');
  assert.equal(sim.dispatch({ type: 'hire', role: 'tech' }).ok, false);
});
test('iptal edilen uçuşun yolcuları terminalden çıkar', () => {
  const sim = play(new Sim(createState({ seed: 6 })), 1.3);
  while (!sim.S.flights.some((f) => f.st === 'sched' && f.spawned > 3)) sim.tick();
  const f = sim.S.flights.find((x) => x.st === 'sched' && x.spawned > 3);
  cancelFlight(sim, f, 'deneme');
  for (let i = 0; i < 1200; i++) sim.tick();
  assert.equal(sim.S.agents.filter((a) => a.fl === f.id).length, 0);
});
test('borç: sınır ve geri ödeme', () => {
  const sim = new Sim(createState());
  assert.ok(sim.dispatch({ type: 'loan', amount: 200_000 }).ok);
  assert.equal(sim.dispatch({ type: 'loan', amount: 1 }).ok, false);
  assert.equal(sim.dispatch({ type: 'loan', amount: -5 }).ok, false);
  assert.ok(sim.dispatch({ type: 'repay', amount: 999_999 }).ok);
  assert.equal(sim.S.loan, 0);
  assert.equal(sim.S.money, 380_000);
});
