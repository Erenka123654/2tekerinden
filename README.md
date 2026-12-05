# 2 Tekerinden / 2WheelHub

> mutluluk 2 bacak arasında 😅

Bisiklet pazaryeri, kiralama, servis ve sürüş grupları için **demo/prototip** site, iyzico test ödemesi ile.

## Dosyalar

```
index.html                    sayfa
assets/css/styles.css         stiller
assets/js/app.js              örnek veri ve arayüz
assets/js/config.js           ödeme sunucusu adresi
assets/js/payment.js          ödeme formu
odeme-worker/src/index.js     iyzico sunucu kodu (Cloudflare Worker)
odeme-worker/wrangler.toml    sunucu ayarları
odeme-worker/test.mjs         testler (node test.mjs)
```

## iyzico kurulumu (sandbox)

1. https://sandbox-merchant.iyzipay.com adresinde test hesabı açın; API anahtarı ve güvenlik anahtarını alın.
2. Node.js kurulu bilgisayarda `odeme-worker` klasöründe terminal açın.
3. `npx wrangler login`
4. `npx wrangler deploy`
5. `npx wrangler secret put IYZICO_API_KEY` (anahtarı sorulunca yapıştırın)
6. `npx wrangler secret put IYZICO_SECRET_KEY`
7. 4. adımda yazan `https://...workers.dev` adresini `assets/js/config.js` içine yazın.
8. `wrangler.toml` içindeki `SITE_URL`, sitenizin adresiyle aynı olmalı; değiştirirseniz yeniden deploy edin.

Anahtarları hiçbir dosyaya yazmayın ve GitHub'a yüklemeyin. Test kartları: https://docs.iyzico.com

## Canlıya almadan önce eksikler

- Sipariş veritabanı ve webhook yok; ödeme kayıtları yalnızca iyzico panelinde görünür. Dönüş adresindeki `?odeme=` bilgisi kanıt sayılmaz.
- Ödeme tek üye işyeri hesabına gider. Başka satıcıların ürünleri için iyzico **Pazaryeri** (alt üye işyeri) yapısı gerekir.
- Arayüzdeki ödeme bloke etme, satıcıya aktarım, iade ve hakem heyeti akışları gerçek değildir.
- Kiralamada sunucu tarafı tarih çakışma kontrolü yoktur.
- İstek sınırlama (rate limit) yoktur.
- Yalnızca 4 örnek ilan ödenebilir; fiyatları `odeme-worker/src/index.js` içindedir.
- Kullanıcı girişi yoktur; moderatör konsolu herkese açıktır.
- KVKK aydınlatma metni, mesafeli satış sözleşmesi ve iade koşulları eklenmelidir.
