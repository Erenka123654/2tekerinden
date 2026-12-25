import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';
import { putJson } from '../src/vault.js';

const store = new Map();
const MODERATION = {
  get: async (key, type) => { const v = store.get(key); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
  put: async (key, value) => void store.set(key, value),
  delete: async (key) => void store.delete(key),
  list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true })
};
const DB = fakeD1();
const env = { DB, PAYTR_MERCHANT_ID: '123456', PAYTR_MERCHANT_KEY: 'test-key', PAYTR_MERCHANT_SALT: 'test-salt', MODERATION, DATA_KEY: randomBytes(32).toString('base64') };
const sign = (text) => createHmac('sha256', env.PAYTR_MERCHANT_KEY).update(text).digest('base64');
const listing = '11111111-1111-4111-8111-111111111102';
const buyer = { name: 'Test', surname: 'Kişi', email: 'test@example.com', gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' };

let sent; let reply = { status: 'success', token: 'tok' };
globalThis.fetch = async (url, init) => {
  assert.equal(String(url), 'https://www.paytr.com/odeme/api/get-token');
  sent = Object.fromEntries(new URLSearchParams(init.body));
  return Response.json(reply);
};

const post = (body, origin = 'https://w.test', e = env) => worker.fetch(new Request('https://w.test/api/checkout', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), e);
const notify = (oid, status, total, hash = sign(oid + env.PAYTR_MERCHANT_SALT + status + total)) =>
  worker.fetch(new Request('https://w.test/api/callback', { method: 'POST', body: new URLSearchParams({ merchant_oid: oid, status, total_amount: total, hash }) }), env);
const statusOf = async (oid) => (await (await worker.fetch(new Request(`https://w.test/api/siparis?no=${oid}`), env)).json()).status;
let year = 2090; // her sipariş ayrı günlere
const dates = (days) => ({ start: `${year += 1}-05-01`, end: `${year}-05-0${1 + days}` });
const newOrder = async () => { assert.equal((await post({ listingId: listing, ...dates(3), price: 1, buyer })).status, 200); return sent.merchant_oid; };

// Token isteği: tutar sunucudan gelir (kuruş), imza PayTR'nin alan sırasıyla hesaplanır
const ok = await post({ listingId: listing, ...dates(3), price: 1, buyer });
assert.equal((await ok.json()).frameUrl, 'https://www.paytr.com/odeme/guvenli/tok');
assert.equal(sent.payment_amount, '555000');
assert.equal(sent.test_mode, '1');
assert.match(sent.merchant_oid, /^[a-z0-9]{1,64}$/i);
assert.deepEqual(JSON.parse(Buffer.from(sent.user_basket, 'base64').toString()), [['Cervelo Caledonia Kiralama', '1850.00', 3]]);
assert.equal(sent.paytr_token, sign(sent.merchant_id + sent.user_ip + sent.merchant_oid + sent.email + sent.payment_amount + sent.user_basket
  + sent.no_installment + sent.max_installment + sent.currency + sent.test_mode + env.PAYTR_MERCHANT_SALT));
await post({ listingId: listing, ...dates(1), buyer }, undefined, { ...env, PAYTR_TEST_MODE: '0' });
assert.equal(sent.test_mode, '0');

// Hatalı istekler
assert.equal((await post({ listingId: 'yok', buyer })).status, 404);
assert.equal((await post({ listingId: listing, days: 3, buyer })).status, 400); // kiralamada tarih zorunlu
assert.equal((await post({ listingId: listing, ...dates(1), buyer: {} })).status, 400);
assert.equal((await post({}, 'https://kotu.test')).status, 403);
assert.equal((await post({}, undefined, { MODERATION })).status, 500);
reply = { status: 'failed', reason: 'hata' };
assert.equal((await post({ listingId: listing, ...dates(1), buyer })).status, 502);
reply = { status: 'success', token: 'tok' };

// Bildirim: yalnızca geçerli imza siparişi değiştirir
let oid = await newOrder();
assert.equal(await statusOf(oid), 'pending');
assert.equal((await notify(oid, 'success', '555000', 'sahte')).status, 400);
assert.equal(await statusOf(oid), 'pending');
assert.equal(await (await notify(oid, 'success', '555000')).text(), 'OK');
assert.equal(await statusOf(oid), 'paid');
assert.equal(await (await notify(oid, 'failed', '0')).text(), 'OK'); // ödenmiş sipariş geri dönmez
assert.equal(await statusOf(oid), 'paid');
oid = await newOrder();
await notify(oid, 'failed', '0');
assert.equal(await statusOf(oid), 'failed');
oid = await newOrder();
await notify(oid, 'success', '100');
assert.equal(await statusOf(oid), 'mismatch');
assert.notEqual(await (await notify('bilinmeyen', 'success', '1')).text(), 'OK');
assert.ok(![...store.values(), DB.dump()].join().includes(buyer.email)); // DATA_KEY varken alıcı bilgisi düz yazılmaz

// Şifreli moderasyon kaydı da okunur: askıya alınmış ve çalıntı ilan ödenemez
await putJson(env, 'state', { stolenSerials: [], listings: { [listing]: { status: 'suspended' } } });
assert.equal((await post({ listingId: listing, ...dates(1), buyer })).status, 409);
await putJson(env, 'state', { stolenSerials: ['SN-2026-CRV88'], listings: {} });
assert.equal((await post({ listingId: listing, ...dates(1), buyer })).status, 409);

env.ASSETS = { fetch: async () => new Response('site') };
const home = await worker.fetch(new Request('https://w.test/'), env);
assert.equal(await home.clone().text(), 'site');
assert.match(home.headers.get('content-security-policy'), /script-src 'self'; /);
assert.match(home.headers.get('content-security-policy'), /frame-src https:; /);
assert.equal(home.headers.get('x-frame-options'), 'DENY');
console.log('Ödeme testleri geçti');
