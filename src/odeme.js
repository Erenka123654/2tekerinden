// PayTR iFrame API ödemesi.
import { readJson } from './util.js';
import { getJson, putJson, encryptionEnabled } from './vault.js';
import { rentalPeriod, rentalProblem, holdRental, releaseRental, confirmRental } from './rezervasyon.js';
import { eksikBilgiler } from '../assets/js/isletme.js';
import { SURUM, onBilgilendirme, mesafeliSozlesme } from '../assets/js/sozlesme.js';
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
const PENDING_TTL = 7 * 86400; // tamamlanmayan sipariş kaydı 7 gün sonra silinir
const PAID_TTL = 3 * 366 * 86400; // sipariş ve sözleşme kaydı en az üç yıl saklanır (Yönetmelik m. 20)

const orderKey = (oid) => `order:${oid}`;
const configured = (env) => Boolean(env.PAYTR_MERCHANT_ID && env.PAYTR_MERCHANT_KEY && env.PAYTR_MERCHANT_SALT);
// Gerçek tahsilat yalnızca PAYTR_TEST_MODE açıkça "0" yapılırsa başlar.
const testMode = (env) => (env.PAYTR_TEST_MODE === '0' ? '0' : '1');
// Künye eksikken ya da sipariş kaydı şifrelenemiyorken gerçek para alınmaz.
const liveBlocked = (env) => testMode(env) === '0' && (eksikBilgiler().length > 0 || !encryptionEnabled(env));

async function fingerprint(text) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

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
  const { start, end } = input;
  const { days, error } = item.rent ? rentalPeriod(start, end) : { days: 1 };
  if (error) return json({ error }, 400);
  const { buyer, invalid } = readBuyer(input.buyer);
  if (invalid) return json({ error: `Alan hatalı: ${invalid}` }, 400);
  if (item.rent) {
    const problem = await rentalProblem(env, { listingId: input.listingId, start, end, email: buyer.email });
    if (problem) return json({ error: problem.error }, problem.status);
  }

  // Önce metinler gösterilir; alıcı tam olarak bu metinleri onaylayınca ödeme başlar.
  const sale = {
    kind: item.rent ? 'rent' : item.virtual ? 'service' : 'sale', name: item.name, serial: item.serial, price: item.price, total: item.price * days,
    days, start, end, buyer, date: new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)
  };
  const preInfo = onBilgilendirme(sale);
  const contract = mesafeliSozlesme(sale);
  const textId = await fingerprint(`${preInfo}\n${contract}`);
  if (!input.approve) return json({ total: sale.total, preInfo, contract, textId }, 200);
  if (input.approve.preInfo !== true || input.approve.contract !== true) return json({ error: 'Ön bilgilendirme formunu ve sözleşmeyi onaylamalısınız.' }, 400);
  if (input.approve.textId !== textId) return json({ error: 'Sipariş bilgileri değişti. Metinleri yeniden inceleyip onaylayın.' }, 409);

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

  let reservation;
  if (item.rent) {
    const hold = await holdRental(env, { listingId: input.listingId, item, start, end, days, name: `${buyer.name} ${buyer.surname}`, email: buyer.email, phone: buyer.gsmNumber, orderNo: oid });
    if (hold.error) return json({ error: hold.error }, hold.status);
    reservation = hold.code;
  }
  // Sipariş, bildirim gelmeden önce kaydedilmiş olmalı. Onaylanan metin alıcı bilgisi içerdiği için yalnızca şifreleme açıksa saklanır.
  const order = {
    listingId: input.listingId, days, amount, status: 'pending', test: fields.test_mode === '1', createdAt: new Date().toISOString(),
    ...(reservation ? { reservation } : {}),
    agreement: { version: SURUM, textId, at: new Date().toISOString(), ...(encryptionEnabled(env) ? { preInfo, contract } : {}) }
  };
  await putJson(env, orderKey(oid), order, { expirationTtl: PENDING_TTL });

  const result = await requestToken({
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
  });
  if (result.status !== 'success' || typeof result.token !== 'string') {
    console.error('PayTR isteği reddetti:', result.reason);
    if (reservation) await releaseRental(env, reservation);
    return json({ error: order.test && result.reason ? `PayTR: ${result.reason}` : 'Ödeme başlatılamadı.' }, 502);
  }
  return json({ frameUrl: FRAME_URL + encodeURIComponent(result.token), orderNo: oid, preInfo, contract }, 200);
}

async function requestToken(fields) {
  try {
    return await (await fetch(TOKEN_URL, { method: 'POST', body: new URLSearchParams(fields) })).json();
  } catch (error) {
    return { status: 'failed', reason: error.message };
  }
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

  const order = await getJson(env, orderKey(oid));
  if (!order) return refuse('unknown order', 404);
  if (order.status === 'paid') return new Response('OK'); // aynı bildirim birden çok kez gelebilir

  if (status === 'success') {
    // Taksitte tahsil edilen tutar sipariş tutarından fazla olabilir, az olamaz.
    order.status = Number(total) >= order.amount ? 'paid' : 'mismatch';
    if (order.status === 'mismatch') console.error('PayTR tutarı eksik:', oid);
    order.total = Number(total);
    if (order.status === 'paid' && order.reservation) order.refundDue = !(await confirmRental(env, order.reservation));
  } else {
    order.status = 'failed';
    if (order.reservation) await releaseRental(env, order.reservation);
  }
  order.updatedAt = new Date().toISOString();
  await putJson(env, orderKey(oid), order, { expirationTtl: order.status === 'failed' ? PENDING_TTL : PAID_TTL });
  return new Response('OK');
}

// Dönüş sayfası sonucu buradan okur; adresteki ?odeme= bilgisi kanıt değildir.
async function orderStatus(env, oid) {
  const order = /^[a-f0-9]{32}$/.test(oid) ? await getJson(env, orderKey(oid)) : null;
  const reservation = order?.status === 'paid' && !order.refundDue ? order.reservation : undefined;
  return order ? json({ status: order.status, test: order.test, refundDue: Boolean(order.refundDue), reservation }, 200) : json({ error: 'Sipariş bulunamadı.' }, 404);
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
  if (liveBlocked(env)) {
    console.error('Gerçek ödeme kapalı. Eksik künye:', eksikBilgiler().join(', ') || 'yok', '· DATA_KEY:', encryptionEnabled(env) ? 'var' : 'yok');
    return json({ error: 'Ödeme şu an kapalı.' }, 503);
  }
  try {
    return await checkout(request, env);
  } catch (error) {
    console.error('Ödeme başlatma hatası:', error.message);
    return json({ error: 'Ödeme başlatılamadı.' }, 502);
  }
}
