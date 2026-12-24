// Kiralama rezervasyonları. Kayıtlar KV'de tek anahtarda tutulur.
import { CATALOG } from './odeme.js';
import { findApprovedRental } from './ilan.js';
import { fitRefFor } from './bikefit.js';
import { readJson } from './util.js';
import { SURUM } from '../assets/js/sozlesme.js';

import { getJson, putJson } from './vault.js';

const KEY = 'reservations';
const MAX_RECORDS = 5000;
const MAX_ACTIVE_PER_EMAIL = 3;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10); // Türkiye saati

function validDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(text))) return false;
  const d = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
}

const makeCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => ALPHABET[b & 31]).join('');
const overlaps = (a, b) => a.start < b.end && a.end > b.start;

// 'pending': ödemesi süren sipariş için kısa süreli tutma; süresi geçince tarih kendiliğinden boşalır.
const HOLD_MS = 40 * 60_000; // PayTR ekranı 30 dakika açık kalır
const LATE_MS = 7 * 86400_000; // geç gelen ödeme bildirimi için tutma kaydı bu kadar daha saklanır
const KEEP_MS = 3 * 366 * 86400_000; // işlem kayıtları en az üç yıl saklanır (Mesafeli Sözleşmeler Yönetmeliği m. 20)
const holding = (r) => r.status === 'pending' && r.holdUntil > Date.now();
const isActive = (r) => r.status === 'confirmed' || holding(r);

const readAll = async (env) => (await getJson(env, KEY))?.list || [];
export async function listReservations(env) {
  return (await readAll(env)).filter((r) => r.status !== 'pending' || holding(r));
}
const save = (env, list) => putJson(env, KEY, {
  list: list.filter((r) => (r.status === 'pending' ? r.holdUntil + LATE_MS > Date.now() : Date.parse(r.end) + KEEP_MS > Date.now()))
});

const rentable = async (env, id) => (Object.hasOwn(CATALOG, id) && CATALOG[id].rent ? CATALOG[id] : await findApprovedRental(env, id));

function seedBookings(listingId) {
  return (CATALOG[listingId]?.booked || []).map((b) => ({ ...b }));
}

async function busyRanges(env, listingId) {
  const reserved = (await listReservations(env)).filter((r) => r.listingId === listingId && isActive(r) && r.end >= today());
  return [...seedBookings(listingId), ...reserved.map(({ start, end }) => ({ start, end }))].sort((a, b) => a.start.localeCompare(b.start));
}

