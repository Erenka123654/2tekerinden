import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), delete: async (k) => store.delete(k) };
const env = { TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, ASSETS: { fetch: async () => new Response('x') } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const pub = (path, { method = 'GET', body, origin = 'https://w.test', cookie = '' } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, { method, headers: { Origin: origin, ...(cookie ? { Cookie: cookie } : {}) }, body: body && JSON.stringify(body) }), env);
const mod = (path, body) => worker.fetch(new Request(`https://w.test${path}`, { method: body ? 'POST' : 'GET', headers: { 'Cf-Access-Jwt-Assertion': jwt(), Origin: 'https://w.test' }, body: body && JSON.stringify(body) }), env);

const good = { type: 'sale', title: 'Specialized Tarmac SL7', price: 120000, city: 'İzmir', serial: 'zz-1234-aa', note: 'Temiz.', seller: 'Ali Veli', email: 'Ali@Example.com', phone: '+905000000000' };
const PW = 'cok-gizli-sifre-1';
const goodApp = { name: 'Ali Veli', shop: 'Veli Bisiklet', city: 'İzmir', email: 'Ali@Example.com', phone: '+905000000000', about: 'On yıldır bisiklet satıyorum.', password: PW, adult: true, consent: true };
const apply = (extra = {}, origin) => pub('/api/satici', { method: 'POST', body: { ...goodApp, ...extra }, origin });
const login = (email, password, origin) => pub('/api/satici/giris', { method: 'POST', body: { email, password }, origin });
const modAction = (body) => mod('/moderator/api/action', body);

// Başvuru: şifre zorunlu ve doğrulanır
const sent = await apply();
assert.equal(sent.status, 201);
const { id } = await sent.json();
for (const bad of [{ name: 'a' }, { city: 'Mars' }, { email: 'x' }, { phone: '1' }, { about: 'kısa' }, { adult: false }, { consent: undefined }, { shop: 'x'.repeat(81) }, { password: undefined }, { password: 'kisa' }, { password: 'x'.repeat(129) }]) {
  assert.equal((await apply({ email: 'z@example.com', ...bad })).status, 400, JSON.stringify(bad));
}
assert.equal((await apply({}, 'https://evil.test')).status, 403);
assert.equal((await apply()).status, 409);
assert.equal((await pub('/api/satici')).status, 404);

// Şifre/özet hiçbir yerde görünmez; moderatör yalnızca başvuruyu görür
const state = await (await mod('/moderator/api/state')).json();
assert.equal(state.sellerApps.length, 1);
assert.equal(state.sellerApps[0].email, 'ali@example.com');
assert.equal('pw' in state.sellerApps[0], false);
assert.equal(JSON.stringify(state).includes(PW), false);
assert.equal(store.get('sellerApps').includes(PW), false);                        // KV'de düz şifre yok

// Onaydan önce giriş yok (doğru şifre bile): ama hata mesajı yalnızca doğru şifreyle farklı
assert.equal((await login('ali@example.com', 'yanlis-sifre-123')).status, 401);
assert.equal((await login('yok@example.com', PW)).status, 401);
assert.equal((await login('ali@example.com', PW)).status, 403);
assert.equal((await login('ali@example.com', PW, 'https://evil.test')).status, 403);

// Girişsiz ilan yok; onay sonrası giriş çalışır ve çerez güvenli
const listing = { type: 'sale', title: 'Specialized Tarmac SL7', price: 120000, city: 'İzmir', serial: '', note: 'Temiz.', seller: 'Sahte Ad', email: 'baska@example.com', phone: '+905999999999' };
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing })).status, 401);
assert.equal((await modAction({ type: 'approveSellerApp', id: 'yok' })).status, 400);
assert.equal((await modAction({ type: 'approveSellerApp', id })).status, 200);
const ok = await login('ALI@example.com', PW);
assert.equal(ok.status, 200);
assert.equal((await ok.json()).name, 'Veli Bisiklet');
const setCookie = ok.headers.get('Set-Cookie');
for (const part of ['__Host-sat=', 'HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/']) assert.ok(setCookie.includes(part), part);
const cookie = setCookie.split(';')[0];
assert.equal((await pub('/api/satici/ben', { cookie })).status, 200);
assert.equal((await pub('/api/satici/ben')).status, 401);
assert.equal((await pub('/api/satici/ben', { cookie: '__Host-sat=sahte' })).status, 401);

// İlan: kimlik bilgileri hesaptan gelir, istemcinin gönderdiği değerler yok sayılır
const listed = await pub('/api/ilan', { method: 'POST', body: listing, cookie });
assert.equal(listed.status, 201);
const listedId = (await listed.json()).id;
const sub = (await (await mod('/moderator/api/state')).json()).submissions[0];
assert.equal(sub.email, 'ali@example.com');
assert.equal(sub.seller, 'Veli Bisiklet');
assert.equal(sub.phone, '+905000000000');
await modAction({ type: 'approveListing', id: listedId });
const open = await (await pub('/api/ilan/onayli')).json();
assert.equal(open.listings[0].verified, true);
assert.equal(JSON.stringify(open).includes('example.com'), false);

// Çıkış oturumu bitirir
assert.equal((await pub('/api/satici/cikis', { method: 'POST', cookie })).status, 200);
assert.equal((await pub('/api/satici/ben', { cookie })).status, 401);
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing, cookie })).status, 401);

// Onay kaldırılınca eski oturum da işe yaramaz, giriş yapılamaz
const again = await login('ali@example.com', PW);
const cookie2 = again.headers.get('Set-Cookie').split(';')[0];
assert.equal((await modAction({ type: 'rejectSellerApp', id })).status, 200);
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing, cookie: cookie2 })).status, 401);
assert.equal((await pub('/api/ilan/onayli').then((r) => r.json())).listings[0].verified, false);
assert.equal((await login('ali@example.com', PW)).status, 401);

// Reddedilen yeni şifreyle tekrar başvurabilir
assert.equal((await apply({ password: 'yepyeni-sifre-99' })).status, 201);

// Kaba kuvvet kilidi: 5 hatadan sonra doğru şifre bile 15 dakika kabul edilmez
await apply({ email: 'kilit@example.com' });
const lockId = (await (await mod('/moderator/api/state')).json()).sellerApps[0].id;
await modAction({ type: 'approveSellerApp', id: lockId });
for (let i = 0; i < 5; i += 1) assert.equal((await login('kilit@example.com', 'yanlis-deneme-1')).status, 401);
assert.equal((await login('kilit@example.com', PW)).status, 429);

console.log('satici testleri geçti');
