import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v) };
const env = { TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, ASSETS: { fetch: async () => new Response('x') } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const pub = (path, { method = 'GET', body, origin = 'https://w.test' } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, { method, headers: { Origin: origin }, body: body && JSON.stringify(body) }), env);
const mod = (path, body) => worker.fetch(new Request(`https://w.test${path}`, { method: body ? 'POST' : 'GET', headers: { 'Cf-Access-Jwt-Assertion': jwt(), Origin: 'https://w.test' }, body: body && JSON.stringify(body) }), env);

const good = { type: 'sale', title: 'Specialized Tarmac SL7', price: 120000, city: 'İzmir', serial: 'zz-1234-aa', note: 'Temiz.', seller: 'Ali Veli', email: 'Ali@Example.com', phone: '+905000000000' };
const goodApp = { name: 'Ali Veli', shop: 'Veli Bisiklet', city: 'İzmir', email: 'Ali@Example.com', phone: '+905000000000', about: 'On yıldır bisiklet satıyorum.', adult: true, consent: true };
const apply = (extra = {}, origin) => pub('/api/satici', { method: 'POST', body: { ...goodApp, ...extra }, origin });

// Gönderim ve doğrulama
const sent = await apply();
assert.equal(sent.status, 201);
const { id } = await sent.json();
for (const bad of [{ name: 'a' }, { city: 'Mars' }, { email: 'x' }, { phone: '1' }, { about: 'kısa' }, { adult: false }, { consent: undefined }, { shop: 'x'.repeat(81) }]) {
  assert.equal((await apply({ email: 'z@example.com', ...bad })).status, 400, JSON.stringify(bad));
}
assert.equal((await apply({}, 'https://evil.test')).status, 403);
assert.equal((await apply()).status, 409);                                          // aynı e-posta ikinci kez
assert.equal((await pub('/api/satici')).status, 404);                               // herkese açık liste yok

// Moderatör görür ve onaylar
const state = await (await mod('/moderator/api/state')).json();
assert.equal(state.sellerApps.length, 1);
assert.equal(state.sellerApps[0].email, 'ali@example.com');
assert.equal((await mod('/moderator/api/action', { type: 'approveSellerApp', id: 'yok' })).status, 400);

// Onaylanmadan ilan rozetsiz; onaydan sonra rozetli; kişisel veri sızmaz
const listing = { type: 'sale', title: 'Specialized Tarmac SL7', price: 120000, city: 'İzmir', serial: '', note: 'Temiz.', seller: 'Ali Veli', email: 'ali@example.com', phone: '+905000000000' };
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing })).status, 403);   // onaysız satıcı ilan açamaz
assert.equal((await mod('/moderator/api/action', { type: 'approveSellerApp', id })).status, 200);
const listed = await (await pub('/api/ilan', { method: 'POST', body: listing })).json();
await mod('/moderator/api/action', { type: 'approveListing', id: listed.id });
const open = await (await pub('/api/ilan/onayli')).json();
assert.equal(open.listings[0].verified, true);
assert.equal(JSON.stringify(open).includes('example.com'), false);
assert.equal((await apply()).status, 409);                                          // onaylıyken tekrar başvuru yok

// Onay kaldırılınca rozet gider ve yeni ilan açılamaz; reddedilen tekrar başvurabilir
assert.equal((await mod('/moderator/api/action', { type: 'rejectSellerApp', id })).status, 200);
assert.equal((await (await pub('/api/ilan/onayli')).json()).listings[0].verified, false);
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing })).status, 403);
assert.equal((await apply()).status, 201);

console.log('satici testleri geçti');