export async function cancelReservation(env, code) {
  const list = await readAll(env);
  const found = list.find((r) => r.code === code);
  if (!found) return 'Rezervasyon bulunamadı.';
  if (found.status === 'cancelled') return null;
  found.status = 'cancelled';
  found.cancelledAt = new Date().toISOString();
  if (found.paid) found.refundDue = true; // iade PayTR panelinden yapılır, moderatör panelinde görünür
  await save(env, list);
  return null;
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

// Kiralama dönemi: { days } ya da { error } döner.
export function rentalPeriod(start, end) {
  if (!validDate(start) || !validDate(end)) return { error: 'Tarih geçersiz.' };
  if (start < today()) return { error: 'Başlangıç tarihi geçmişte olamaz.' };
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  return days >= 1 && days <= 365 ? { days } : { error: 'Kiralama süresi 1–365 gün olmalı.' };
}

const clashes = (list, listingId, period, exceptCode) =>
  [...seedBookings(listingId), ...list.filter((r) => r.listingId === listingId && isActive(r) && r.code !== exceptCode)].some((b) => overlaps(period, b));

function slotProblem(list, listingId, period, email) {
  if (clashes(list, listingId, period)) return { error: 'Seçilen tarih aralığı dolu.', status: 409 };
  if (list.filter((r) => r.email === email && isActive(r) && r.end >= today()).length >= MAX_ACTIVE_PER_EMAIL) {
    return { error: `Bir e-posta ile en fazla ${MAX_ACTIVE_PER_EMAIL} aktif rezervasyon yapılabilir.`, status: 429 };
  }
  return list.length >= MAX_RECORDS ? { error: 'Rezervasyon şu an alınamıyor.', status: 503 } : null;
}
export const rentalProblem = async (env, { listingId, start, end, email }) => slotProblem(await readAll(env), listingId, { start, end }, email.toLowerCase());

// Ödeme süresince tarihi tutar. { code } ya da { error, status } döner.
export async function holdRental(env, { listingId, item, start, end, days, name, email, phone, orderNo }) {
  const list = await readAll(env);
  const mail = email.toLowerCase();
  const problem = slotProblem(list, listingId, { start, end }, mail);
  if (problem) return problem;
  const code = makeCode();
  await save(env, [...list, {
    code, listingId, title: item.name, start, end, days, total: item.price * days, name, email: mail, phone,
    status: 'pending', holdUntil: Date.now() + HOLD_MS, orderNo, createdAt: new Date().toISOString()
  }]);
  return { code };
}

export async function releaseRental(env, code) {
  const list = await readAll(env);
  const found = list.find((r) => r.code === code && r.status === 'pending');
  if (!found) return;
  found.holdUntil = Date.now() - 1; // kayıt silinmez: geç gelen başarılı ödeme bildirimi eşleşebilsin
  await save(env, list);
}

// Ödeme gelince rezervasyonu kesinleştirir. Tarih bu arada dolduysa false döner ve iade gerekir.
export async function confirmRental(env, code) {
  const list = await readAll(env);
  const found = list.find((r) => r.code === code);
  if (!found) return false;
  if (found.status === 'confirmed') return true;
  const free = found.status === 'pending' && !clashes(list, found.listingId, found, code);
  found.paid = true;
  if (free) found.status = 'confirmed';
  else Object.assign(found, { status: 'cancelled', cancelledAt: new Date().toISOString(), refundDue: true });
  await save(env, list);
  return free;
}

// Moderatör iadeyi PayTR panelinden yaptıktan sonra işaretler. Hata metni ya da null döner.
export async function markRefunded(env, code) {
  const list = await readAll(env);
  const found = list.find((r) => r.code === code && r.refundDue);
  if (!found) return 'İade bekleyen rezervasyon bulunamadı.';
  found.refundDue = false;
  found.refundedAt = new Date().toISOString();
  await save(env, list);
  return null;
}

async function create(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const item = await rentable(env, String(input?.listingId ?? ''));
  if (!item) return json({ error: 'Bu ilan kiralanamaz.' }, 404);

  const saved = (await getJson(env, 'state')) || {};
  if (saved.listings?.[input.listingId]?.status === 'suspended' || (saved.stolenSerials || []).includes(item.serial)) {
    return json({ error: 'Bu ilan askıya alınmış.' }, 409);
  }
  const { start, end } = input;
  const { days, error } = rentalPeriod(start, end);
  if (error) return json({ error }, 400);
  const person = readInput(input);
  if (person.error) return json({ error: person.error }, 400);
  if (input.terms !== true) return json({ error: 'Rezervasyon için Kullanım Koşulları kabul edilmelidir.' }, 400);

  const list = await readAll(env);
  const problem = slotProblem(list, input.listingId, { start, end }, person.email);
  if (problem) return json({ error: problem.error }, problem.status);

  const fitRef = await fitRefFor(env, input.fitId).catch(() => null); // profil sorunu rezervasyonu engellemez
  const reservation = {
    code: makeCode(), listingId: input.listingId, title: item.name, start, end, days,
    total: item.price * days, name: person.name, email: person.email, phone: person.phone,
    status: 'confirmed', createdAt: new Date().toISOString(), termsVersion: SURUM, ...(fitRef ? { fitRef } : {})
  };
  await save(env, [...list, reservation]);
  return json(reservation, 201);
}

const publicView = ({ code, title, start, end, days, total, name, status, createdAt, paid, refundDue }) => ({ code, title, start, end, days, total, name, status, createdAt, paid: Boolean(paid), refundDue: Boolean(refundDue) });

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
  const found = (await listReservations(env)).find((r) => r.code === code && r.status !== 'pending');
  if (!found) return json({ error: 'Rezervasyon bulunamadı.' }, 404);

  if (request.method === 'GET' && rest.length === 1) return json(publicView(found));
  if (request.method === 'POST' && rest[1] === 'iptal' && rest.length === 2) {
    if (found.start <= today()) return json({ error: 'Başlamış rezervasyon iptal edilemez.' }, 409);
    const error = await cancelReservation(env, code);
    if (error) return json({ error }, 404);
    return json({ ...publicView(found), status: 'cancelled', refundDue: Boolean(found.paid) });
  }
  return new Response('Not found', { status: 404 });
}
