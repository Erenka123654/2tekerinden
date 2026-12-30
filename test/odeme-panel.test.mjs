// Moderatör panelindeki ödemeler: eski siparişlerin aktarımı, rezervasyonla eşleşme ve sonuçların görünmesi.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';
import { SCHEMA } from '../src/schema.js';
import { listPayments, withPayments } from '../src/odeme.js';
import { listReservations, cancelReservation } from '../src/rezervasyon.js';
import { fakeD1 } from './d1.mjs';
import { approveAndPay } from './siparis.mjs';

const store = new Map(); const ttl = new Map();
const MODERATION = {
  get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null),
  put: async (k, v, options) => { store.set(k, v); ttl.set(k, options?.expirationTtl); },
  // Sayfalı liste: her sayfada bir anahtar
  list: async ({ prefix, cursor = 0 }) => {
    const keys = [...store.keys()].filter((k) => k.startsWith(prefix));
    return { keys: keys.slice(cursor, cursor + 1).map((name) => ({ name })), list_complete: cursor + 1 >= keys.length, cursor: cursor + 1 };
  }
};
const DB = fakeD1();
const env = { DB, MODERATION, PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'k', PAYTR_MERCHANT_SALT: 's' };
const listing = '11111111-1111-4111-8111-111111111104';
let oid;
globalThis.fetch = async (url, init) => { oid = new URLSearchParams(init.body).get('merchant_oid'); return Response.json({ status: 'success', token: 't' }); };
const post = (path, body) => worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify(body) }), env);
const pay = (extra, email = 'Ayse@Example.com') => approveAndPay((b) => post('/api/checkout', b), { listingId: listing, days: 1, buyer: { name: 'Ayşe', surname: 'Kaya', email, gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' }, ...extra });
const notify = (id, status, total) => worker.fetch(new Request('https://w.test/api/callback', { method: 'POST', body: new URLSearchParams({ merchant_oid: id, status, total_amount: total, hash: createHmac('sha256', 'k').update(`${id}s${status}${total}`).digest('base64') }) }), env);
const reservations = async () => withPayments(env, await listReservations(env));

// Canlıdaki durum: önceki sürümün veritabanı (payments tablosu yok) ve KV'de siparişler
DB.sqlite.exec([...SCHEMA, "INSERT INTO meta (key, value) VALUES ('kv_import', '{}')"].join(';'));
const old = (n, status) => store.set(`order:${String(n).repeat(32)}`, JSON.stringify({ listingId: listing, days: 2, amount: 330000, status, test: true, createdAt: `2026-12-2${n}T10:00:00.000Z` }));
old(3, 'paid'); old(1, 'pending');
await Promise.all([listPayments(env), listPayments(env)]);
assert.deepEqual((await listPayments(env)).map((p) => [p.id[0], p.status, p.amount, p.title, p.name]), [['3', 'paid', 3300, 'Canyon Grizl CF SL 7 Kiralama', undefined], ['1', 'pending', 3300, 'Canyon Grizl CF SL 7 Kiralama', undefined]]);
assert.equal(ttl.get(`order:${'3'.repeat(32)}`), 30 * 86400);
assert.equal(await (await notify('1'.repeat(32), 'success', '330000')).text(), 'OK'); // aktarım sırasında bekleyen sipariş de kesinleşir

// Rezervasyon ile ödeme aynı ilan, tarih ve e-postayla eşleşir (e-postada büyük/küçük harf fark etmez)
const dates = { start: '2099-01-10', end: '2099-01-13' };
assert.equal((await post('/api/rezervasyon', { listingId: listing, ...dates, name: 'Ayşe Kaya', email: 'ayse@example.com', phone: '+905000000000', terms: true })).status, 201);
assert.equal((await reservations())[0].payment, null);
assert.equal((await pay({ ...dates }, 'baska@example.com')).status, 409);
assert.equal((await pay({ start: '2099-01-10', end: '2099-01-12' })).status, 409);
assert.equal((await reservations())[0].payment, null);
await pay(dates);
const first = oid;
const [latest] = await listPayments(env);
assert.deepEqual([latest.name, latest.email, latest.days, latest.amount, latest.status, latest.test], ['Ayşe Kaya', 'ayse@example.com', 3, 4950, 'pending', true]); // gün, gönderilen `days` yerine tarihten hesaplanır
assert.ok(!JSON.stringify(latest).includes('Sokak'));
assert.deepEqual((await reservations())[0].payment, { id: first, status: 'pending', test: true, refund: null });
await pay(dates); const second = oid;
await notify(first, 'success', '495000'); await notify(second, 'failed', '0'); // sonraki başarısız deneme ödenmiş görünmeyi bozmaz
assert.deepEqual((await reservations())[0].payment, { id: first, status: 'paid', test: true, refund: null });
await cancelReservation(env, (await reservations())[0].code);
assert.equal((await reservations())[0].payment.status, 'paid'); // iptal edilen ödenmiş rezervasyon iade için görünür

// Hatalı tarih
assert.equal((await pay({ start: '2099-01-10' })).status, 400);
{
  // Türkiye'de 25 Aralık 00:30 iken UTC'de hâlâ 24 Aralık'tır; "bugün" Türkiye saatine göre 25 Aralık olmalı.
  const realNow = Date.now;
  Date.now = () => Date.parse('2026-12-24T21:30:00Z');
  try {
    const past = await pay({ start: '2026-12-24', end: '2026-12-27' });
    assert.equal(past.status, 400);
    assert.match((await past.json()).error, /geçmişte/);
    assert.notEqual((await pay({ start: '2026-12-25', end: '2026-12-27' })).status, 400);
  } finally { Date.now = realNow; }
}
assert.equal((await pay({ start: '2099-01-13', end: '2099-01-10' })).status, 400);

// 30 günü geçen ödenmemiş denemeler silinir, ödenenler (ve PayTR'ye hiç sorulmamış olanlar) kalır
DB.sqlite.prepare('UPDATE payments SET created_at = ?, checked_at = ?').run(...Array(2).fill(new Date(Date.now() - 40 * 86400_000).toISOString()));
await pay({ start: '2099-02-01', end: '2099-02-03' });
assert.deepEqual((await listPayments(env)).map((p) => p.status).sort(), ['paid', 'paid', 'paid', 'pending']);
DB.sqlite.exec("UPDATE payments SET created_at = '2020-01-01' WHERE status = 'paid'"); // ödenmiş siparişler üç yıl sonra silinir
await worker.scheduled({}, { ...env, PAYTR_MERCHANT_ID: undefined });
assert.deepEqual((await listPayments(env)).map((p) => p.status), ['pending']);
console.log('Ödeme paneli testleri geçti');

// ---- PayTR'den sorgulama ----
{
  const { syncPayments, kurus } = await import('../src/odeme.js');
  assert.deepEqual(['10,8', '10.80', '1650', '1.650,00', '1650.5', '1.650', 4950].map(kurus), [1080, 1080, 165000, 165000, 165050, 165000, 495000]);
  assert.throws(() => kurus(''));

  const answers = new Map(); const asked = [];
  const token = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (String(url) !== 'https://www.paytr.com/odeme/durum-sorgu') return token(url, init);
    const sent = Object.fromEntries(new URLSearchParams(init.body));
    assert.equal(sent.paytr_token, createHmac('sha256', 'k').update(`1${sent.merchant_oid}s`).digest('base64'));
    asked.push(sent.merchant_oid);
    return Response.json(answers.get(sent.merchant_oid) || { status: 'error', err_no: '004', err_msg: 'merchant_oid ile basarili odeme bulunamadi' });
  };
  const fresh = { ...env, DB: fakeD1(), MODERATION: { ...MODERATION, list: async () => ({ keys: [], list_complete: true }) } };
  const order = async (when = dates) => {
    const send = (body) => worker.fetch(new Request('https://w.test/api/checkout', { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify(body) }), fresh);
    assert.equal((await approveAndPay(send, { listingId: listing, ...when, buyer: { name: 'Ayşe', surname: 'Kaya', email: 'ayse@example.com', gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' } })).status, 200);
    return oid;
  };
  // İlk iki istek aynı anda gelse de sütunlar bir kez eklenir
  await Promise.all([listPayments(fresh), listPayments(fresh)]);
  // Kayıttaki oluşturma zamanı hem sütunda hem veride geri alınır
  const age = (id, minutes) => { const at = new Date(Date.now() - minutes * 60000).toISOString(); fresh.DB.sqlite.prepare("UPDATE payments SET created_at = ?, data = json_set(data, '$.createdAt', ?), checked_at = NULL WHERE id = ?").run(at, at, id); };
  const row = async (id) => (await listPayments(fresh)).find((p) => p.id === id);

  const lost = await order(); // bildirimi ulaşmayan başarılı ödeme
  assert.equal(await syncPayments(fresh), null);
  assert.deepEqual(asked, []); // müşteri daha kart bilgisini giriyor
  answers.set(lost, { status: 'success', payment_amount: '4950', payment_total: '4950', returns: [] });
  age(lost, 5);
  await Promise.all([syncPayments(fresh), syncPayments(fresh)]);
  assert.deepEqual(asked, [lost]);
  assert.deepEqual([(await row(lost)).status, (await row(lost)).total], ['paid', 4950]);

  const left = await order({ start: '2099-02-01', end: '2099-02-03' }); // yarıda bırakılan
  age(left, 10); await syncPayments(fresh);
  assert.equal((await row(left)).status, 'pending');
  age(left, 61); await syncPayments(fresh);
  assert.equal((await row(left)).status, 'failed');

  // İade: önce kısmi, sonra tam. Ödenmiş sipariş 15 dakika geçmeden yeniden sorgulanmaz.
  asked.length = 0; await syncPayments(fresh); assert.deepEqual(asked, []);
  answers.set(lost, { status: 'success', payment_total: '4950', returns: [{ return_amount: '950' }] });
  age(lost, 20); await syncPayments(fresh);
  assert.deepEqual([(await row(lost)).refund, (await row(lost)).refunded, (await row(lost)).status], ['partial', 950, 'paid']);
  answers.set(lost, { status: 'success', payment_total: '4950', returns: [{ return_amount: '950' }, { return_amount: '4000.00' }] });
  age(lost, 20); await syncPayments(fresh);
  assert.equal((await row(lost)).refund, 'full');
  // Ödeme PayTR sorgusundan öğrenilse de rezervasyon kendiliğinden oluşmuştur
  assert.equal((await listReservations(fresh)).length, 1);
  assert.equal((await withPayments(fresh, await listReservations(fresh)))[0].payment.refund, 'full');

  // Sorgu hata verirse ya da ödeme "bulunamazsa" ödenmiş kayıt bozulmaz; hata panele bildirilir
  answers.set(lost, { status: 'error', err_no: '001', err_msg: 'paytr_token gecersiz' });
  age(lost, 20); assert.equal(await syncPayments(fresh), '001 paytr_token gecersiz');
  answers.delete(lost); age(lost, 20); assert.equal(await syncPayments(fresh), null);
  assert.equal((await row(lost)).status, 'paid');
}
console.log('PayTR sorgulama testleri geçti');
