// Kiralama rezervasyonları (D1). Tarih çakışması ekleme sorgusunun içinde denetlenir; aynı tarih iki kişiye verilemez.
import { CATALOG, withPayments } from './odeme.js';
import { findApprovedRental } from './ilan.js';
import { fitRefFor } from './bikefit.js';
import { readJson, today, validDate } from './util.js';
import { SURUM } from '../assets/js/sozlesme.js';

import { getJson } from './vault.js';
import { change, database, getById, hash, insertIf, panelRows, remove, underCap } from './db.js';
import { rowOf } from './satirlar.js';
import { busyRanges, FULL, seedTaken, takenBy } from './takvim.js';

const MAX_RECORDS = 50_000;
const MAX_ACTIVE_PER_EMAIL = 3;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export const makeCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => ALPHABET[b & 31]).join('');

// Panel: son 200 rezervasyon ve aramaya uyanlar (tam kod ya da e-posta).
export async function listReservations(env, q = '') {
  return panelRows(env, 'reservations', q ? { match: '(id = ? OR email_hash = ?)', params: [await hash(q.toUpperCase()), await hash(q.toLowerCase())] } : {});
}
// İşlem kayıtları üç yıl saklanır (Mesafeli Sözleşmeler Yönetmeliği m. 20), sonra silinir.
export const purgeReservations = (env) => remove(env, 'reservations', 'end_date < ?', [new Date(Date.now() - 3 * 366 * 86400_000).toISOString().slice(0, 10)]);

// Ödemesi gelen kiralamanın rezervasyonunu oluşturur; kod siparişle birlikte üretildiği için tekrar çağrılırsa ikinci kayıt açılmaz.
// Müşterinin aynı günlere rezervasyonu zaten varsa ya da günler bu arada başkasına verildiyse bir şey yapmaz.
export async function reservePaid(env, order) {
  if (order?.status !== 'paid' || !order.reservation) return;
  const row = await rowOf.reservations(env, {
    code: order.reservation, listingId: order.listingId, title: order.title, start: order.start, end: order.end, days: order.days, total: order.amount / 100,
    name: order.name, email: order.email, phone: order.phone, status: 'confirmed', createdAt: new Date().toISOString(), test: order.test
  });
  const taken = takenBy(env, 'reservation', { listingId: order.listingId, start: order.start, end: order.end, emailHash: row.email_hash });
  await insertIf(env, 'reservations', row, `NOT ${taken.sql} AND NOT EXISTS (SELECT 1 FROM reservations WHERE id = ?)`, [...taken.params, row.id]);
}

const findByCode = async (env, code) => getById(env, 'reservations', await hash(code));

const rentable = async (env, id) => (Object.hasOwn(CATALOG, id) && CATALOG[id].rent ? CATALOG[id] : await findApprovedRental(env, id));

export async function cancelReservation(env, code) {
  return change(env, 'reservations', await hash(code), 'Rezervasyon bulunamadı.', (found) => ({
    record: found.status === 'cancelled' ? found : { ...found, status: 'cancelled', cancelledAt: new Date().toISOString() }
  }));
}

