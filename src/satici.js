// Satıcı hesapları: başvuru (şifre belirleyerek) -> moderatör onayı -> şifreyle giriş -> oturumla ilan açma.
// Şifreler PBKDF2-SHA256 ile özetlenir; oturum anahtarı yalnızca özet halinde saklanır.
import { readJson } from './util.js';

const KEY = 'sellerApps';
const MAX_RECORDS = 1000;
const MAX_PENDING = 200;
const CITIES = ['İzmir', 'İstanbul', 'Ankara', 'Antalya', 'Muğla'];
const ITERATIONS = 100_000; // Cloudflare Workers üst sınırı
const SESSION_SECONDS = 7 * 24 * 3600;
const COOKIE = '__Host-sat';
const MAX_FAILS = 5;
const LOCK_SECONDS = 15 * 60;

const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } });

export async function listSellerApps(env) {
  return (await env.MODERATION.get(KEY, 'json'))?.list || [];
}
const save = (env, list) => env.MODERATION.put(KEY, JSON.stringify({ list }));

// Moderatör ekranına ve dışarıya şifre bilgisi asla gitmez.
export const publicApp = ({ pw, ...rest }) => rest;

// Vitrin rozeti için: onaylı satıcıların e-postaları (dışarı açılmaz, yalnızca karşılaştırma için).
export async function approvedSellerEmails(env) {
  return new Set((await listSellerApps(env)).filter((s) => s.status === 'approved').map((s) => s.email));
}

// ---- Şifre ve oturum yardımcıları ----
const b64 = (bytes) => btoa(String.fromCharCode(...bytes));
const unb64 = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha256 = async (text) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

async function derive(password, salt, iterations = ITERATIONS) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256));
}
async function makePassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { salt: b64(salt), hash: b64(await derive(password, salt)), iter: ITERATIONS };
}
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a[i] ^ b[i];
  return diff === 0;
}
// Hesap yoksa da aynı işi yapar; böylece süreden hesabın varlığı anlaşılmaz.
const DUMMY = { salt: b64(new Uint8Array(16)), hash: b64(new Uint8Array(32)), iter: ITERATIONS };
async function checkPassword(password, pw) {
  const record = pw || DUMMY;
  const derived = await derive(password, unb64(record.salt), record.iter);
  return sameBytes(derived, unb64(record.hash)) && Boolean(pw);
}

const sessionKey = async (token) => `sess:${hex(await sha256(token))}`;
const failKey = async (email) => `fail:${hex(await sha256(email))}`;
const cookieHeader = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
function readCookie(request) {
  for (const part of (request.headers.get('Cookie') || '').split(';')) {
    const [name, ...rest] = part.trim().split('=');
    if (name === COOKIE) return rest.join('=');
  }
  return '';
}

// Geçerli oturumun sahibi onaylı satıcıysa kaydını döndürür; değilse null.
export async function sellerFromRequest(request, env) {
  const token = readCookie(request);
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const session = await env.MODERATION.get(await sessionKey(token), 'json');
  if (!session || !(session.exp > Date.now())) return null;
  const found = (await listSellerApps(env)).find((s) => s.email === session.email && s.status === 'approved');
  return found || null;
}

