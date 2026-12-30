# 2 Tekerinden / 2WheelHub

> mutluluk 2 bacak arasında 😅

Bisiklet pazaryeri, kiralama, servis ve sürüş grupları için **demo/prototip** site, PayTR test ödemesi ile.

## Dosyalar

```
index.html, assets/     site
src/index.js            tek Worker: yönlendirme
src/odeme.js            PayTR ödemesi (/api/*) ve moderatör > Ödemeler listesi
src/moderator.js        moderatör konsolu (/moderator)
src/rezervasyon.js      kiralama rezervasyonları (/api/rezervasyon)
src/takvim.js           kiralık bisikletin dolu günleri: rezervasyon ve ödeme aynı denetimi kullanır
src/ilan.js             ilan başvuruları, moderatör onayı ve kaldırma (/api/ilan)
src/satici.js           satıcı başvurusu, şifreli giriş, şifre değiştirme/sıfırlama (/api/satici)
src/etkinlik.js         sürüş etkinlikleri: moderatör > Etkinlikler'den eklenir/silinir; katılım ve kontenjan (/api/etkinlik)
src/limit.js            IP başına istek sınırı ve hatalı giriş sayacı (D1)
src/db.js               D1 veritabanı: kurulum, eski KV kayıtlarının aktarımı, ekleme/değiştirme, yeniden şifreleme
src/schema.js           D1 tabloları
src/satirlar.js         kaydın veritabanı satırına çevrilmesi
src/bikefit.js          onaylı Bike Fit kayıtları (/api/bikefit), moderatör > Rezervasyonlar'da görünür
src/talep.js            cayma, şikâyet, ilan bildirimi ve KVKK başvuruları (/api/talep)
assets/js/isletme.js    işletme künyesi: tüm yasal metinler buradan beslenir
assets/js/sozlesme.js   ön bilgilendirme ve mesafeli satış sözleşmesi metinleri (tarayıcı ve Worker ortak)
assets/js/yasal.js      yasal sayfaların künye, örnek sözleşme ve başvuru formu kodu
src/vault.js            D1'e ve KV'ye yazılan kişisel verinin AES-256-GCM şifrelemesi
src/util.js             boyut sınırlı JSON okuma
assets/js/uyum.js       Bike Fit skoru ve parça uyumluluğu: doğrulama + hesap (tarayıcı ve Worker ortak)
assets/js/uyum-ui.js    uyum arayüzü: profil penceresi, kart rozetleri, detay, ilan formu
rezervasyon.html        rezervasyon sorgulama ve iptal sayfası
kvkk, iletisim, kosullar, sozlesme, iade (.html)   yasal sayfalar
robots.txt              arama motoru kuralları
src/page.js, data.js    konsol arayüzü ve örnek veri
wrangler.toml           Worker ayarları
.assetsignore           yalnızca site dosyalarını yayınlar
manifest.webmanifest, sw.js, offline.html   ana ekrana ekleme ve çevrimdışı sayfası
assets/js/mobil.js      telefon arayüzü: alt çubuk, hesap paneli, geri tuşu
mobile/                 Android ve iPhone uygulaması (mobile/README.md)
test/                   testler
```

## Kurulum

1. `npx wrangler login`
2. `npx wrangler deploy` (proje ana klasöründe)
3. Zero Trust > Access controls > Applications > yeni **Self-hosted** uygulama: hostname `2tekerinden.erenkaraca2005.workers.dev`, path `moderator`. Yalnızca kendi e-postanıza izin verin. Worker'ın tamamı için "Enable Access" açmayın; site de kilitlenir.
4. `npx wrangler secret put TEAM_DOMAIN` ve `npx wrangler secret put POLICY_AUD`
5. PayTR bilgileri (Mağaza Paneli > Bilgi): `npx wrangler secret put PAYTR_MERCHANT_ID`, `npx wrangler secret put PAYTR_MERCHANT_KEY` ve `npx wrangler secret put PAYTR_MERCHANT_SALT`. PayTR panelinde **Bildirim URL** olarak `https://2tekerinden.erenkaraca2005.workers.dev/api/callback` girin. `wrangler.toml` içindeki `PAYTR_TEST_MODE = "1"` test işlemidir; gerçek tahsilat için `"0"` yapın.
6. **Veri şifreleme anahtarı:** `openssl rand -base64 32` çıktısını `npx wrangler secret put DATA_KEY` ile ekleyin (ya da Cloudflare panelinde Worker > Settings > Variables and Secrets > Add > *Secret*). Anahtarı bir şifre yöneticisine **yedekleyin**: kaybolursa veri geri alınamaz. Eklendikten sonra moderatör panelini bir kez açın; mevcut kayıtlar şifrelenir.

