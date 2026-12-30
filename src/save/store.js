/**
 * Kayıt katmanı. Sim durumu saf JSON olduğu için kayıt = durumun kendisi; havadaki uçaklar ve yolcular da korunur.
 * Yuvalar: auto, s1, s2, s3. Her yazmada önceki kayıt ".bak" olarak tutulur; bozuk kayıt yedeğe düşer.
 */
import { SAVE_VERSION, createState } from '../sim/state.js';
import { FACILITIES } from '../data/facilities.js';
import { projectById } from '../data/career.js';
import { GD, GW, PCOLS, PROWS } from '../data/world.js';

const PREFIX = 'ufuk.save.';
export const SLOTS = ['auto', 's1', 's2', 's3'];

/** sürüm → bir sonraki sürüme yükselten işlev. Yeni alan eklerken SAVE_VERSION'ı artırıp buraya adım ekleyin. */
export const MIGRATIONS = {
  // 1: (S) => { S.yeniAlan = 0; S.v = 2; return S; },
};

/** Ham veriyi denetler ve güncel sürüme getirir. Hatalıysa Error atar. */
export function normalize(raw) {
  const S = typeof raw === 'string' ? JSON.parse(raw) : raw;
  if (!S || typeof S !== 'object' || !Number.isInteger(S.v)) throw new Error('Bu bir oyun kaydı değil');
  if (S.v > SAVE_VERSION) throw new Error('Kayıt daha yeni bir oyun sürümünden');
  let cur = S;
  while (cur.v < SAVE_VERSION) {
    const step = MIGRATIONS[cur.v];
    if (!step) throw new Error('Kayıt sürümü yükseltilemiyor');
    cur = step(cur);
  }
  const base = createState();
  const out = { ...base, ...cur };
  const finite = ['money', 'time', 'tick', 'seq', 'rng', 'sat', 'punct', 'loan', 'tier'];
  for (const k of finite) if (!Number.isFinite(out[k])) throw new Error(`Kayıt bozuk: ${k}`);
  for (const k of ['facilities', 'agents', 'staff', 'flights', 'contracts', 'offers', 'history', 'log', 'mods', 'daily']) if (!Array.isArray(out[k])) throw new Error(`Kayıt bozuk: ${k}`);
  if (out.parcels?.length !== PCOLS * PROWS || out.dirt?.length !== GW * GD) throw new Error('Kayıt bozuk: harita');
  for (const f of out.facilities) if (!FACILITIES[f.type]) throw new Error(`Kayıtta bilinmeyen tesis: ${f.type}`);
  out.rel = { ...base.rel, ...cur.rel };
  const c=out.career;
  out.career={active:projectById(c?.active)?c.active:null,done:[...new Set(Array.isArray(c?.done)?c.done.filter(x=>projectById(x)):[])]};
  if(out.career.done.includes(out.career.active))out.career.active=null;
  out.name = String(out.name).slice(0, 32);
  return out;
}
export const serialize = (S) => JSON.stringify(S);

export class SaveStore {
  /** @param {Pick<Storage,'getItem'|'setItem'|'removeItem'>|null} storage */
  constructor(storage) {
    this.db = storage;
  }
  save(slot, S) {
    if (!this.db) return { ok: false, reason: 'Tarayıcı kaydı kullanılamıyor' };
    const key = PREFIX + slot;
    try {
      const old = this.db.getItem(key);
      const data = JSON.stringify({ at: Date.now(), name: S.name, day: Math.floor(S.time / 1440) + 1, tier: S.tier, money: S.money, state: S });
      try {
        if (old) this.db.setItem(key + '.bak', old);
        this.db.setItem(key, data);
      } catch {
        // kota dolduysa yedekten vazgeçip asıl kaydı yaz
        this.db.removeItem(key + '.bak');
        this.db.setItem(key, data);
      }
      return { ok: true };
    } catch {
      return { ok: false, reason: 'Tarayıcı depolama alanı dolu ya da kapalı' };
    }
  }
  read(key) {
    try {
      const raw = this.db?.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  load(slot) {
    let err = 'Kayıt yok';
    for (const k of [PREFIX + slot, PREFIX + slot + '.bak']) {
      const e = this.read(k);
      if (!e) continue;
      try {
        return { ok: true, state: normalize(e.state), fromBackup: k.endsWith('.bak') };
      } catch (x) {
        err = x.message;
      }
    }
    return { ok: false, reason: err };
  }
  remove(slot) {
    try {
      this.db?.removeItem(PREFIX + slot);
      this.db?.removeItem(PREFIX + slot + '.bak');
    } catch { /* depolama kapalı */ }
  }
  list() {
    return SLOTS.map((slot) => {
      const e = this.read(PREFIX + slot);
      return e ? { slot, at: e.at, name: String(e.name), day: e.day, tier: e.tier, money: e.money } : { slot, empty: true };
    });
  }
}
