# 2 Tekerinden mobil uygulaması

Android ve iPhone için [Capacitor](https://capacitorjs.com) projesi. Uygulama canlı siteyi (`capacitor.config.json` içindeki `server.url`) açar; sitede yayınlanan her değişiklik uygulamaya da yansır. Yalnızca ikon, ad, izin ya da Capacitor sürümü değişince yeni sürüm derlemek gerekir. İnternet yoksa `www/index.html` gösterilir.

## Derleme

Node 24 gerekir. `npm ci`, ardından `npx cap sync`.

- **Android** (JDK 21, Android SDK): `cd android && ./gradlew assembleDebug` → `app/build/outputs/apk/debug/app-debug.apk`
- **iPhone** (Mac, Xcode): `npx cap open ios`, sonra Signing & Capabilities bölümünde Apple hesabını seçip çalıştırın.

GitHub'daki "Mobil uygulama" iş akışı ikisini de derler; Android dosyası çalışmanın **Artifacts** bölümündedir.

## Mağazaya göndermeden önce

- Uygulama kimliği `com.ikitekerinden.app`. İlk yayından sonra değiştirilemez.
- Android için imza anahtarı oluşturup `bundleRelease` alın. Anahtarı repoya koymayın, yedekleyin.
- Site adresi değişirse `server.url` ve `www/index.html` güncellenmelidir.
- Ödeme şu an iyzico test modunda; örnek ilanlar ve demo metinler gerçek içerikle değişmelidir.

İkonları yeniden üretmek için: `node araclar/ikon.mjs` (Playwright gerekir).
