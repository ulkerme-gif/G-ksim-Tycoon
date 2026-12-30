/** Araştırmalar. effects: çarpanlar (…Mul) çarpılır, diğerleri toplanır. time: oyun dakikası. */
export const RESEARCH = [
  { id:'flow-start',name:'Akıllı sıra düzeni',branch:'Yolcu',tier:1,cost:24000,time:180,req:[],effects:{checkinMul:1.12},desc:'Check-in işlemleri %12 hızlanır.' },
  { id:'baggage-start',name:'Bagaj organizasyonu',branch:'Operasyon',tier:1,cost:30000,time:240,req:[],effects:{baggageMul:1.18},desc:'Bagaj işlemleri %18 daha hızlı.' },
  { id:'maintenance-start',name:'Günlük bakım planı',branch:'İşletme',tier:1,cost:28000,time:240,req:[],effects:{breakMul:.85},desc:'Tesis arızaları %15 azalır.' },

  { id: 'kiosk', name: 'Self check-in', branch: 'Yolcu', tier: 2, cost: 60_000, time: 480, req: [], effects: {}, desc: 'Self check-in kiosklarını açar.' },
  { id: 'online', name: 'Mobil check-in', branch: 'Yolcu', tier: 3, cost: 180_000, time: 720, req: ['kiosk'], effects: { online: 0.35 }, desc: 'Yolcuların %35’i daha check-in yapmadan gelir.' },
  { id: 'scanner', name: 'Yeni nesil tarayıcı', branch: 'Yolcu', tier: 3, cost: 220_000, time: 900, req: [], effects: { securityMul: 1.35 }, desc: 'Güvenlik %35 daha hızlı.' },
  { id: 'egate', name: 'Otomatik geçiş', branch: 'Yolcu', tier: 4, cost: 420_000, time: 960, req: ['scanner'], effects: { passportMul: 1.5 }, desc: 'Pasaport kontrol %50 daha hızlı.' },
  { id: 'ground', name: 'Yer hizmetleri okulu', branch: 'Operasyon', tier: 2, cost: 90_000, time: 600, req: [], effects: { serviceMul: 0.8 }, desc: 'Uçak hazırlığı %20 kısalır.' },
  { id: 'jetway', name: 'Yolcu köprüsü', branch: 'Operasyon', tier: 3, cost: 260_000, time: 960, req: ['ground'], effects: {}, desc: 'M ve L kapılar 2. kademeye yükseltilebilir.' },
  { id: 'radar', name: 'Yaklaşma radarı', branch: 'Operasyon', tier: 3, cost: 340_000, time: 960, req: [], effects: { sepMul: 0.3 }, desc: 'Uçaklar daha sık iner; tarifeye daha çok sefer sığar.' },
  { id: 'ils', name: 'Hassas iniş sistemi', branch: 'Operasyon', tier: 4, cost: 480_000, time: 1080, req: ['radar'], effects: { fogProof: 1 }, desc: 'Sis inişleri artık yavaşlatmaz.' },
  { id: 'belts', name: 'Hızlı bagaj hattı', branch: 'Operasyon', tier: 3, cost: 200_000, time: 720, req: [], effects: { baggageMul: 1.5 }, desc: 'Bagaj %50 daha hızlı gelir.' },
  { id: 'care', name: 'Öngörülü bakım', branch: 'İşletme', tier: 2, cost: 80_000, time: 600, req: [], effects: { breakMul: 0.5 }, desc: 'Arızalar yarıya iner.' },
  { id: 'marketing', name: 'Şehir markası', branch: 'İşletme', tier: 2, cost: 110_000, time: 720, req: [], effects: { load: 0.06, offers: 1 }, desc: 'Uçaklar daha dolu, teklif sayısı +1.' },
  { id: 'gastro', name: 'Gastronomi programı', branch: 'İşletme', tier: 3, cost: 240_000, time: 900, req: ['marketing'], effects: { spendMul: 1.15 }, desc: 'Restoranı açar, harcama %15 artar.' },
  { id: 'solar', name: 'Güneş çatısı', branch: 'İşletme', tier: 4, cost: 600_000, time: 1200, req: ['care'], effects: { upkeepMul: 0.82 }, desc: 'Tesis giderleri %18 azalır.' },
  { id: 'hub', name: 'Aktarma programı', branch: 'İşletme', tier: 5, cost: 1_400_000, time: 1440, req: ['online', 'gastro'], effects: { load: 0.08, spendMul: 1.2 }, desc: 'Doluluk ve harcama belirgin artar.' },
];
export const researchById = (id) => RESEARCH.find((r) => r.id === id);
