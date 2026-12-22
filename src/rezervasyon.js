// Kiralama rezervasyonları. Kayıtlar KV'de tek anahtarda tutulur.
import { CATALOG } from './odeme.js';
import { findApprovedRental } from './ilan.js';
import { fitRefFor } from './bikefit.js';
import { readJson } from './util.js';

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

export async function listReservations(env) {
  return (await getJson(env, KEY))?.list || [];
}
const save = (env, list) => putJson(env, KEY, { list });
const isActive = (r) => r.status === 'confirmed';

const rentable = async (env, id) => (Object.hasOwn(CATALOG, id) && CATALOG[id].rent ? CATALOG[id] : await findApprovedRental(env, id));

function seedBookings(listingId) {
  return (CATALOG[listingId]?.booked || []).map((b) => ({ ...b }));
}

async function busyRanges(env, listingId) {
  const reserved = (await listReservations(env)).filter((r) => r.listingId === listingId && isActive(r) && r.end >= today());
  return [...seedBookings(listingId), ...reserved.map(({ start, end }) => ({ start, end }))].sort((a, b) => a.start.localeCompare(b.start));
}

export async function cancelReservation(env, code) {
  const list = await listReservations(env);
  const found = list.find((r) => r.code === code);
  if (!found) return 'Rezervasyon bulunamadı.';
  if (found.status === 'cancelled') return null;
  found.status = 'cancelled';
  found.cancelledAt = new Date().toISOString();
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
  if (!validDate(start) || !validDate(end)) return json({ error: 'Tarih geçersiz.' }, 400);
  if (start < today()) return json({ error: 'Başlangıç tarihi geçmişte olamaz.' }, 400);
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (!(days >= 1 && days <= 365)) return json({ error: 'Kiralama süresi 1–365 gün olmalı.' }, 400);
  const person = readInput(input);
  if (person.error) return json({ error: person.error }, 400);

  const list = await listReservations(env);
  const wanted = { start, end };
  if ([...seedBookings(input.listingId), ...list.filter((r) => r.listingId === input.listingId && isActive(r))].some((b) => overlaps(wanted, b))) {
    return json({ error: 'Seçilen tarih aralığı dolu.' }, 409);
  }
  const mine = list.filter((r) => r.email === person.email && isActive(r) && r.end >= today());
  if (mine.length >= MAX_ACTIVE_PER_EMAIL) return json({ error: `Bir e-posta ile en fazla ${MAX_ACTIVE_PER_EMAIL} aktif rezervasyon yapılabilir.` }, 429);
  if (list.length >= MAX_RECORDS) return json({ error: 'Rezervasyon şu an alınamıyor.' }, 503);

  const fitRef = await fitRefFor(env, input.fitId).catch(() => null); // profil sorunu rezervasyonu engellemez
  const reservation = {
    code: makeCode(), listingId: input.listingId, title: item.name, start, end, days,
    total: item.price * days, name: person.name, email: person.email, phone: person.phone,
    status: 'confirmed', createdAt: new Date().toISOString(), ...(fitRef ? { fitRef } : {})
  };
  await save(env, [...list, reservation]);
  return json(reservation, 201);
}

const publicView = ({ code, title, start, end, days, total, name, status, createdAt }) => ({ code, title, start, end, days, total, name, status, createdAt });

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
  const found = (await listReservations(env)).find((r) => r.code === code);
  if (!found) return json({ error: 'Rezervasyon bulunamadı.' }, 404);

  if (request.method === 'GET' && rest.length === 1) return json(publicView(found));
  if (request.method === 'POST' && rest[1] === 'iptal' && rest.length === 2) {
    if (found.start <= today()) return json({ error: 'Başlamış rezervasyon iptal edilemez.' }, 409);
    const error = await cancelReservation(env, code);
    if (error) return json({ error }, 404);
    return json({ ...publicView(found), status: 'cancelled' });
  }
  return new Response('Not found', { status: 404 });
}