Anahtarları hiçbir dosyaya yazmayın ve GitHub'a yüklemeyin.

Yeni ilanlar moderatör onayına düşer (/moderator > İlan onayları). Onaylananlar vitrinde görünür; onaylı kiralık ilanlar rezerve edilebilir. Onaylı ilanlar ödeme listesinde değildir (yalnızca 4 örnek ilan ödenebilir). Satıcı başvuruları gerçektir (moderatör > Satıcılar); `src/data.js` içindeki örnek satıcılar yalnızca eski demo verisidir.

Testler: `npm test` (tümü) ya da tek tek `node test/guvenlik.test.mjs` (saldırı senaryoları) vb.

**Yasal bilgiler:** `assets/js/isletme.js` içindeki künyeyi doldurun; zorunlu alanlar dolana kadar yasal sayfalarda "İşletme bilgileri hazırlanıyor" notu görünür, dolunca kendiliğinden kalkar. Zorunlu alanlar ve `DATA_KEY` tamamlanmadan `PAYTR_TEST_MODE = "0"` yapılsa bile ödeme açılmaz. Metinler hukukçu onayı almamış taslaktır. `sozlesme.js` metni değişirse `SURUM` da değişmelidir. Cayma, şikâyet ve KVKK başvuruları moderatör > **Başvurular** bölümündedir.

**Şifreleme:** başvurular, ilanlar, rezervasyonlar, Bike Fit kayıtları, moderasyon durumu ve satıcı oturumları AES-256-GCM ile şifreli yazılır (`DATA_KEY` tanımlıysa; tanımlı değilse düz yazılır). Anahtar yanlışsa istek hata verir ve veri asla boşla ezilmez. Anahtar değiştirmek için: yeni anahtarı `DATA_KEY`, eskisini `DATA_KEY_PREV` yapın, moderatör panelini açın (kayıtlar yeni anahtara taşınır; "şifrelenmesi sürüyor" uyarısı çıkarsa bitene kadar yenileyin), sonra `DATA_KEY_PREV`'i silin. Şifreler zaten PBKDF2 ile özetlenir; IP adresleri özet olarak tutulur.

Satıcılar şifrelerini sitedeki 🔒 Şifre düğmesinden değiştirir. Şifresini unutan satıcı için: moderatör > Satıcılar > **Şifreyi sıfırla**; geçici şifre yalnızca o anda görünür, satıcı girişte yeni şifre belirlemek zorundadır.

## Veritabanı

İlanlar, satıcılar, rezervasyonlar, Bike Fit kayıtları, ödemeler ve istek sayaçları Cloudflare D1'de (`2tekerinden`), her kayıt ayrı satırda durur. Moderasyon durumu (`state`) ve satıcı oturumları (`sess:`) KV'dedir.

- Elle kurulum gerekmez: Worker ilk istekte tabloları kurar ve eski KV listelerini tek işlemde aktarır. Aktarılan sayılar `SELECT value FROM meta WHERE key = 'kv_import'` ile görülür. Eski KV listeleri 30 gün yedek kalır, sonra kendiliğinden silinir; bu sürede silinen bir kayıt yedekte durmaya devam eder.
- **Üst sınırlar:** 25.000 ilan, 100.000 Bike Fit, 50.000 rezervasyon, 10.000 satıcı, 20.000 ödeme. Sınırlar D1 ücretsiz planının 500 MB'ına göre seçilmiştir; siparişler onaylanan sözleşmeyle birlikte ~7 KB yer tuttuğu için hepsi birden dolmaya yaklaşırsa kullanımı izleyin. Ücretli planda (10 GB) `MAX_RECORDS` değerleri büyütülebilir.
- Ayrıca en fazla 200 ilan ve satıcı başına 3 ilan aynı anda onay bekleyebilir. Bir yıl güncellenmeyen Bike Fit kaydı silinir. Silme ve bekleyen ödemelerin sorgulanması her saat çalışan bakım göreviyle yapılır (`wrangler.toml` > `triggers`).
- Vitrin ilanları 100'erlik parçalarla yükler (`/api/ilan/onayli?tur=&sehir=&ara=&once=`). Panel son 200 kaydı gösterir, eskiler arama kutusuyla bulunur.
- Kişisel veriler `data` sütunundadır. Yayındaki ilanın zaten herkese açık alanları arama ve hız için ayrıca düz tutulur.

## Bike Fit ve Yedek Parça Uyumluluğu

