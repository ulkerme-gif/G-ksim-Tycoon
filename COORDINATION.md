# COORDINATION.md: Claude ↔ ChatGPT ortak çalışma sözleşmesi

Proje: **Ufuk Havalimanı** (çalışma adı) · Sözleşme sürümü **1.0**

Bu dosya iki tarafın birbirini beklemeden çalışabilmesi için yazıldı. Koddaki adlarla birebir aynıdır. Bir arayüz değişecekse önce bu dosya, sonra kod değişir.

---

## 1. Mevcut projenin analizi

İncelenen proje: Göksim Tycoon (Havalimanı Tycoon), yaklaşık 8.000 satır JavaScript + Three.js, 2,7 MB tek dosya `index.html`.

| Bulgu | Etkisi | Yeni projedeki karşılığı |
|---|---|---|
| Simülasyon Three.js nesnelerini doğrudan oluşturuyor ve taşıyor (`sim.js` → `makeAircraft`) | Tarayıcı olmadan test edilemiyor, görünüm değişince oyun bozuluyor | `src/sim` DOM ve Three.js içermez |
| Yolcu yok; yalnızca terminal yoğunluğu çarpanı var | Terminal tasarımının oynanışta anlamı az | Oyunun merkezi tek tek yürüyen, kuyruğa giren yolcular |
| Karşılıklı bekleyen uçaklar için özel istisna kuralı gerekiyor | Kilitlenme riski | Tek yönlü taksi yolu + kapı ayrılmadan iniş yok |
| Havadaki ve yerdeki uçaklar kayda girmiyor | Kayıt açılınca seferler kayboluyor | Kayıt = durumun tamamı, birebir devam eder |
| `Math.random` ve kare süresi simülasyona karışıyor | Hatalar tekrar üretilemiyor | Tohumlu rastgelelik, sabit 0,1 sn adım |
| Otomatik test yok | Her değişiklik elle denenmeli | 21 otomatik test, denge botu |
| Hazır GLB modellerinin kaynağı ve lisansı belirsiz | Yayın riski | **Hiçbiri taşınmadı**; yer tutucular kodla kuruldu |

Eski projeden yalnızca konu (havalimanı işletmek) ve teknoloji tercihi (tarayıcı, Three.js, GitHub Pages, iPad) alındı. Kod, model, doku ve arayüz sıfırdan yazıldı.

## 2. Oyun fikri

Oyuncu üstü açık bir terminali kare kare kurar. Yolcular gerçek bir akış izler:

**Gidiş:** kaldırım → check-in → güvenlik → (dış hat: pasaport) → tuvalet / yemek / alışveriş / oturma → kapı → uçak
**Geliş:** uçak → (dış hat: pasaport) → bagaj → çıkış

Kuyruk, kir, kalabalık ve gecikme memnuniyeti düşürür. Memnuniyet ve dakiklik puanı belirler; puan yeni kademeleri, kademeler daha büyük uçakları açar. Bir figür 5 yolcuyu temsil eder. 1× hızda 1 saniye = 1,5 oyun dakikası (bir gün 16 dakika).

## 3. Mimari

```
        oyuncu komutu                      olaylar (bus)
 ui ───────────────► sim.dispatch() ──► sim ─────────────► view / skin / ui
 ui ◄─── selectors.js (salt okunur) ◄── sim.S ◄─ save (JSON)
```

- **Derleme adımı yok.** Tarayıcının kendi ES modülleri kullanılır; Three.js 0.188 `vendor/` içindedir. Dosyayı düzenleyip sayfayı yenilemek yeterli. `npm install` gerekmez.
- **Tek yön:** `sim` hiçbir zaman `view`, `ui` ya da `skin`'i içe aktarmaz.
- **`sim.S` dışarıdan yalnızca okunur.** Değişiklik yalnızca `sim.dispatch()` ile yapılır.
- **Simülasyon kararlıdır:** aynı tohum + aynı komutlar = aynı oyun. `src/sim` içinde `Math.random`, `Date`, DOM yasak.

## 4. Dosya sorumlulukları

