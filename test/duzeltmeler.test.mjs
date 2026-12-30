// Türkçe arama, çift satıcı hesabı, PayTR kesintisi, saatlik bakım ve uyum sonucu.
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { reviewSellerApp } from '../src/satici.js';
import { insertIf } from '../src/db.js';
import { rowOf } from '../src/satirlar.js';
import { reviewSubmission, listSubmissions } from '../src/ilan.js';
import { checkAuthenticity, checkPart, fitScore, fold } from '../assets/js/uyum.js';
import { fakeD1 } from './d1.mjs';
import { approveAndPay } from './siparis.mjs';

const MODERATION = { get: async () => null, put: async () => {}, list: async () => ({ keys: [], list_complete: true }) };
const newEnv = () => ({ DB: fakeD1(), MODERATION, PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'k', PAYTR_MERCHANT_SALT: 's' });
const post = (env, path, body) => worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify(body) }), env);
const search = async (env, q) => (await (await worker.fetch(new Request(`https://w.test/api/ilan/onayli?ara=${encodeURIComponent(q)}`), env)).json()).listings.length;

{ // Arama Türkçe harflere takılmaz; eski biçimde yazılmış arama metni de çevrilir
  const env = newEnv();
  const listing = { id: 'x1', status: 'pending', type: 'sale', title: 'Cervélo IŞIK Yarış', city: 'İzmir', price: 5, seller: 'Şükrü', serial: '', note: 'Temiz', email: 'a@example.com' };
  assert.ok(await insertIf(env, 'listings', await rowOf.listings(env, listing), '1', []));
  assert.equal(await reviewSubmission(env, 'x1', 'approve'), null);
  for (const q of ['izmir', 'İZMİR', 'IZMIR', 'cervelo', 'ışık', 'isik', 'sukru']) assert.equal(await search(env, q), 1, q);
  assert.equal((await listSubmissions(env, 'İzmir')).length, 1);
  env.DB.sqlite.prepare('UPDATE listings SET search = ?').run('Cervélo IŞIK Yarış İzmir Şükrü'.toLowerCase());
  env.DB.sqlite.exec("DELETE FROM meta WHERE key = 'search_fold'");
  const reopened = { ...env, DB: { ...env.DB } }; // yeni Worker örneği
  for (const q of ['izmir', 'cervelo', 'isik', 'sukru']) assert.equal(await search(reopened, q), 1, `eski kayıt: ${q}`);
}
{ // Reddedilen eski başvuru, yenisi varken onaylanamaz
  const env = newEnv();
  const apply = async () => (await (await post(env, '/api/satici', { name: 'Ali Veli', city: 'Muğla', email: 'ali@example.com', phone: '+905000000000', about: 'Bisiklet satıcısıyım.', password: 'dogru-sifre-2026', adult: true, consent: true, terms: true })).json()).id;
  const first = await apply();
  assert.equal(await reviewSellerApp(env, first, 'reject'), null);
  const second = await apply();
  assert.match(await reviewSellerApp(env, first, 'approve'), /daha yeni/);
  assert.equal(await reviewSellerApp(env, second, 'approve'), null);
  assert.equal(await reviewSellerApp(env, second, 'reject'), null);
  assert.equal(await reviewSellerApp(env, first, 'approve'), null); // tek başına kalınca onaylanır
}
{ // PayTR'ye ulaşılamazsa günler tutulu kalmaz
  const env = newEnv();
  const range = { listingId: '11111111-1111-4111-8111-111111111104', start: '2099-03-10', end: '2099-03-13' };
  const buyer = { name: 'Test', surname: 'Kişi', email: 'a@example.com', gsmNumber: '+905000000000', city: 'İzmir', address: 'Örnek Mahallesi Test Sokak 1' };
  for (const broken of [async () => { throw new TypeError('ağ'); }, async () => new Response('<html>')]) {
    globalThis.fetch = broken;
    assert.equal((await approveAndPay((b) => post(env, '/api/checkout', b), { ...range, buyer })).status, 502);
  }
  assert.deepEqual(env.DB.sqlite.prepare('SELECT DISTINCT status FROM payments').all().map((r) => r.status), ['failed']);
  assert.equal((await post(env, '/api/rezervasyon', { ...range, name: 'Veli', email: 'v@example.com', phone: '+905000000000', terms: true })).status, 201);
  assert.equal((await post(env, '/api/checkout', { ...range, listingId: [range.listingId], buyer })).status, 404);

  // Saatlik bakım süresi dolan kayıtları siler, yenileri bırakır
  env.DB.sqlite.prepare("UPDATE payments SET created_at = '2020-01-01' WHERE seq = 1").run();
  const fit = await post(env, '/api/bikefit', { consent: true, name: 'Ali Veli', rider: { heightCm: 175, inseamCm: 80, style: 'race' } });
  assert.equal(fit.status, 201);
  env.DB.sqlite.exec("UPDATE fits SET updated_at = '2020-01-01'");
  await worker.scheduled({}, env);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM payments').get().n, 1);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM fits').get().n, 0);
}
{ // Ödeme formu test modunu sunucudan öğrenir
  const mode = async (env) => (await (await worker.fetch(new Request('https://w.test/api/moderation'), env)).json()).testMode;
  assert.equal(await mode(newEnv()), true);
  assert.equal(await mode({ ...newEnv(), PAYTR_TEST_MODE: '0' }), false);
}
assert.equal(fold('İIıi Şş'), 'iiii ss');
assert.match(checkAuthenticity('SHİMANO zincir', 'aftermarket'), /shimano/);
assert.equal(checkPart({ kind: 'wheel', position: 'front', brakeType: 'disc', axleFront: 'qr_100' }, { speeds: 11 }).overall, 'unknown'); // fren tipi bilinmiyor: "uyar" denmez
assert.match(fitScore({ heightCm: 180, inseamCm: 85, style: 'race' }, { reachMm: 340, stackMm: 563 }).text, /küçük/);
console.log('Düzeltme testleri geçti');
