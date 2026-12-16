// IP başına basit istek sınırı (KV). KV atomik olmadığından kaba bir korumadır; asıl koruma Cloudflare Rate Limiting kuralıdır.
// Gerçek trafikte CF-Connecting-IP her zaman vardır; yoksa (yerel test) sınır uygulanmaz.
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function rateLimit(request, env, name, max, seconds) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return null;
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip)));
  const key = `rl:${name}:${hex(digest).slice(0, 32)}:${Math.floor(Date.now() / (seconds * 1000))}`;
  const used = Number(await env.MODERATION.get(key)) || 0;
  if (used >= max) {
    return Response.json({ error: 'Çok fazla istek gönderdiniz. Lütfen biraz sonra tekrar deneyin.' }, { status: 429, headers: { 'Retry-After': String(seconds), 'Cache-Control': 'no-store' } });
  }
  await env.MODERATION.put(key, String(used + 1), { expirationTtl: Math.max(60, seconds * 2) });
  return null;
}
