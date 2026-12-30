// PayTR iFrame API ödemesi.
import { readJson, today, validDate } from './util.js';
import { encryptionEnabled, getJson } from './vault.js';
import { change, database, getById, hash, insertIf, panelRows, remove, select, underCap } from './db.js';
import { rowOf } from './satirlar.js';
import { makeCode, reservePaid } from './rezervasyon.js';
import { eksikBilgiler } from '../assets/js/isletme.js';
import { SURUM, onBilgilendirme, mesafeliSozlesme } from '../assets/js/sozlesme.js';
import { clashingPayments, FULL, seedTaken, takenBy } from './takvim.js';
// API anahtarları yalnızca Worker "secret" olarak tutulur.

// Fiyatlar sunucudadır; tarayıcıdan gelen tutara güvenilmez.
export const CATALOG = {
  '11111111-1111-4111-8111-111111111101': { name: 'Giant TCR Advanced Pro 0 Disc', price: 94500, category: 'Bisiklet', serial: 'SN-2026-TCR01' },
  '11111111-1111-4111-8111-111111111102': { name: 'Cervelo Caledonia Kiralama', price: 1850, category: 'Kiralama', rent: true, serial: 'SN-2026-CRV88', booked: [{ start: '2026-12-12', end: '2026-12-15' }] },
  '11111111-1111-4111-8111-111111111103': { name: '3D Bikefit ve Yaris Bakimi', price: 4200, category: 'Servis', virtual: true },
  '11111111-1111-4111-8111-111111111104': { name: 'Canyon Grizl CF SL 7 Kiralama', price: 1650, category: 'Kiralama', rent: true, serial: 'SN-2026-GRZ14' }
};

const TOKEN_URL = 'https://www.paytr.com/odeme/api/get-token';
const QUERY_URL = 'https://www.paytr.com/odeme/durum-sorgu';
const FRAME_URL = 'https://www.paytr.com/odeme/guvenli/';
const TOKEN_TIMEOUT_MS = 15_000;
const UNPAID_KEEP_MS = 30 * 24 * 3600_000; // ödenmeyen sipariş (alıcı bilgisiyle birlikte) 30 gün sonra silinir
const PAID_KEEP_MS = 3 * 366 * 86400_000; // sipariş ve sözleşme kaydı üç yıl saklanır (Yönetmelik m. 20)
const MAX_RECORDS = 20_000;

const configured = (env) => Boolean(env.PAYTR_MERCHANT_ID && env.PAYTR_MERCHANT_KEY && env.PAYTR_MERCHANT_SALT);
// Gerçek tahsilat yalnızca PAYTR_TEST_MODE açıkça "0" yapılırsa başlar.
export const testMode = (env) => (env.PAYTR_TEST_MODE === '0' ? '0' : '1');

// Künye eksikken ya da sipariş kaydı şifrelenemiyorken gerçek para alınmaz.
const liveBlocked = (env) => testMode(env) === '0' && (eksikBilgiler().length > 0 || !encryptionEnabled(env));

