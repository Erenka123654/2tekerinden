import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), delete: async (k) => store.delete(k), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const DB = fakeD1();
const env = { DB, TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, DATA_KEY: randomBytes(32).toString('base64'), ASSETS: { fetch: async () => new Response('x') } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const post = (path, body, { origin = 'https://w.test', headers = {} } = {}) => worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: origin, ...headers }, body: JSON.stringify(body) }), env);
const auth = () => ({ 'Cf-Access-Jwt-Assertion': jwt() });
const state = async () => (await worker.fetch(new Request('https://w.test/moderator/api/state', { headers: auth() }), env)).json();

const rider = { heightCm: 173, inseamCm: 79, style: 'race' };
const good = { name: 'Ayşe  Yılmaz', rider, bike: { brakeType: 'hydraulic', wheelSize: 'w29' }, consent: true };

// Doğrulama: onaysız, adsız, boş, hatalı ölçü ve yabancı Origin kaydedilmez
assert.equal((await post('/api/bikefit', { ...good, consent: false })).status, 400);
assert.equal((await post('/api/bikefit', { ...good, consent: 'true' })).status, 400);
assert.equal((await post('/api/bikefit', { ...good, name: 'A' })).status, 400);
assert.equal((await post('/api/bikefit', { name: 'Ayşe Yılmaz', consent: true })).status, 400);
assert.equal((await post('/api/bikefit', { ...good, rider: { ...rider, heightCm: 20 } })).status, 400);
assert.equal((await post('/api/bikefit', { ...good, bike: { brakeType: 'x' } })).status, 400);
assert.equal((await post('/api/bikefit', good, { origin: 'https://evil.test' })).status, 403);
assert.equal((await worker.fetch(new Request('https://w.test/api/bikefit'), env)).status, 404);   // herkese açık okuma yok
assert.ok(!DB.dump().includes('Ayşe'));

// Kayıt şifreli yazılır; aynı id günceller
const made = await post('/api/bikefit', good);
assert.equal(made.status, 201);
const { id } = await made.json();
assert.match(id, /^[0-9a-f]{32}$/);
assert.equal(JSON.parse(DB.sqlite.prepare('SELECT data FROM fits').get().data).enc, 1);
assert.equal(DB.dump().includes('Yılmaz') || DB.dump().includes(id), false);
assert.equal((await (await post('/api/bikefit', { ...good, id, rider: { ...rider, heightCm: 174 } })).json()).id, id);
assert.notEqual((await (await post('/api/bikefit', { ...good, name: 'Başka Kişi', id: 'f'.repeat(32) })).json()).id, 'f'.repeat(32));

// Rezervasyona bağlanır; panelde görünür ama gizli id sızmaz
const day = (n) => new Date(Date.now() + n * 24 * 3600_000).toISOString().slice(0, 10);
const book = (start, end, fitId) => post('/api/rezervasyon', { listingId: '11111111-1111-4111-8111-111111111102', start, end, name: 'Ayşe Yılmaz', email: 'a@example.com', phone: '+905000000000', terms: true, fitId });
const res = await book(day(20), day(22), id);
assert.equal(res.status, 201);
assert.equal((await res.text()).includes(id), false);
assert.equal((await book(day(30), day(31), { $ne: 1 })).status, 201);                            // bozuk fitId rezervasyonu engellemez
let s = await state();
assert.equal(s.fits.length, 2);
const fit = s.fits.find((f) => f.name === 'Ayşe Yılmaz');
assert.deepEqual(fit.rows.slice(0, 3), [['Boy', '174 cm'], ['İç bacak', '79 cm'], ['Stil', 'Yarış']]);
assert.ok(fit.rows.some(([k, v]) => k === 'Fren' && v === 'Hidrolik disk fren'));
assert.equal(s.reservations.find((r) => r.start === day(20)).fitRef, fit.ref);
assert.equal('fitRef' in s.reservations.find((r) => r.start === day(30)), false);
assert.equal(JSON.stringify(s).includes(id), false);

// Moderatör siler; yetkisiz silemez; ref ile herkese açık uçtan silinemez
assert.equal((await post('/moderator/api/action', { type: 'removeFit', ref: fit.ref })).status, 403);
assert.equal((await post('/api/bikefit/sil', { id: fit.ref })).status, 400);
const other = s.fits.find((f) => f.name === 'Başka Kişi');
assert.equal((await post('/moderator/api/action', { type: 'removeFit', ref: other.ref }, { headers: auth() })).status, 200);
assert.equal((await post('/moderator/api/action', { type: 'removeFit', ref: other.ref }, { headers: auth() })).status, 400);

// Kullanıcı kendi kaydını siler; rezervasyon kalır
assert.equal((await post('/api/bikefit/sil', { id })).status, 200);
s = await state();
assert.equal(s.fits.length, 0);
assert.equal(s.reservations.length, 2);
console.log('Bike Fit kayıt testleri geçti');
