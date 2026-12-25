// PayTR iFrame API ödemesi.
import { readJson, validDate } from './util.js';
import { getJson } from './vault.js';
import { change, database, getById, hash, insertIf, panelRows, remove, underCap } from './db.js';
import { rowOf } from './satirlar.js';
// API anahtarları yalnızca Worker "secret" olarak tutulur.

// Fiyatlar sunucudadır; tarayıcıdan gelen tutara güvenilmez.
export const CATALOG = {
  '11111111-1111-4111-8111-111111111101': { name: 'Giant TCR Advanced Pro 0 Disc', price: 94500, category: 'Bisiklet', serial: 'SN-2026-TCR01' },
  '11111111-1111-4111-8111-111111111102': { name: 'Cervelo Caledonia Kiralama', price: 1850, category: 'Kiralama', rent: true, serial: 'SN-2026-CRV88', booked: [{ start: '2026-12-12', end: '2026-12-15' }] },
  '11111111-1111-4111-8111-111111111103': { name: '3D Bikefit ve Yaris Bakimi', price: 4200, category: 'Servis', virtual: true },
  '11111111-1111-4111-8111-111111111104': { name: 'Canyon Grizl CF SL 7 Kiralama', price: 1650, category: 'Kiralama', rent: true, serial: 'SN-2026-GRZ14' }
};

const TOKEN_URL = 'https://www.paytr.com/odeme/api/get-token';
const FRAME_URL = 'https://www.paytr.com/odeme/guvenli/';
const UNPAID_KEEP_MS = 30 * 24 * 3600_000; // ödenmeyen sipariş (alıcı bilgisiyle birlikte) 30 gün sonra silinir
const MAX_RECORDS = 20_000;

const configured = (env) => Boolean(env.PAYTR_MERCHANT_ID && env.PAYTR_MERCHANT_KEY && env.PAYTR_MERCHANT_SALT);
// Gerçek tahsilat yalnızca PAYTR_TEST_MODE açıkça "0" yapılırsa başlar.
const testMode = (env) => (env.PAYTR_TEST_MODE === '0' ? '0' : '1');

const toBase64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));

async function hmacBase64(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toBase64(new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text))));
}

