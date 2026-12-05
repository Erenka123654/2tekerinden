# 2 Tekerinden / 2WheelHub

> mutluluk 2 bacak arasında 😅

Bisiklet pazaryeri, kiralama, servis/bikefit, sürüş grupları, kadro seri no sorgu ve Peloton SOS için tek sayfalık, mobil uyumlu **ön yüz prototipi**. HTML, CSS ve saf JavaScript; derleme adımı yoktur.

## Çalıştırma

`index.html` dosyasını tarayıcıda açın veya:

```bash
python -m http.server 8000
```

## Dosyalar

```
index.html              sayfa yapısı
assets/css/styles.css   stiller
assets/js/app.js        örnek veri, çeviriler ve etkileşimler
```

## Test değerleri

- Çalıntı kadro sorgusu: `SN-2026-STOLEN`
- Kurucu üye kodu: `PELOTON2026`

## Prototipte gerçek olmayanlar

Arayüz metinleri aşağıdaki özelliklerden söz etse de bu sürümde **sunucu yoktur**:

- Veriler tarayıcı belleğindedir; sayfa yenilenince sıfırlanır.
- Kullanıcı girişi ve yetkilendirme yoktur; moderatör konsolu herkese açıktır.
- Kimlik doğrulama, şifreleme (AES-256-GCM), EXIF temizleme, ödeme, kargo ve bildirim işlemleri yapılmaz.
- Asistan gerçek Gemini API'sine bağlanmaz; anahtar kelimeye göre hazır yanıt verir.
- Kurucu üye kodu, 6 karakter ve üzeri her girişi kabul eder.

Gerçek kullanıcılara açmadan önce bunlar sunucu tarafında geliştirilmeli veya ilgili metinler kaldırılmalıdır.
