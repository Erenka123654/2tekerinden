// Satıcı hesapları: başvuru (şifre belirleyerek) -> moderatör onayı -> şifreyle giriş -> oturumla ilan açma.
// Şifreler PBKDF2-SHA256 ile özetlenir; oturum anahtarı yalnızca özet halinde saklanır.
import { readJson } from './util.js';

import { getJson, putJson } from './vault.js';
import { SURUM } from '../assets/js/sozlesme.js';
import { change, getById, hash, insertIf, panelRows, remove, select, underCap } from './db.js';
import { rowOf } from './satirlar.js';
import { clearAttempts, takeAttempt } from './limit.js';

const MAX_RECORDS = 10_000;
const MAX_PENDING = 200;
const CITIES = ['İzmir', 'İstanbul', 'Ankara', 'Antalya', 'Muğla'];
const ITERATIONS = 100_000; // Cloudflare Workers üst sınırı
const SESSION_SECONDS = 7 * 24 * 3600;
const COOKIE = '__Host-sat';
const MAX_FAILS = 5;
const LOCK_SECONDS = 15 * 60;

const json = (data, status = 200, extra = {}) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } });

// Panel: bekleyenler, son 200 başvuru ve aramaya uyanlar (tam e-posta).
export async function listSellerApps(env, q = '') {
  return panelRows(env, 'sellers', { pending: true, ...(q ? { match: 'email_hash = ?', params: [await hash(q.toLowerCase())] } : {}) });
}
// Aynı e-postayla birden çok kayıt olabilir (reddedilmiş eskiler): onaylı olan, yoksa en yeni bekleyen.
async function accountFor(env, email) {
  const mine = await select(env, 'sellers', "email_hash = ? AND status IN ('approved', 'pending') ORDER BY seq", [await hash(email)]);
  return mine.find((s) => s.status === 'approved') || mine.at(-1) || null;
}

// İlanda gösterilecek satıcı kimliği (Elektronik Ticaret mevzuatı): e-posta özeti -> kimlik. Bireysel satıcıda ad soyad;
// esnaf ve tacirde unvan, varsa KEP ve MERSİS. Vergi numarası (şahıslarda T.C. kimlik no olabilir), açık adres, e-posta ve telefon gösterilmez.
export async function publicSellers(env, emailHashes) {
  const sellers = await select(env, 'sellers', "status = 'approved' AND email_hash IN (SELECT value FROM json_each(?))", [JSON.stringify([...new Set(emailHashes)])]);
  return new Map(await Promise.all(sellers.filter((s) => s.kind)
    .map(async (s) => [await hash(s.email), s.kind === 'bireysel' ? { kind: s.kind, name: s.name } : { kind: s.kind, name: s.legalName, kep: s.kep, mersis: s.mersis }])));
}

// Reddedilen başvurular bir yıl sonra silinir.
export async function purgeSellers(env) {
  const limit = Date.now() - 365 * 86400_000;
  for (const s of await select(env, 'sellers', "status = 'rejected' ORDER BY seq LIMIT 200")) {
    if (Date.parse(s.reviewedAt || s.createdAt) < limit) await remove(env, 'sellers', "id = ? AND status = 'rejected'", [s.id]);
  }
}

