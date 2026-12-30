const nf = new Intl.NumberFormat('tr-TR');
export const num = (v) => nf.format(Math.round(v));
export const money = (v) => (v < 0 ? '−' : '') + '₺' + num(Math.abs(v));
export const moneyShort = (v) => {
  const a = Math.abs(v);
  const f = (x, d) => x.toFixed(d).replace('.', ',').replace(/,0+$/, '');
  const s = a >= 1e9 ? f(a / 1e9, 2) + ' Mr' : a >= 1e6 ? f(a / 1e6, a >= 1e8 ? 0 : 2) + ' Mn' : a >= 1e4 ? f(a / 1e3, 0) + ' bin' : num(a);
  return (v < 0 ? '−' : '') + '₺' + s;
};
export const hhmm = (min) => {
  const m = ((Math.floor(min) % 1440) + 1440) % 1440;
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
};
export const pct = (v) => '%' + Math.round(v * 100);
export const dec1 = (v) => v.toFixed(1).replace('.', ',');
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