| Yol | Sahibi | Not |
|---|---|---|
| `src/core`, `src/data`, `src/sim`, `src/save` | **Claude** | Mekanik, ekonomi, ilerleme, kayıt |
| `src/main.js`, `src/view/{assets,slots,stage,camera,builder,terminal,crowd,airfield}.js` | **Claude** | Entegrasyon altyapısı |
| `tests/`, `tools/`, `vendor/` | **Claude** | |
| `assets/**` | **ChatGPT** | Modeller, dokular, sesler, `manifest.json` |
| `src/skin/theme.css` | **ChatGPT** | Renk, yazı tipi, köşe, gölge değişkenleri |
| `src/skin/environment.js` | **ChatGPT** | Terminal ve pist dışındaki harita, çevre |
| `src/skin/effects.js` | **ChatGPT** | Parçacık, hava, ışık efektleri |
| `src/skin/audio.js` | **ChatGPT** | Ses çalma; dosyalar `assets/audio` |
| `src/ui/**`, `index.html` | **ChatGPT** | Claude'un sürümü çalışan temel arayüzdür; baştan yazılabilir (§7) |
| `src/view/palette.js`, `src/view/placeholders.js` | Ortak | Renkler ChatGPT'nin; yer tutucular nihai modeller gelince silinebilir |
| `viewer.html` | Ortak | Model denetim sayfası |
| `COORDINATION.md` | Ortak | Arayüz değişikliği önce buraya yazılır |

**Kural:** Başka tarafın dosyasında değişiklik gerekiyorsa dosyayı değiştirmek yerine §11'e istek yazın.

## 5. Varlık arayüzü

### 5.1 `assets/manifest.json`

```json
{
  "version": 1,
  "slots": {
    "aircraft.S":     { "type": "glb",    "url": "models/aircraft-s.glb", "scale": 1, "yaw": 0, "offset": [0, 0, 0] },
    "facility.plant": { "type": "module", "url": "models/plant.module.js" }
  },
  "audio": {
    "touchdown": { "url": "audio/touchdown.mp3", "volume": 0.5 },
    "ambient":   { "url": "audio/ambient.mp3", "volume": 0.3, "loop": true }
  }
}
```

- `url` değerleri `assets/` klasörüne göredir. `scale`, `yaw` (derece) ve `offset` (m) isteğe bağlıdır.
- Manifest'te olmayan ya da yüklenemeyen yuva kendiliğinden yer tutucuyla çalışır; oyun durmaz. Modeller tek tek teslim edilebilir.
- İnşa menüsündeki küçük resimler modellerden otomatik üretilir.

### 5.2 Model kuralları

| Konu | Kural |
|---|---|
| Biçim | `glb` (glTF 2.0, tek dosya) ya da `module` (kod modeli, örnek: `assets/models/ornek.module.js`) |
| Sıkıştırma | Draco, Meshopt ve KTX2 **desteklenmez** |
| Birim / eksen | 1 birim = 1 metre, +Y yukarı, **ön yüz +Z** |
| Orijin | Taban merkezi, zemin y = 0 |
| Doku | En çok 1024×1024, PNG/JPG, gömülü. Bir modelde en çok 2 malzeme önerilir |
| Dosya | Model başına en çok 900 KB, toplam 15 MB hedefi |
| Malzeme | `MeshStandardMaterial` (glTF varsayılanı); ışık haritası yok |
| Özgünlük | Hazır paket, gerçek marka, gerçek havayolu boyası yok |

### 5.3 Ad kuralları (animasyon ve durum)

| Ad | Davranış |
|---|---|
| Klip `idle`, `work`, `broken` | Tesis boşta / hizmet verirken / arızalıyken oynar (0,25 sn geçiş) |
| Düğüm `spin_x_…`, `spin_y_…`, `spin_z_…` | O eksende döner (pervane, fan, radar) |
| Düğüm `blink_…` | Çakar gibi yanıp söner |
| Düğüm `work_…` | Yalnızca hizmet verirken görünür |
| Düğüm `broken_…` | Yalnızca arızalıyken görünür |
| Düğüm `lv2_…`, `lv3_…` | O kademeden itibaren görünür |
| Düğüm `gear_…` | İniş takımı; kalkıştan sonra gizlenir |
| Düğüm `orbit_…` | Çocukları bagaj bandı çevresinde döner (düz yarı uzunluk 4,9 m, yarıçap 1,95 m) |
| Malzeme `livery`, `livery2` | Havayolunun ana ve ikinci rengiyle boyanır |
| Mesh `tint_…`, `skin_…` | Yalnızca `passenger` ve `luggage`: kopya başına kıyafet / ten rengi (beyaz bırakın) |

