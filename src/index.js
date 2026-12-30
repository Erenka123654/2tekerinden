// 2 Tekerinden: site, ödeme ve moderatör tek Worker'da.
import { handlePayment, purgePayments, syncPayments } from './odeme.js';
import { handleModerator } from './moderator.js';
import { handleReservation, purgeReservations } from './rezervasyon.js';
import { handleSubmissions } from './ilan.js';
import { handleSellerApplications, purgeSellers } from './satici.js';
import { handleBikeFit, purgeFits } from './bikefit.js';
import { handleEvents, purgeJoins } from './etkinlik.js';
import { handleRequests, purgeRequests } from './talep.js';
import { purgeLimits, rateLimit } from './limit.js';

// offline.html içindeki <style> bloğunun özeti. Blok değişirse test/guvenlik.test.mjs yeni değeri söyler.
const OFFLINE_STYLE = "'sha256-Qvh//MD9kW/e1FwUHvDLw5KPVe/cBEI/DtG745KrT2c='";

const CSP = ({ nonce, payment, offline }) => [
  "default-src 'none'",
  "manifest-src 'self'",
  "worker-src 'self'",
  `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ''}`,
  `style-src 'self'${nonce ? ` 'nonce-${nonce}'` : ''}${offline ? ` ${OFFLINE_STYLE}` : ''}`,
  "font-src 'self'",
  "img-src 'self' data:",
  "connect-src 'self'",
  // PayTR ödeme ekranı ve içinde açılan banka 3D Secure sayfaları (banka adresleri önceden bilinemez).
  // Yalnızca ödemenin yapıldığı ana sayfada açıktır.
  `frame-src ${payment ? 'https:' : "'none'"}`,
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join('; ');

function secure(response, nonce, noindex = false, page = {}) {
  const out = new Response(response.body, response);
  out.headers.set('Content-Security-Policy', CSP({ nonce, ...page }));
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  out.headers.set('Strict-Transport-Security', 'max-age=31536000');
  out.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  // Arama motorları API ve moderatör yanıtlarını dizinlemesin.
  if (noindex) out.headers.set('X-Robots-Tag', 'noindex, nofollow');
  return out;
}

const PUBLIC_PATH = /^\/(?:index\.html|rezervasyon(?:\.html)?|(?:kvkk|kosullar|sozlesme|iade|iletisim)(?:\.html)?|robots\.txt|offline(?:\.html)?|manifest\.webmanifest|sw\.js|assets\/[A-Za-z0-9_.\/-]+)?$/;

const newNonce = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));

function notFound(nonce) {
  const html = '<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sayfa bulunamadı · 2 Tekerinden</title><style nonce="NONCE">body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f6f4ef;color:#2b3a47;text-align:center}a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:999px;background:#3d5a73;color:#fff;text-decoration:none;font-weight:700}.simge{font-size:56px}</style></head><body><main><div class="simge">🚲</div><h1>Bu sayfa bulunamadı</h1><p>Aradığınız adres yok ya da taşınmış olabilir.</p><a href="/">Ana sayfaya dön</a></main></body></html>';
  return new Response(html.replace('NONCE', nonce), { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
}

// Yazma isteklerinde IP başına sınır. PayTR bildirimi sunucudan geldiği için sınırlanmaz.
const LIMITS = [
  ['/api/satici/giris', 'giris', 30, 900],
  ['/api/satici/sifre', 'sifre', 10, 900],
  ['/api/satici/cikis', null],
  ['/api/satici', 'kayit', 5, 3600],
  ['/api/ilan', 'ilan', 10, 3600],
  ['/api/rezervasyon', 'rez', 15, 3600],
  ['/api/bikefit', 'bikefit', 20, 3600],
  ['/api/talep', 'talep', 10, 3600],
  ['/api/etkinlik', 'etkinlik', 15, 3600],
  ['/api/callback', null],
  ['/api/', 'odeme', 40, 3600] // her sipariş iki istek: metinler, sonra ödeme
];
async function limited(request, env, pathname) {
  if (request.method !== 'POST') return null;
  const rule = LIMITS.find(([prefix]) => pathname === prefix || pathname.startsWith(prefix === '/api/' ? prefix : prefix + '/'));
  return rule && rule[1] ? rateLimit(request, env, rule[1], rule[2], rule[3]) : null;
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      // Ayrıntı yalnızca Worker günlüğüne gider; ziyaretçiye hiçbir iç bilgi gösterilmez.
      console.error('[hata]', error?.message);
      return secure(Response.json({ error: 'Sunucu hatası. Lütfen tekrar deneyin.' }, { status: 500, headers: { 'Cache-Control': 'no-store' } }), undefined, true);
    }
  },
  // Saatlik bakım (wrangler.toml > triggers): ziyaret olmasa da aydınlatma metnindeki silme süreleri uygulanır,
  // bildirimi ulaşmayan ödemelerin sonucu PayTR'den öğrenilir.
  async scheduled(event, env) {
    for (const job of [syncPayments, purgePayments, purgeReservations, purgeSellers, purgeRequests, purgeFits, purgeJoins, purgeLimits]) {
      try { await job(env); } catch (error) { console.error('[bakım]', job.name, error?.message); }
    }
  }
};

async function route(request, env) {
  const url = new URL(request.url);
  const { pathname } = url;
  // Şifresiz bağlantı HTTPS'e yönlendirilir (yerel geliştirme hariç).
  if (url.protocol === 'http:' && !['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.protocol = 'https:';
    return secure(new Response(null, { status: 308, headers: { Location: url.href } }));
  }
  const tooMany = await limited(request, env, pathname);
  if (tooMany) return secure(tooMany, undefined, true);
  if (pathname === '/api/rezervasyon' || pathname.startsWith('/api/rezervasyon/')) return secure(await handleReservation(request, env), undefined, true);
  if (pathname === '/api/satici' || pathname.startsWith('/api/satici/')) return secure(await handleSellerApplications(request, env), undefined, true);
  if (pathname === '/api/ilan' || pathname.startsWith('/api/ilan/')) return secure(await handleSubmissions(request, env), undefined, true);
  if (pathname === '/api/bikefit' || pathname.startsWith('/api/bikefit/')) return secure(await handleBikeFit(request, env), undefined, true);
  if (pathname === '/api/talep') return secure(await handleRequests(request, env), undefined, true);
  if (pathname === '/api/etkinlik' || pathname.startsWith('/api/etkinlik/')) return secure(await handleEvents(request, env), undefined, true);
  if (pathname.startsWith('/api/')) return secure(await handlePayment(request, env), undefined, true);
  if (pathname === '/moderator' || pathname.startsWith('/moderator/')) {
    const nonce = newNonce();
    return secure(await handleModerator(request, env, nonce), nonce, true);
  }
  // Yalnızca site dosyaları sunulur; kaynak kod, yapılandırma ve test dosyaları asla (.assetsignore eksik olsa bile).
  if (!PUBLIC_PATH.test(pathname)) {
    const nonce = newNonce();
    return secure(notFound(nonce), nonce, true);
  }
  return secure(await env.ASSETS.fetch(request), undefined, false, {
    payment: pathname === '/' || pathname === '/index.html',
    offline: pathname === '/offline'
  });
}
