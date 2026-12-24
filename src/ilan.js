// Kullanıcı ilanları: gönderilir, moderatör onaylar, onaylananlar vitrinde görünür.
import { readJson } from './util.js';
import { approvedSellerEmails, publicSellers, sellerFromRequest } from './satici.js';

import { getJson, putJson } from './vault.js';
import { validateGeometry, validateBike, validatePart, checkAuthenticity } from '../assets/js/uyum.js';

const KEY = 'submissions';
const MAX_RECORDS = 1000;
const MAX_PENDING = 200;
const MAX_PENDING_PER_EMAIL = 3;
const CITIES = ['İzmir', 'İstanbul', 'Ankara', 'Antalya'];

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function listSubmissions(env) {
  return (await getJson(env, KEY))?.list || [];
}
const save = (env, list) => putJson(env, KEY, { list });

// Vitrine giden alanlar. E-posta ve telefon asla dahil edilmez.
const publicItem = (s, verified, sellerInfo) => ({
  sellerInfo,
  id: s.id, type: s.type, title: s.title, brand: s.title.split(' ')[0], city: s.city, price: s.price,
  unit: s.type === 'rent' ? '₺ / gün' : '₺', seller: s.seller, serial: s.serial, expertise: s.note, verified,
  weightKg: s.weightKg ?? null, expertNote: s.expertNote || '', geo: s.geo || null, geoVerified: Boolean(s.geoVerified), bike: s.bike || null, part: s.part || null
});

// Kiralama rezervasyonu için onaylı kiralık ilanı bulur.
export async function findApprovedRental(env, id) {
  const found = (await listSubmissions(env)).find((s) => s.id === id && s.status === 'approved' && s.type === 'rent');
  return found ? { name: found.title, price: found.price, rent: true, serial: found.serial } : null;
}

function readInput(input) {
  const text = (v, min, max) => { const t = String(v ?? '').trim(); return t.length >= min && t.length <= max ? t : null; };
  const type = ['sale', 'rent', 'service', 'part'].includes(input?.type) ? input.type : null;
  const title = text(input?.title, 5, 100);
  const seller = text(input?.seller, 2, 60);
  const note = text(input?.note || 'Açıklama girilmedi.', 1, 300);
  const email = String(input?.email ?? '').trim().toLowerCase();
  const phone = String(input?.phone ?? '').replace(/[\s()-]/g, '');
  const serial = String(input?.serial ?? '').trim().toUpperCase();
  const price = Number(input?.price);
  const city = CITIES.includes(input?.city) ? input.city : null;
  if (!type) return { error: 'İlan türü geçersiz.' };
  if (!title) return { error: 'Başlık 5–100 karakter olmalı.' };
  if (!seller) return { error: 'Satıcı adı 2–60 karakter olmalı.' };
  if (!city) return { error: 'Şehir geçersiz.' };
  if (!Number.isInteger(price) || price < 1 || price > 10_000_000) return { error: 'Fiyat 1–10.000.000 arasında tam sayı olmalı.' };
  if (serial && !/^[A-Z0-9-]{4,40}$/.test(serial)) return { error: 'Seri numarası geçersiz.' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return { error: 'E-posta geçersiz.' };
  if (!/^\+?\d{10,14}$/.test(phone)) return { error: 'Telefon geçersiz.' };
  if (!note) return { error: 'Açıklama en fazla 300 karakter olabilir.' };

  // Bike fit geometrisi ve kadro standartları yalnızca bisiklet ilanlarında; parça bilgisi yalnızca parça ilanında.
  const isBike = type === 'sale' || type === 'rent';
  const geoResult = isBike ? validateGeometry(input?.geo) : { value: null };
  if (geoResult.error) return { error: geoResult.error };
  const bikeResult = isBike ? validateBike(input?.bike) : { value: null };
  if (bikeResult.error) return { error: bikeResult.error };
  let part = null;
  if (type === 'part') {
    const partResult = validatePart(input?.part);
    if (partResult.error) return { error: partResult.error };
    const fake = checkAuthenticity(title, partResult.value.authenticity);
    if (fake) return { error: fake };
    part = partResult.value;
  }
  return { value: { type, title, seller, note, email, phone, serial, price, city, geo: geoResult.value, bike: bikeResult.value, part } };
}

async function submit(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  // İlan yalnızca giriş yapmış, onaylı satıcıdan kabul edilir; kimlik bilgileri hesaptan alınır.
  const account = await sellerFromRequest(request, env);
  if (!account) return json({ error: 'İlan açmak için onaylı satıcı hesabınızla giriş yapın.' }, 401);
  if (account.mustChange) return json({ error: 'Önce geçici şifrenizi değiştirin.' }, 403);
  const { value, error } = readInput({ ...input, seller: (account.shop || account.name).slice(0, 60), email: account.email, phone: account.phone });
  if (error) return json({ error }, 400);

  const saved = (await getJson(env, 'state')) || {};
  if (value.serial && (saved.stolenSerials || []).includes(value.serial)) {
    return json({ error: 'Bu seri numarası çalıntı sicilinde olduğu için ilan açılamaz.' }, 409);
  }
  const list = await listSubmissions(env);
  const pending = list.filter((s) => s.status === 'pending');
  if (pending.length >= MAX_PENDING || list.length >= MAX_RECORDS) return json({ error: 'İlan başvuruları şu an alınamıyor.' }, 503);
  if (pending.filter((s) => s.email === value.email).length >= MAX_PENDING_PER_EMAIL) {
    return json({ error: `Onay bekleyen en fazla ${MAX_PENDING_PER_EMAIL} ilanınız olabilir.` }, 429);
  }
  const record = { id: crypto.randomUUID(), status: 'pending', createdAt: new Date().toISOString(), ...value };
  await save(env, [...list, record]);
  return json({ id: record.id, status: 'pending' }, 201);
}

// /api/ilan... (herkese açık)
export async function handleSubmissions(request, env) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/ilan/onayli') {
    const stolen = ((await getJson(env, 'state')) || {}).stolenSerials || [];
    const items = (await listSubmissions(env)).filter((s) => s.status === 'approved' && !(s.serial && stolen.includes(s.serial)));
    const verified = await approvedSellerEmails(env);
    const sellers = await publicSellers(env);
    return json({ listings: items.map((s) => publicItem(s, verified.has(s.email), sellers.get(s.email) || null)) });
  }
  if (request.method === 'POST' && url.pathname === '/api/ilan') {
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    return submit(request, env);
  }
  return new Response('Not found', { status: 404 });
}