function sameText(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function readBuyer(input) {
  const rules = {
    name: /^.{2,50}$/, surname: /^.{2,50}$/, email: /^(?=.{5,100}$)[^\s@]+@[^\s@]+\.[^\s@]+$/,
    gsmNumber: /^\+905\d{9}$/, city: /^.{2,50}$/, address: /^.{10,200}$/
  };
  const buyer = {};
  for (const [key, rule] of Object.entries(rules)) {
    const value = String(input?.[key] ?? '').trim();
    if (!rule.test(value)) return { invalid: key };
    buyer[key] = value;
  }
  return { buyer };
}

// Moderatör Worker'ının yazdığı kayıtlar (salt okunur).
async function readModeration(env) {
  const saved = (await getJson(env, 'state')) || {};
  return { stolenSerials: saved.stolenSerials || [], listings: saved.listings || {} };
}

const json = (data, status) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function checkout(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }

  const item = Object.hasOwn(CATALOG, input?.listingId) ? CATALOG[input.listingId] : null;
  if (!item) return json({ error: 'İlan bulunamadı.' }, 404);
  const moderation = await readModeration(env);
  if (moderation.listings[input.listingId]?.status === 'suspended' || moderation.stolenSerials.includes(item.serial)) {
    return json({ error: 'Bu ilan askıya alınmış.' }, 409);
  }
  // Tarih verilirse gün sayısı ondan hesaplanır; panel ödemeyi rezervasyonla bu tarihlerle eşleştirir.
  const dated = item.rent && (input.start || input.end);
  if (dated && !(validDate(input.start) && validDate(input.end))) return json({ error: 'Tarih geçersiz.' }, 400);
  const days = dated ? Math.round((Date.parse(input.end) - Date.parse(input.start)) / 86400000) : item.rent ? Number(input.days) : 1;
  if (!Number.isInteger(days) || days < 1 || days > 365) return json({ error: 'Gün sayısı 1–365 olmalı.' }, 400);
  const { buyer, invalid } = readBuyer(input.buyer);
  if (invalid) return json({ error: `Alan hatalı: ${invalid}` }, 400);

  const oid = crypto.randomUUID().replaceAll('-', ''); // PayTR yalnızca harf ve rakam kabul eder
  const amount = item.price * days * 100; // kuruş
  const fields = {
    merchant_id: env.PAYTR_MERCHANT_ID,
    user_ip: request.headers.get('CF-Connecting-IP') || '127.0.0.1',
    merchant_oid: oid,
    email: buyer.email,
    payment_amount: String(amount),
    user_basket: toBase64(new TextEncoder().encode(JSON.stringify([[item.name, item.price.toFixed(2), days]]))),
    no_installment: '0',
    max_installment: '0',
    currency: 'TL',
    test_mode: testMode(env)
  };
  // İmza, alanların yukarıdaki sırayla birleştirilmesinden oluşur.
  const paytrToken = await hmacBase64(env.PAYTR_MERCHANT_KEY, Object.values(fields).join('') + env.PAYTR_MERCHANT_SALT);
  const back = `${new URL(request.url).origin}/?siparis=${oid}&odeme=`;

  // Sipariş, bildirim gelmeden önce kaydedilmiş olmalı. Moderatör kimin ödediğini görsün diye ad, e-posta ve telefon
  // da saklanır; adres ve IP saklanmaz.
  const order = {
    id: oid, listingId: input.listingId, title: item.name, days, amount, status: 'pending', test: fields.test_mode === '1', createdAt: new Date().toISOString(),
    name: `${buyer.name} ${buyer.surname}`, email: buyer.email.toLowerCase(), phone: buyer.gsmNumber, ...(dated ? { start: input.start, end: input.end } : {})
  };
  await remove(env, 'payments', "status IN ('pending', 'failed') AND created_at < ?", [new Date(Date.now() - UNPAID_KEEP_MS).toISOString()]);
  if (!(await insertIf(env, 'payments', await rowOf.payments(env, order), underCap('payments', MAX_RECORDS)))) return json({ error: 'Ödeme şu an alınamıyor.' }, 503);

  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    body: new URLSearchParams({
      ...fields,
      paytr_token: paytrToken,
      user_name: `${buyer.name} ${buyer.surname}`.slice(0, 60),
      user_address: `${buyer.address} ${buyer.city}`,
      user_phone: buyer.gsmNumber,
      merchant_ok_url: `${back}tamam`,
      merchant_fail_url: `${back}basarisiz`,
      timeout_limit: '30',
      debug_on: fields.test_mode,
      lang: 'tr'
    })
  });
  const result = await response.json();
  if (result.status !== 'success' || typeof result.token !== 'string') {
    console.error('PayTR isteği reddetti:', result.reason);
    await change(env, 'payments', oid, 'yok', (saved) => ({ record: { ...saved, status: 'failed' } }));
    return json({ error: order.test && result.reason ? `PayTR: ${result.reason}` : 'Ödeme başlatılamadı.' }, 502);
  }
  return json({ frameUrl: FRAME_URL + encodeURIComponent(result.token) }, 200);
}

