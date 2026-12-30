/**
 * Tesis tanımları. Ölçüler kare cinsindendir (rot 0'da genişlik × derinlik, ön yüz +z).
 * stage : yolcunun akışındaki adım ya da istek
 * serve : 'front' = önünde ayakta, 'inside' = tesisin içinde
 * time  : bir figürün hizmet süresi (sn) · servers: aynı anda hizmet
 */
export const FACILITIES = {
  checkin:  { name: 'Check-in bankosu', cat: 'flow', w: 3, d: 2, cost: 18_000, upkeep: 1_100, servers: 1, time: 4.2, stage: 'checkin', tier: 1, serve: 'front', wear: 0.25, desc: 'Yolcular bagajını verir ve biniş kartını alır.' },
  kiosk:    { name: 'Self check-in', cat: 'flow', w: 1, d: 1, cost: 16_000, upkeep: 350, servers: 1, time: 5, stage: 'checkin', tier: 2, research: 'kiosk', serve: 'front', wear: 0.5, noBag: true, desc: 'Az yer kaplar, personel istemez. Yalnızca bagajsız yolcular kullanır.' },
  security: { name: 'Güvenlik hattı', cat: 'flow', w: 3, d: 4, cost: 34_000, upkeep: 2_200, servers: 1, time: 2.7, stage: 'security', tier: 1, serve: 'inside', through: true, wear: 0.3, desc: 'Yolcu önden girer, arkadan çıkar. İki ucu da açık olmalı.' },
  passport: { name: 'Pasaport kontrol', cat: 'flow', w: 3, d: 2, cost: 42_000, upkeep: 2_100, servers: 1, time: 2.6, stage: 'passport', tier: 3, serve: 'front', wear: 0.15, desc: 'Dış hat uçuşlarında gidiş ve gelişte gerekir.' },
  baggage:  { name: 'Bagaj bandı', cat: 'flow', w: 6, d: 3, cost: 38_000, upkeep: 1_500, servers: 14, time: 7, stage: 'baggage', tier: 1, serve: 'around', wear: 0.05, desc: 'Gelen yolcular bagajını buradan alır.' },
  gateS:    { name: 'Kapı S', cat: 'gate', w: 4, d: 2, span: 8, size: 'S', cost: 60_000, upkeep: 1_800, servers: 1, time: 0.75, stage: 'gate', tier: 1, serve: 'front', wear: 0.02, desc: 'Pervaneli bölgesel uçaklar için. Apron kenarına kurulur.' },
  gateM:    { name: 'Kapı M', cat: 'gate', w: 4, d: 2, span: 12, size: 'M', cost: 150_000, upkeep: 4_200, servers: 2, time: 0.65, stage: 'gate', tier: 2, serve: 'front', wear: 0.02, desc: 'Dar gövdeli jetler için. S sınıfı uçaklar da yanaşır.' },
  gateL:    { name: 'Kapı L', cat: 'gate', w: 4, d: 2, span: 20, size: 'L', cost: 620_000, upkeep: 11_000, servers: 3, time: 0.55, stage: 'gate', tier: 4, serve: 'front', wear: 0.02, desc: 'Geniş gövdeli uçaklar için. Her sınıf uçak yanaşabilir.' },
  seats:    { name: 'Oturma grubu', cat: 'comfort', w: 3, d: 2, cost: 6_000, upkeep: 120, servers: 6, time: 0, stage: 'seat', tier: 1, serve: 'inside', wear: 0, desc: 'Uçuşunu bekleyen altı figür oturur.' },
  toilet:   { name: 'Tuvalet', cat: 'comfort', w: 3, d: 3, cost: 22_000, upkeep: 900, servers: 4, time: 5, stage: 'wc', tier: 1, serve: 'inside', wear: 0.35, desc: 'Yoksa yolcular çok mutsuz olur.' },
  cafe:     { name: 'Kafe', cat: 'retail', w: 3, d: 3, cost: 32_000, upkeep: 1_700, servers: 2, time: 4.5, stage: 'food', tier: 1, serve: 'front', price: 420, wear: 0.15, litter: 0.35, desc: 'Yiyecek ve içecek satar. Biraz çöp bırakır.' },
  shop:     { name: 'Mağaza', cat: 'retail', w: 4, d: 3, cost: 58_000, upkeep: 2_400, servers: 5, time: 7, stage: 'shop', tier: 2, serve: 'inside', price: 640, wear: 0.05, desc: 'Kitap, hediyelik ve seyahat ürünleri.' },
  duty:     { name: 'Duty free', cat: 'retail', w: 6, d: 4, cost: 180_000, upkeep: 5_800, servers: 9, time: 8, stage: 'duty', tier: 3, serve: 'inside', price: 1_450, intl: true, wear: 0.05, desc: 'Yalnızca dış hat yolcuları alışveriş yapar.' },
  bistro:   { name: 'Restoran', cat: 'retail', w: 5, d: 4, cost: 140_000, upkeep: 5_000, servers: 10, time: 11, stage: 'food', tier: 3, research: 'gastro', serve: 'inside', price: 980, wear: 0.08, litter: 0.2, desc: 'Yüksek gelir ve yüksek memnuniyet; servis daha uzun sürer.' },
  lounge:   { name: 'Özel salon', cat: 'comfort', w: 6, d: 4, cost: 260_000, upkeep: 9_000, servers: 12, time: 14, stage: 'lounge', tier: 4, serve: 'inside', price: 1_700, wear: 0.05, desc: 'Birinci sınıf yolcular için. Havayolu ilişkilerini güçlendirir.' },
  plant:    { name: 'Bitki adası', cat: 'comfort', w: 1, d: 1, cost: 2_500, upkeep: 40, decor: 7, radius: 4, tier: 1, wear: 0, desc: 'Çevresindeki alanı ferahlatır.' },
  art:      { name: 'Sanat eseri', cat: 'comfort', w: 2, d: 2, cost: 24_000, upkeep: 150, decor: 15, radius: 7, tier: 2, wear: 0, desc: 'Geniş bir alanda konforu yükseltir.' },
};

export const CATEGORIES = [
  { id: 'flow', name: 'Yolcu akışı' },
  { id: 'gate', name: 'Kapılar' },
  { id: 'comfort', name: 'Konfor' },
  { id: 'retail', name: 'Ticaret' },
];
export const SIZE_RANK = { S: 1, M: 2, L: 3 };
export const MAX_LEVEL = 3;
export const isGate = (type) => FACILITIES[type].cat === 'gate';