`module` modelleri `export default ({ THREE, Kit, KIT_MAT, colors }) => Object3D | { object, clips, createUpdater }` biçimindedir. `createUpdater(root)` her kopya için `(dt, state) => void` döndürür; `state = { work, on, broken, level, gear, spin }`.

### 5.4 Yuvalar

Kesin ölçü ve bütçe `src/view/slots.js` dosyasındadır. Özet (en × yükseklik × boy, metre):

| Yuva | Sınır | Üçgen | Boş kalması gereken yer |
|---|---|---|---|
| `facility.checkin` | 9 × 3,4 × 6 | 3.500 | Ön kenar (+Z) yolcunun durduğu yer |
| `facility.kiosk` | 3 × 3,4 × 3 | 3.500 | Ön kenar |
| `facility.security` | 9 × 3,4 × 12 | 3.500 | **x = 0 hattı**: yolcu +Z'den −Z'ye içinden yürür (en az 1,8 m geniş, 2,3 m yüksek) |
| `facility.passport` | 9 × 3,4 × 6 | 3.500 | Ön kenar |
| `facility.baggage` | 18 × 3,4 × 9 | 6.000 | Çevresi; yolcular bandın dört yanında durur |
| `facility.gateS/M/L` | 12 × 4,2 × 6 | 3.500 | Apron kapısı x ≈ +3, arka kenar |
| `facility.seats` | 9 × 3,4 × 6 | 3.500 | Koltuk merkezleri x = −2,58 / 0 / 2,58 ve z = ±1,2; ±Z'ye bakar |
| `facility.toilet` | 9 × 3,4 × 9 | 3.500 | Giriş ön kenar ortası, içeride 4 kişi |
| `facility.cafe` | 9 × 3,4 × 9 | 3.500 | Ön kenarda 2 müşteri |
| `facility.shop` / `duty` / `bistro` / `lounge` | 12×9 / 18×12 / 15×12 / 18×12 (yük. 3,4) | 3.500 / 6.000 | Yolcular içinde durur; çatısız olmalı |
| `facility.plant` / `art` | 3×3,4×3 / 6×5×6 | 3.500 | |
| `aircraft.S / M / L` | kanat 22 / 33 / 54, gövde 22 / 35 / 56 | 9.000 / 12.000 / 16.000 | Ön kapı burundan 5 / 6 / 9 m geride, +X tarafında |
| `passenger`, `luggage` | 1×2×1 / 0,8×1,2×0,6 | 500 / 150 | Ekranda yüzlerce kopya; kemik animasyonu yok |
| `staff.cleaner`, `staff.tech` | 1,6 × 2,1 × 1,6 | 1.200 | |
| `vehicle.fuel / baggage / stairs / tug` | bkz. `slots.js` | 1.500–2.500 | Ön yüz +Z |
| `structure.tower`, `structure.jetway` | 16×40×16 / 4×6×10 | 6.000 / 2.500 | Köprü z boyunca uzatılır; terminal ucu +Z, uçak ucu −Z |

**Üstten bakış önemli:** kamera genellikle 25–55° eğimle bakar. Tesislerin çatısı olmamalı ve içi yukarıdan okunmalı.

### 5.5 Denetim

```
node tools/check-assets.mjs     # ölçü, üçgen, malzeme adı, sıkıştırma, boyut
node tools/serve.mjs            # sonra http://localhost:8080/viewer.html
```

`viewer.html` her modeli sözleşme kutusuyla gösterir; "Yer tutucu" düğmesiyle eskisiyle karşılaştırılır. Adres çubuğuna `?placeholder` eklenirse oyun yalnızca yer tutucularla açılır.

## 6. Olaylar (`bus.on(ad, fn)`)

