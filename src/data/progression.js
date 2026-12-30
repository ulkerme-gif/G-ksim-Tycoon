/** Kademeler, görev zinciri, günlük hedefler. need anahtarları selectors.metric() ile ölçülür. */
export const TIERS = [
  { n: 1, name: 'Kasaba pisti', need: {}, reward: 0, unlock: 'S kapı, temel tesisler' },
  { n: 2, name: 'Yerel havalimanı', need: { paxTotal: 900, rating: 2.8, gates: 2 }, reward: 80_000, unlock: 'M kapı, mağaza, sanat eseri, araştırma' },
  { n: 3, name: 'Bölge havalimanı', need: { paxTotal: 6_000, rating: 3.3, gatesM: 1 }, reward: 200_000, unlock: 'Dış hatlar, pasaport kontrol, duty free' },
  { n: 4, name: 'Ulusal havalimanı', need: { paxTotal: 24_000, rating: 3.5, research: 5 }, reward: 500_000, unlock: 'L kapı, özel salon, 3. kademe pist, ikinci pist' },
  { n: 5, name: 'Uluslararası havalimanı', need: { paxTotal: 60_000, rating: 3.8, contractsIntl: 3 }, reward: 1_200_000, unlock: 'Safir Uluslararası, aktarma araştırması' },
  { n: 6, name: 'Kıta merkezi', need: { paxTotal: 120_000, rating: 4, gatesL: 2 }, reward: 3_000_000, unlock: 'Yüksek kredi sınırı ve büyük ödül' },
  { n: 7, name: 'Dünya kapısı', need: { paxTotal: 240_000, rating: 4.2, dayPax: 9_000 }, reward: 8_000_000, unlock: 'Oyunun ana hedefi tamamlandı' },
];
export const METRIC_NAMES = {
  paxTotal: 'Toplam yolcu', rating: 'Havalimanı puanı', gates: 'Kapı', gatesM: 'M veya L kapı', gatesL: 'L kapı',
  research: 'Tamamlanan araştırma', contractsIntl: 'Dış hat anlaşması', dayPax: 'Bir günde yolcu',
};

/** Rehber zinciri: sırayla gelir, koşul sağlanınca ödül kendiliğinden verilir. */
export const MISSIONS = [
  { id: 'checkin', text: 'Bir check-in bankosu kurun', hint: 'Yolcu akışı → Check-in. Güneydeki kapıya yakın olsun.', key: 'n:checkin', n: 1, reward: 8_000 },
  { id: 'security', text: 'Bir güvenlik hattı kurun', hint: 'Önü ve arkası açık kalmalı; yolcu içinden geçer.', key: 'n:security', n: 1, reward: 8_000 },
  { id: 'gate', text: 'Apron kenarına bir S kapı kurun', hint: 'Kapılar terminalin kuzey duvarına yerleşir.', key: 'gates', n: 1, reward: 12_000 },
  { id: 'baggage', text: 'Bir bagaj bandı kurun', hint: 'Gelen yolcular bagajını buradan alır.', key: 'n:baggage', n: 1, reward: 8_000 },
  { id: 'contract', text: 'İlk havayolu anlaşmasını imzalayın', hint: 'Anlaşmalar panelini açın.', key: 'contracts', n: 1, reward: 10_000 },
  { id: 'comfort', text: 'Tuvalet ve oturma grubu ekleyin', hint: 'Bekleyen yolcu rahat olmalı.', key: 'comfortSet', n: 2, reward: 10_000 },
  { id: 'fly', text: 'İlk uçağı uğurlayın', hint: 'Zamanı hızlandırabilirsiniz.', key: 'flightsTotal', n: 1, reward: 15_000 },
  { id: 'staff', text: 'Bir temizlikçi ve bir teknisyen işe alın', hint: 'Personel panelini açın.', key: 'staffSet', n: 2, reward: 8_000 },
  { id: 'cafe', text: 'Bir kafe açın', hint: 'Bekleyen yolcu harcama yapar.', key: 'n:cafe', n: 1, reward: 10_000 },
  { id: 'gate2', text: 'İkinci kapıyı kurun', hint: 'Daha çok kapı, daha çok sefer.', key: 'gates', n: 2, reward: 15_000 },
  { id: 'tier2', text: '2. kademeye ulaşın', hint: 'Hedefler panelinde koşulları görebilirsiniz.', key: 'tier', n: 2, reward: 20_000 },
  { id: 'research', text: 'İlk araştırmayı tamamlayın', hint: 'Araştırma panelinden seçin.', key: 'research', n: 1, reward: 25_000 },
  { id: 'runway', text: 'Pisti 2. kademeye çıkarın', hint: 'Saha panelinden. M sınıfı uçaklar için gerekir.', key: 'runway', n: 2, reward: 40_000 },
  { id: 'gateM', text: 'Bir M kapı kurun', hint: '12 kare genişlik ister; gerekirse parsel alın.', key: 'gatesM', n: 1, reward: 40_000 },
  { id: 'tier3', text: '3. kademeye ulaşın', hint: 'Memnuniyet ve dakiklik puanı yükseltir.', key: 'tier', n: 3, reward: 60_000 },
];

/** Günlük hedef şablonları; hedef sayısı son günlere göre ölçeklenir. */
export const DAILY = [
  { key: 'pax', text: (n) => `${n.toLocaleString('tr-TR')} yolcu ağırlayın`, base: 300, grow: 1.08, round: 50 },
  { key: 'ontime', text: (n) => `${n} uçağı zamanında kaldırın`, base: 3, grow: 1, round: 1, share: 0.85 },
  { key: 'retail', text: (n) => `Mağaza ve kafelerden ₺${n.toLocaleString('tr-TR')} kazanın`, base: 6000, grow: 1.1, round: 1000 },
  { key: 'happy', text: (n) => `${n.toLocaleString('tr-TR')} yolcuyu mutlu uğurlayın`, base: 150, grow: 1.08, round: 50 },
];
