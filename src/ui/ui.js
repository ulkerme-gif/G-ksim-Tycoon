/**
 * Çalışan temel arayüz. Oyunla yalnızca `app` (komut, hız, kayıt, kamera) ve selectors.js üzerinden konuşur;
 * ChatGPT bu klasörü baştan yazabilir. Sözleşme: COORDINATION.md §5.
 */
import * as Q from '../sim/selectors.js';
import { CATEGORIES, FACILITIES } from '../data/facilities.js';
import { TIERS } from '../data/progression.js';
import { dec1, esc, hhmm, money, moneyShort } from '../core/format.js';
import { icon, star } from './icons.js';
import { PANELS, facilityCard, flightCard, passengerCard } from './panels.js';
import { QUALITY } from '../view/stage.js';

const $ = (s) => document.querySelector(s);
const WX = { clear: '', fog: 'Sis', storm: 'Fırtına' };
const TABS = [['flights', 'Uçuşlar'], ['deals', 'Anlaşmalar'], ['lab', 'Araştırma'], ['staff', 'Personel'], ['site', 'Saha'], ['money', 'Finans'], ['goals', 'Kariyer'], ['projects','Planlar']];

export class UI {
  constructor(app) {
    this.app = app;
    this.panel = null;
    this.cat = null;
    this.sel = null;
    this.html = new Map();
    this.held = false;
    $('#ui').innerHTML = `
      <div id="float"></div>
      <div id="top"><div class="card brand"><img src="assets/brand/ufuk.png" alt=""><div><strong>UFUK</strong><small>Havalimanı</small></div></div><div class="card" id="money"><div><b class="num"></b><small class="num"></small></div></div><button class="card" id="tier" data-act="tab" data-id="goals" aria-label="Hedefler"></button><div class="card" id="stars"></div><div class="grow"></div>
        <div class="card" id="clock"><div><b class="num"></b><small></small></div><div class="seg" role="group" aria-label="Oyun hızı">${[0, 1, 2, 4].map((s) => `<button data-act="speed" data-id="${s}" aria-label="${s ? s + ' kat hız' : 'Duraklat'}">${s ? s + '×' : 'II'}</button>`).join('')}</div></div>
        <button class="card" id="menu" data-act="menu" aria-label="Menü">${icon('menu')}</button></div>
      <div id="rail">${TABS.map(([k, n]) => `<button class="card" data-act="tab" data-id="${k}" aria-label="${n}" title="${n}">${icon(k)}${n}</button>`).join('')}</div>
      <div id="left"><div class="card" id="mission" hidden></div><div class="card" id="operations"></div><div id="alerts"></div></div>
      <section class="card" id="panel" hidden><header><h2></h2><button class="x" data-act="tab" data-id="" aria-label="Kapat">${icon('close')}</button></header><div class="body"></div></section>
      <section class="card" id="sel" hidden></section>
      <div id="dock"><div class="card" id="place" hidden></div><div class="card" id="shop" hidden></div>
        <nav class="card" id="cats">${CATEGORIES.map((c) => `<button data-act="cat" data-id="${c.id}">${icon(c.id)}${c.name}</button>`).join('')}<button data-act="parcels">${icon('land')}Arsa</button><button data-act="overlay" id="ov">${icon('view')}Katman</button></nav></div>
      <div class="card" id="camera-tools" aria-label="Kamera"><button data-act="zoomIn" aria-label="Yakınlaştır">+</button><button data-act="zoomOut" aria-label="Uzaklaştır">−</button><button data-act="homeView" aria-label="Terminale dön" title="Terminale dön">⌂</button><button data-act="siteView" aria-label="Havalimanını göster" title="Genel görünüm">${icon('view')}</button></div><div id="toasts" role="status"></div><div id="modal" hidden></div>`;
    const root = $('#ui');
    root.addEventListener('click', (e) => this.click(e));
    // dokunma sürerken paneli yeniden çizme; düğme parmağın altından kaybolmasın
    root.addEventListener('pointerdown', () => (this.held = true));
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => setTimeout(() => (this.held = false), 60));
    window.addEventListener('keydown', (e) => this.key(e));
    this.bindGame();
  }
  bindGame() {
    const b = this.app.bus;
    b.on('log', (e) => this.toast(e.text, e.kind));
    b.on('money', (e) => e.x !== undefined && this.float(e.x, e.z, e.amount));
    b.on('tool', () => this.dock());
    b.on('ghost', () => this.dock());
    b.on('event', () => this.eventModal());
    b.on('tier', (e) => this.tierModal(e.tier));
    b.on('gameOver', () => this.overModal());
    b.on('rejected', (e) => this.toast(e.result.reason, 'bad'));
  }
  put(sel, html) {
    if (this.html.get(sel) === html) return;
    this.html.set(sel, html);
    $(sel).innerHTML = html;
  }

  // ---------------------------------------------------------------- olaylar
  click(e) {
    const b = e.target.closest('[data-cmd],[data-act]');
    if (!b || b.disabled) return;
    if (b.dataset.cmd) {
      const c = JSON.parse(b.dataset.cmd), first=c.type==='acceptOffer'&&!this.app.sim.S.contracts.length&&!this.app.sim.S.totals.flights, r = this.app.sim.dispatch(c);
      if(r.ok&&first){this.open(null);this.toast('İlk uçuş tarifede! Operasyon kartından izleyin.','good');}
      if (r.ok && c.type === 'answerEvent') this.close();
      return this.refresh(true);
    }
    const { act, id } = b.dataset, A = this.app;
    const F = {
      tab: () => this.open(this.panel === id || !id ? null : id),
      speed: () => A.setSpeed(+id),
      cat: () => {
        this.cat = this.cat === id ? null : id;
        this.select(null);
        this.open(null);
        A.builder.cancel();
        this.dock();
      },
      item: () => A.build(id),
      missionBuild: () => {this.open(null);this.cat=null;A.build(id);},
      parcels: () => {
        this.cat = null;
        if (window.innerWidth < 900) this.open(null);
        A.builder.startParcels();
        A.rig.focus(0, 36, 210);
      },
      overlay: () => {
        const m = [null, 'crowd', 'comfort', 'dirt'], i = (m.indexOf(A.terminal.mode) + 1) % 4;
        A.terminal.setOverlay(m[i]);
        $('#ov').lastChild.textContent = ['Katman', 'Yoğunluk', 'Konfor', 'Kirlilik'][i];
        $('#ov').classList.toggle('on', i > 0);
      },
      rotate: () => A.builder.rotate(),
      confirm: () => A.builder.confirm(),
      cancel: () => A.builder.cancel(),
      deselect: () => this.select(null),
      move: () => (this.select(null), A.builder.startMove(+id)),
      sell: () => this.ask('Tesisi sat', 'Kuruluş bedelinin yarısı geri ödenir.', 'Sat', () => A.sim.dispatch({ type: 'sell', id: +id }).ok && this.select(null)),
      endDeal: () => this.ask('Anlaşmayı bitir', 'Havayoluyla ilişkiniz 15 puan düşer.', 'Bitir', () => A.sim.dispatch({ type: 'cancelContract', id: +id })),
      flight: () => this.select({ kind: 'flight', id: +id }),
      follow: () => A.follow(+id),
      goto: () => A.show(+id),
      zoomIn: () => A.rig.zoom(.78),
      zoomOut: () => A.rig.zoom(1.28),
      homeView: () => A.rig.focus(0, 23, 138),
      siteView: () => {A.rig.focus(0,-70,345);A.rig.pitchGoal=.90;A.rig.yawGoal=-.38;},
      menu: () => this.menu(),
      close: () => this.close(),
      modal: () => this.modalFn?.(id),
    }[act];
    F?.();
    this.refresh(true);
  }
  key(e) {
    if (e.target.closest?.('input,textarea') || e.ctrlKey || e.metaKey) return;
    const A = this.app;
    if (e.code === 'Escape') {
      if (!$('#modal').hidden && this.closable) this.close();
      else if (A.builder.tool) A.builder.cancel();
      else if (this.sel) this.select(null);
      else this.cat = null, this.open(null), this.dock();
    }
    if (!$('#modal').hidden) return;
    if (e.code === 'KeyR') A.builder.rotate();
    if (e.code === 'Enter' && A.builder.tool && e.target === document.body) A.builder.confirm();
    if (e.code === 'Space' && e.target === document.body) e.preventDefault(), A.setSpeed(A.speed ? 0 : A.lastSpeed);
    const n = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (n >= 0) A.setSpeed([1, 2, 4][n]);
  }

  // ---------------------------------------------------------------- çizim
  refresh(force) {
    const S = this.app.sim, h = Q.hud(S);
    if (this.held && !force) return;
    $('#money b').textContent = money(h.money);
    $('#money b').className = 'num ' + (h.money < 0 ? 'bad' : '');
    const net = $('#money small');
    net.textContent = `bugün ${h.net >= 0 ? '+' : ''}${moneyShort(h.net)}`;
    net.className = 'num ' + (h.net < 0 ? 'bad' : 'good');
    this.put('#tier', `<div class="ring" style="--p:${Math.round(h.tierProgress * 100)}"><i>${h.tier}</i></div><span>${h.tierName}</span>`);
    this.put('#stars', `${star}<b class="num">${dec1(h.rating)}</b>`);
    $('#clock b').textContent = hhmm(h.time);
    $('#clock small').textContent = `${h.day}. gün${WX[h.weather] ? ' · ' + WX[h.weather] : ''}`;
    document.querySelectorAll('#clock [data-act=speed]').forEach((b) => b.classList.toggle('on', +b.dataset.id === this.app.speed));
    const m = Q.mission(S);
    $('#mission').hidden = !m;
    if (m) {
      const target={checkin:'checkin',security:'security',gate:'gateS',baggage:'baggage',cafe:'cafe',gate2:'gateS',gateM:'gateM'}[m.id];
      const tab={contract:'deals',fly:'flights',staff:'staff',comfort:'goals',tier2:'goals',research:'lab',runway:'site',tier3:'goals'}[m.id];
      const button=m.have>=m.n?'':target?`<button class="mission-action" data-act="missionBuild" data-id="${target}">Tesisi yerleştir</button>`:tab?`<button class="mission-action" data-act="tab" data-id="${tab}">Aç</button>`:'';
      this.put('#mission', `<div class="row b"><small class="dim">Kariyer · ${m.index}/${m.total}</small><small class="mission-reward">+${moneyShort(m.reward)}</small></div><b>${m.text}</b><small class="h dim">${m.hint}</small>${m.n>1?`<div class="bar"><i style="width:${Math.min(100,(m.have/m.n)*100)}%"></i></div>`:''}${button}`);
    }
    const op=Q.operations(S),f=op.next,active=Q.projects(S).find(p=>p.active);
    this.put('#operations',`<div class="ops-head"><strong>Operasyon</strong><span>${op.pax} yolcu</span></div>${f?`<div class="ops-flight"><div><small>${esc(f.code)} · ${esc(f.city)}</small><b>${f.status}</b></div><button data-act="${f.flying?'follow':'flight'}" data-id="${f.id}" class="ops-action">${f.flying?'İzle':f.minutes+' dk'}</button></div>`:`<button class="ops-route" data-act="tab" data-id="deals">${op.hasContract?'Tarifeyi görüntüle':'İlk havayolunu seç'} ›</button>`}<div class="ops-kpi"><span>Bugün <b>${op.flights} sefer</b></span><span>Dakiklik <b>${op.ontime===null?'—':Math.round(op.ontime*100)+'%'}</b></span></div><button class="ops-project" data-act="tab" data-id="projects">${active?'Yatırım: '+active.name:'Yatırım planı seç'} ›</button>`);
    this.put('#alerts', Q.alerts(S).map((a) => `<button class="${a.kind}" ${a.facility ? `data-act="goto" data-id="${a.facility}"` : 'data-act="none"'}>${a.text}</button>`).join(''));
    // rozetler
    const ok = Q.offers(S).filter((o) => o.ok).length;
    this.badge('deals', ok);
    this.badge('lab', !S.S.research.cur && Q.research(S).some((r) => !r.done && !r.locked && r.affordable) ? '!' : 0);
    if (this.panel) this.put('#panel .body', PANELS[this.panel].render(S));
    if (this.sel) {
      const c = { facility: facilityCard, passenger: passengerCard, flight: flightCard }[this.sel.kind](S, this.sel.id);
      if (c) this.put('#sel', c);
      else this.select(null);
    }
    if (this.cat) this.shop();
  }
  badge(k, n) {
    const b = $(`#rail [data-id=${k}]`);
    let e = b.querySelector('em');
    if (!n) return e?.remove();
    if (!e) b.append((e = document.createElement('em')));
    if (e.textContent !== String(n)) e.textContent = n;
  }
  open(id) {
    this.panel = id;
    if (id && this.cat) this.cat = null, this.dock();
    $('#panel').hidden = !id;
    document.querySelectorAll('#rail button').forEach((b) => b.classList.toggle('on', b.dataset.id === id));
    if (!id) return;
    if (window.innerWidth < 900) this.select(null);
    $('#panel h2').textContent = PANELS[id].title;
    $('#panel .body').scrollTop = 0;
    this.refresh(true);
  }
  select(s) {
    this.sel = s;
    if (s && this.cat) this.cat = null, this.dock();
    $('#sel').hidden = !s;
    if (s) this.refresh(true);
  }
  shop() {
    const items = Q.buildCatalog(this.app.sim).filter((i) => i.cat === this.cat), t = this.app.builder.tool;
    this.put('#shop', items.map((i) => `<button class="item ${i.locked ? 'lock' : ''} ${t?.type === i.type && t.kind === 'place' ? 'on' : ''}" data-act="item" data-id="${i.type}" title="${esc(i.desc)}" ${i.locked ? 'disabled' : ''}><img src="${this.app.thumbs[i.type] || ''}" alt=""><b>${i.name}</b><span class="${i.locked ? 'dim' : i.affordable ? '' : 'bad'}">${i.locked || `${moneyShort(i.cost)} · ${i.span || i.w}×${i.d}`}</span></button>`).join(''));
  }
  dock() {
    const t = this.app.builder.tool;
    $('#shop').hidden = !this.cat || !!t;
    document.querySelectorAll('#cats [data-act=cat]').forEach((b) => b.classList.toggle('on', b.dataset.id === this.cat));
    if (this.cat) this.shop();
    $('#place').hidden = !t;
    $('#camera-tools').hidden = !!t || !!this.cat;
    if (!t) return;
    const btn = (a, ic, l, cls = '', d = false) => `<button class="btn ${cls}" data-act="${a}" aria-label="${l}" ${d ? 'disabled' : ''}>${icon(ic)}</button>`;
    if (t.kind === 'parcel') {
      const s = Q.site(this.app.sim);
      return this.put('#place', `<div><b>${t.p === null ? 'Yeşil bir parsele dokunun' : 'Parseli satın al'}</b><small class="dim">${moneyShort(s.parcelCost)}</small></div>${btn('cancel', 'close', 'Vazgeç')}${btn('confirm', 'ok', 'Satın al', 'p', t.p === null)}`);
    }
    const F = FACILITIES[t.type], c = this.app.builder.check;
    this.put('#place', `<div><b>${F.name}</b><small class="${c.ok ? 'dim' : 'bad'}">${c.ok ? (t.kind === 'move' ? `Taşıma ${moneyShort(F.cost * 0.05)}` : moneyShort(F.cost)) + (F.stage ? ' · sarı kare girişi gösterir' : '') : c.reason}</small></div>${btn('cancel', 'close', 'Bitir')}${F.cat === 'gate' ? '' : btn('rotate', 'rotate', 'Döndür')}${btn('confirm', 'ok', 'Kur', 'p', !c.ok)}`);
  }
  toast(text, kind = 'info') {
    const d = document.createElement('div'), box = $('#toasts');
    d.className = `toast ${kind}`;
    d.textContent = text;
    box.append(d);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => d.remove(), kind === 'bad' ? 4500 : 3200);
  }
  float(x, z, amount) {
    const p = this.app.project(x, 3, z);
    if (!p || $('#float').children.length > 14) return;
    const s = document.createElement('span');
    s.textContent = '+' + moneyShort(amount);
    s.style.left = p.x + 'px';
    s.style.top = p.y + 'px';
    $('#float').append(s);
    setTimeout(() => s.remove(), 1300);
  }

  // ---------------------------------------------------------------- pencereler
  modal(html, fn, closable = true) {
    this.modalFn = fn;
    this.closable = closable;
    $('#modal').hidden = false;
    $('#modal').innerHTML = `<div class="card" role="dialog" aria-modal="true">${html}</div>`;
    this.app.hold(true);
  }
  close() {
    $('#modal').hidden = true;
    this.app.hold(false);
    if (this.app.sim.S.event) this.eventModal();
  }
  ask(title, text, ok, fn) {
    this.modal(`<h1>${title}</h1><p>${text}</p><div class="row"><button class="btn c f" data-act="close">Vazgeç</button><button class="btn p c f" data-act="modal" data-id="ok">${ok}</button></div>`, () => {
      this.close();
      fn();
    });
  }
  eventModal() {
    const e = Q.eventCard(this.app.sim);
    if (!e) return;
    this.modal(`<h1>${e.title}</h1><p>${e.text}</p><div class="stack">${e.choices.map((c, i) => `<button class="btn ${i ? '' : 't'}" data-cmd='${JSON.stringify({ type: 'answerEvent', choice: i })}'>${c.label}<small>${c.note}</small></button>`).join('')}</div>`, null, false);
  }
  tierModal(n) {
    const t = TIERS[n - 1];
    this.modal(`<h1>${t.name}</h1><p>${n}. kademeye ulaştınız. Ödül: ${money(t.reward)}.</p><p>${n === TIERS.length ? 'Ana hedefi tamamladınız. Havalimanını işletmeyi sürdürebilirsiniz.' : `Açılanlar: ${t.unlock}.`}</p><button class="btn p c w" data-act="close">Devam et</button>`);
  }
  overModal() {
    this.modal('<h1>Havalimanı kapandı</h1><p>Kasa üç gün üst üste ekside kaldı.</p><div class="stack"><button class="btn p" data-act="modal" data-id="new">Yeni oyun</button><button class="btn" data-act="modal" data-id="load">Kayıt aç</button></div>', (k) => (k === 'new' ? this.start() : this.saves('load')), false);
  }
  start(canContinue) {
    this.modal(`<div class="launch-brand"><img src="assets/brand/ufuk.png" alt=""><div><h1>Ufuk Havalimanı</h1><p class="launch-sub">Havalimanı işletme simülasyonu</p></div></div><p>Terminalinizi inşa edin, havayollarıyla anlaşın ve yolcularınızı zamanında uçağa ulaştırın.</p><div class="stack">
      ${canContinue ? '<button class="btn p" data-act="modal" data-id="cont">Devam et<small>Kaldığınız yerden</small></button>' : ''}
      <button class="btn ${canContinue ? '' : 'p'}" data-act="modal" data-id="ready">Kariyere başla<small>Hazır terminal · ilk hattını seç ve yatırım planını oluştur</small></button>
      <button class="btn" data-act="modal" data-id="empty">Boş terminalle başla<small>Her şeyi kendiniz yerleştirin</small></button><button class="btn" data-act="modal" data-id="load">Kayıt aç</button></div>`, (k) => {
      if (k === 'load') return this.saves('load', () => this.start(canContinue));
      if (k === 'cont') return this.close();
      const go = () => {
        this.app.newGame(k === 'ready');
        this.close();
        if(k==='ready')this.open('deals');
      };
      if (!this.app.playing || this.app.sim.S.over) return go();
      this.modal('<h1>Yeni oyun</h1><p>Otomatik kaydın yerini yeni oyun alır. Şimdiki havalimanını saklamak için önce kaydedin.</p><div class="stack"><button class="btn p" data-act="modal" data-id="go">Yeni oyuna başla</button><button class="btn" data-act="modal" data-id="save">Önce kaydet</button><button class="btn" data-act="modal" data-id="back">Geri</button></div>', (q) => (q === 'go' ? go() : q === 'save' ? this.saves('save', () => this.start(true)) : this.start(true)), false);
    }, false);
  }
  menu() {
    const A = this.app;
    this.modal(`<h1>Menü</h1><p><label>Havalimanının adı<input type="text" id="nm" maxlength="32" value="${esc(A.sim.S.name)}"></label></p><h3>Grafik</h3><div class="seg" style="margin-bottom:16px">${Object.entries(QUALITY).map(([k, q]) => `<button style="flex:1" class="${A.quality === k ? 'on' : ''}" data-act="modal" data-id="q:${k}">${q.name}</button>`).join('')}</div><div class="stack">
      <button class="btn p" data-act="modal" data-id="back">Oyuna dön</button><button class="btn" data-act="modal" data-id="save">Kaydet</button><button class="btn" data-act="modal" data-id="load">Kayıt aç</button><button class="btn" data-act="modal" data-id="export">Dosyaya aktar</button><button class="btn" data-act="modal" data-id="import">Dosyadan aç</button><button class="btn" data-act="modal" data-id="mute">Ses: ${A.muted ? 'kapalı' : 'açık'}</button><button class="btn" data-act="modal" data-id="new">Yeni oyun</button></div>`, (k) => {
      const name = $('#nm')?.value.trim();
      if (name && name !== A.sim.S.name) A.sim.dispatch({ type: 'rename', name });
      if (k.startsWith('q:')) return A.setQuality(k.slice(2)), this.menu();
      if (k === 'mute') return A.setMuted(!A.muted), this.menu();
      if (k === 'save' || k === 'load') return this.saves(k, () => this.menu());
      if (k === 'export') A.exportFile();
      if (k === 'import') A.importFile();
      if (k === 'new') return this.start(true);
      this.close();
    });
  }
  saves(mode, back) {
    const N = { auto: 'Otomatik', s1: 'Kayıt 1', s2: 'Kayıt 2', s3: 'Kayıt 3' };
    this.modal(`<h1>${mode === 'save' ? 'Kaydet' : 'Kayıt aç'}</h1><div class="stack">${this.app.store.list().filter((s) => mode === 'load' || s.slot !== 'auto').map((s) => `<button class="btn" data-act="modal" data-id="${s.slot}" ${mode === 'load' && s.empty ? 'disabled' : ''}>${N[s.slot]}<small>${s.empty ? 'Boş' : `${esc(s.name)} · ${s.day}. gün · ${moneyShort(s.money)} · ${new Date(s.at).toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' })}`}</small></button>`).join('')}<button class="btn t c" data-act="modal" data-id="back">Geri</button></div>`, (k) => {
      if (k === 'back') return back ? back() : this.close();
      const r = mode === 'save' ? this.app.save(k) : this.app.load(k);
      this.toast(r.ok ? (mode === 'save' ? 'Kaydedildi' : r.fromBackup ? 'Kayıt bozuktu, yedek açıldı' : 'Kayıt açıldı') : r.reason, r.ok ? 'good' : 'bad');
      if (r.ok) this.close();
    }, true);
  }
}
