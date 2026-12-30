// Kullanıcı ilanları: gönderilir, moderatör onaylar, onaylananlar vitrinde görünür.
import { readJson } from './util.js';
import { publicSellers, sellerFromRequest } from './satici.js';

import { getJson } from './vault.js';
import { change, database, getById, hash, insertIf, panelRows, remove, underCap } from './db.js';
import { publicColumns, rowOf } from './satirlar.js';
import { validateGeometry, validateBike, validatePart, checkAuthenticity, fold } from '../assets/js/uyum.js';

const MAX_RECORDS = 25_000; // en büyük ilan ~8,3 KB; tüm tabloların üst sınırı D1 ücretsiz planının 500 MB'ına sığar
const PAGE = 100; // vitrin isteği başına ilan
const MAX_PENDING = 200;
const MAX_PENDING_PER_EMAIL = 3;
const TYPES = ['sale', 'rent', 'service', 'part'];
const CITIES = ['İzmir', 'İstanbul', 'Ankara', 'Antalya', 'Muğla'];

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

// Panel: bekleyenler, son 200 ilan ve aramaya uyanlar (e-posta, ilan no; yayındaki ilanda başlık, satıcı ve seri no da).
export async function listSubmissions(env, q = '') {
  return panelRows(env, 'listings', {
    pending: true, ...(q ? { match: '(id = ? OR email_hash = ? OR instr(search, ?) > 0)', params: [q, await hash(q.toLowerCase()), fold(q)] } : {})
  });
}
const stolenSerials = async (env) => ((await getJson(env, 'state')) || {}).stolenSerials || [];

// Kiralama rezervasyonu için onaylı kiralık ilanı bulur.
export async function findApprovedRental(env, id) {
  const found = await getById(env, 'listings', id);
  return found?.status === 'approved' && found.type === 'rent' ? { name: found.title, price: found.price, rent: true, serial: found.serial } : null;
}

// Vitrin: en yeni ilanlar, sayfa sayfa. ?tur, ?sehir, ?ara süzer; yanıttaki `sonraki` değeri ?once olarak verilince devamı gelir.
async function storefront(env, query) {
  const db = await database(env);
  const where = ["l.status = 'approved'", '(l.serial IS NULL OR l.serial NOT IN (SELECT value FROM json_each(?)))'];
  const params = [JSON.stringify(await stolenSerials(env))];
  const add = (sql, value) => { where.push(sql); params.push(value); };
  if (TYPES.includes(query.get('tur'))) add('l.type = ?', query.get('tur'));
  if (query.get('sehir')) add('l.city = ?', query.get('sehir').slice(0, 40));
  const search = fold((query.get('ara') || '').trim().slice(0, 60));
  if (search) add('instr(l.search, ?) > 0', search);
  const before = Number(query.get('once'));
  if (Number.isSafeInteger(before) && before > 0) add('l.seq < ?', before);
  const { results } = await db.prepare(`SELECT l.seq, l.public, l.email_hash,
    EXISTS (SELECT 1 FROM sellers s WHERE s.email_hash = l.email_hash AND s.status = 'approved') AS verified
    FROM listings l WHERE ${where.join(' AND ')} ORDER BY l.seq DESC LIMIT ${PAGE + 1}`).bind(...params).all();
  const rows = results.slice(0, PAGE);
  const sellers = await publicSellers(env, rows.map((r) => r.email_hash));
  return { listings: rows.map((r) => ({ ...JSON.parse(r.public), sellerInfo: sellers.get(r.email_hash) || null, verified: Boolean(r.verified), sira: r.seq })), sonraki: results.length > PAGE ? rows.at(-1).seq : null };
}