function readInput(input) {
  const name = String(input?.name ?? '').trim();
  const email = String(input?.email ?? '').trim().toLowerCase();
  const phone = String(input?.phone ?? '').replace(/[\s()-]/g, '');
  if (!/^.{2,60}$/.test(name)) return { error: 'Ad soyad 2–60 karakter olmalı.' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return { error: 'E-posta geçersiz.' };
  if (!/^\+?\d{10,14}$/.test(phone)) return { error: 'Telefon geçersiz.' };
  return { name, email, phone };
}

async function create(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const item = typeof input?.listingId === 'string' ? await rentable(env, input.listingId) : null;
  if (!item) return json({ error: 'Bu ilan kiralanamaz.' }, 404);

  const saved = (await getJson(env, 'state')) || {};
  if (saved.listings?.[input.listingId]?.status === 'suspended' || (saved.stolenSerials || []).includes(item.serial)) {
    return json({ error: 'Bu ilan askıya alınmış.' }, 409);
  }
  const { start, end } = input;
  if (!validDate(start) || !validDate(end)) return json({ error: 'Tarih geçersiz.' }, 400);
  if (start < today()) return json({ error: 'Başlangıç tarihi geçmişte olamaz.' }, 400);
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (!(days >= 1 && days <= 365)) return json({ error: 'Kiralama süresi 1–365 gün olmalı.' }, 400);
  const person = readInput(input);
  if (person.error) return json({ error: person.error }, 400);
  if (input.terms !== true) return json({ error: 'Rezervasyon için Kullanım Koşulları kabul edilmelidir.' }, 400);

  const fitRef = await fitRefFor(env, input.fitId).catch(() => null); // profil sorunu rezervasyonu engellemez
  const reservation = {
    code: makeCode(), listingId: input.listingId, title: item.name, start, end, days,
    total: item.price * days, name: person.name, email: person.email, phone: person.phone,
    status: 'confirmed', createdAt: new Date().toISOString(), termsVersion: SURUM, ...(fitRef ? { fitRef } : {})
  };
  const active = "(SELECT COUNT(*) FROM reservations WHERE email_hash = ? AND status = 'confirmed' AND end_date >= ?)";
  const row = await rowOf.reservations(env, reservation);
  const taken = takenBy(env, 'reservation', { listingId: input.listingId, start, end, emailHash: row.email_hash });
  const params = [...taken.params, row.email_hash, today()];
  const free = !seedTaken(input.listingId, { start, end });
  if (free && await insertIf(env, 'reservations', row, `NOT ${taken.sql} AND ${active} < ${MAX_ACTIVE_PER_EMAIL} AND ${underCap('reservations', MAX_RECORDS)}`, params)) {
    return json(reservation, 201);
  }
  const why = await (await database(env)).prepare(`SELECT ${taken.sql} AS taken, ${active} AS active`).bind(...params).first();
  if (!free || why.taken) return json({ error: FULL }, 409);
  if (why.active >= MAX_ACTIVE_PER_EMAIL) return json({ error: `Bir e-posta ile en fazla ${MAX_ACTIVE_PER_EMAIL} aktif rezervasyon yapılabilir.` }, 429);
  return json({ error: 'Rezervasyon şu an alınamıyor.' }, 503);
}

async function publicView(env, record) {
  const [{ code, title, start, end, days, total, name, status, createdAt, payment, refundDue }] = await withPayments(env, [record]);
  return { code, title, start, end, days, total, name, status, createdAt, paid: payment?.status === 'paid' && payment.refund !== 'full', refundDue };
}

// /api/rezervasyon/... istekleri. Kod tahmin edilemez uzunlukta olduğu için kod sahibi kayda erişir.
export async function handleReservation(request, env) {
  const url = new URL(request.url);
  const parts = url.pathname.split('/').filter(Boolean); // ['api','rezervasyon', ...]
  const rest = parts.slice(2);

  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });

  if (request.method === 'GET' && rest[0] === 'musaitlik' && rest.length === 1) {
    const id = url.searchParams.get('listingId');
    if (!(await rentable(env, String(id)))) return json({ error: 'İlan bulunamadı.' }, 404);
    return json({ booked: await busyRanges(env, id) });
  }
  if (request.method === 'POST' && rest.length === 0) return create(request, env);

  const code = String(rest[0] ?? '').toUpperCase();
  if (!/^[A-Z2-9]{12}$/.test(code)) return json({ error: 'Rezervasyon kodu geçersiz.' }, 400);
  const found = await findByCode(env, code);
  if (!found) return json({ error: 'Rezervasyon bulunamadı.' }, 404);

  if (request.method === 'GET' && rest.length === 1) return json(await publicView(env, found));
  if (request.method === 'POST' && rest[1] === 'iptal' && rest.length === 2) {
    if (found.start <= today()) return json({ error: 'Başlamış rezervasyon iptal edilemez.' }, 409);
    const error = await cancelReservation(env, code);
    if (error) return json({ error }, 404);
    return json(await publicView(env, { ...found, status: 'cancelled' }));
  }
  return new Response('Not found', { status: 404 });
}