// Moderatör ekranına ve dışarıya şifre bilgisi asla gitmez.
export const publicApp = ({ pw, ...rest }) => rest;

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
  // Çözülemeyen oturum kaydı (anahtar değişimi) = oturum yok; kullanıcı yeniden giriş yapar.
  const session = await getJson(env, await sessionKey(token)).catch(() => null);
  if (!session || !(session.exp > Date.now())) return null;
  const found = await accountFor(env, session.email);
  // Şifre değişince / sıfırlanınca eski oturumlar geçersiz olur.
  if (found?.status !== 'approved' || (session.iat ?? 0) < (found.pwChangedAt ?? 0)) return null;
  return found;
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
  if (input?.consent !== true) return { error: 'KVKK Aydınlatma Metni\'ni okuduğunuzu işaretlemelisiniz.' };
  if (input?.terms !== true) return { error: 'Kullanım Koşulları ve Satıcı Kuralları kabul edilmelidir.' };
  const value = { name, shop, about, email, phone, city, kind: input.kind ?? 'bireysel', termsVersion: SURUM };
  if (!['bireysel', 'esnaf', 'tacir'].includes(value.kind)) return { error: 'Satıcı türü geçersiz.' };
  if (value.kind !== 'bireysel') {
    value.legalName = text(input.legalName, 2, 150);
    value.address = text(input.address, 10, 200);
    value.taxNo = String(input.taxNo ?? '').trim();
    value.kep = String(input.kep ?? '').trim().toLowerCase();
    value.mersis = value.kind === 'tacir' ? String(input.mersis ?? '').trim() : '';
    if (!value.legalName) return { error: 'Ticaret unvanı 2–150 karakter olmalı.' };
    if (!value.address) return { error: 'Merkez adresi 10–200 karakter olmalı.' };
    if (!/^\d{10,11}$/.test(value.taxNo)) return { error: 'Vergi numarası 10 veya 11 haneli olmalı.' };
    if (value.kep && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(value.kep)) return { error: 'KEP adresi geçersiz.' };
    if (value.kind === 'tacir' && !/^\d{16}$/.test(value.mersis)) return { error: 'MERSİS numarası 16 haneli olmalı.' };
  }
  return { value, password };
}

async function register(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const { value, password, error } = readInput(input);
  if (error) return json({ error }, 400);
  const existing = await accountFor(env, value.email);
  if (existing) {
    return json({ error: existing.status === 'approved' ? 'Bu e-posta ile zaten onaylı bir satıcı hesabınız var. Giriş yapın.' : 'Bu e-posta ile bekleyen bir başvurunuz zaten var.' }, 409);
  }
  const record = { id: crypto.randomUUID(), status: 'pending', createdAt: new Date().toISOString(), ...value, pw: await makePassword(password) };
  const row = await rowOf.sellers(env, record);
  const added = await insertIf(env, 'sellers', row, `${underCap('sellers', MAX_RECORDS)}
    AND (SELECT COUNT(*) FROM sellers WHERE status = 'pending') < ${MAX_PENDING}
    AND NOT EXISTS (SELECT 1 FROM sellers WHERE email_hash = ? AND status != 'rejected')`, [row.email_hash]);
  return added ? json({ id: record.id, status: 'pending' }, 201) : json({ error: 'Satıcı başvuruları şu an alınamıyor.' }, 503);
}

