/** Ekonomi ayarları tek yerde. Değiştirdikten sonra: node tools/simulate.mjs */
export const BALANCE = {
  startMoney: 380_000,
  paxFee: 310,             // giden figür başına (5 yolcu)
  paxFeeIntl: 460,
  sellBack: 0.5,
  upgradeCost: 0.75,       // yükseltme = maliyet × 0,75 × kademe
  levelSpeed: 0.28,        // kademe başına hız artışı
  parcelBase: 45_000,
  parcelGrow: 1.16,
  runway: [0, 0, 320_000, 1_100_000],
  runwayUpkeep: [0, 4_000, 11_000, 26_000],
  runway2: 1_800_000,
  runway2Upkeep: 24_000,
  parcelUpkeep: 500,
  staff: {
    cleaner: { name: 'Temizlikçi', hire: 3_000, wage: 2_200 },
    tech: { name: 'Teknisyen', hire: 5_000, wage: 3_400 },
  },
  loanStep: 100_000,
  loanLimit: [0, 200_000, 500_000, 1_200_000, 3_000_000, 6_000_000, 12_000_000, 12_000_000],
  loanRate: 0.015,         // günlük
  onTimeMin: 14,           // bu kadar dakikaya kadar gecikme sayılmaz
  delayPenalty: 0.012,     // dakika başına iniş ücretinin oranı
  missedPenalty: 260,
  prices: { low: { mul: 0.8, want: 1.15, mood: 1 }, normal: { mul: 1, want: 1, mood: 0 }, high: { mul: 1.3, want: 0.72, mood: -3 } },
  bankruptDays: 3,
};
