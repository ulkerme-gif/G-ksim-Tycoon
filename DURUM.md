# Durum raporu

## Tamamlanan sistemler

| Sistem | Dosya | Not |
|---|---|---|
| Yolcu simülasyonu | `sim/passengers.js`, `sim/service.js` | Akış, istekler, kuyruk değiştirme, ruh hâli, düşünceler |
| Yerleşim ve yol bulma | `sim/grid.js` | Döndürme, giriş/çıkış denetimi, uzaklık alanları |
| Hava tarafı | `sim/airside.js` | Yaklaşma, pas geçme, taksi, pushback, bir veya iki pist |
| Seferler ve anlaşmalar | `sim/flights.js`, `sim/contracts.js` | Otomatik tarife, gecikme cezası, ilişki, yenileme |
| Ekonomi | `sim/economy.js`, `data/balance.js` | Saatlik gider, kredi, fiyat düzeyi, iflas |
| Satın alma ve geliştirme | `sim/commands.js` | 17 tesis, 3 kademe, 36 parsel, 3 pist kademesi, ikinci pist |
| İlerleme | `sim/progress.js`, `data/progression.js` | 7 kademe, 15 görev, günlük hedefler, 14 araştırma, 8 olay |
| Personel, kir, arıza | `sim/staff.js` | Temizlikçi ve teknisyen kendi işini bulur |
| Kayıt | `save/store.js` | Otomatik + 3 yuva, yedek, dosyaya aktarma, sürüm yükseltme altyapısı |
| Varlık entegrasyonu | `view/assets.js`, `view/slots.js` | 30 yuva, GLB ve kod modeli, eksik modelde yer tutucu |
| Görünüm ve temel arayüz | `view/`, `ui/`, `skin/` | Özgün yer tutucular, gün/gece, hava, dokunmatik inşa |
| Araçlar | `tests/`, `tools/`, `viewer.html` | Test, denge botu, varlık denetimi, model görüntüleyici |

## Değişen dosyalar

Eski projeden hiçbir dosya taşınmadı ya da değiştirilmedi; bu paketteki bütün dosyalar yenidir. Eski kayıtlar bu oyunda açılmaz.

## Yapılan denemeler

- 21 otomatik test: aynı tohumla aynı sonuç, uçak hareket hâlindeyken kaydedip birebir devam etme, 20 günlük oyunda tutarlılık, rastgele komut yağmuru, yerde uçak çakışması, bozuk kayıt, iflas, fırtına, varlık sözleşmesi.
- Bot ile 40–80 günlük denge oyunları (farklı tohumlar): 2. kademe 1–2. gün, 3. kademe 9–13. gün, 4. kademe 14–20. gün, 5. kademe çoğunlukla 27. günden sonra.
- Masaüstü Chrome'da dokunmatik benzetimiyle (1080×810 ve 390×844) kurma, anlaşma, personel, parsel, kaydetme ve yeniden açma.
- Deneme GLB'si ve kod modeliyle entegrasyon; eksik ve tanımsız modelde yer tutucuya dönüş.

## Bilinen sorunlar ve sınırlar

1. **Gerçek iPad ve Safari'de denenmedi.** Kare hızı yalnızca işlemci tarafında ölçüldü.
2. **Son iki kademeye bot ulaşamadı.** 6. ve 7. kademenin hedef sayıları hesapla belirlendi; oyuncu denemesiyle ayar isteyebilir.
3. Geç oyunda pist kapasitesi asıl darboğazdır; çok sefer alınca dakiklik düşer. Bu bilinçli bir baskı, ancak arayüz bunu henüz açıkça söylemiyor.
4. Yolcular birbirinin içinden geçebilir; güvenlik öncesi ve sonrası alanlar ayrılmaz (bilinçli sadeleştirme).
5. Kapı atamaları otomatiktir; elle tarife düzenleme yok.
6. Yer araçları yalnızca görseldir; oynanışı etkilemez.
7. Ses dosyası yok; altyapı hazır, sesler ChatGPT'nin alanında.
8. Modeller, çevre, efektler ve arayüz **yer tutucu / temel sürümdür**; nihai hâlleri ChatGPT'nindir.


## ChatGPT görsel ve entegrasyon teslimi

- Önceki rapordaki 7. (ses dosyası yok) ve 8. (temel modeller/çevre/arayüz) maddeleri bu teslimle ele alındı.
- 17 terminal tesisi, 3 uçak sınıfı, yolcu, bavul, 2 personel, 4 yer aracı ve 2 yapı: 30 özgün, kodla üretilen düşük poligonlu model.
- Sekiz özgün efekt/ambiyans WAV dosyası; harita, trafik, kamera düğmeleri, logo, yeniden tasarlanan HUD.
- Model ölçüleri ve üçgen bütçesi hatasız; 21 simülasyon testi ile yeni model runtime smoke testi başarılı.
- Gerçek Safari/iPad ve çalışan WebGL tarayıcısı üzerinde tam oynanış/ekran/FPS testi henüz yapılmadı. Node integration smoke testi ve örnek model geometrilerinin çevrimdışı görsel kontrolü yapıldı.
- Opus'un mekanik kodları korunmuştur; önceki mekanik sınırlamaları bu teslimin kapsamı dışındadır.

## V3 — görsel ve oynanış güncellemesi

- 30 modelin sözleşme ve üçgen bütçesi korunarak uçak kaplaması, kokpit, pencereler, kanatlar, motor ayrıntıları, terminal tesisleri ve yer araçları geliştirildi.
- Özgün prosedürel yüzey haritaları, yansımalar, gün/gece göğü, cam-metal cephe, pist numaraları, taksi/apron işaretleri ve ışıklar, peyzaj ve otopark.
- S/M/L pushback çekicisi bağımsız dünya nesnesidir. Uçak yükselirken yerde kalır, apron kenarına çekilir ve sahneden ayrılır.
- İlk sefer erkene alındı. 10 seçilebilir yatırım planı, kalıcı avantajlar, üç erken araştırma, operasyon kartı, daha açık başlangıç yönlendirmesi ve duruma bağlı ek yer ekibi kararı eklendi.
- Aynı kayıt sürümü: önceki Ufuk kayıtlarına boş kariyer alanı eklenir; tamamlanmış avantajlar saklanır.
- V3: 27 otomatik test, 30/30 özgün model akışı ve üretim modelleriyle bütünleşik sahne/çekici denetimi başarılı. WebGL/Safari görsel ve performans testi yapılamadı; uzun oturumun gerçekten ne kadar eğlenceli olduğu oyuncu testi gerektiriyor.
- Sanat yönü gerçekçi malzemeli, stilize 3B maket havalimanıdır; fotogerçekçi simülasyon değildir.
