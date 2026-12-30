import { Sim } from '../src/sim/sim.js';
import { createState } from '../src/sim/state.js';
import { STARTER } from '../src/data/presets.js';
import { Bot } from '../tools/bot.mjs';

export function starter(seed = 5) {
  const sim = new Sim(createState({ seed }));
  for (const c of STARTER) {
    const r = sim.dispatch({ type: 'build', ...c });
    if (!r.ok) throw new Error(`${c.ftype}: ${r.reason}`);
  }
  return sim;
}
export function play(sim, days, onTick) {
  const bot = new Bot(sim);
  const n = Math.round((days * 1440) / 0.15);
  for (let i = 0; i < n && !sim.S.over; i++) {
    if (sim.S.tick % 400 === 0) bot.step();
    sim.tick();
    onTick?.(i);
  }
  return sim;
}
