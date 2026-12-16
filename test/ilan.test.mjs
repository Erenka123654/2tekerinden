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

const approvedSeller = (email) => ({ id: email, status: 'approved', email, name: 'Test', createdAt: '2026-01-01T00:00:00Z' });
store.set('sellerApps', JSON.stringify({ list: ['ali', 'b', 'c', 'k'].map((n) => approvedSeller(`${n}@example.com`)) }));
const good = { type: 'sale', title: 'Specialized Tarmac SL7', price: 120000, city: 'İzmir', serial: 'zz-1234-aa', note: 'Temiz.', seller: 'Ali Veli', email: 'Ali@Example.com', phone: '+905000000000' };
const send = (extra = {}) => pub('/api/ilan', { method: 'POST', body: { ...good, ...extra } });

// Onaysız satıcı ilan açamaz
assert.equal((await pub('/api/ilan', { method: 'POST', body: { ...good, email: 'yabanci@example.com' } })).status, 403);
assert.equal((await mod('/moderator/api/state').then((r) => r.json())).submissions.length, 0);

// Gönderim
const sent = await send();
assert.equal(sent.status, 201);
const { id } = await sent.json();
assert.equal((await (await pub('/api/ilan/onayli')).json()).listings.length, 0);   // onaysız görünmez
for (const bad of [{ type: 'x' }, { title: 'abc' }, { price: -5 }, { price: 1.5 }, { price: 1e12 }, { city: 'Mars' }, { email: 'a' }, { phone: '1' }, { serial: '<x>' }, { seller: '' }]) {
  assert.equal((await send(bad)).status, 400, JSON.stringify(bad));
}
assert.equal((await pub('/api/ilan', { method: 'POST', body: good, origin: 'https://evil.test' })).status, 403);
assert.equal((await send()).status, 201);
assert.equal((await send()).status, 201);
assert.equal((await send()).status, 429);                                          // e-posta başına 3 bekleyen

// Moderatör görür ve onaylar
const state = await (await mod('/moderator/api/state')).json();
assert.equal(state.submissions.length, 3);
assert.equal(state.submissions[0].email, 'ali@example.com');
assert.equal((await mod('/moderator/api/action', { type: 'approveListing', id })).status, 200);
const open = await (await pub('/api/ilan/onayli')).json();
assert.equal(open.listings.length, 1);
assert.equal(open.listings[0].id, id);
assert.equal(JSON.stringify(open).includes('example.com'), false);                  // kişisel veri sızmaz
assert.equal(JSON.stringify(open).includes('+90500'), false);

// Reddedilen görünmez; çalıntı seri onaylanamaz
const rej = state.submissions[1].id;
assert.equal((await mod('/moderator/api/action', { type: 'rejectListing', id: rej })).status, 200);
assert.equal((await (await pub('/api/ilan/onayli')).json()).listings.length, 1);
await mod('/moderator/api/action', { type: 'stolen', serial: 'ZZ-9999-BB' });
assert.equal((await send({ serial: 'ZZ-9999-BB', email: 'b@example.com' })).status, 409);
const third = state.submissions[2].id;
await mod('/moderator/api/action', { type: 'stolen', serial: 'ZZ-1234-AA' });
assert.equal((await mod('/moderator/api/action', { type: 'approveListing', id: third })).status, 400);
assert.equal((await (await pub('/api/ilan/onayli')).json()).listings.length, 0);   // sonradan çalıntı olan gizlenir
await mod('/moderator/api/action', { type: 'stolen', serial: 'ZZ-1234-AA', remove: true });

// Onaylı kiralık ilan rezerve edilebilir
const rentSent = await send({ type: 'rent', title: 'Kiralik Gravel Bisiklet', price: 900, serial: '', email: 'c@example.com' });
const rentId = (await rentSent.json()).id;
const rentBook = (extra = {}) => pub('/api/rezervasyon', { method: 'POST', body: { listingId: rentId, start: '2099-01-10', end: '2099-01-12', name: 'Test Kisi', email: 'k@example.com', phone: '+905000000001', ...extra } });
assert.equal((await rentBook()).status, 404);                                       // onaylanmadan kiralanamaz
await mod('/moderator/api/action', { type: 'approveListing', id: rentId });
const made = await rentBook();
assert.equal(made.status, 201);
assert.equal((await made.json()).total, 1800);
assert.equal((await rentBook()).status, 409);
console.log('İlan onay testleri geçti');