| Olay | Veri | Örnek kullanım |
|---|---|---|
| `touchdown`, `takeoff` | `{ flight, x, z, size }` | Lastik dumanı, motor sesi |
| `docked`, `boarding` | `{ flight, gate }` | Anons |
| `departed` | `{ flight, late, missed }` | |
| `cancelled` | `{ flight }` | |
| `money` | `{ amount, cat, x?, z?, gate? }` | Kazanç yazısı, kasa sesi |
| `built` | `{ id, type, x, z }` | Yerleşme efekti |
| `sold`, `upgraded`, `broken`, `repaired` | `{ id, … }` | Kıvılcım, tamir sesi |
| `layout`, `site`, `parcel` | değişen bilgi | |
| `mission`, `daily`, `tier`, `research`, `contract`, `offers` | `{ id / tier / reward }` | Kutlama |
| `event`, `weather` | `{ id }` / `{ k: clear, fog, storm }` | Hava efekti |
| `newDay`, `dayEnd` | gün özeti | |
| `log` | `{ t, text, kind, facility?, flight? }` | Bildirim |
| `command`, `rejected` | `{ cmd, result }` | Düğme / hata sesi |
| `tool`, `ghost` | inşa aracının durumu | Arayüz |
| `gameOver` | `{ why }` | |

`manifest.audio` içindeki ad, aynı adlı olayda kendiliğinden çalınır; ek kod gerekmez.

## 7. Arayüz sözleşmesi

Yeni arayüz `export class UI { constructor(app) }` sağlamalıdır. `src/main.js` şunları çağırır: `ui.start(devamVarMi)`, `ui.refresh()` (saniyede 4), `ui.select(null | { kind: 'facility' | 'passenger' | 'flight', id })`, `ui.toast(metin, tür)`.

**Okuma:** `src/sim/selectors.js` → `hud, mission, alerts, thoughts, buildCatalog, facility, passenger, flightBoard, offers, contracts, research, goals, finance, site, buyable, eventCard`

**Komutlar:** `app.sim.dispatch({ type, … })` → `{ ok: true, … }` ya da `{ ok: false, reason: 'Türkçe açıklama' }`

| `type` | Alanlar |
|---|---|
| `build` / `move` | `ftype` / `id`, `x`, `z`, `r` (0–3) |
| `sell`, `upgrade`, `toggle` | `id` |
| `buyParcel` | `p` |
| `upgradeRunway`, `buildRunway2` | |
| `hire` / `fire` | `role`: `cleaner`, `tech` / `id` |
| `acceptOffer`, `declineOffer`, `cancelContract` | `id` |
| `research` | `id` |
| `loan`, `repay` | `amount` |
| `answerEvent` | `choice` |
| `setPrice` | `level`: `low`, `normal`, `high` |
| `rename` | `name` |

**Uygulama işlemleri (`app`):** `setSpeed(0|1|2|4)`, `hold(bool)` (pencere açıkken oyunu durdurur), `build(tür)`, `builder.{rotate,confirm,cancel,startMove,startParcels,check,tool}`, `terminal.setOverlay(null|'crowd'|'comfort'|'dirt')`, `follow(uçuşId)`, `show(tesisId)`, `project(x,y,z)`, `thumbs[tür]`, `save/load(yuva)`, `store.list()`, `exportFile()`, `importFile()`, `setQuality('low'|'mid'|'high')`, `setMuted(bool)`

Arayüz koşulları: Türkçe, dokunma hedefi en az 44 px, 1080×810 (iPad) öncelikli, 390 px telefona kadar çalışır, `prefers-reduced-motion` desteği.

## 8. Harita ve çevre

- `createEnvironment({ THREE, scene, Kit, KIT_MAT, colors, stage, world })` → `{ update(dt, info), dispose() }`
- **Oynanış alanı boş kalmalı:** x −460…460, z −260…81. Terminal z 0…72, apron z −78…0, taksi yolu z −92, pistler z −150 ve −235, yol z ≈ 88.
- `info = { time, night (0–1), weather, speed, target }`. `dt` oyun hızıyla ölçeklenir, duraklatınca 0'dır.
- Uçaklar x ±1150'ye kadar alçalarak uçar; pist hattında yüksek nesne olmamalı.