// Moderatör işlemleri. Hata metni ya da null döner.
export async function reviewSubmission(env, id, decision) {
  const list = await listSubmissions(env);
  const found = list.find((s) => s.id === String(id));
  if (!found) return 'İlan başvurusu bulunamadı.';
  if (!['approve', 'reject'].includes(decision)) return 'Karar geçersiz.';
  if (decision === 'approve') {
    const stolen = ((await getJson(env, 'state')) || {}).stolenSerials || [];
    if (found.serial && stolen.includes(found.serial)) return 'Seri numarası çalıntı sicilinde; onaylanamaz.';
  }
  found.status = decision === 'approve' ? 'approved' : 'rejected';
  found.reviewedAt = new Date().toISOString();
  await save(env, list);
  return null;
}

// Moderatör ilanı tamamen siler (yayından kalkar, kayıt da silinir). Hata metni ya da null döner.
export async function removeSubmission(env, id) {
  const list = await listSubmissions(env);
  const next = list.filter((s) => s.id !== String(id));
  if (next.length === list.length) return 'İlan bulunamadı.';
  await save(env, next);
  return null;
}

// Moderatör ekspertizi: gerçek ağırlık, not ve sahadan ölçülen gidon/krank/boğaz. Hata metni ya da null döner.
export async function updateExpertise(env, id, input) {
  const list = await listSubmissions(env);
  const found = list.find((s) => s.id === String(id));
  if (!found) return 'İlan bulunamadı.';
  if (found.type !== 'sale' && found.type !== 'rent') return 'Ekspertiz yalnızca bisiklet ilanları içindir.';
  const weightKg = input?.weightKg === '' || input?.weightKg == null ? null : Number(input.weightKg);
  if (weightKg !== null && !(weightKg > 0 && weightKg < 200)) return 'Ağırlık geçersiz.';
  const measured = {};
  for (const key of ['handlebarMm', 'stemMm', 'crankMm']) if (input?.[key] !== '' && input?.[key] != null) measured[key] = input[key];
  const merged = validateGeometry({ ...(found.geo || {}), ...measured });
  if (merged.error) return merged.error;
  found.geo = merged.value;
  found.weightKg = weightKg;
  found.expertNote = String(input?.expertNote ?? '').trim().slice(0, 300);
  found.geoVerified = input?.geoVerified === true && Boolean(found.geo?.stackMm);
  found.reviewedAt = new Date().toISOString();
  await save(env, list);
  return null;
}
