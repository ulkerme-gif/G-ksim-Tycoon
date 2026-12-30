import test from 'node:test';
import assert from 'node:assert/strict';
import { Sim } from '../src/sim/sim.js';
import { createState } from '../src/sim/state.js';
import { normalize, SaveStore, serialize } from '../src/save/store.js';
import { play } from './helpers.mjs';

class Mem {
  constructor(max = Infinity) { this.m = new Map(); this.max = max; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    let n = v.length;
    for (const [a, b] of this.m) if (a !== k) n += b.length;
    if (n > this.max) throw new Error('quota');
    this.m.set(k, v);
  }
  removeItem(k) { this.m.delete(k); }
}
test('kayıt, uçaklar hareket hâlindeyken bile birebir devam eder', () => {
  const a = play(new Sim(createState({ seed: 13 })), 4);
  while (!a.S.flights.some((f) => f.st === 'taxiin')) a.tick();
  const b = new Sim(normalize(serialize(a.S)));
  for (let i = 0; i < 9000; i++) a.tick(), b.tick();
  assert.equal(serialize(a.S), serialize(b.S));
});
test('bozuk ve yabancı kayıtlar reddedilir', () => {
  for (const bad of ['{}', '[]', '{"v":99}', '{"v":1,"money":"x"}', '{"v":1,"parcels":[1]}']) assert.throws(() => normalize(bad), bad);
  const S = createState();
  S.facilities.push({ type: 'yok' });
  assert.throws(() => normalize(serialize(S)), /bilinmeyen tesis/);
});
test('bozulan kayıt yedekten açılır; kota dolunca asıl kayıt korunur', () => {
  const db = new Mem(), st = new SaveStore(db), S = createState({ name: 'X' });
  st.save('auto', S);
  S.money = 5;
  st.save('auto', S);
  db.m.set('ufuk.save.auto', '{bozuk');
  const r = st.load('auto');
  assert.ok(r.ok && r.fromBackup);
  assert.equal(r.state.money, 380_000);
  const size = serialize(S).length;
  const tight = new SaveStore(new Mem(size * 1.5));
  assert.ok(tight.save('s1', S).ok);
  assert.ok(tight.save('s1', S).ok);
  assert.ok(tight.load('s1').ok);
  assert.equal(new SaveStore(null).save('s1', S).ok, false);
});
test('kayıt boyutu makul', () => {
  const s = play(new Sim(createState({ seed: 7 })), 15);
  const kb = serialize(s.S).length / 1024;
  assert.ok(kb < 400, `${kb.toFixed(0)} KB`);
});
