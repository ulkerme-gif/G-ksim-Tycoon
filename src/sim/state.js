/** Oyun durumu: yalnızca JSON'a çevrilebilir veri. Kaydın kendisi budur. */
import { GW, GD, PCOLS, PROWS } from '../data/world.js';
import { BALANCE } from '../data/balance.js';
import { AIRLINES } from '../data/airlines.js';

export const SAVE_VERSION = 1;

export const blankDay = () => ({ inc: {}, exp: {}, pax: 0, flights: 0, ontime: 0, happy: 0, missed: 0, satSum: 0, satN: 0 });

export function createState({ seed = 1, name = 'Ufuk Havalimanı' } = {}) {
  const parcels = new Array(PCOLS * PROWS).fill(0);
  for (let r = 0; r < PROWS; r++) parcels[r * PCOLS + 5] = parcels[r * PCOLS + 6] = 1;
  return {
    v: SAVE_VERSION,
    name,
    rng: seed | 0,
    tick: 0,
    time: 360,                 // oyun dakikası (gün 1, 06:00)
    seq: 1,
    money: BALANCE.startMoney,
    loan: 0,
    tier: 1,
    parcels,
    site: { runway: 1, runway2: 0 },
    facilities: [],
    agents: [],
    staff: [],
    flights: [],
    contracts: [],
    offers: [],
    rel: Object.fromEntries(AIRLINES.map((a) => [a.id, 50])),
    research: { done: [], cur: null },
    mods: [],                  // süreli etkiler { k, v, until }
    weather: { k: 'clear', until: 0 },
    event: null,               // yanıt bekleyen kart { id, until }
    nextEvent: 1440 + 600,
    mission: 0,
    career: { active: null, done: [] },
    daily: [],
    dirt: new Array(GW * GD).fill(0),
    sat: 65,
    punct: 0.8,
    thoughts: {},
    runways: [{ busy: 0, free: 0 }, { busy: 0, free: 0 }],
    policy: { price: 'normal' },
    today: blankDay(),
    history: [],
    totals: { pax: 0, flights: 0, earned: 0, missed: 0 },
    redDays: 0,
    over: null,                // 'bankrupt'
    won: false,
    log: [],
  };
}