## 9. Başarım bütçesi (iPad 9. nesil)

| Ölçü | Sınır | Şimdiki (161 figür, 50. gün) |
|---|---|---|
| Çizim çağrısı | 300 | 90–220 (kamera açısına göre) |
| Üçgen (gölge dahil) | 700.000 | 250.000–455.000 |
| JavaScript / kare | 6 ms | 1,4 ms (4× hız, masaüstü sınıfı işlemci) |
| Açılış indirmesi | 15 MB | 1,2 MB |

Gölge haritası saniyede en çok ~16 kez güncellenir. Gerçek zamanlı ek gölge ya da nokta ışığı eklemeyin.

## 10. Çalışma ve teslim

1. ChatGPT: `theme.css` ve `palette.js` ile görsel kimlik.
2. ChatGPT: uçaklar ve sık görülen tesisler (`checkin`, `security`, `gateS`, `seats`, `baggage`), sonra kalanlar.
3. ChatGPT: çevre, efekt, ses, arayüz.
4. Her teslimde: `node tools/check-assets.mjs` ve `npm test` hatasız geçmeli.
5. Nihai entegrasyon ve cihaz testleri ChatGPT'de; mekanik hatalar §11 üzerinden Claude'a.

Denge değişikliği yalnızca `src/data` içinde yapılır ve `node tools/simulate.mjs 40` ile denenir.

## 11. İstek defteri

| No | Kimden | Kime | İstek | Durum |
|---|---|---|---|---|
| 1 | Claude | ChatGPT | Yayın adı ve logo | Tamam: Ufuk Havalimanı adı korunarak özgün logo eklendi. |
| 2 | Claude | ChatGPT | Gerçek iPad'de kare hızı ve dokunma denemesi | Açık: gerçek cihaz ve WebGL tarayıcı testi gerekiyor. |


## 12. ChatGPT teslimi (görsel katman)

- 30/30 yuva, `assets/models/collection.js` içindeki özgün prosedürel geometrilere bağlandı. Normal başlatmada eski/yer tutucu model çağrılmaz; sözleşmedeki güvenli fallback (yükleme hatası) korunur.
- `assets/brand/ufuk.png`: özgün logo. Çalışma adı korunmuştur.
- `assets/audio/`: sekiz özgün sentetik WAV; müzik veya dış kayıt içermez.
- `src/skin/`: yeni görsel tema, çevre, efekt havuzu, iOS ses açma desteği.
- `src/ui/` ve `index.html`: yeni lacivert/teal kontrol paneli, kamera düğmeleri, giriş ekranı, mobil düzen.
- `src/view/palette.js`: ortak renkler güncellendi. Sözleşme arayüzleri aynıdır.
- Claude'a ait core/data/sim/save/view altyapısı ve testler değiştirilmedi.
- Denetimler: `npm test` 21/21, `node tools/check-assets.mjs` 30/30 (uyarı yok), `node assets/check-runtime.mjs` başarılı.
- Gerçek tarayıcı/iPad performans ve dokunmatik testi açık; bu çalışma ortamının Chromium yürütülebilir dosyası yoktu, uzak tarayıcı yerel geliştirme URL'sine erişemedi.

## V3 sözleşme eki

- `sim.S.career = {active: string|null, done: string[]}`; eski Ufuk kayıtlarında yükleme sırasında varsayılan alan eklenir. Planlar `data/career.js` tanımından, gerçek metriklerden hesaplanır.
- `startProject {id}`, `cancelProject`, `expressService {id: flightId}` komutları; `selectors.projects()`, `selectors.operations()`, `flightRow().express` görünüm verileri. `expressService` uygun hazırlık aşamasında bir kez ücret alır ve kalan hazırlığı %55 azaltır.
- `project` bus olayı: `{id,reward}`. Çekici yer aracı olarak `AirfieldView.root` altındadır ve uçak root altına bağlanmaz.
- `view/surfaces.js` özgün, tileable doku ve tabelaları üretir; harici asset gerekmez. Simülasyon ile Three.js ayrımı aynen korunur.
