import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const DB = fakeD1();
const env = { DB, MODERATION, ASSETS: { fetch: async () => new Response('x') } };
const rent = '11111111-1111-4111-8111-111111111102';
const day = (n) => new Date(Date.now() + (3 * 24 + n * 24) * 3600_000).toISOString().slice(0, 10);
const person = { name: 'Test Kisi', email: 'Test@Example.com', phone: '+90 500 000 00 00', terms: true };
const call = (path, { method = 'GET', body, origin = 'https://w.test' } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, { method, headers: { Origin: origin }, body: body && JSON.stringify(body) }), env);
const book = (start, end, extra = {}) => call('/api/rezervasyon', { method: 'POST', body: { listingId: rent, start, end, ...person, ...extra } });

const ok = await book(day(10), day(13));
assert.equal(ok.status, 201);
const made = await ok.json();
assert.match(made.code, /^[A-Z2-9]{12}$/);
assert.equal(made.total, 1850 * 3);
assert.equal(made.email, 'test@example.com');

assert.equal((await book(day(12), day(15))).status, 409);               // çakışma
assert.equal((await book(day(13), day(14))).status, 201);               // bitişte başlayan serbest
assert.equal((await book('2020-01-01', '2020-01-03')).status, 400);     // geçmiş
assert.equal((await book(day(20), day(20))).status, 400);
assert.equal((await book(day(20), day(400))).status, 400);
assert.equal((await book('2026-02-30', '2026-03-02')).status, 400);
assert.equal((await book(day(30), day(31), { email: 'x' })).status, 400);
assert.equal((await book(day(30), day(31), { terms: undefined })).status, 400);
assert.equal((await book(day(30), day(31), { phone: '12' })).status, 400);
assert.equal((await call('/api/rezervasyon', { method: 'POST', origin: 'https://evil.test', body: {} })).status, 403);
assert.equal((await call('/api/rezervasyon', { method: 'POST', body: { listingId: '11111111-1111-4111-8111-111111111101', start: day(5), end: day(6), ...person } })).status, 404);

assert.equal((await book(day(40), day(41))).status, 201);               // 3. aktif
assert.equal((await book(day(50), day(51))).status, 429);               // limit

const got = await (await call(`/api/rezervasyon/${made.code.toLowerCase()}`)).json();
assert.equal(got.code, made.code);
assert.equal('email' in got || 'phone' in got, false);                  // kişisel veri dönmez
assert.equal((await call('/api/rezervasyon/AAAAAAAAAAAA')).status, 404);
assert.equal((await call('/api/rezervasyon/kisa')).status, 400);

const free = await (await call(`/api/rezervasyon/musaitlik?listingId=${rent}`)).json();
assert.ok(free.booked.some((b) => b.start === day(10)));
assert.equal(JSON.stringify(free).includes('Test'), false);

assert.equal((await call(`/api/rezervasyon/${made.code}/iptal`, { method: 'POST', origin: 'https://evil.test' })).status, 403);
const cancelled = await (await call(`/api/rezervasyon/${made.code}/iptal`, { method: 'POST' })).json();
assert.equal(cancelled.status, 'cancelled');
assert.equal((await book(day(10), day(13))).status, 201);               // iptalden sonra yeniden alınabilir
console.log('Rezervasyon testleri geçti');
