/** Küçük olay yolu. Simülasyon yayınlar; görünüm, ses ve arayüz dinler. '*' tüm olayları alır. */
export class Bus {
  constructor() {
    this.map = new Map();
  }
  /** @returns {() => void} aboneliği bitiren işlev */
  on(type, fn) {
    if (!this.map.has(type)) this.map.set(type, new Set());
    this.map.get(type).add(fn);
    return () => this.map.get(type).delete(fn);
  }
  emit(type, data = {}) {
    for (const key of [type, '*']) {
      const set = this.map.get(key);
      if (!set) continue;
      for (const fn of set) {
        // bir dinleyicinin hatası simülasyonu durdurmamalı
        try {
          fn(data, type);
        } catch (err) {
          console.error(`[bus] ${type}`, err);
        }
      }
    }
  }
}
