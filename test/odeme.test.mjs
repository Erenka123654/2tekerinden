import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { getJson, putJson } from '../src/vault.js';
import { ISLETME } from '../assets/js/isletme.js';

const store = new Map();
const MODERATION = {
  get: async (key, type) => { const v = store.get(key); return v === undefined ? null : type === 'json' ? JSON.parse(v) : v; },
  put: async (key, value) => void store.set(key, value),
  delete: async (key) => void store.delete(key)
};
const env = { PAYTR_MERCHANT_ID: '123456', PAYTR_MERCHANT_KEY: 'test-key', PAYTR_MERCHANT_SALT: 'test-salt', MODERATION, DATA_KEY: randomBytes(32).toString('base64') };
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
const day = (n) => new Date(Date.now() + (n + 3) * 86400_000).toISOString().slice(0, 10);
let slot = 0; // her sipariş ayrı tarih ve e-posta kullanır
const period = (days = 3) => { slot += 10; return { listingId: listing, start: day(slot), end: day(slot + days), buyer: { ...buyer, email: `test${slot}@example.com` } }; };
// Önce metinler alınır, sonra onayla ödeme başlatılır
const order = async (body, e = env) => {
  const review = await post(body, undefined, e);
  if (review.status !== 200) return review;
  const { textId } = await review.json();
  return post({ ...body, approve: { preInfo: true, contract: true, textId } }, undefined, e);
};
const reservationOf = async (oid) => (await getJson(env, 'reservations')).list.find((x) => x.orderNo === oid);
const newOrder = async (body = period()) => { assert.equal((await order(body)).status, 200); return sent.merchant_oid; };

// Token isteği: tutar sunucudan gelir (kuruş), imza PayTR'nin alan sırasıyla hesaplanır
const ok = await order({ ...period(), price: 1 });
assert.equal((await ok.json()).frameUrl, 'https://www.paytr.com/odeme/guvenli/tok');
assert.equal(sent.payment_amount, '555000');
assert.equal(sent.test_mode, '1');
assert.match(sent.merchant_oid, /^[a-z0-9]{1,64}$/i);
assert.deepEqual(JSON.parse(Buffer.from(sent.user_basket, 'base64').toString()), [['Cervelo Caledonia Kiralama', '1850.00', 3]]);
assert.equal(sent.paytr_token, sign(sent.merchant_id + sent.user_ip + sent.merchant_oid + sent.email + sent.payment_amount + sent.user_basket
  + sent.no_installment + sent.max_installment + sent.currency + sent.test_mode + env.PAYTR_MERCHANT_SALT));
// Gerçek ödeme: künye ve şifreleme anahtarı tamamlanmadan açılmaz
const live = { ...env, PAYTR_TEST_MODE: '0' };
assert.equal((await order(period(), live)).status, 503);
const blank = { ...ISLETME };
for (const key of Object.keys(ISLETME)) ISLETME[key] = 'dolu';
assert.equal((await order(period(), { ...live, DATA_KEY: undefined })).status, 503);
assert.equal((await order(period(), live)).status, 200);
assert.equal(sent.test_mode, '0');
Object.assign(ISLETME, blank);

// Onaysız ya da farklı metin onayıyla ödeme başlamaz
const draft = period();
sent = undefined;
const review = await (await post(draft)).json();
assert.equal(review.total, 1850 * 3);
assert.ok(review.contract.includes(draft.buyer.address) && review.preInfo.includes('5.550,00 TL'));
assert.equal((await post({ ...draft, approve: { preInfo: true, textId: review.textId } })).status, 400);
assert.equal((await post({ ...draft, end: day(slot + 4), approve: { preInfo: true, contract: true, textId: review.textId } })).status, 409);
assert.equal(sent, undefined);

// Hatalı istekler
assert.equal((await post({ listingId: 'yok', buyer })).status, 404);
assert.equal((await post({ ...period(), end: day(slot) })).status, 400);
assert.equal((await post({ listingId: listing, start: '2020-01-01', end: '2020-01-03', buyer })).status, 400);
assert.equal((await post({ ...period(), buyer: {} })).status, 400);
assert.equal((await post({}, 'https://kotu.test')).status, 403);
assert.equal((await post({}, undefined, { MODERATION })).status, 500);
reply = { status: 'failed', reason: 'hata' };
const refused = period();
assert.equal((await order(refused)).status, 502);
reply = { status: 'success', token: 'tok' };
await newOrder(refused); // PayTR reddedince tarih boşalır

// Dolu tarihe ödeme alınmaz; ödeme sürerken tarih tutulur, gelince kesinleşir
const busy = period();
const held = await newOrder(busy);
const rival = { ...busy, buyer: { ...buyer, email: 'baska@example.com' } };
assert.equal((await post(rival)).status, 409);
assert.equal((await reservationOf(held)).status, 'pending');
await notify(held, 'success', '555000');
assert.equal((await reservationOf(held)).status, 'confirmed');
const paidOrder = await (await worker.fetch(new Request(`https://w.test/api/siparis?no=${held}`), env)).json();
const cancelled = await (await worker.fetch(new Request(`https://w.test/api/rezervasyon/${paidOrder.reservation}/iptal`, { method: 'POST', headers: { Origin: 'https://w.test' } }), env)).json();
assert.equal(cancelled.refundDue, true);

// Başarısız ödeme tarihi boşaltır; tarih başkasına geçtikten sonra gelen ödeme iade gerektirir
const lost = period();
const late = await newOrder(lost);
await notify(late, 'failed', '0');
const winner = await newOrder({ ...lost, buyer: { ...buyer, email: 'baska@example.com' } });
await notify(late, 'success', '555000');
assert.equal((await reservationOf(late)).refundDue, true);
await notify(winner, 'success', '555000');
assert.equal((await reservationOf(winner)).status, 'confirmed');

// Süresi geçen tutma tarihi boşaltır
const expired = period();
const old = await newOrder(expired);
const all = await getJson(env, 'reservations');
all.list.find((x) => x.orderNo === old).holdUntil = Date.now() - 1000;
await putJson(env, 'reservations', all);
assert.equal((await post({ ...expired, buyer: { ...buyer, email: 'baska@example.com' } })).status, 200);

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
assert.ok(![...store.values()].join().includes('@example.com')); // kişisel veri yalnızca şifreli saklanır

// Şifreli moderasyon kaydı da okunur: askıya alınmış ve çalıntı ilan ödenemez
await putJson(env, 'state', { stolenSerials: [], listings: { [listing]: { status: 'suspended' } } });
assert.equal((await post(period())).status, 409);
await putJson(env, 'state', { stolenSerials: ['SN-2026-CRV88'], listings: {} });
assert.equal((await post(period())).status, 409);

env.ASSETS = { fetch: async () => new Response('site') };
const home = await worker.fetch(new Request('https://w.test/'), env);
assert.equal(await home.clone().text(), 'site');
assert.match(home.headers.get('content-security-policy'), /script-src 'self'; /);
assert.match(home.headers.get('content-security-policy'), /frame-src https:; /);
assert.doesNotMatch(home.headers.get('content-security-policy'), /google/);
assert.equal(home.headers.get('x-frame-options'), 'DENY');
console.log('Ödeme testleri geçti');