async function fingerprint(text) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}
// Onaylanan metin sipariş başına ~10 KB'tır; D1'de yer tutmasın diye sıkıştırılır.
async function gzip(text) {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return toBase64(new Uint8Array(await new Response(stream).arrayBuffer()));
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

export const purgePayments = (env) => remove(env, 'payments', "((status = 'failed' OR (status = 'pending' AND checked_at IS NOT NULL)) AND created_at < ?) OR created_at < ?",
  [UNPAID_KEEP_MS, PAID_KEEP_MS].map((ms) => new Date(Date.now() - ms).toISOString()));

async function checkout(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }

  const item = typeof input?.listingId === 'string' && Object.hasOwn(CATALOG, input.listingId) ? CATALOG[input.listingId] : null;
  if (!item) return json({ error: 'İlan bulunamadı.' }, 404);
  const moderation = await readModeration(env);
  if (moderation.listings[input.listingId]?.status === 'suspended' || moderation.stolenSerials.includes(item.serial)) {
    return json({ error: 'Bu ilan askıya alınmış.' }, 409);
  }
  // Kiralamada gün sayısı tarihlerden hesaplanır; panel ödemeyi rezervasyonla bu tarihlerle eşleştirir.
  const dated = Boolean(item.rent);
  if (dated && !(validDate(input.start) && validDate(input.end))) return json({ error: 'Tarih geçersiz.' }, 400);
  if (dated && input.start < today()) return json({ error: 'Başlangıç tarihi geçmişte olamaz.' }, 400);
  const days = dated ? Math.round((Date.parse(input.end) - Date.parse(input.start)) / 86400000) : 1;
  if (!Number.isInteger(days) || days < 1 || days > 365) return json({ error: 'Gün sayısı 1–365 olmalı.' }, 400);
  const { buyer, invalid } = readBuyer(input.buyer);
  if (invalid) return json({ error: `Alan hatalı: ${invalid}` }, 400);

  const emailHash = await hash(buyer.email.toLowerCase());
  const taken = dated ? takenBy(env, 'payment', { listingId: input.listingId, start: input.start, end: input.end, emailHash }) : { sql: '0', params: [] };
  const full = async () => dated && (seedTaken(input.listingId, input) || Boolean((await (await database(env)).prepare(`SELECT ${taken.sql} AS taken`).bind(...taken.params).first()).taken));
  const fullError = () => json({ error: `${FULL} Rezervasyonunuz varsa aynı tarihler ve aynı e-postayla ödeyin.` }, 409);
  if (await full()) return fullError();

  // Önce metinler gösterilir; alıcı tam olarak bu metinleri onaylayınca ödeme başlar.
  const sale = {
    kind: item.rent ? 'rent' : item.virtual ? 'service' : 'sale', name: item.name, serial: item.serial, price: item.price, total: item.price * days,
    days, start: input.start, end: input.end, buyer, date: today()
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

  // Sipariş, bildirim gelmeden önce kaydedilmiş olmalı. Moderatör kimin ödediğini görsün diye ad, e-posta ve telefon
  // da saklanır; IP saklanmaz. Onaylanan metin adresi de içerir, bu yüzden yalnızca şifreleme açıksa saklanır.
  const order = {
    id: oid, listingId: input.listingId, title: item.name, days, amount, status: 'pending', test: fields.test_mode === '1', createdAt: new Date().toISOString(),
    name: `${buyer.name} ${buyer.surname}`, email: buyer.email.toLowerCase(), phone: buyer.gsmNumber, ...(dated ? { start: input.start, end: input.end, reservation: makeCode() } : {}),
    agreement: { version: SURUM, textId, at: new Date().toISOString(), ...(encryptionEnabled(env) ? { gz: await gzip(`${preInfo}\n\n${contract}`) } : {}) }
  };
  await purgePayments(env);
  const row = await rowOf.payments(env, order);
  if (!(await insertIf(env, 'payments', row, `NOT ${taken.sql} AND ${underCap('payments', MAX_RECORDS)}`, taken.params))) {
    return (await full()) ? fullError() : json({ error: 'Ödeme şu an alınamıyor.' }, 503);
  }

  // PayTR yanıt vermezse ya da reddederse ödeme ekranı hiç açılmamıştır; sipariş kapatılır, yoksa günleri 40 dakika boşuna tutar.
  const close = () => change(env, 'payments', oid, 'yok', (saved) => (saved.status === 'pending' ? { record: { ...saved, status: 'failed' } } : { error: 'değişmedi' }));
  const result = await fetch(TOKEN_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(TOKEN_TIMEOUT_MS),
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
  }).then((response) => response.json()).catch(async (error) => { await close(); throw error; });
  if (result?.status !== 'success' || typeof result.token !== 'string') {
    console.error('PayTR isteği reddetti:', result?.reason);
    await close();
    return json({ error: order.test && result?.reason ? `PayTR: ${result.reason}` : 'Ödeme başlatılamadı.' }, 502);
  }
  return json({ frameUrl: FRAME_URL + encodeURIComponent(result.token), orderNo: oid, preInfo, contract }, 200);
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
  if (problem === 'unknown order') return refuse(problem, 404);
  // Hata olursa "OK" dönmez; PayTR yeniden bildirir ve rezervasyon o zaman oluşur.
  await reservePaid(env, await getById(env, 'payments', oid));
  return new Response('OK');
}

