/** Dünya ölçüleri. 1 birim = 1 metre. Kuzey = −z (apron ve pist), güney = +z (yol). */
export const TILE = 3;
export const GW = 96;             // ızgara genişliği (kare)
export const INNER = 24;          // terminal derinliği
export const CURB = 3;            // güneydeki kaldırım sıraları
export const GD = INNER + CURB;
export const PARCEL = 8;          // bir parsel 8×8 kare
export const PCOLS = GW / PARCEL;
export const PROWS = INNER / PARCEL;
export const DOOR_COLS = [3, 4];  // güney parsellerinde kapının yerel sütunları

export const tileX = (tx) => (tx - GW / 2 + 0.5) * TILE;
export const tileZ = (tz) => (tz + 0.5) * TILE;
export const toTX = (x) => Math.floor(x / TILE + GW / 2);
export const toTZ = (z) => Math.floor(z / TILE);
export const idx = (tx, tz) => tz * GW + tx;
export const inside = (tx, tz) => tx >= 0 && tz >= 0 && tx < GW && tz < GD;
export const parcelAt = (tx, tz) => (tz >= INNER ? -1 : Math.floor(tz / PARCEL) * PCOLS + Math.floor(tx / PARCEL));

/** Hava tarafı geometrisi (m). */
export const AIR = {
  laneZ: -92,          // tek yönlü taksi yolu (doğudan batıya)
  rw1Z: -150,
  rw2Z: -235,
  exitX: 190,          // iniş çıkışı
  holdX: -230,         // kalkış bekleme noktası
  stopZ: -7,           // uçak burnunun durduğu çizgi
  halfLen: [0, 270, 350, 430],   // pist kademesine göre yarı uzunluk
  approach: 950,
  curbZ: 81,
};

/** Zaman: 1× hızda 1 gerçek saniye = 1,5 oyun dakikası. */
export const DT = 0.1;                 // sabit adım (sn)
export const MIN_PER_SEC = 1.5;
export const DAY = 1440;
export const OPS_START = 330;          // ilk iniş 05:30
export const OPS_END = 1410;           // son kalkış 23:30
export const PAX_PER_AGENT = 5;        // bir figür = 5 yolcu
