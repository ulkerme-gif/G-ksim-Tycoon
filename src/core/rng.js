/**
 * Tohumlu rastgele sayı (mulberry32). Durum kaydın içindedir: aynı kayıt + aynı komutlar = aynı oyun.
 * Simülasyonda Math.random KULLANILMAZ.
 * @param {{rng:number}} S
 */
export function rand(S) {
  S.rng = (S.rng + 0x6d2b79f5) | 0;
  let t = S.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const randInt = (S, a, b) => a + Math.floor(rand(S) * (b - a + 1));
export const pick = (S, arr) => arr[Math.floor(rand(S) * arr.length)];
