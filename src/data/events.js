/**
 * Olay kartları. minutes: kartın yanıt süresi. choices[].fx:
 *  money (son gün gelirinin oranı, negatif = gider), mod {k,v,min}, rel (tüm havayolları), weather
 */
export const EVENTS = [
  { id: 'fog', tier: 1, weight: 3, title: 'Yoğun sis', text: 'Görüş düşük; inişler seyrekleşecek.', auto: { weather: 'fog', min: 200 } },
  { id: 'storm', tier: 2, weight: 2, title: 'Fırtına', text: 'Pist geçici olarak kapandı. Uçaklar havada ve kapıda bekliyor.', auto: { weather: 'storm', min: 75 } },
  { id: 'festival', tier: 1, weight: 2, title: 'Şehirde festival', text: 'Belediye, festival için ortak tanıtım öneriyor.', choices: [
    { label: 'Tanıtıma katıl', note: 'Gider: günlük gelirin %15’i. İki gün doluluk +%15', fx: { money: -0.15, mod: { k: 'load', v: 0.15, min: 2880 } } },
    { label: 'Geri çevir', note: 'Etkisi yok', fx: {} }] },
  { id: 'wage', tier: 2, weight: 2, title: 'Ücret talebi', text: 'Güvenlik ekibi zam istiyor.', choices: [
    { label: 'Zammı kabul et', note: 'Beş gün tesis giderleri +%8', fx: { mod: { k: 'upkeepMul', v: 1.08, min: 7200 } } },
    { label: 'Reddet', note: 'Bir gün güvenlik %25 yavaş', fx: { mod: { k: 'securityMul', v: 0.75, min: 1440 } } }] },
  { id: 'influencer', tier: 1, weight: 2, title: 'Gezi yayıncısı', text: 'Milyonlarca takipçili bir yayıncı terminalde çekim yapmak istiyor.', choices: [
    { label: 'Ağırla', note: 'Puanınız 3,5 üstündeyse iki gün doluluk +%12, değilse −%8', fx: { gamble: { minRating: 3.5, win: { k: 'load', v: 0.12, min: 2880 }, lose: { k: 'load', v: -0.08, min: 1440 } } } },
    { label: 'İzin verme', note: 'Etkisi yok', fx: {} }] },
  { id: 'fuel', tier: 2, weight: 2, title: 'Yakıt fiyatları fırladı', text: 'Havayolları iniş ücretinde geçici indirim istiyor.', choices: [
    { label: 'İndirim yap', note: 'İki gün iniş geliri −%25, ilişkiler +6', fx: { mod: { k: 'landingMul', v: 0.75, min: 2880 }, rel: 6 } },
    { label: 'İndirim yok', note: 'İlişkiler −5', fx: { rel: -5 } }] },
  { id: 'inspection', tier: 2, weight: 2, title: 'Habersiz denetim', text: 'Sivil havacılık denetçileri temizlik ve bakımı inceliyor.', choices: [
    { label: 'Olduğu gibi göster', note: 'Terminal temizse ödül, kirliyse ceza', fx: { cleanCheck: 0.2 } },
    { label: 'Acil temizlik ekibi çağır', note: 'Gider: günlük gelirin %10’u. Terminal hemen temizlenir', fx: { money: -0.1, clean: true } }] },
  { id: 'grant', tier: 3, weight: 1, title: 'Bölge kalkınma desteği', text: 'Kalkınma ajansı destek vermek istiyor.', choices: [
    { label: 'Nakit destek al', note: 'Günlük gelirin %40’ı', fx: { money: 0.4 } },
    { label: 'Tanıtım desteği al', note: 'Beş gün doluluk +%8', fx: { mod: { k: 'load', v: 0.08, min: 7200 } } }] },
];
