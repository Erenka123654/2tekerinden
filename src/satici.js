// Satıcı başvuruları: gönderilir, moderatör onaylar. Onaylı satıcıların ilanları "Onaylı Satıcı" rozeti alır.
import { readJson } from './util.js';

const KEY = 'sellerApps';
const MAX_RECORDS = 1000;
const MAX_PENDING = 200;
const CITIES = ['İzmir', 'İstanbul', 'Ankara', 'Antalya', 'Muğla'];

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

export async function listSellerApps(env) {
  return (await env.MODERATION.get(KEY, 'json'))?.list || [];
}
const save = (env, list) => env.MODERATION.put(KEY, JSON.stringify({ list }));

// Vitrin rozeti için: onaylı satıcıların e-postaları (dışarı açılmaz, yalnızca karşılaştırma için).
export async function approvedSellerEmails(env) {
  return new Set((await listSellerApps(env)).filter((s) => s.status === 'approved').map((s) => s.email));
}

function readInput(input) {
  const text = (v, min, max) => { const t = String(v ?? '').trim(); return t.length >= min && t.length <= max ? t : null; };
  const name = text(input?.name, 2, 60);
  const shop = text(input?.shop || '', 0, 80);
  const about = text(input?.about, 10, 300);
  const email = String(input?.email ?? '').trim().toLowerCase();
  const phone = String(input?.phone ?? '').replace(/[\s()-]/g, '');
  const city = CITIES.includes(input?.city) ? input.city : null;
  if (!name) return { error: 'Ad soyad 2–60 karakter olmalı.' };
  if (shop === null) return { error: 'Mağaza adı en fazla 80 karakter olabilir.' };
  if (!city) return { error: 'Şehir geçersiz.' };
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return { error: 'E-posta geçersiz.' };
  if (!/^\+?\d{10,14}$/.test(phone)) return { error: 'Telefon geçersiz.' };
  if (!about) return { error: 'Kendinizi veya mağazanızı 10–300 karakterle tanıtın.' };
  if (input?.adult !== true) return { error: '18 yaşından büyük olduğunuzu onaylamalısınız.' };
  if (input?.consent !== true) return { error: 'Başvuru için kişisel verilerin işlenmesini onaylamalısınız.' };
  return { value: { name, shop, about, email, phone, city } };
}

async function submit(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const { value, error } = readInput(input);
  if (error) return json({ error }, 400);
  const list = await listSellerApps(env);
  const existing = list.find((s) => s.email === value.email && s.status !== 'rejected');
  if (existing) {
    return json({ error: existing.status === 'approved' ? 'Bu e-posta ile zaten onaylı bir satıcı hesabınız var.' : 'Bu e-posta ile bekleyen bir başvurunuz zaten var.' }, 409);
  }
  if (list.filter((s) => s.status === 'pending').length >= MAX_PENDING || list.length >= MAX_RECORDS) {
    return json({ error: 'Satıcı başvuruları şu an alınamıyor.' }, 503);
  }
  const record = { id: crypto.randomUUID(), status: 'pending', createdAt: new Date().toISOString(), ...value };
  await save(env, [...list, record]);
  return json({ id: record.id, status: 'pending' }, 201);
}

// /api/satici (herkese açık, yalnızca başvuru gönderme)
export async function handleSellerApplications(request, env) {
  const url = new URL(request.url);
  if (request.method === 'POST' && url.pathname === '/api/satici') {
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
    return submit(request, env);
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
