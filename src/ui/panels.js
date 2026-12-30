/** Panel içerikleri: seçici verisinden HTML üretir. Durum değiştirmez; düğmeler data-cmd / data-act taşır. */
import * as Q from '../sim/selectors.js';
import { BALANCE } from '../data/balance.js';
import { INCOME, EXPENSE } from '../sim/economy.js';
import { dec1, esc, hhmm, money, moneyShort, num, pct } from '../core/format.js';

const cmd = (type, args = {}) => `data-cmd='${JSON.stringify({ type, ...args })}'`;
const bar = (v) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(0)}%"></i></div>`;
const dis = (c) => (c ? 'disabled' : '');

export const PANELS = {
  flights: { title: 'Uçuşlar', render: flights },
  deals: { title: 'Anlaşmalar', render: deals },
  lab: { title: 'Araştırma', render: lab },
  staff: { title: 'Personel', render: staff },
  site: { title: 'Saha', render: site },
  money: { title: 'Finans', render: finance },
  goals: { title: 'Kariyer ve hedefler', render: goals },
  projects: { title: 'Yatırım planları', render: projects },
};

function row(f) {
  const late = f.late > 14;
  return `<button class="fl" data-act="flight" data-id="${f.id}"><b class="num">${hhmm(f.dep)}</b><b>${esc(f.city)}</b><span class="${f.st === 'cancel' ? 'bad' : ''}">${f.status}</span>
  <small><span>${f.code} · ${esc(f.airline)} · Kapı ${f.gateNo || '–'}</span><span class="${late ? 'bad' : ''}">${late ? `${f.late} dk gecikme` : `${f.boarded}/${f.pax}`}</span></small></button>`;
}
function flights(sim) {
  const b = Q.flightBoard(sim);
  if (!b.active.length && !b.done.length) return '<p class="dim">Henüz uçuş yok. Anlaşmalar panelinden bir havayoluyla anlaşın.</p>';
  return `${b.active.map(row).join('')}${b.done.length ? `<h3>Son kalkanlar</h3>${b.done.map(row).join('')}` : ''}`;
}
function deals(sim) {
  const O = Q.offers(sim), K = Q.contracts(sim);
  const pass = (o, stub, foot = '') => `<div class="pass"><div class="main"><div class="al"><i style="background:linear-gradient(90deg,${o.color} 62%,${o.color2} 62%)"></i>${esc(o.airline)}</div><div class="city">${esc(o.city)}</div>
    <dl><dt>Uçak</dt><dd>${o.size}</dd><dt>Sefer</dt><dd>günde ${o.perDay}</dd><dt>Hat</dt><dd>${o.intl ? 'Dış' : 'İç'}</dd></dl>${foot}</div><div class="stub">${stub}</div></div>`;
  return `<h3>Yeni teklifler</h3>${O.map((o) => pass(o, `<div><small class="dim">Günlük</small><br><b class="num">≈${moneyShort(o.daily)}</b></div><button class="btn ${o.ok ? 'p' : ''}" ${cmd('acceptOffer', { id: o.id })} ${dis(!o.ok)}>İmzala</button>`,
    o.ok ? `<p class="miss good">İmza primi ${moneyShort(o.bonus)} · ${o.days} gün</p>` : `<p class="miss">Eksik: ${o.checks.filter((c) => !c.ok).map((c) => c.text).join(', ')}</p>`)).join('') || '<p class="dim">Yeni teklifler her 6 saatte bir gelir.</p>'}
  <h3>Süren anlaşmalar</h3>${K.map((c) => pass(c, `<div><small class="dim">İlişki</small><br><b class="${c.rel < 35 ? 'bad' : c.rel > 65 ? 'good' : ''}">%${c.rel}</b></div><button class="btn" data-act="endDeal" data-id="${c.id}">Bitir</button>`, `<p class="miss dim">${c.left} gün kaldı · kalkış ${c.slots.map((s) => hhmm(s.dep)).join(', ')}</p>`)).join('') || '<p class="dim">Henüz anlaşma yok.</p>'}`;
}
function lab(sim) {
  const R = Q.research(sim);
  let h = '';
  for (const br of ['Yolcu', 'Operasyon', 'İşletme']) {
    h += `<h3>${br}</h3>` + R.filter((r) => r.branch === br).map((r) => `<div class="li"><div class="row b"><b>${r.name}</b>${r.done ? '<span class="good">Tamam</span>' : r.cur ? '<span>Sürüyor</span>' : r.locked ? `<small class="dim">${r.locked}</small>` : ''}</div><p>${r.desc}</p>${r.cur ? bar(r.progress) : r.done || r.locked ? '' : `<button class="btn t" ${cmd('research', { id: r.id })} ${dis(!r.affordable)}>Başlat · ${moneyShort(r.cost)} · ${Math.round(r.time / 60)} saat</button>`}</div>`).join('');
  }
  return h;
}
function staff(sim) {
  const S = sim.S;
  const DESC = { cleaner: 'Kirlenen yerleri bulur ve temizler.', tech: 'Arızaları onarır, yıpranan tesislere bakım yapar.' };
  return Object.entries(BALANCE.staff).map(([k, d]) => {
    const L = S.staff.filter((s) => s.role === k), busy = L.filter((s) => s.st !== 'idle').length;
    return `<div class="li"><div class="row b"><b>${d.name}</b><span>${L.length} kişi${L.length ? `, ${busy} çalışıyor` : ''}</span></div><p>${DESC[k]} Günlük ${money(d.wage)}.</p><div class="row"><button class="btn t f" ${cmd('hire', { role: k })} ${dis(S.money < d.hire)}>İşe al · ${moneyShort(d.hire)}</button><button class="btn" ${L.length ? cmd('fire', { id: L[L.length - 1].id }) : 'disabled'}>Çıkar</button></div></div>`;
  }).join('') + '<p class="dim">Banko, güvenlik ve mağaza görevlileri tesis giderine dahildir.</p>';
}
function site(sim) {
  const s = Q.site(sim);
  return `<div class="li"><div class="row b"><b>Terminal arsası</b><span>${s.parcels}/${s.parcelMax} parsel</span></div><p>Bitişik parsel 24×24 m alan ekler.</p><button class="btn t" data-act="parcels">Haritada seç · ${moneyShort(s.parcelCost)}</button></div>
  <div class="li"><div class="row b"><b>Ana pist</b><span>${s.runway}. kademe</span></div>${s.next ? `<p>${s.next.level}. kademe: ${s.next.opens}.</p><button class="btn t" ${cmd('upgradeRunway')} ${dis(s.next.locked || sim.S.money < s.next.cost)}>${s.next.locked ? `${s.next.tier}. kademede açılır` : `Uzat · ${moneyShort(s.next.cost)}`}</button>` : '<p>En uzun pist.</p>'}</div>
  <div class="li"><div class="row b"><b>İkinci pist</b><span>${s.runway2.built ? 'Hizmette' : ''}</span></div><p>İnişler ikinci piste, kalkışlar ana piste ayrılır.</p>${s.runway2.built ? '' : `<button class="btn t" ${cmd('buildRunway2')} ${dis(s.runway2.locked || sim.S.money < s.runway2.cost)}>${s.runway2.locked ? '4. kademede açılır' : `Kur · ${moneyShort(s.runway2.cost)}`}</button>`}</div>
  <p class="dim">Günlük sefer sayısı: ${s.slots}</p>`;
}
function finance(sim) {
  const f = Q.finance(sim), H = f.history.slice(-12);
  const list = (o, N) => Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<tr><td>${N[k] || k}</td><td class="num">${money(v)}</td></tr>`).join('') || '<tr><td class="dim">Henüz yok</td></tr>';
  const max = Math.max(1, ...H.flatMap((d) => [d.inc, d.exp]));
  const chart = H.length > 1 ? `<svg class="chart" viewBox="0 0 340 118" role="img" aria-label="Günlük gelir ve gider">${H.map((d, i) => {
    const w = 340 / H.length, x = i * w, a = (d.inc / max) * 96, b = (d.exp / max) * 96, bw = Math.min(11, w * 0.36);
    return `<rect x="${x + w / 2 - bw - 1}" y="${100 - a}" width="${bw}" height="${a}" rx="2" fill="var(--teal)"/><rect x="${x + w / 2 + 1}" y="${100 - b}" width="${bw}" height="${b}" rx="2" fill="#e39a83"/><text x="${x + w / 2}" y="114" font-size="11" text-anchor="middle" fill="var(--ink-2)">${d.day}</text>`;
  }).join('')}</svg><small class="dim">Yeşil gelir, turuncu gider; en yüksek ${moneyShort(max)}</small>` : '';
  return `${chart}<h3>Bugünkü gelir</h3><table>${list(f.today.inc, INCOME)}</table><h3>Bugünkü gider</h3><table>${list(f.today.exp, EXPENSE)}</table>
  <h3>Sabit günlük gider</h3><table><tr><td>Tesis ve saha</td><td class="num">${money(f.costs.upkeep)}</td></tr><tr><td>Maaşlar</td><td class="num">${money(f.costs.wages)}</td></tr></table>
  <h3>Mağaza fiyatları</h3><div class="seg">${[['low', 'Uygun'], ['normal', 'Normal'], ['high', 'Yüksek']].map(([k, n]) => `<button class="${f.price === k ? 'on' : ''}" style="flex:1" ${cmd('setPrice', { level: k })}>${n}</button>`).join('')}</div>
  <h3>Kredi</h3><p>Borç ${money(f.loan)}, sınır ${moneyShort(f.loanLimit)}, günlük faiz %${dec1(f.loanRate * 100)}</p><div class="row"><button class="btn f" ${cmd('loan')} ${dis(f.loan + BALANCE.loanStep > f.loanLimit)}>${moneyShort(BALANCE.loanStep)} al</button><button class="btn f" ${cmd('repay')} ${dis(!f.loan)}>${moneyShort(BALANCE.loanStep)} öde</button></div>`;
}
function projects(sim){
 const P=Q.projects(sim),active=P.find(p=>p.active),done=P.filter(p=>p.done).length;
 const row=(g)=>`<div class="project-goal"><div class="row b"><span>${g.label}</span><b class="${g.ok?'good':''}">${g.ok?'✓ ':''}${g.key==='rating'?dec1(g.have):num(g.have)} / ${g.key==='rating'?dec1(g.want):num(g.want)}</b></div>${bar(g.have/g.want)}</div>`;
 const card=p=>`<article class="project-card ${p.active?'selected':''} ${p.done?'completed':''}">
 <div class="row b"><b>${p.name}</b><small class="${p.done?'good':'dim'}">${p.done?'Tamamlandı':p.active?'Etkin':p.locked?p.tier+'. kademe':'Açık'}</small></div>
 <p>${p.summary}</p>${p.active?p.goals.map(row).join(''):p.done?'':`<small class="dim">${p.goals.map(g=>g.label+' '+g.want).join(' · ')}</small>`}
 <div class="project-perk"><b>${moneyShort(p.grant)}</b><span>${p.benefit}</span></div>
 ${p.done||p.locked?'':p.active?`<button class="btn w" ${cmd('cancelProject')}>Planı değiştir</button>`:`<button class="btn p w" ${cmd('startProject',{id:p.id})} ${dis(!!active)}>Bu planı seç</button>`}</article>`;
 return `<div class="project-summary"><b>${done} / ${P.length} tamamlandı</b>${bar(done/P.length)}<small>Bir plan seçin. Hedefleri gerçek işletme kararlarıyla tamamlayın; ödül ve kalıcı avantaj kazanırsınız.</small></div>${active?card(active):''}${P.filter(p=>!p.active&&!p.done&&!p.locked).map(card).join('')}${P.filter(p=>p.done||p.locked).length?'<h3>Diğer projeler</h3>':''}${P.filter(p=>p.done||p.locked).map(card).join('')}`;
}
function goals(sim) {
  const g = Q.goals(sim), h = Q.hud(sim), T = Q.thoughts(sim, 6);
  const val = (n, v) => (n.key === 'rating' ? dec1(v) : num(v));
  return `<div class="career-quick"><b>Yatırım planları</b><p>Farklı gelişim yollarından birini seçin.</p><button class="btn p w" data-act="tab" data-id="projects">Planları görüntüle</button></div><h3>${g.next ? `Sıradaki kademe: ${g.next.name}` : 'Son kademedesiniz'}</h3>${g.next ? g.next.needs.map((n) => `<div class="li"><div class="row b"><span>${n.name}</span><b class="num ${n.ok ? 'good' : ''}">${val(n, n.have)} / ${val(n, n.want)}</b></div>${bar(n.have / n.want)}</div>`).join('') + `<p class="dim">Ödül ${moneyShort(g.next.reward)}. Açılanlar: ${g.next.unlock}.</p>` : ''}
  <h3>Bugünün hedefleri</h3>${g.daily.map((d) => `<div class="li"><div class="row b"><span>${d.text}</span><b class="${d.done ? 'good' : ''}">${d.done ? 'Tamam' : moneyShort(d.reward)}</b></div>${d.done ? '' : bar(d.have / d.n)}</div>`).join('')}
  <h3>Yolcular ne düşünüyor?</h3><table><tr><td>Memnuniyet</td><td>${pct(h.sat / 100)}</td></tr><tr><td>Dakiklik</td><td>${pct(h.punct)}</td></tr>${T.map((t) => `<tr><td class="${t.good ? 'good' : ''}">“${t.text}”</td><td class="num">${t.n * 5}</td></tr>`).join('')}</table>`;
}

export function facilityCard(sim, id) {
  const f = Q.facility(sim, id);
  if (!f) return null;
  const line = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
  let d = '';
  if (f.wait !== null) d += line('Kuyruk', `${f.queue} yolcu, ≈${f.wait} dk`);
  if (f.income) d += line('Toplam satış', moneyShort(f.income));
  if (f.served) d += line('Hizmet alan', num(f.served));
  if (f.wears) d += line('Durum', f.broken ? '<span class="bad">Arızalı</span>' : `%${f.condition}`);
  d += line('Günlük gider', money(f.upkeep));
  return `<div class="row b"><h2>${f.name}${f.level > 1 ? ` <small class="dim">${f.level}. kademe</small>` : ''}</h2>${X}</div>${f.flights?.length ? f.flights.map(row).join('') : ''}<dl>${d}</dl>
  <div class="acts">${f.upgrade.cost ? `<button class="btn t" ${cmd('upgrade', { id })} ${dis(!f.upgrade.ok)}>Yükselt ${moneyShort(f.upgrade.cost)}</button>` : `<button class="btn" disabled>${f.upgrade.reason}</button>`}<button class="btn" data-act="move" data-id="${id}">Taşı</button><button class="btn" ${cmd('toggle', { id })}>${f.on ? 'Kapat' : 'Aç'}</button><button class="btn" data-act="sell" data-id="${id}">Sat ${moneyShort(f.sell)}</button></div>`;
}
const X = '<button class="x" data-act="deselect" aria-label="Kapat"><svg class="i" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button>';
export function passengerCard(sim, id) {
  const p = Q.passenger(sim, id);
  if (!p) return null;
  return `<div class="row b"><h2>${p.arriving ? 'Gelen yolcu' : 'Giden yolcu'}</h2>${X}</div><dl><dt>Uçuş</dt><dd>${p.flight ? `${p.flight.code} ${esc(p.flight.city)}` : '–'}</dd><dt>Ne yapıyor</dt><dd>${p.doing}${p.target ? `: ${p.target}` : ''}</dd><dt>Memnuniyet</dt><dd class="${p.mood < 45 ? 'bad' : p.mood > 70 ? 'good' : ''}">%${p.mood}</dd></dl>${bar(p.mood / 100)}${p.thought ? `<p style="margin:10px 0 0">“${p.thought}”</p>` : ''}`;
}
export function flightCard(sim, id) {
  const f = sim.rt.flights.get(id);
  if (!f) return null;
  const r = Q.flightRow(sim, f);
  return `<div class="row b"><h2>${r.code} ${esc(r.city)}</h2>${X}</div><dl><dt>Havayolu</dt><dd>${esc(r.airline)}</dd><dt>Durum</dt><dd>${r.status}</dd><dt>Kapı</dt><dd>${r.gateNo || '–'}</dd><dt>Tarife</dt><dd class="num">${hhmm(r.arr)} – ${hhmm(r.dep)}</dd><dt>Binen</dt><dd class="num">${r.boarded}/${r.pax}</dd>${r.late > 14 ? `<dt>Gecikme</dt><dd class="bad">${r.late} dk</dd>` : ''}</dl>${r.flying ? `<button class="btn t w" data-act="follow" data-id="${id}">Kamerayla izle</button>` : ''}${r.st==='service'? `<div class="career-quick"><b>Ek yer ekibi</b><p>${r.express.available?`Yaklaşık ${r.express.saved} oyun dakikası kazan. Gecikme riski varsa kullan.`:esc(r.express.reason)}</p><button class="btn p w" ${cmd('expressService',{id})} ${dis(!r.express.available)}>Ekibi çağır · ${moneyShort(r.express.cost)}</button></div>`:''}`;
}