function readInput(input) {
  const text = (v, min, max) => { const t = String(v ?? '').trim(); return t.length >= min && t.length <= max ? t : null; };
  const type = TYPES.includes(input?.type) ? input.type : null;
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

  if (value.serial && (await stolenSerials(env)).includes(value.serial)) {
    return json({ error: 'Bu seri numarası çalıntı sicilinde olduğu için ilan açılamaz.' }, 409);
  }
  const record = { id: crypto.randomUUID(), status: 'pending', createdAt: new Date().toISOString(), ...value };
  const row = await rowOf.listings(env, record);
  const mine = "(SELECT COUNT(*) FROM listings WHERE email_hash = ? AND status = 'pending')";
  const added = await insertIf(env, 'listings', row, `${underCap('listings', MAX_RECORDS)}
    AND (SELECT COUNT(*) FROM listings WHERE status = 'pending') < ${MAX_PENDING} AND ${mine} < ${MAX_PENDING_PER_EMAIL}`, [row.email_hash]);
  if (added) return json({ id: record.id, status: 'pending' }, 201);
  const { n } = await (await database(env)).prepare(`SELECT ${mine} AS n`).bind(row.email_hash).first();
  return n >= MAX_PENDING_PER_EMAIL
    ? json({ error: `Onay bekleyen en fazla ${MAX_PENDING_PER_EMAIL} ilanınız olabilir.` }, 429)
    : json({ error: 'İlan başvuruları şu an alınamıyor.' }, 503);
}

// /api/ilan... (herkese açık)
export async function handleSubmissions(request, env) {
  const url = new URL(request.url);
  if (request.method === 'GET' && url.pathname === '/api/ilan/onayli') {
    return json(await storefront(env, url.searchParams));
  }
  if (request.method === 'POST' && url.pathname === '/api/ilan') {
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    return submit(request, env);
  }
  return new Response('Not found', { status: 404 });
}

// Moderatör işlemleri. Hata metni ya da null döner.
const edited = (record) => ({ record, columns: publicColumns(record) });

export async function reviewSubmission(env, id, decision) {
  if (!['approve', 'reject'].includes(decision)) return 'Karar geçersiz.';
  const stolen = decision === 'approve' ? await stolenSerials(env) : [];
  return change(env, 'listings', id, 'İlan başvurusu bulunamadı.', (found) => {
    if (found.serial && stolen.includes(found.serial)) return { error: 'Seri numarası çalıntı sicilinde; onaylanamaz.' };
    return edited({ ...found, status: decision === 'approve' ? 'approved' : 'rejected', reviewedAt: new Date().toISOString() });
  });
}

// Moderatör ilanı tamamen siler (yayından kalkar, kayıt da silinir).
export const removeSubmission = async (env, id) => ((await remove(env, 'listings', 'id = ?', [String(id)])) ? null : 'İlan bulunamadı.');

// Moderatör ekspertizi: gerçek ağırlık, not ve sahadan ölçülen gidon/krank/boğaz.
export async function updateExpertise(env, id, input) {
  return change(env, 'listings', id, 'İlan bulunamadı.', (found) => {
    if (found.type !== 'sale' && found.type !== 'rent') return { error: 'Ekspertiz yalnızca bisiklet ilanları içindir.' };
    const weightKg = input?.weightKg === '' || input?.weightKg == null ? null : Number(input.weightKg);
    if (weightKg !== null && !(weightKg > 0 && weightKg < 200)) return { error: 'Ağırlık geçersiz.' };
    const measured = {};
    for (const key of ['handlebarMm', 'stemMm', 'crankMm']) if (input?.[key] !== '' && input?.[key] != null) measured[key] = input[key];
    const base = { ...(found.geo || {}) };
    for (const key of ['handlebarMm', 'stemMm', 'crankMm']) if (input?.[key] === '') delete base[key]; // moderatör kutuyu boşalttı
    const merged = validateGeometry({ ...base, ...measured });
    if (merged.error) return { error: merged.error };
    return edited({
      ...found, geo: merged.value, weightKg, expertNote: String(input?.expertNote ?? '').trim().slice(0, 300),
      geoVerified: input?.geoVerified === true && Boolean(merged.value?.stackMm), reviewedAt: new Date().toISOString()
    });
  });
}
