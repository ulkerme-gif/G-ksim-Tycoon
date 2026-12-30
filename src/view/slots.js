/**
 * VARLIK SÖZLEŞMESİ — modellerin oturacağı yuvalar. Hem oyun hem tools/check-assets.mjs bunu okur.
 * size: [x, y, z] en büyük ölçü (m) · tris: üçgen bütçesi · Ön yüz +z, yukarı +y, orijin taban merkezinde.
 */
import { FACILITIES } from '../data/facilities.js';
import { AIRCRAFT } from '../data/aircraft.js';
import { TILE } from '../data/world.js';

export const SLOTS = {};
for (const [k, F] of Object.entries(FACILITIES)) {
  SLOTS[`facility.${k}`] = { size: [F.w * TILE, k === 'art' ? 5 : F.cat === 'gate' ? 4.2 : 3.4, F.d * TILE], tris: F.w * F.d > 12 ? 6000 : 3500, note: F.name };
}
for (const [k, A] of Object.entries(AIRCRAFT)) {
  SLOTS[`aircraft.${k}`] = { size: [A.span + 1, A.len * 0.42, A.len + 1], tris: { S: 9000, M: 12000, L: 16000 }[k], materials: ['livery'], note: `${A.name}; burun +z, orijin gövde ortasının yerdeki izdüşümü, gövde boyu ${A.len} m` };
}
Object.assign(SLOTS, {
  passenger: { size: [1, 2, 1], tris: 500, instanced: true, note: 'Tek duruş; adı tint_ ile başlayan mesh kıyafet rengi, skin_ ile başlayan ten rengi alır' },
  luggage: { size: [0.8, 1.2, 0.6], tris: 150, instanced: true, note: 'Tekerlekli bavul' },
  'staff.cleaner': { size: [1.6, 2.1, 1.6], tris: 1200, note: 'Temizlikçi' },
  'staff.tech': { size: [1.6, 2.1, 1.6], tris: 1200, note: 'Teknisyen' },
  'vehicle.fuel': { size: [3, 3.4, 8], tris: 2500, note: 'Yakıt tankeri' },
  'vehicle.baggage': { size: [2.4, 2.4, 9], tris: 2500, note: 'Bagaj çekicisi ve arabaları' },
  'vehicle.stairs': { size: [3, 4.5, 6.5], tris: 2000, note: 'Yolcu merdiveni; üst platform +z ucunda' },
  'vehicle.tug': { size: [2.6, 2, 4.5], tris: 1500, note: 'Pushback çekicisi' },
  'structure.tower': { size: [16, 40, 16], tris: 6000, note: 'Kontrol kulesi' },
  'structure.jetway': { size: [4, 6, 10], tris: 2500, note: 'Köprü; z ekseni boyunca uzunluğa ölçeklenir (10 m = 1)' },
});
