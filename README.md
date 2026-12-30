# Ufuk Havalimanı

Tarayıcıda çalışan 3B havalimanı işletme oyunu. Terminali kurar, yolcuları kapıdan uçağa ulaştırır, havayollarıyla anlaşır, küçük bir pistten dünya kapısına büyürsünüz.

## Oynamak

**GitHub Pages:** bu klasörün içindekileri deponun kök dizinine yükleyin, **Settings → Pages** bölümünde ana dalı ve `/` dizinini seçin. Derleme gerekmez.

**Bilgisayarda:** `node tools/serve.mjs` komutundan sonra `http://localhost:8080`. `index.html` dosyasına çift tıklamak çalışmaz; tarayıcılar modülleri yalnızca sunucudan yükler.

## Kontroller

| İşlem | Dokunmatik | Fare / klavye |
|---|---|---|
| Kaydır | Tek parmak | Sol tuşla sürükle, WASD |
| Yakınlaştır | İki parmakla kıstır / + − düğmeleri | Tekerlek / + − düğmeleri |
| Kamera hedefi | Ev: terminal; göz: genel görünüm | Aynı düğmeler |
| Döndür / eğ | İki parmakla çevir / birlikte yukarı-aşağı | Sağ tuşla sürükle, Q / E |
| Tesis kur | Kart → yere dokun ya da sürükle → ✓ | Kart → tıkla |
| Tesisi döndür | Döndür düğmesi | R |
| Duraklat / hız | Üstteki düğmeler | Boşluk, 1 2 3 |

## Nasıl ilerlenir?

1. Check-in → güvenlik → kapı → bagaj bandı kurun ve bir anlaşma imzalayın.
2. Kuyruk uzarsa aynı tesisten bir tane daha kurun ya da yükseltin. **Katman** düğmesi yoğunluğu gösterir.
3. **Hedefler** panelinde yolcuların ne düşündüğünü okuyun; en çok şikâyet edilen şey darboğazınızdır.
4. Bir yolcuya dokunursanız ne yaptığını ve ne düşündüğünü görürsünüz.
5. Gece terminal boşken zaman kendiliğinden hızlanır.

## Geliştirme

```
npm test                          # 21 otomatik test (Node 22.15+, kurulum gerekmez)
node tools/simulate.mjs 40 7      # botla 40 gün oynar, denge tablosu yazar
node tools/check-assets.mjs       # 30 özgün modeli sözleşmeye göre denetler
node assets/check-runtime.mjs     # model ve efekt entegrasyonu (WebGL olmadan)
```

Mimari ve iş bölümü: [COORDINATION.md](COORDINATION.md) · Durum ve bilinen sorunlar: [DURUM.md](DURUM.md)

Three.js (MIT) `vendor/three` içindedir. Modeller, logo ve sentetik sesler bu proje için özgün üretildi; başka üçüncü taraf varlık kullanılmadı. Gerçek iPad/Safari performans ve dokunmatik doğrulaması henüz yapılmadı.