// Dönüş sayfası sonucu buradan okur; adresteki ?odeme= bilgisi kanıt değildir.
async function orderStatus(env, oid) {
  const order = /^[a-f0-9]{32}$/.test(oid) ? await getById(env, 'payments', oid) : null;
  if (!order) return json({ error: 'Sipariş bulunamadı.' }, 404);
  const body = { status: order.status, test: order.test };
  if (order.status === 'paid' && order.start) {
    const [found] = await select(env, 'reservations', "listing_id = ? AND start_date = ? AND end_date = ? AND email_hash = ? AND status = 'confirmed' LIMIT 1", [order.listingId, order.start, order.end, await hash(order.email)]);
    Object.assign(body, found ? { reservation: found.code } : { refundDue: order.refund !== 'full' }); // günler bu arada dolduysa iade gerekir
  }
  return json(body, 200);
}

// ---- PayTR'den sorgulama (https://dev.paytr.com/durum-sorgu) ----
// Panel açıkken çalışır: bildirimi ulaşmayan ödemelerin sonucunu ve PayTR'den yapılan iadeleri kayda işler.
const MINUTE = 60_000;
const QUERY_BATCH = 5; // bir yenilemede en fazla bu kadar sipariş sorgulanır, en uzun süredir sorgulanmayan önce
const ABANDONED_MS = 60 * MINUTE; // ödeme ekranı 30 dakikada kapanır; 1 saat sonra ödeme yoksa başarısız sayılır

// PayTR tutarları "10,8" ya da "10.80" biçiminde yazar; kuruşa çevrilir. Üç haneli son grup binliktir.
export function kurus(text) {
  const parts = String(text ?? '').trim().split(/[.,]/);
  const fraction = parts.length > 1 && parts.at(-1).length < 3 ? parts.pop() : '';
  const value = Number(`${parts.join('')}.${fraction || 0}`);
  if (!parts.join('') || !Number.isFinite(value)) throw new Error('PayTR tutarı okunamadı.');
  return Math.round(value * 100);
}

async function queryOrder(env, oid) {
  const response = await fetch(QUERY_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    body: new URLSearchParams({
      merchant_id: env.PAYTR_MERCHANT_ID, merchant_oid: oid,
      paytr_token: await hmacBase64(env.PAYTR_MERCHANT_KEY, env.PAYTR_MERCHANT_ID + oid + env.PAYTR_MERCHANT_SALT)
    })
  });
  const result = await response.json();
  if (result.status === 'success') {
    const returns = Array.isArray(result.returns) ? result.returns : [];
    return { total: kurus(result.payment_total), refunded: returns.reduce((sum, r) => sum + kurus(r.return_amount), 0) };
  }
  if (String(result.err_no) === '004') return null; // bu siparişe ait başarılı ödeme yok
  throw new Error(`${result.err_no || ''} ${result.err_msg || 'yanıt anlaşılamadı'}`.trim());
}

async function checkOrder(env, oid) {
  const found = await queryOrder(env, oid);
  const problem = await change(env, 'payments', oid, 'yok', (order) => {
    const updatedAt = new Date().toISOString();
    if (!found) {
      if (order.status !== 'pending' || Date.now() - Date.parse(order.createdAt) < ABANDONED_MS) return { error: 'değişmedi' };
      return { record: { ...order, status: 'failed', updatedAt } };
    }
    const status = found.total >= order.amount ? 'paid' : 'mismatch';
    const refund = !found.refunded ? null : found.refunded >= found.total ? 'full' : 'partial';
    if (order.status === status && (order.refunded || 0) === found.refunded) return { error: 'değişmedi' };
    return { record: { ...order, status, total: found.total, refunded: found.refunded, refund, updatedAt }, columns: { refund } };
  });
  if (problem === null) await reservePaid(env, await getById(env, 'payments', oid));
  return problem === null;
}

