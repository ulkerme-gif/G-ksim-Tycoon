/** Uçak sınıfları. len/span metre; seats figür sayısıdır (×5 yolcu); block: iniş→kalkış süresi (dk). */
export const AIRCRAFT = {
  S: { name: 'Bölgesel pervaneli', len: 22, span: 22, seats: 12, block: 100, service: 15, landing: 5_000, accel: 7.5, decel: 5.5, vTouch: 50, vr: 46, runway: 1, noseToDoor: 5, doorSide: 1.6 },
  M: { name: 'Dar gövdeli jet', len: 35, span: 33, seats: 30, block: 134, service: 20, landing: 13_000, accel: 6.5, decel: 4.6, vTouch: 58, vr: 56, runway: 2, noseToDoor: 6, doorSide: 2.2 },
  L: { name: 'Geniş gövdeli jet', len: 56, span: 54, seats: 60, block: 176, service: 28, landing: 34_000, accel: 5.5, decel: 4, vTouch: 62, vr: 62, runway: 3, noseToDoor: 9, doorSide: 3.1 },
};
