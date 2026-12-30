/** Kullanım: node tools/simulate.mjs [gün=20] [tohum=7] [-v]  — botla oynar, denge tablosu yazar. */
import { Sim } from '../src/sim/sim.js';
import { createState } from '../src/sim/state.js';
import { Bot } from './bot.mjs';

const days = +(process.argv[2] || 20), seed = +(process.argv[3] || 7), verbose = process.argv.includes('-v');
const sim = new Sim(createState({ seed }));
const bot = new Bot(sim, (m) => verbose && console.log(`  ${sim.day()}. gün ${m}`));
sim.bus.on('tier', (e) => console.log(`  ** ${sim.day()}. gün kademe ${e.tier}`));
let peak = 0;
sim.bus.on('dayEnd', (d) => {
  const S = sim.S;
  const late = S.flights.filter((f) => f.st === 'gone').map((f) => f.late);
  console.log([`g${d.day}`, `₺${(S.money / 1e3).toFixed(0)}B`, `gelir ${(d.inc / 1e3).toFixed(0)}B`, `gider ${(d.exp / 1e3).toFixed(0)}B`, `işletme ${((Object.entries(d.expBy).filter(([k]) => ['upkeep', 'wages', 'penalty', 'repair', 'interest'].includes(k)).reduce((a, x) => a + x[1], 0)) / 1e3).toFixed(0)}B`,
    `yolcu ${d.pax}`, `uçuş ${d.ontime}/${d.flights}`, `kaçıran ${d.missed}`, `mem ${d.sat}`, `★${sim.rating().toFixed(2)}`, `k${S.tier}`, `tesis ${S.facilities.length}`, `gec ${late.length ? Math.round(late.reduce((a, b) => a + b, 0) / late.length) : 0}`,
    Object.entries(S.thoughts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}:${v.toFixed(0)}`).join(' ')].join(' | '));
});
const t0 = performance.now();
const ticks = Math.round((days * 1440 - 360) / 0.15) + 5;
for (let i = 0; i < ticks && !sim.S.over; i++) {
  if (i % 400 === 0) bot.step();
  sim.tick();
  peak = Math.max(peak, sim.S.agents.length);
}
const ms = performance.now() - t0;
console.log(`${ticks} adım, ${(ms / ticks).toFixed(3)} ms/adım, en çok ${peak} figür, son: ${sim.S.over || 'sürüyor'}`);
