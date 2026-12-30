// IP başına istek sınırı ve hatalı giriş sayacı (D1). Sayma ve denetim tek sorgudur, aynı anda gelen istekler sınırı aşamaz.
// Gerçek trafikte CF-Connecting-IP her zaman vardır; yoksa (yerel test) sınır uygulanmaz.
import { database, hash } from './db.js';

// Sınır dolmadıysa sayacı artırıp true döner. Dolduysa hiçbir şey yazmaz ve false döner.
async function take(env, key, max, expiresAt) {
  const db = await database(env);
  const now = Date.now();
  if (Math.random() < 0.02) await db.prepare('DELETE FROM limits WHERE expires_at < ?').bind(now).run();
  const { results } = await db.prepare(`INSERT INTO limits (key, n, expires_at) VALUES (?1, 1, ?2)
    ON CONFLICT (key) DO UPDATE SET n = CASE WHEN expires_at < ?3 THEN 1 ELSE n + 1 END, expires_at = ?2
    WHERE n < ?4 OR expires_at < ?3 RETURNING n`).bind(key, expiresAt, now, max).all();
  return results.length > 0;
}

export async function purgeLimits(env) {
  await (await database(env)).prepare('DELETE FROM limits WHERE expires_at < ?').bind(Date.now()).run();
}

export async function rateLimit(request, env, name, max, seconds) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip) return null;
  const window = Math.floor(Date.now() / (seconds * 1000));
  try {
    if (await take(env, `rl:${name}:${await hash(ip)}:${window}`, max, (window + 1) * seconds * 1000)) return null;
  } catch (error) {
    console.error('[sınır]', error?.message); // sayaç çalışmıyorsa ödeme gibi D1 kullanmayan işlemler durmasın
    return null;
  }
  return Response.json({ error: 'Çok fazla istek gönderdiniz. Lütfen biraz sonra tekrar deneyin.' }, { status: 429, headers: { 'Retry-After': String(seconds), 'Cache-Control': 'no-store' } });
}

// Şifre denemesi: deneme önce sayılır, şifre doğruysa clearAttempts ile silinir.
const attemptKey = async (email) => `fail:${await hash(email)}`;
export const takeAttempt = async (env, email, max, seconds) => take(env, await attemptKey(email), max, Date.now() + seconds * 1000);
export async function clearAttempts(env, email) {
  const db = await database(env);
  await db.prepare('DELETE FROM limits WHERE key = ?').bind(await attemptKey(email)).run();
}
