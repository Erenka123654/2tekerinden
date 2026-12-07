# 2 Tekerinden / 2WheelHub

> mutluluk 2 bacak arasında 😅

Bisiklet pazaryeri, kiralama, servis ve sürüş grupları için **demo/prototip** site, iyzico test ödemesi ile.

## Dosyalar

```
index.html, assets/     site
src/index.js            tek Worker: yönlendirme
src/odeme.js            iyzico ödemesi (/api/*)
src/moderator.js        moderatör konsolu (/moderator)
src/rezervasyon.js      kiralama rezervasyonları (/api/rezervasyon)
src/ilan.js             ilan başvuruları ve moderatör onayı (/api/ilan)
src/util.js             boyut sınırlı JSON okuma
rezervasyon.html        rezervasyon sorgulama ve iptal sayfası
src/page.js, data.js    konsol arayüzü ve örnek veri
wrangler.toml           Worker ayarları
.assetsignore           yalnızca site dosyalarını yayınlar
test/                   testler
```

## Kurulum

1. `npx wrangler login`
2. `npx wrangler deploy` (proje ana klasöründe)
3. Zero Trust > Access controls > Applications > yeni **Self-hosted** uygulama: hostname `2tekerinden.erenkaraca2005.workers.dev`, path `moderator`. Yalnızca kendi e-postanıza izin verin. Worker'ın tamamı için "Enable Access" açmayın; site de kilitlenir.
4. `npx wrangler secret put TEAM_DOMAIN` ve `npx wrangler secret put POLICY_AUD`
5. iyzico sandbox anahtarları: `npx wrangler secret put IYZICO_API_KEY` ve `npx wrangler secret put IYZICO_SECRET_KEY`

Anahtarları hiçbir dosyaya yazmayın ve GitHub'a yüklemeyin.

Yeni ilanlar moderatör onayına düşer (/moderator > İlan onayları). Onaylananlar vitrinde görünür; onaylı kiralık ilanlar rezerve edilebilir. Onaylı ilanlar ödeme listesinde değildir (yalnızca 4 örnek ilan ödenebilir). Satıcı başvuruları örnek veridir.

Testler: `node test/guvenlik.test.mjs` (saldırı senaryoları) ve diğer `test/*.test.mjs` dosyaları.

## Canlıya almadan önce eksikler

- Sipariş veritabanı ve webhook yok; ödeme kayıtları yalnızca iyzico panelinde görünür. Dönüş adresindeki `?odeme=` bilgisi kanıt sayılmaz.
- Ödeme tek üye işyeri hesabına gider. Başka satıcıların ürünleri için iyzico **Pazaryeri** (alt üye işyeri) yapısı gerekir.
- Arayüzdeki ödeme bloke etme, satıcıya aktarım, iade ve hakem heyeti akışları gerçek değildir.
- Rezervasyonlar KV'de tek kayıtta tutulur; aynı anda gelen iki istek nadiren çakışabilir (KV atomik değildir). Yoğun kullanım için Durable Objects veya D1 gerekir.
- Rezervasyon ödemeye bağlı değildir; tarih ödeme beklemeden tutulur. Moderatör panelinden iptal edilebilir. Bir e-posta en fazla 3 aktif rezervasyon yapabilir.
- Rezervasyonlarda ad, e-posta ve telefon saklanır; KVKK aydınlatma metni eklenmelidir.
- İstek sınırlama (rate limit) yoktur.
- Yalnızca 4 örnek ilan ödenebilir; fiyatları `src/odeme.js` içindedir.
- Site kullanıcıları için giriş yoktur.
- KVKK aydınlatma metni, mesafeli satış sözleşmesi ve iade koşulları eklenmelidir.