// ---- Giriş / çıkış ----
async function login(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const email = String(input?.email ?? '').trim().toLowerCase();
  const password = typeof input?.password === 'string' ? input.password.slice(0, 128) : '';
  const bad = () => json({ error: 'E-posta veya şifre hatalı.' }, 401);
  if (!email || !password) return bad();

  if (!(await takeAttempt(env, email, MAX_FAILS, LOCK_SECONDS))) return json({ error: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
  const account = await accountFor(env, email);
  if (!(await checkPassword(password, account?.pw))) return bad();
  await clearAttempts(env, email);
  if (account.status !== 'approved') return json({ error: 'Başvurunuz henüz onaylanmadı. Onaylandığında giriş yapabilirsiniz.' }, 403);

  const token = await startSession(env, email);
  return json({ name: account.shop || account.name, mustChange: Boolean(account.mustChange) }, 200, { 'Set-Cookie': cookieHeader(token, SESSION_SECONDS) });
}

async function startSession(env, email) {
  const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/[+]/g, '-').replace(/[/]/g, '_').replace(/=+$/, '');
  const now = Date.now();
  await putJson(env, await sessionKey(token), { email, iat: now, exp: now + SESSION_SECONDS * 1000 }, { expirationTtl: SESSION_SECONDS });
  return token;
}

// Giriş yapmış satıcı şifresini değiştirir; diğer tüm oturumları kapanır, bu oturum yenilenir.
async function changePassword(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const account = await sellerFromRequest(request, env);
  if (!account) return json({ error: 'Önce giriş yapın.' }, 401);
  const current = typeof input?.current === 'string' ? input.current.slice(0, 128) : '';
  const next = typeof input?.next === 'string' ? input.next : '';
  if (!(await takeAttempt(env, account.email, MAX_FAILS, LOCK_SECONDS))) return json({ error: 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.' }, 429);
  if (!(await checkPassword(current, account.pw))) return json({ error: 'Mevcut şifre hatalı.' }, 400);
  await clearAttempts(env, account.email);
  if (next.length < 10 || next.length > 128) return json({ error: 'Yeni şifre 10–128 karakter olmalı.' }, 400);
  if (next === current) return json({ error: 'Yeni şifre eskisiyle aynı olamaz.' }, 400);
  if (next.toLowerCase() === account.email) return json({ error: 'Şifre e-posta adresiniz olamaz.' }, 400);

  const pw = await makePassword(next);
  const failed = await change(env, 'sellers', account.id, 'Önce giriş yapın.', ({ mustChange, ...record }) => ({ record: { ...record, pw, pwChangedAt: Date.now() } }));
  if (failed) return json({ error: failed }, 401);
  const token = await startSession(env, account.email);
  return json({ ok: true }, 200, { 'Set-Cookie': cookieHeader(token, SESSION_SECONDS) });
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
    return json({ name: seller ? seller.shop || seller.name : null, mustChange: Boolean(seller?.mustChange) });
  }
  if (request.method === 'POST' && ['/api/satici', '/api/satici/giris', '/api/satici/cikis', '/api/satici/sifre'].includes(path)) {
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    if (path === '/api/satici') return register(request, env);
    if (path.endsWith('/giris')) return login(request, env);
    return path.endsWith('/sifre') ? changePassword(request, env) : logout(request, env);
  }
  return new Response('Not found', { status: 404 });
}

// Moderatör işlemi. Hata metni ya da null döner.
export async function reviewSellerApp(env, id, decision) {
  if (!['approve', 'reject'].includes(decision)) return 'Karar geçersiz.';
  // Reddedilen kişi yeniden başvurabilir; eski başvuru da onaylanırsa aynı e-postaya iki hesap (iki şifre) düşer.
  if (decision === 'approve') {
    const app = await getById(env, 'sellers', id);
    const other = app && (await accountFor(env, app.email));
    if (other && other.id !== app.id) return 'Bu e-postayla daha yeni bir başvuru ya da onaylı hesap var; onu değerlendirin.';
  }
  return change(env, 'sellers', id, 'Satıcı başvurusu bulunamadı.', (found) => ({
    record: { ...found, status: decision === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date().toISOString() }
  }));
}

// Moderatör: onaylı satıcıya geçici şifre verir. Eski şifre ve oturumlar geçersiz olur; satıcı girişte yeni şifre belirlemek zorundadır.
// { password } ya da { error } döner. Geçici şifre yalnızca bu yanıtta görünür, saklanmaz.
const TEMP_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
export async function resetSellerPassword(env, id) {
  const password = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => TEMP_ALPHABET[b % TEMP_ALPHABET.length]).join('');
  const pw = await makePassword(password);
  let email;
  const error = await change(env, 'sellers', id, 'Satıcı bulunamadı.', (found) => {
    if (found.status !== 'approved') return { error: 'Yalnızca onaylı satıcının şifresi sıfırlanır.' };
    email = found.email;
    return { record: { ...found, pw, pwChangedAt: Date.now(), mustChange: true } };
  });
  if (error) return { error };
  await clearAttempts(env, email);
  return { password };
}
