// Bike Fit profilleri: ziyaretçi onay verirse ad soyad, sürücü ölçüleri ve bisiklet bilgisi kaydedilir.
// Kayıt KV'de (DATA_KEY varsa şifreli) durur; yalnızca moderatör görür. `id` tahmin edilemez ve sahibinin
// tarayıcısında kalır (güncelleme/silme yetkisi). Rezervasyon ve panel, yetki vermeyen `ref` değerini kullanır.
import { validateRider, validateBike, fitTargets, STYLES, BRAKE_TYPES, CRANK_TYPES, SPINDLES, BB_SHELLS, FREEHUBS, ELECTRONIC, WHEEL_SIZES } from '../assets/js/uyum.js';
import { readJson } from './util.js';
import { getJson, putJson } from './vault.js';

const KEY = 'fits';
const MAX_RECORDS = 5000;
const KEEP_MS = 365 * 24 * 3600_000; // son güncellemeden 1 yıl sonra silinir

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const randomHex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{32}$/.test(id);
const save = (env, list) => putJson(env, KEY, { list });

export async function listFits(env) {
  const limit = Date.now() - KEEP_MS;
  return ((await getJson(env, KEY))?.list || []).filter((f) => Date.parse(f.updatedAt) > limit);
}

// Rezervasyona bağlanacak ref; profil yoksa null.
export async function fitRefFor(env, id) {
  if (!isId(id)) return null;
  return (await listFits(env)).find((f) => f.id === id)?.ref || null;
}

async function store(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  if (input?.consent !== true) return json({ error: 'Kayıt için onay gerekir.' }, 400);
  const name = String(input.name ?? '').trim().replace(/\s+/g, ' ');
  if (!/^.{2,60}$/.test(name)) return json({ error: 'Ad soyad 2–60 karakter olmalı.' }, 400);
  const rider = input.rider ? validateRider(input.rider) : { value: null };
  if (rider.error) return json({ error: rider.error }, 400);
  const bike = input.bike ? validateBike(input.bike) : { value: null };
  if (bike.error) return json({ error: bike.error }, 400);
  if (!rider.value && !bike.value) return json({ error: 'Ölçülerinizi veya bisiklet bilgilerinizi girin.' }, 400);

  const list = await listFits(env);
  const now = new Date().toISOString();
  const data = { name, rider: rider.value, bike: bike.value, updatedAt: now };
  const mine = isId(input.id) ? list.find((f) => f.id === input.id) : null;
  if (mine) {
    Object.assign(mine, data);
    await save(env, list);
    return json({ id: mine.id });
  }
  if (list.length >= MAX_RECORDS) return json({ error: 'Kayıt şu an alınamıyor.' }, 503);
  const record = { id: randomHex(16), ref: randomHex(6), createdAt: now, ...data };
  await save(env, [...list, record]);
  return json({ id: record.id }, 201);
}

async function removeWhere(env, match) {
  const list = await listFits(env);
  const next = list.filter((f) => !match(f));
  if (next.length === list.length) return false;
  await save(env, next);
  return true;
}
export const removeFit = async (env, ref) => ((await removeWhere(env, (f) => f.ref === String(ref ?? ''))) ? null : 'Bike Fit kaydı bulunamadı.');

export async function handleBikeFit(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'POST') return new Response('Not found', { status: 404 });
  if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
  if (url.pathname === '/api/bikefit') return store(request, env);
  if (url.pathname === '/api/bikefit/sil') {
    let input;
    try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
    if (!isId(input?.id)) return json({ error: 'Geçersiz istek.' }, 400);
    await removeWhere(env, (f) => f.id === input.id); // zaten yoksa da sonuç aynı
    return json({ ok: true });
  }
  return new Response('Not found', { status: 404 });
}

// Panel için okunur satırlar: [etiket, değer]. Gizli `id` panele gönderilmez.
export function fitView(f) {
  const rows = [];
  const add = (label, value) => { if (value !== undefined && value !== null && value !== '') rows.push([label, String(value)]); };
  const mm = (n) => `${String(Math.round(n * 10) / 10).replace('.', ',')} mm`;
  if (f.rider) {
    const t = fitTargets(f.rider);
    add('Boy', `${String(f.rider.heightCm).replace('.', ',')} cm`);
    add('İç bacak', `${String(f.rider.inseamCm).replace('.', ',')} cm`);
    add('Stil', STYLES[f.rider.style]);
    add('Sele yüksekliği', mm(t.seatHeightMm));
    add('Krank', mm(t.crankMm));
    add('Reach / Stack', `${Math.round(t.reachMm)} / ${Math.round(t.stackMm)} mm`);
  }
  const b = f.bike;
  if (b) {
    add('Fren', BRAKE_TYPES[b.brakeType]);
    add('En büyük rotor', b.maxRotorMm && `${b.maxRotorMm} mm`);
    add('Aynakol', [CRANK_TYPES[b.crankType], b.chainring].filter(Boolean).join(' '));
    add('Aynakol mili', SPINDLES[b.crankSpindle]);
    add('Orta göbek', BB_SHELLS[b.bb]);
    add('Vites', b.speeds);
    add('Freehub', FREEHUBS[b.freehub]);
    add('Vites desteği', (b.electronic || []).map((e) => ELECTRONIC[e]).join(', '));
    add('Jant', WHEEL_SIZES[b.wheelSize]);
    add('Azami lastik', b.tireClearanceMm && `${b.tireClearanceMm} mm`);
  }
  return { ref: f.ref, name: f.name, updatedAt: f.updatedAt, rows };
}
