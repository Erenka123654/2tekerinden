// KV'den aktarım, eşzamanlı kayıt, üst sınırlar ve vitrin sayfalaması.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { database, insertIf, totals, underCap } from '../src/db.js';
import { rowOf } from '../src/satirlar.js';
import { putJson } from '../src/vault.js';
import { listSubmissions, reviewSubmission, findApprovedRental } from '../src/ilan.js';
import { listSellerApps } from '../src/satici.js';
import { listFits } from '../src/bikefit.js';
import { fakeD1 } from './d1.mjs';

function setup(extra = {}) {
  const store = new Map();
  const ttl = new Map();
  const MODERATION = {
    get: async (k, type) => (store.has(k) ? (type === 'json' ? JSON.parse(store.get(k)) : store.get(k)) : null),
    put: async (k, v, options) => { store.set(k, v); ttl.set(k, options?.expirationTtl); },
    delete: async (k) => store.delete(k),
    list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true })
  };
  return { store, ttl, env: { MODERATION, DB: fakeD1(), ASSETS: { fetch: async () => new Response('x') }, ...extra } };
}
const call = (env, path, body, headers = {}) => worker.fetch(new Request(`https://w.test${path}`, { method: body ? 'POST' : 'GET', headers: { Origin: 'https://w.test', ...headers }, body: body && JSON.stringify(body) }), env);
const now = new Date().toISOString();
const listing = (n, extra = {}) => ({ id: `ilan-${n}`, status: 'approved', createdAt: now, type: 'sale', title: `Bisiklet ${n}`, seller: 'Ali', note: 'Temiz.', email: 'ali@example.com', phone: '+905000000000', serial: '', price: 1000 + n, city: 'İzmir', geo: null, bike: null, part: null, ...extra });

// 1) Aktarım: canlıdaki listeler eksiksiz geçer; şifreli de düz de olabilir
for (const extra of [{}, { DATA_KEY: randomBytes(32).toString('base64') }]) {
  const { env, store, ttl } = setup(extra);
  const secret = 'a'.repeat(32);
  await putJson(env, 'submissions', { list: [listing(1), listing(2, { status: 'pending' }), listing(3, { type: 'rent' })] });
  await putJson(env, 'sellerApps', { list: [{ id: 's1', status: 'approved', createdAt: now, name: 'Ali', email: 'ali@example.com', pw: { salt: 'x', hash: 'y', iter: 1 } }] });
  await putJson(env, 'reservations', { list: [{ code: 'ABCDEFGHJKLM', listingId: 'ilan-3', title: 'Bisiklet 3', start: '2099-01-10', end: '2099-01-12', days: 2, total: 2, name: 'Ayşe', email: 'a@example.com', phone: '1', status: 'confirmed', createdAt: now, fitRef: 'abc' }] });
  await putJson(env, 'fits', { list: [{ id: secret, ref: 'abc', createdAt: now, updatedAt: now, name: 'Ayşe', rider: { heightCm: 173, inseamCm: 79, style: 'race' }, bike: null }] });
  // Aynı anda gelen ilk istekler aktarımı iki kez yapmaz
  await Promise.all([1, 2, 3].map(() => call(env, '/api/ilan/onayli')));
  assert.deepEqual({ ...(await totals(env)) }, { fits: 1, listings: 3, payments: 0, reservations: 1, sellers: 1 });
  const open = await (await call(env, '/api/ilan/onayli')).json();
  assert.deepEqual(open.listings.map((l) => l.id), ['ilan-3', 'ilan-1']);
  assert.ok(open.listings.every((l) => l.verified));
  assert.deepEqual((await listSubmissions(env)).at(-1), listing(1));
  assert.equal((await listSellerApps(env))[0].pw.salt, 'x');
  assert.equal((await (await call(env, '/api/rezervasyon/ABCDEFGHJKLM')).json()).total, 2);
  assert.deepEqual((await (await call(env, '/api/rezervasyon/musaitlik?listingId=ilan-3')).json()).booked, [{ start: '2099-01-10', end: '2099-01-12' }]);
  assert.equal((await findApprovedRental(env, 'ilan-3')).price, 1003);
  // Sahibinin tarayıcısındaki eski Bike Fit anahtarı çalışmayı sürdürür
  assert.equal((await call(env, '/api/bikefit', { id: secret, name: 'Ayşe Y', consent: true, rider: { heightCm: 174, inseamCm: 79, style: 'race' } })).status, 200);
  assert.equal((await listFits(env))[0].name, 'Ayşe Y');
  // KV kopyası 30 gün yedek kalır, sonra silinir; silinen kayıt geri gelmez
  assert.ok(store.has('submissions'));
  assert.equal(ttl.get('submissions'), 30 * 86400);
  await call(env, '/api/bikefit/sil', { id: secret });
  const { DB, ...rest } = env;
  await database({ ...rest, DB: Object.assign(Object.create(DB), DB) }); // yeni Worker örneği
  assert.equal((await totals(env)).fits, 0);
}

