/** Kurgusal havayolları. color/color2: gövde boyası (model materyalleri: livery, livery2). */
export const AIRLINES = [
  { id: 'turna', name: 'Turna Air', code: 'TN', color: '#2f7f86', color2: '#f3b562', sizes: ['S'], tier: 1, fee: 1 },
  { id: 'poyraz', name: 'Poyraz Ekspres', code: 'PX', color: '#3a5a9b', color2: '#a9d3ea', sizes: ['S', 'M'], tier: 1, fee: 0.95 },
  { id: 'nar', name: 'Nar Havayolları', code: 'NR', color: '#b3304c', color2: '#f7c9b0', sizes: ['S', 'M'], tier: 1, fee: 1.08 },
  { id: 'likya', name: 'Likya Jet', code: 'LK', color: '#e07a3f', color2: '#2b4b52', sizes: ['M'], tier: 2, fee: 1 },
  { id: 'zigana', name: 'Zigana Wings', code: 'ZG', color: '#4d8a4a', color2: '#d9e8b5', sizes: ['S', 'M'], tier: 2, fee: 1.05 },
  { id: 'pera', name: 'Pera Airlines', code: 'PE', color: '#5b4b8a', color2: '#e6c9f0', sizes: ['M', 'L'], tier: 3, fee: 1.12 },
  { id: 'cumba', name: 'Cumba Air', code: 'CB', color: '#d8a31f', color2: '#3c3a36', sizes: ['M'], tier: 3, fee: 1.06 },
  { id: 'mavera', name: 'Mavera', code: 'MV', color: '#1f3f5c', color2: '#7fd1c7', sizes: ['M', 'L'], tier: 4, fee: 1.15 },
  { id: 'atlas7', name: 'Yedi İklim', code: 'YK', color: '#8c3b2a', color2: '#e8d9b8', sizes: ['L'], tier: 4, fee: 1.18 },
  { id: 'safir', name: 'Safir Uluslararası', code: 'SF', color: '#1c6fb0', color2: '#ffffff', sizes: ['L'], tier: 5, fee: 1.3 },
];
export const airlineById = (id) => AIRLINES.find((a) => a.id === id);
export const DOMESTIC = ['Ankara', 'İzmir', 'Trabzon', 'Van', 'Antalya', 'Kayseri', 'Bodrum', 'Hatay', 'Erzurum', 'Mardin', 'Samsun', 'Gaziantep'];
export const FOREIGN = ['Berlin', 'Roma', 'Atina', 'Tiflis', 'Bakü', 'Londra', 'Viyana', 'Kahire', 'Paris', 'Doha', 'Prag', 'Lizbon'];
export const LONGHAUL = ['Tokyo', 'New York', 'Seul', 'Singapur', 'São Paulo', 'Toronto', 'Cape Town', 'Bangkok'];