// ---- Başvuru ----
function readInput(input) {
  const text = (v, min, max) => { const t = String(v ?? '').trim(); return t.length >= min && t.length <= max ? t : null; };
  const name = text(input?.name, 2, 60);
  const shop = text(input?.shop || '', 0, 80);
  const about = text(input?.about, 10, 300);
  const email = String(input?.email ?? '').trim().toLowerCase();
  const phone = String(input?.phone ?? '').replace(/[\s()-]/g, '');
  const city = CITIES.includes(input?.city) ? input.city : null;
  const password = typeof input?.password === 'string' ? input.password : '';
  if (!name) return { error: 'Ad soyad 2–60 karakter olmalı.' };
  if (shop === null) return { error: 'Mağaza adı en fazla 80 karakter olabilir.' };
  if (!city) return { error: 'Şehir geçersiz.' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return { error: 'E-posta geçersiz.' };
  if (!/^\+?\d{10,14}$/.test(phone)) return { error: 'Telefon geçersiz.' };
  if (!about) return { error: 'Kendinizi veya mağazanızı 10–300 karakterle tanıtın.' };
  if (password.length < 10 || password.length > 128) return { error: 'Şifre 10–128 karakter olmalı.' };
  if (password.toLowerCase() === email) return { error: 'Şifre e-posta adresiniz olamaz.' };
  if (input?.adult !== true) return { error: '18 yaşından büyük olduğunuzu onaylamalısınız.' };
  if (input?.consent !== true) return { error: 'Başvuru için kişisel verilerin işlenmesini onaylamalısınız.' };
  return { value: { name, shop, about, email, phone, city }, password };
}

async function register(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const { value, password, error } = readInput(input);
  if (error) return json({ error }, 400);
  const list = await listSellerApps(env);
  const existing = list.find((s) => s.email === value.email && s.status !== 'rejected');
  if (existing) {
    return json({ error: existing.status === 'approved' ? 'Bu e-posta ile zaten onaylı bir satıcı hesabınız var. Giriş yapın.' : 'Bu e-posta ile bekleyen bir başvurunuz zaten var.' }, 409);
  }
  if (list.filter((s) => s.status === 'pending').length >= MAX_PENDING || list.length >= MAX_RECORDS) {
    return json({ error: 'Satıcı başvuruları şu an alınamıyor.' }, 503);
  }
  const record = { id: crypto.randomUUID(), status: 'pending', createdAt: new Date().toISOString(), ...value, pw: await makePassword(password) };
  await save(env, [...list, record]);
  return json({ id: record.id, status: 'pending' }, 201);
}

// ---- Giriş / çıkış ----
async function login(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const email = String(input?.email ?? '').trim().toLowerCase();
  const password = typeof input?.password === 'string' ? input.password.slice(0, 128) : '';
  const bad = () => json({ error: 'E-posta veya şifre hatalı.' }, 401);
  if (!email || !password) return bad();

  const fk = await failKey(email);
  const fails = (await env.MODERATION.get(fk, 'json')) || { n: 0, until: 0 };
  if (fails.n >= MAX_FAILS && fails.until > Date.now()) {
    return json({ error: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
  }
  const list = await listSellerApps(env);
  // Aynı e-postayla birden çok kayıt olabilir (reddedilmiş eskiler); en yeni geçerli olanı kullan.
  const mine = list.filter((s) => s.email === email);
  const account = mine.find((s) => s.status === 'approved') || mine.filter((s) => s.status === 'pending').pop() || null;
  const ok = await checkPassword(password, account?.pw);
  if (!ok) {
    await env.MODERATION.put(fk, JSON.stringify({ n: fails.n + 1, until: Date.now() + LOCK_SECONDS * 1000 }), { expirationTtl: LOCK_SECONDS });
    return bad();
  }
  if (account.status !== 'approved') return json({ error: 'Başvurunuz henüz onaylanmadı. Onaylandığında giriş yapabilirsiniz.' }, 403);

  await env.MODERATION.delete(fk);
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
  await env.MODERATION.put(await sessionKey(token), JSON.stringify({ email, exp: Date.now() + SESSION_SECONDS * 1000 }), { expirationTtl: SESSION_SECONDS });
  return json({ name: account.shop || account.name }, 200, { 'Set-Cookie': cookieHeader(token, SESSION_SECONDS) });
}

async function logout(request, env) {
  const token = readCookie(request);
  if (/^[A-Za-z0-9_-]{40,60}$/.test(token)) await env.MODERATION.delete(await sessionKey(token));
  return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader('', 0) });
}

// /api/satici... (herkese açık)
export async function handleSellerApplications(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (request.method === 'GET' && path === '/api/satici/ben') {
    const seller = await sellerFromRequest(request, env);
    // Girişsiz ziyaretçi için de 200 döner (tarayıcı konsolunda hata görünmesin).
    return json({ name: seller ? seller.shop || seller.name : null });
  }
  if (request.method === 'POST' && ['/api/satici', '/api/satici/giris', '/api/satici/cikis'].includes(path)) {
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    if (path === '/api/satici') return register(request, env);
    return path.endsWith('/giris') ? login(request, env) : logout(request, env);
  }
  return new Response('Not found', { status: 404 });
}

// Moderatör işlemi. Hata metni ya da null döner.
export async function reviewSellerApp(env, id, decision) {
  const list = await listSellerApps(env);
  const found = list.find((s) => s.id === String(id));
  if (!found) return 'Satıcı başvurusu bulunamadı.';
  if (!['approve', 'reject'].includes(decision)) return 'Karar geçersiz.';
  found.status = decision === 'approve' ? 'approved' : 'rejected';
  found.reviewedAt = new Date().toISOString();
  await save(env, list);
  return null;
}