// KV okunamazsa aktarım yapılmış sayılmaz; düzelince eksiksiz tamamlanır
{
  const { env } = setup();
  await putJson(env, 'submissions', { list: [listing(1)] });
  const get = env.MODERATION.get;
  env.MODERATION.get = async () => { throw new Error('KV yok'); };
  assert.equal((await call(env, '/api/ilan/onayli')).status, 500);
  env.MODERATION.get = get;
  assert.equal((await (await call(env, '/api/ilan/onayli')).json()).listings.length, 1);
}

// 2) Aynı anda gelen kayıtların hiçbiri kaybolmaz; aynı tarih iki kişiye verilmez
{
  const { env } = setup();
  const fit = (i) => call(env, '/api/bikefit', { name: `Kişi ${i}`, consent: true, rider: { heightCm: 173, inseamCm: 79, style: 'race' } });
  assert.ok((await Promise.all(Array.from({ length: 50 }, (_, i) => fit(i)))).every((r) => r.status === 201));
  assert.equal((await totals(env)).fits, 50);
  const book = (i) => call(env, '/api/rezervasyon', { listingId: '11111111-1111-4111-8111-111111111102', start: '2099-02-01', end: '2099-02-03', name: `Kişi ${i}`, email: `k${i}@example.com`, phone: '+905000000000', terms: true });
  const codes = (await Promise.all(Array.from({ length: 10 }, (_, i) => book(i)))).map((r) => r.status).sort();
  assert.deepEqual(codes, [201, ...Array(9).fill(409)]);
  // İstek sınırı da aynı anda aşılamaz
  const hits = await Promise.all(Array.from({ length: 30 }, () => call(env, '/api/bikefit', { name: 'x' }, { 'CF-Connecting-IP': '203.0.113.5' })));
  assert.equal(hits.filter((r) => r.status === 429).length, 10);
}

// 3) Üst sınır, sayaç ve silme
{
  const { env } = setup();
  const add = async (n) => insertIf(env, 'listings', await rowOf.listings(env, listing(n)), underCap('listings', 2));
  assert.deepEqual([await add(1), await add(2), await add(3)], [true, true, false]);
  env.DB.sqlite.exec("DELETE FROM listings WHERE id = 'ilan-1'");
  assert.equal(await add(4), true);
  assert.equal((await totals(env)).listings, 2);
}

// 4) Vitrin sayfalaması, süzgeç ve arama; panel eski kaydı aramayla bulur
{
  const { env } = setup();
  await putJson(env, 'submissions', { list: Array.from({ length: 450 }, (_, i) => listing(i, i % 9 ? {} : { type: 'part', city: 'Ankara', title: `IŞIK Kaset ${i}`, serial: `SN-${1000 + i}` })) });
  const get = async (query) => (await call(env, `/api/ilan/onayli?${new URLSearchParams(query)}`)).json();
  const seen = [];
  let page = await get({});
  assert.equal(page.listings.length, 100);
  for (;;) { seen.push(...page.listings.map((l) => l.id)); if (!page.sonraki) break; page = await get({ once: page.sonraki }); }
  assert.equal(new Set(seen).size, 450);
  assert.equal(seen[0], 'ilan-449');
  assert.equal((await get({ tur: 'part' })).listings.length, 50);
  assert.equal((await get({ sehir: 'Ankara', tur: 'sale' })).listings.length, 0);
  assert.deepEqual((await get({ ara: 'IŞIK Kaset 9' })).listings.map((l) => l.id), ['ilan-99', 'ilan-90', 'ilan-9']);
  assert.equal((await get({ ara: "%' OR 1=1 --" })).listings.length, 0);
  assert.equal((await listSubmissions(env)).length, 200);
  assert.ok((await listSubmissions(env, 'sn-1009')).some((l) => l.id === 'ilan-9'));
  // Reddedilen ilanın açık sütunları boşalır
  assert.equal(await reviewSubmission(env, 'ilan-9', 'reject'), null);
  assert.deepEqual({ ...env.DB.sqlite.prepare("SELECT public, search, serial FROM listings WHERE id = 'ilan-9'").get() }, { public: null, search: null, serial: null });
}
console.log('D1 testleri geçti');
