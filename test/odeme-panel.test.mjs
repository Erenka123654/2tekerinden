// Moderatör panelindeki ödemeler: eski siparişlerin aktarımı, rezervasyonla eşleşme ve sonuçların görünmesi.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';
import { SCHEMA } from '../src/schema.js';
import { listPayments, withPayments } from '../src/odeme.js';
import { listReservations, cancelReservation } from '../src/rezervasyon.js';
import { fakeD1 } from './d1.mjs';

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
const pay = (extra, email = 'Ayse@Example.com') => post('/api/checkout', { listingId: listing, days: 1, buyer: { name: 'Ayşe', surname: 'Kaya', email, gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' }, ...extra });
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
assert.equal((await post('/api/rezervasyon', { listingId: listing, ...dates, name: 'Ayşe Kaya', email: 'ayse@example.com', phone: '+905000000000' })).status, 201);
assert.equal((await reservations())[0].payment, null);
await pay({ ...dates }, 'baska@example.com');
await pay({ start: '2099-01-10', end: '2099-01-12' });
assert.equal((await reservations())[0].payment, null);
await pay(dates);
const first = oid;
const [latest] = await listPayments(env);
assert.deepEqual([latest.name, latest.email, latest.days, latest.amount, latest.status, latest.test], ['Ayşe Kaya', 'ayse@example.com', 3, 4950, 'pending', true]); // gün, gönderilen `days` yerine tarihten hesaplanır
assert.ok(!JSON.stringify(latest).includes('Sokak'));
assert.deepEqual((await reservations())[0].payment, { id: first, status: 'pending', test: true });
await notify(first, 'success', '495000');
await pay(dates); await notify(oid, 'failed', '0'); // sonraki başarısız deneme ödenmiş görünmeyi bozmaz
assert.deepEqual((await reservations())[0].payment, { id: first, status: 'paid', test: true });
await cancelReservation(env, (await reservations())[0].code);
assert.equal((await reservations())[0].payment.status, 'paid'); // iptal edilen ödenmiş rezervasyon iade için görünür

// Hatalı tarih
assert.equal((await pay({ start: '2099-01-10' })).status, 400);
assert.equal((await pay({ start: '2099-01-13', end: '2099-01-10' })).status, 400);

// 30 günü geçen ödenmemiş denemeler silinir, ödenenler kalır
DB.sqlite.exec("UPDATE payments SET created_at = '2020-01-01'");
await pay(dates);
assert.deepEqual((await listPayments(env)).map((p) => p.status).sort(), ['paid', 'paid', 'paid', 'pending']);
console.log('Ödeme paneli testleri geçti');
