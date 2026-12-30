// Dolu günler: rezervasyon ve ödeme akışları birbirinin aldığı günleri veremez.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';
import { listPayments } from '../src/odeme.js';
import { cancelReservation } from '../src/rezervasyon.js';
import { ISLETME } from '../assets/js/isletme.js';
import { fakeD1 } from './d1.mjs';
import { approveAndPay } from './siparis.mjs';

const MODERATION = { get: async () => null, put: async () => {}, list: async () => ({ keys: [], list_complete: true }) };
const listing = '11111111-1111-4111-8111-111111111104';
let oid;
globalThis.fetch = async (url, init) => { oid = new URLSearchParams(init.body).get('merchant_oid'); return Response.json({ status: 'success', token: 't' }); };

function setup() {
  const env = { DB: fakeD1(), MODERATION, PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'k', PAYTR_MERCHANT_SALT: 's' };
  const post = (path, body, e = env) => worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify(body) }), e);
  const range = (a, b) => ({ listingId: listing, start: `2099-03-${a}`, end: `2099-03-${b}` });
  return {
    env,
    book: (who, a, b) => post('/api/rezervasyon', { ...range(a, b), name: 'Test Kişi', email: `${who}@example.com`, phone: '+905000000000', terms: true }),
    pay: async (who, a, b, e = env) => {
      const r = await approveAndPay((body) => post('/api/checkout', body, e), { ...range(a, b), buyer: { name: 'Test', surname: 'Kişi', email: `${who}@example.com`, gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' } });
      return { status: r.status, id: oid, error: (await r.json()).error };
    },
    notify: (id, status, total) => worker.fetch(new Request('https://w.test/api/callback', { method: 'POST', body: new URLSearchParams({ merchant_oid: id, status, total_amount: total, hash: createHmac('sha256', 'k').update(`${id}s${status}${total}`).digest('base64') }) }), env),
    age: (id, minutes) => env.DB.sqlite.prepare('UPDATE payments SET created_at = ? WHERE id = ?').run(new Date(Date.now() - minutes * 60000).toISOString(), id),
    busy: async () => (await (await worker.fetch(new Request(`https://w.test/api/rezervasyon/musaitlik?listingId=${listing}`), env)).json()).booked.map((b) => `${b.start.slice(8)}-${b.end.slice(8)}`)
  };
}

{ // Rezervasyonlu günleri başkası ödeyemez, sahibi öder
  const t = setup();
  const code = (await (await t.book('ali', 10, 13)).json()).code;
  const refused = await t.pay('veli', 12, 15);
  assert.equal(refused.status, 409);
  assert.match(refused.error, /dolu/);
  assert.equal((await t.pay('veli', 13, 15)).status, 200); // bitiş gününde başlayan serbest
  const own = await t.pay('Ali', 10, 13);
  assert.equal(own.status, 200);
  await t.notify(own.id, 'success', '495000');
  assert.equal((await t.pay('ali', 10, 13)).status, 409); // aynı günler iki kez ödenmez
  assert.deepEqual(await t.busy(), ['10-13', '13-15']);
  // Ödenmiş rezervasyon iptal edilse de günler iade tamamlanınca açılır
  await cancelReservation(t.env, code);
  assert.equal((await t.book('veli', 10, 13)).status, 409);
  t.env.DB.sqlite.prepare("UPDATE payments SET refund = 'partial' WHERE id = ?").run(own.id);
  assert.equal((await t.book('veli', 10, 13)).status, 409);
  t.env.DB.sqlite.prepare("UPDATE payments SET refund = 'full' WHERE id = ?").run(own.id);
  assert.equal((await t.book('veli', 10, 13)).status, 201);
}
{ // Ödenmiş günler rezerve edilemez; ödeyen kişi edebilir
  const t = setup();
  const { id } = await t.pay('ali', 10, 13);
  await t.notify(id, 'success', '495000');
  assert.equal((await t.book('veli', 11, 12)).status, 409);
  assert.equal((await t.pay('veli', 9, 11)).status, 400); // geçersiz tarih biçimi (2099-03-9)
  assert.equal((await t.pay('veli', '09', 11)).status, 409);
  assert.equal((await t.book('ali', 10, 13)).status, 409); // ödeme gelince rezervasyonu zaten oluştu
}
{ // Açık ödeme ekranı günleri kısa süre tutar; başarısız ya da yarıda kalan ödeme bırakır
  const t = setup();
  const both = await Promise.all([t.pay('ali', 10, 13), t.pay('veli', 10, 13), t.pay('can', 11, 12)]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409, 409]);
  const u = setup();
  const first = await u.pay('ali', 10, 13);
  assert.equal((await u.book('veli', 10, 13)).status, 409);
  assert.equal((await u.pay('ali', 10, 13)).status, 200); // kendi yarım kalan ödemesini yeniden dener
  await u.notify(oid, 'failed', '0');
  assert.equal((await u.pay('veli', 10, 13)).status, 409); // ilk ekran hâlâ açık
  u.age(first.id, 41);
  assert.deepEqual(await u.busy(), []);
  const second = await u.pay('veli', 10, 13);
  assert.equal(second.status, 200);
  await u.notify(second.id, 'success', '495000');
  assert.ok((await listPayments(u.env)).every((p) => !p.clash));
  await u.notify(first.id, 'success', '495000'); // çok geç gelen başarılı sonuç: para alındı, panel uyarır
  assert.deepEqual((await listPayments(u.env)).filter((p) => p.clash).map((p) => p.id).sort(), [first.id, second.id].sort());
}
{ // Test ödemesi gerçek satışta yer tutmaz
  const t = setup();
  const { id } = await t.pay('ali', 10, 13);
  await t.notify(id, 'success', '495000');
  for (const key of Object.keys(ISLETME)) ISLETME[key] = 'dolu'; // künye eksikken gerçek ödeme açılmaz
  assert.equal((await t.pay('veli', 10, 13, { ...t.env, PAYTR_TEST_MODE: '0', DATA_KEY: Buffer.alloc(32, 1).toString('base64') })).status, 200);
}
console.log('Dolu gün testleri geçti');