// Hata olursa kısa açıklamasını döner; kayıtlar olduğu gibi kalır ve sonra yeniden denenir.
export async function syncPayments(env) {
  if (!configured(env)) return null;
  const db = await database(env);
  const ago = (ms) => new Date(Date.now() - ms).toISOString();
  // Seçme ve işaretleme tek sorgudur; iki açık panel aynı siparişi birlikte sorgulamaz.
  const { results } = await db.prepare(`UPDATE payments SET checked_at = ? WHERE seq IN (SELECT seq FROM payments
    WHERE (status = 'pending' AND created_at < ? AND (checked_at IS NULL OR checked_at < ?))
      OR (status IN ('paid', 'mismatch') AND created_at > ? AND (checked_at IS NULL OR checked_at < ?))
    ORDER BY status = 'pending' DESC, checked_at LIMIT ${QUERY_BATCH}) RETURNING id`)
    .bind(ago(0), ago(2 * MINUTE), ago(2 * MINUTE), ago(365 * 1440 * MINUTE), ago(15 * MINUTE)).all();
  const failed = (await Promise.allSettled(results.map(({ id }) => checkOrder(env, id)))).find((r) => r.status === 'rejected');
  if (!failed) return null;
  console.error('PayTR durum sorgusu başarısız:', failed.reason?.message);
  return String(failed.reason?.message || 'bilinmeyen hata').slice(0, 200);
}

// Panel: son 200 ödeme ve aramaya uyanlar (tam sipariş no ya da e-posta). Tutarlar ₺'ye çevrilir.
export async function listPayments(env, q = '') {
  const rows = await panelRows(env, 'payments', q ? { match: '(id = ? OR email_hash = ?)', params: [q.toLowerCase(), await hash(q.toLowerCase())] } : {});
  const clashes = await clashingPayments(env);
  return rows.map(({ amount, total, refunded, listingId, title, agreement, reservation, ...p }) => ({
    ...p, ...(agreement ? { agreedAt: agreement.at, agreementVersion: agreement.version } : {}), clash: clashes.has(p.id), title: title || CATALOG[listingId]?.name || 'Bilinmeyen ilan', amount: amount / 100, ...(total === undefined ? {} : { total: total / 100 }), ...(refunded ? { refunded: refunded / 100 } : {})
  }));
}

// Rezervasyonlara `payment` ekler: aynı ilan, tarih ve e-postayla yapılan ödeme. Birden çoksa gerçek işlem teste,
// ödenmiş olan ödenmemişe, yeni olan eskiye yeğlenir.
const RANK = ['paid', 'mismatch', 'pending', 'failed'];
export async function withPayments(env, reservations) {
  const db = await database(env);
  const ids = await Promise.all(reservations.map((r) => hash(r.code)));
  const { results } = await db.prepare(`SELECT r.id AS reservation, p.id, p.status, p.test, p.refund,
      EXISTS (SELECT 1 FROM reservations o WHERE o.listing_id = r.listing_id AND o.start_date = r.start_date AND o.end_date = r.end_date AND o.email_hash = r.email_hash AND o.status = 'confirmed') AS live
    FROM reservations r
    JOIN payments p ON p.email_hash = r.email_hash AND p.listing_id = r.listing_id AND p.start_date = r.start_date AND p.end_date = r.end_date
    WHERE r.id IN (SELECT value FROM json_each(?)) ORDER BY p.seq DESC`).bind(JSON.stringify(ids)).all();
  results.sort((a, b) => a.test - b.test || RANK.indexOf(a.status) - RANK.indexOf(b.status));
  return reservations.map((r, i) => {
    const found = results.find((p) => p.reservation === ids[i]);
    // İptal edilmiş ama parası duran rezervasyon; aynı günlere geçerli başka rezervasyonu varsa ödeme onundur.
    const refundDue = Boolean(found && r.status === 'cancelled' && !found.live && ['paid', 'mismatch'].includes(found.status) && found.refund !== 'full');
    return { ...r, refundDue, payment: found ? { id: found.id, status: found.status, test: Boolean(found.test), refund: found.refund } : null };
  });
}

// /api/* istekleri. Site ve API aynı adreste olduğu için CORS gerekmez.
export async function handlePayment(request, env) {
  const { pathname, origin, searchParams } = new URL(request.url);
  if (pathname === '/api/callback' && request.method === 'POST') return callback(request, env);
  if (pathname === '/api/siparis' && request.method === 'GET') return orderStatus(env, searchParams.get('no') || '');
  if (pathname === '/api/moderation' && request.method === 'GET') return json({ ...(await readModeration(env)), testMode: testMode(env) === '1' }, 200);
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
