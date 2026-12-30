import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), delete: async (k) => store.delete(k), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const DB = fakeD1();
const env = { DB, TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, ASSETS: { fetch: async () => new Response('x') } };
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
const goodApp = { name: 'Ali Veli', shop: 'Veli Bisiklet', city: 'İzmir', email: 'Ali@Example.com', phone: '+905000000000', about: 'On yıldır bisiklet satıyorum.', password: PW, adult: true, consent: true, terms: true };
const apply = (extra = {}, origin) => pub('/api/satici', { method: 'POST', body: { ...goodApp, ...extra }, origin });
const login = (email, password, origin) => pub('/api/satici/giris', { method: 'POST', body: { email, password }, origin });
const modAction = (body) => mod('/moderator/api/action', body);

// Başvuru: şifre zorunlu ve doğrulanır
const sent = await apply();
assert.equal(sent.status, 201);
const { id } = await sent.json();
for (const bad of [{ name: 'a' }, { city: 'Mars' }, { email: 'x' }, { phone: '1' }, { about: 'kısa' }, { adult: false }, { consent: undefined }, { terms: undefined }, { kind: 'x' }, { kind: 'esnaf' }, { kind: 'tacir', legalName: 'Veli Ltd.', address: 'Örnek Mah. No 1', taxNo: '1234567890' }, { shop: 'x'.repeat(81) }, { password: undefined }, { password: 'kisa' }, { password: 'x'.repeat(129) }]) {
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
assert.equal(DB.dump().includes(PW), false);                                      // düz şifre saklanmaz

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
const meOf = async (opts) => (await (await pub('/api/satici/ben', opts)).json()).name;
assert.equal(await meOf({ cookie }), 'Veli Bisiklet');
assert.equal(await meOf(), null);
assert.equal(await meOf({ cookie: '__Host-sat=sahte' }), null);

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
assert.equal(await meOf({ cookie }), null);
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


// Şifre değiştirme: yanlış mevcut şifre reddedilir, başarılı değişimde eski oturumlar kapanır
await apply({ email: 'sifre@example.com', password: PW, name: 'Sifre Sahibi' });
const pwId = (await (await mod('/moderator/api/state')).json()).sellerApps.find((a) => a.email === 'sifre@example.com').id;
await modAction({ type: 'approveSellerApp', id: pwId });
const s1 = (await login('sifre@example.com', PW)).headers.get('Set-Cookie').split(';')[0];
const s2 = (await login('sifre@example.com', PW)).headers.get('Set-Cookie').split(';')[0];
const change = (body, cookie) => pub('/api/satici/sifre', { method: 'POST', body, cookie });
assert.equal((await change({ current: PW, next: 'yeni-sifre-12345' })).status, 401);                 // girişsiz
assert.equal((await change({ current: 'yanlis', next: 'yeni-sifre-12345' }, s1)).status, 400);
assert.equal((await change({ current: PW, next: 'kisa' }, s1)).status, 400);
assert.equal((await change({ current: PW, next: PW }, s1)).status, 400);
assert.equal((await pub('/api/satici/sifre', { method: 'POST', body: { current: PW, next: 'yeni-sifre-12345' }, cookie: s1, origin: 'https://evil.test' })).status, 403);
const changed = await change({ current: PW, next: 'yeni-sifre-12345' }, s1);
assert.equal(changed.status, 200);
const s3 = changed.headers.get('Set-Cookie').split(';')[0];
assert.equal(await meOf({ cookie: s2 }), null);                                                       // diğer cihaz atıldı
assert.equal(await meOf({ cookie: s1 }), null);
assert.equal(await meOf({ cookie: s3 }), 'Veli Bisiklet');                                             // yenilenen oturum geçerli
assert.equal((await login('sifre@example.com', PW)).status, 401);
assert.equal((await login('sifre@example.com', 'yeni-sifre-12345')).status, 200);

// Moderatör sıfırlaması: geçici şifre yalnızca yanıtta, eski şifre/oturum biter, ilan açmak için önce değiştirilmeli
assert.equal((await modAction({ type: 'resetSellerPassword', id: 'yok' })).status, 400);
assert.equal((await modAction({ type: 'resetSellerPassword', id: id })).status, 400);                 // onaysız satıcı
const reset = await (await modAction({ type: 'resetSellerPassword', id: pwId })).json();
assert.match(reset.tempPassword, /^[A-Za-z0-9]{16}$/);
assert.equal(DB.dump().includes(reset.tempPassword), false);            // düz şifre saklanmaz
assert.equal('pw' in reset.sellerApps.find((a) => a.id === pwId), false);
assert.equal(await meOf({ cookie: s3 }), null);
assert.equal((await login('sifre@example.com', 'yeni-sifre-12345')).status, 401);
const tempLogin = await login('sifre@example.com', reset.tempPassword);
assert.equal(tempLogin.status, 200);
assert.equal((await tempLogin.json()).mustChange, true);
const tempCookie = tempLogin.headers.get('Set-Cookie').split(';')[0];
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing, cookie: tempCookie })).status, 403);
const final = await change({ current: reset.tempPassword, next: 'son-sifrem-98765' }, tempCookie);
assert.equal(final.status, 200);
const finalCookie = final.headers.get('Set-Cookie').split(';')[0];
assert.equal((await pub('/api/ilan', { method: 'POST', body: listing, cookie: finalCookie })).status, 201);

// IP başına sınır: gerçek trafikte CF-Connecting-IP vardır; 6. kayıt isteği 429 olur, PayTR bildirimi sınırlanmaz
const fromIp = (path, ip, body = {}) => worker.fetch(new Request(`https://w.test${path}`, { method: 'POST', headers: { Origin: 'https://w.test', 'CF-Connecting-IP': ip }, body: JSON.stringify(body) }), env);
const codes = [];
for (let i = 0; i < 7; i += 1) codes.push((await fromIp('/api/satici', '203.0.113.7')).status);
assert.deepEqual(codes.map((c) => c === 429), [false, false, false, false, false, true, true]);
assert.equal((await fromIp('/api/satici', '203.0.113.8')).status !== 429, true);                      // başka IP etkilenmez
for (let i = 0; i < 25; i += 1) assert.notEqual((await fromIp('/api/callback', '203.0.113.9')).status, 429);
assert.equal((await pub('/api/satici/ben')).headers.get('X-Robots-Tag'), 'noindex, nofollow');
assert.equal((JSON.stringify([...store.keys()]) + DB.dump()).includes('203.0.113'), false);                         // IP düz yazılmaz

console.log('satici testleri geçti');