// PayTR'nin sunucudan gönderdiği sonuç bildirimi. Siparişi yalnızca bu bildirim kesinleştirir.
// "OK" dışındaki yanıtta PayTR bildirimi yeniden gönderir.
async function callback(request, env) {
  const refuse = (reason, status) => {
    console.error('PayTR bildirimi reddedildi:', reason);
    return new Response(reason, { status });
  };
  if (!configured(env)) return refuse('not configured', 500);
  let form;
  try { form = await request.formData(); } catch { return refuse('bad request', 400); }
  const field = (name) => String(form.get(name) ?? '');
  const oid = field('merchant_oid');
  const status = field('status');
  const total = field('total_amount');
  const expected = await hmacBase64(env.PAYTR_MERCHANT_KEY, oid + env.PAYTR_MERCHANT_SALT + status + total);
  if (!sameText(expected, field('hash'))) return refuse('bad hash', 400);

  const problem = await change(env, 'payments', oid, 'unknown order', (order) => {
    if (order.status === 'paid') return { error: 'already paid' }; // aynı bildirim birden çok kez gelebilir
    const updatedAt = new Date().toISOString();
    if (status !== 'success') return { record: { ...order, status: 'failed', updatedAt } };
    // Taksitte tahsil edilen tutar sipariş tutarından fazla olabilir, az olamaz.
    const result = Number(total) >= order.amount ? 'paid' : 'mismatch';
    if (result === 'mismatch') console.error('PayTR tutarı eksik:', oid);
    return { record: { ...order, status: result, total: Number(total), updatedAt } };
  });
  return problem === 'unknown order' ? refuse(problem, 404) : new Response('OK');
}

// Dönüş sayfası sonucu buradan okur; adresteki ?odeme= bilgisi kanıt değildir.
async function orderStatus(env, oid) {
  const order = /^[a-f0-9]{32}$/.test(oid) ? await getById(env, 'payments', oid) : null;
  return order ? json({ status: order.status, test: order.test }, 200) : json({ error: 'Sipariş bulunamadı.' }, 404);
}

// Panel: son 200 ödeme ve aramaya uyanlar (tam sipariş no ya da e-posta). Tutarlar ₺'ye çevrilir.
export async function listPayments(env, q = '') {
  const rows = await panelRows(env, 'payments', q ? { match: '(id = ? OR email_hash = ?)', params: [q.toLowerCase(), await hash(q.toLowerCase())] } : {});
  return rows.map(({ amount, total, listingId, title, ...p }) => ({
    ...p, title: title || CATALOG[listingId]?.name || 'Bilinmeyen ilan', amount: amount / 100, ...(total === undefined ? {} : { total: total / 100 })
  }));
}

// Rezervasyonlara `payment` ekler: aynı ilan, tarih ve e-postayla yapılan ödeme. Birden çoksa gerçek işlem teste,
// ödenmiş olan ödenmemişe, yeni olan eskiye yeğlenir.
const RANK = ['paid', 'mismatch', 'pending', 'failed'];
export async function withPayments(env, reservations) {
  const db = await database(env);
  const ids = await Promise.all(reservations.map((r) => hash(r.code)));
  const { results } = await db.prepare(`SELECT r.id AS reservation, p.id, p.status, p.test FROM reservations r
    JOIN payments p ON p.email_hash = r.email_hash AND p.listing_id = r.listing_id AND p.start_date = r.start_date AND p.end_date = r.end_date
    WHERE r.id IN (SELECT value FROM json_each(?)) ORDER BY p.seq DESC`).bind(JSON.stringify(ids)).all();
  results.sort((a, b) => a.test - b.test || RANK.indexOf(a.status) - RANK.indexOf(b.status));
  return reservations.map((r, i) => {
    const found = results.find((p) => p.reservation === ids[i]);
    return { ...r, payment: found ? { id: found.id, status: found.status, test: Boolean(found.test) } : null };
  });
}

// /api/* istekleri. Site ve API aynı adreste olduğu için CORS gerekmez.
export async function handlePayment(request, env) {
  const { pathname, origin, searchParams } = new URL(request.url);
  if (pathname === '/api/callback' && request.method === 'POST') return callback(request, env);
  if (pathname === '/api/siparis' && request.method === 'GET') return orderStatus(env, searchParams.get('no') || '');
  if (pathname === '/api/moderation' && request.method === 'GET') return json(await readModeration(env), 200);
  if (pathname !== '/api/checkout') return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (request.headers.get('Origin') !== origin) return new Response('Forbidden', { status: 403 });
  if (!configured(env)) return json({ error: 'PayTR bilgileri tanımlı değil.' }, 500);
  try {
    return await checkout(request, env);
  } catch (error) {
    console.error('Ödeme başlatma hatası:', error.message);
    return json({ error: 'Ödeme başlatılamadı.' }, 502);
  }
}
