// KV'ye ve D1'e yazılan kişisel veriyi AES-256-GCM ile şifreler (uygulama düzeyinde, Cloudflare'in disk şifrelemesine ek olarak).
//
// Anahtar: Worker secret'ı DATA_KEY (base64, 32 bayt). Eski anahtardan geçiş için DATA_KEY_PREV okunur, yazma hep DATA_KEY ile yapılır.
// Şifreli kayıt: { enc: 1, iv, ct }. Kaydın yeri (KV anahtarı ya da D1 tablo:id) AAD olarak bağlanır; bir kaydı başka yere kopyalamak çözülmez.
// DATA_KEY tanımlı değilse veri eskisi gibi düz yazılır (site çalışmaya devam eder). Anahtar yanlışsa hata verir ve ASLA boş veriyle ezmez.
const enc = new TextEncoder();
const dec = new TextDecoder();
// Parça parça çevrilir: büyük dizi tek seferde açılırsa (...bytes) çağrı yığını taşar ve kayıt yazılamaz.
function toB64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(text);
}
const fromB64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

const keyCache = new Map();
async function importKey(secret) {
  if (!secret) return null;
  if (!keyCache.has(secret)) {
    const raw = fromB64(String(secret).trim());
    if (raw.length !== 32) throw new Error('DATA_KEY 32 baytlık (base64) olmalı.');
    keyCache.set(secret, await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']));
  }
  return keyCache.get(secret);
}

export const encryptionEnabled = (env) => Boolean(env.DATA_KEY);

async function open(stored, key, secret) {
  const cryptoKey = await importKey(secret);
  if (!cryptoKey) return undefined;
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(stored.iv), additionalData: enc.encode(key) }, cryptoKey, fromB64(stored.ct));
    return JSON.parse(dec.decode(plain));
  } catch {
    return undefined;
  }
}

// Anahtarın kısa tanıtıcısı: satırın hangi anahtarla şifrelendiğini söyler, anahtarı açığa çıkarmaz.
export async function keyId(secret) {
  if (!secret) return '';
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(secret).trim())));
  return [...digest.subarray(0, 4)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// `name` kaydın yeridir (KV anahtarı ya da "tablo:id") ve şifreye bağlanır.
async function reveal(env, name, stored) {
  if (!stored || stored.enc !== 1) return stored; // yok ya da şifrelenmemiş kayıt
  for (const secret of [env.DATA_KEY, env.DATA_KEY_PREV]) {
    const value = await open(stored, name, secret);
    if (value !== undefined) return value;
  }
  throw new Error(`"${name}" kaydı çözülemedi: DATA_KEY eksik ya da yanlış.`);
}
export const unseal = async (env, name, text) => reveal(env, name, JSON.parse(text));
export const getJson = async (env, key) => reveal(env, key, await env.MODERATION.get(key, 'json'));

export async function seal(env, name, value) {
  const text = JSON.stringify(value);
  const cryptoKey = await importKey(env.DATA_KEY);
  if (!cryptoKey) return text;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(name) }, cryptoKey, enc.encode(text)));
  return JSON.stringify({ enc: 1, iv: toB64(iv), ct: toB64(ct) });
}
export const putJson = async (env, key, value, options) => env.MODERATION.put(key, await seal(env, key, value), options);

// KV'de kalanlar için (D1 satırları: src/db.js encryptRows). Moderatör paneli açılınca çalışır: (1) DATA_KEY yeni eklendiyse düz kayıtları şifreler, (2) anahtar değiştirildiyse
// DATA_KEY_PREV ile şifreli kayıtları yeni anahtara taşır. Sonrasında DATA_KEY_PREV silinebilir.
export async function encryptAll(env) {
  if (!env.DATA_KEY) return 0;
  let done = 0;
  // İlk dördü D1'e aktarılan eski listelerin geçici yedeğidir; yedek süresi korunur.
  for (const key of ['sellerApps', 'submissions', 'reservations', 'fits', 'state']) {
    const options = key === 'state' ? undefined : { expirationTtl: 30 * 86400 };
    const stored = await env.MODERATION.get(key, 'json');
    if (!stored) continue;
    if (stored.enc !== 1) {
      await putJson(env, key, stored, options);
      done += 1;
    } else if ((await open(stored, key, env.DATA_KEY)) === undefined && env.DATA_KEY_PREV) {
      const old = await open(stored, key, env.DATA_KEY_PREV);
      if (old !== undefined) {
        await putJson(env, key, old, options);
        done += 1;
      }
    }
  }
  return done;
}