- **Yedek Parça** sekmesi ve `part` ilan türü. Parça türleri: orta göbek, aynakol, fren kaliperi, rotor, kaset, tekerlek, lastik, vites grubu. Orijinallik beyanı (orijinal / yan sanayi) zorunludur; yan sanayi ilan başlığında üretici markasını "orijinalmiş" gibi kullanamaz ("… ile uyumlu" yazılır).
- **Kadro standartları** (BB, fren montajı, rotor, aks, freehub, vites sayısı, lastik boşluğu, Di2/eTap, direct mount): bisiklet ilanına ya da ziyaretçinin kendi profiline girilir. Parça detayında 5 alan için ✅/⚠️/⛔/❔ sonucu çıkar. Bilgi yoksa "uyar" denmez, "bilinmiyor" denir.
- **Bike Fit**: ziyaretçi 🎯 *Bike Fit & Bisikletim* düğmesinden boy, iç bacak ve sürüş stilini girer (yalnızca tarayıcıda saklanır, sunucuya gitmez). Geometrisi girilmiş ilanlarda *Tam Uyum / Boğazla Uyarlanabilir / Uyumsuz* etiketi çıkar. Hesap boy ve stile göre kaba oranlara dayanır, standover payı ve krank boyu da kontrol edilir; **yaklaşık**tır, bike fit uzmanının ölçümünün yerine geçmez.
- **Geometriyi satıcı girer.** Üretici tablosundan otomatik doldurma için `GEOMETRY_CATALOG` (assets/js/uyum.js) hazırdır ama bilerek boştur; doğrulanmamış üretici değeri uydurulmaz. Moderatör > İlan başvuruları > **Ekspertiz** ile gerçek ağırlık, gidon genişliği, boğaz, krank ve not girer; geometriyi doğrularsa ilanda "Moderatör doğruladı" rozeti görünür.
- Testler: `node test/uyum.test.mjs` (hesap kuralları), `node test/uyum-ilan.test.mjs` (uçtan uca).

## Canlıya almadan önce eksikler

- Siparişin sonucu PayTR bildirimiyle D1'e (`payments`) yazılır ve moderatör > Ödemeler'de görünür (ad, e-posta, telefon, tutar, sonuç, sözleşme onayının zamanı). Onaylanan sözleşme metni, `DATA_KEY` varsa sıkıştırılıp şifreli olarak siparişle birlikte 3 yıl saklanır. Panel açıkken liste 30 saniyede bir yenilenir; bildirimi ulaşmayan ödemelerin sonucu ve PayTR'den yapılan iadeler PayTR Durum Sorgu servisinden okunur (ödenmiş sipariş 15 dakikada bir, bir yıl boyunca). Dönüş adresindeki `?odeme=` bilgisi kanıt sayılmaz.
- Ödeme tek PayTR mağazasına gider. Başka satıcıların ürünleri için PayTR **Platform Transfer** (pazaryeri) yapısı gerekir.
- Sözleşme alıcıya e-postayla gönderilmez; ödeme ekranında indirme bağlantısı verilir. Gerçek satıştan önce onay e-postası eklenmelidir.
- Dolu günler (`src/takvim.js`) iki akışta da reddedilir: onaylı rezervasyon, tamamı iade edilmemiş ödeme ve başkasının açık ödeme ekranı (40 dakika) günleri doldurur. Müşteri kendi rezervasyonunu aynı tarih ve e-postayla ödeyebilir. Ödenmiş rezervasyon iptal edilirse günler ödeme PayTR'den tam iade edilince açılır. Test ödemeleri yalnızca test modunda yer tutar.
- Ödemesiz rezervasyonda tarih ödeme beklemeden tutulur. Kartla ödenen kiralamada ödeme gelince rezervasyon kendiliğinden oluşur. Ödenmiş rezervasyon iptal edilirse panelde "İade bekliyor" görünür; iade PayTR panelinden yapılınca kendiliğinden kalkar. Panel ikisini ilan, tarih ve e-posta aynıysa eşleştirir; müşteri başka e-postayla öderse rezervasyonda "Ödeme yok" yazar, ödeme Ödemeler listesinde durur. Moderatör panelinden iptal edilebilir. Bir e-posta en fazla 3 aktif rezervasyon yapabilir.
- Rezervasyonlarda ad, e-posta ve telefon saklanır.
- İstek sınırı D1 ile yapılır (kayıt 5/saat, giriş 30/15 dk, ilan 10/saat, rezervasyon 15/saat, ödeme 40/saat, başvuru 10/saat, etkinlik 15/saat, IP başına). Ek olarak Cloudflare panelinde Security > WAF > Rate limiting kuralı ekleyin.
- Yalnızca 4 örnek ilan ödenebilir; fiyatları `src/odeme.js` içindedir.
- Site kullanıcıları için giriş yoktur. Kurucu üye kodu yalnızca açık sayfada geçerli bir demodur. Etkinliğe katılan kişi kendi tarayıcısından ayrılabilir; başka cihazdan ayrılmak isteyeni moderatör çıkarır.
