// 2 Tekerinden: site, ödeme ve moderatör tek Worker'da.
import { handlePayment } from './odeme.js';
import { handleModerator } from './moderator.js';
import { handleReservation } from './rezervasyon.js';
import { handleSubmissions } from './ilan.js';
import { handleSellerApplications } from './satici.js';

const CSP = (nonce) => [
  "default-src 'none'",
  `script-src 'self'${nonce ? ` 'nonce-${nonce}'` : ''}`,
  `style-src 'self' https://fonts.googleapis.com ${nonce ? `'nonce-${nonce}'` : "'unsafe-inline'"}`,
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'"
].join('; ');

function secure(response, nonce) {
  const out = new Response(response.body, response);
  out.headers.set('Content-Security-Policy', CSP(nonce));
  out.headers.set('X-Content-Type-Options', 'nosniff');
  out.headers.set('X-Frame-Options', 'DENY');
  out.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  out.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
  out.headers.set('Strict-Transport-Security', 'max-age=31536000');
  out.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  return out;
}

const PUBLIC_PATH = /^\/(?:index\.html|rezervasyon(?:\.html)?|assets\/[A-Za-z0-9_.\/-]+)?$/;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/rezervasyon' || pathname.startsWith('/api/rezervasyon/')) return secure(await handleReservation(request, env));
    if (pathname === '/api/satici' || pathname.startsWith('/api/satici/')) return secure(await handleSellerApplications(request, env));
    if (pathname === '/api/ilan' || pathname.startsWith('/api/ilan/')) return secure(await handleSubmissions(request, env));
    if (pathname.startsWith('/api/')) return secure(await handlePayment(request, env));
    if (pathname === '/moderator' || pathname.startsWith('/moderator/')) {
      const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
      return secure(await handleModerator(request, env, nonce), nonce);
    }
    // Yalnızca site dosyaları sunulur; kaynak kod, yapılandırma ve test dosyaları asla (.assetsignore eksik olsa bile).
    if (!PUBLIC_PATH.test(pathname)) return secure(new Response('Not found', { status: 404 }));
    return secure(await env.ASSETS.fetch(request));
  }
};
