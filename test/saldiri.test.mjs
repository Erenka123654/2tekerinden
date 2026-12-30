// Saldırgan gözüyle: bozuk/devasa girdi, kirletme, yetkisiz erişim, yanlış yöntem, CSRF, başlıklar, bilgi sızıntısı.
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), delete: async (k) => store.delete(k), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const DB = fakeD1();
const env = { DB, TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, DATA_KEY: randomBytes(32).toString('base64'), PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'GIZLI-API-ANAHTARI', PAYTR_MERCHANT_SALT: 'GIZLI-SECRET', ASSETS: { fetch: async () => new Response('site') } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const req = (path, { method = 'GET', body, origin = 'https://w.test', cookie, mod = false, headers = {} } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, { method, body, headers: { ...(origin ? { Origin: origin } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(mod ? { 'Cf-Access-Jwt-Assertion': jwt() } : {}), ...headers } }), env);
const everything = [];
const seen = async (res) => { everything.push(await res.clone().text()); return res; };

const goodApp = { name: 'Ali Veli', shop: 'Veli Bisiklet', city: 'İzmir', email: 'ali@example.com', phone: '+905000000000', about: 'On yıldır bisiklet satıyorum.', password: 'cok-gizli-sifre-1', adult: true, consent: true, terms: true };
const POSTS = ['/api/satici', '/api/satici/giris', '/api/satici/sifre', '/api/satici/cikis', '/api/ilan', '/api/rezervasyon', '/api/rezervasyon/iptal', '/api/bikefit', '/api/bikefit/sil'];

// 1) Bozuk, devasa ve tuhaf gövdeler: asla 5xx, asla çökme
const weird = ['', '{', 'null', '[]', '"x"', '123', '{"a":'.repeat(2000), JSON.stringify({ x: 'A'.repeat(200_000) }), '\u0000\u0001', JSON.stringify({ email: ['a'], password: { $ne: 1 } }), JSON.stringify({ __proto__: { admin: true }, constructor: { prototype: { admin: true } } })];
for (const path of POSTS) {
  for (const body of weird) {
    const res = await seen(await req(path, { method: 'POST', body }));
    assert.ok(res.status < 500, `${path} gövde=${body.slice(0, 20)} → ${res.status}`);
  }
}
assert.equal(({}).admin, undefined);                                                    // prototip kirlenmedi

// 2) Yanlış HTTP yöntemleri
for (const method of ['PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
  for (const path of ['/api/satici', '/api/satici/giris', '/api/ilan', '/api/rezervasyon']) {
    const res = await seen(await req(path, { method }));
    assert.ok([400, 403, 404, 405].includes(res.status), `${method} ${path} → ${res.status}`);
  }
}

// 3) Sahte Origin / Origin yok: durum değiştiren hiçbir uç kabul etmez (CSRF)
for (const origin of ['https://evil.test', 'https://w.test.evil.test', 'null', false]) {
  for (const path of ['/api/satici', '/api/satici/giris', '/api/satici/sifre', '/api/ilan']) {
    const res = await seen(await req(path, { method: 'POST', origin, body: JSON.stringify(goodApp) }));
    assert.equal(res.status, 403, `${path} origin=${origin}`);
  }
}
assert.equal(store.size, 0);                                                            // hiçbir şey yazılmadı

// 4) Moderatör: kimliksiz, sahte token, GET/POST/OPTIONS, tüm alt yollar
for (const path of ['/moderator', '/moderator/', '/moderator/api/state', '/moderator/api/action', '/moderator/..%2fapi/ilan', '/moderator/%2e%2e/x']) {
  for (const method of ['GET', 'POST']) {
    const res = await seen(await req(path, { method, body: method === 'POST' ? '{"type":"approveSellerApp","id":"1"}' : undefined }));
    assert.ok([401, 403, 404].includes(res.status), `${method} ${path} → ${res.status}`);
    const forged = await seen(await req(path, { method, headers: { 'Cf-Access-Jwt-Assertion': 'a.b.c' } }));
    assert.ok([401, 403, 404].includes(forged.status), `sahte JWT ${path}`);
  }
}
// Moderatör başlık bazlı yetki atlatma denemeleri
for (const headers of [{ 'X-Forwarded-For': '127.0.0.1' }, { 'X-Real-IP': '127.0.0.1' }, { 'Cf-Access-Authenticated-User-Email': 'admin@x.com' }, { 'X-Original-URL': '/moderator' }]) {
  assert.equal((await seen(await req('/moderator/api/state', { headers }))).status, 403);
}

// 5) Girdi içinde XSS/enjeksiyon: depolanır ama API yalnızca JSON döner ve içerik tipi güvenli
await req('/api/satici', { method: 'POST', body: JSON.stringify({ ...goodApp, name: '<img src=x onerror=alert(1)>', about: '<script>alert(1)</script> bisiklet uzmanıyım' }) });
const state = await req('/moderator/api/state', { mod: true });
assert.match(state.headers.get('Content-Type'), /application\/json/);
assert.equal(state.headers.get('X-Content-Type-Options'), 'nosniff');
const apps = (await state.json()).sellerApps;
assert.ok(apps.length <= 1);

// 6) Oturum çerezi: tahmin/sabitleme/biçim bozma
for (const cookie of ['__Host-sat=', '__Host-sat=../../x', '__Host-sat=' + 'A'.repeat(5000), '__Host-sat=sahte; __Host-sat=sahte2', 'sat=1', '__Host-sat=%00']) {
  const res = await seen(await req('/api/satici/ben', { cookie }));
  assert.equal(res.status, 200);
  assert.equal((await res.json()).name, null, cookie.slice(0, 30));
  assert.equal((await req('/api/ilan', { method: 'POST', cookie, body: '{}' })).status, 401);
}

// 7) Yol hileleri ve gizli dosyalar
for (const path of ['/src/index.js', '/src/vault.js', '/wrangler.toml', '/package.json', '/test/saldiri.test.mjs', '/.git/config', '/.env', '/.dev.vars', '/README.md', '//src/index.js', '/assets/../src/index.js', '/assets/%2e%2e/src/index.js', '/assets/..%2fsrc%2findex.js', '/index.html/../wrangler.toml', '/%2e%2e/wrangler.toml', '/assets/js/app.js%00.png']) {
  const res = await seen(await req(path));
  assert.ok([400, 404].includes(res.status), `${path} → ${res.status}`);
}

// 8) Güvenlik başlıkları her yanıtta (404/403/400/500 dahil)
for (const path of ['/', '/yok', '/api/yok', '/moderator', '/api/satici/ben']) {
  const res = await req(path);
  for (const h of ['Content-Security-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Strict-Transport-Security', 'Referrer-Policy', 'Permissions-Policy']) {
    assert.ok(res.headers.get(h), `${path} → ${h} eksik`);
  }
  assert.match(res.headers.get('Content-Security-Policy'), /frame-ancestors 'none'|default-src 'none'/);
}
assert.equal((await req('/api/satici/ben')).headers.get('Cache-Control'), 'no-store');

// 9) Sızıntı: hiçbir yanıt gizli anahtar, iç yol, yığın izi ya da veri anahtarı içermez
const bad = Object.assign({}, env, { DATA_KEY: randomBytes(32).toString('base64') });
const broken = await worker.fetch(new Request('https://w.test/api/satici/giris', { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify({ email: 'ali@example.com', password: 'x'.repeat(20) }) }), bad);
everything.push(await broken.text());
const blob = everything.join('\n');
for (const needle of ['GIZLI-API-ANAHTARI', 'GIZLI-SECRET', 'DATA_KEY', env.DATA_KEY, '/home/', 'node_modules', 'at async', 'at Object', 'wrangler.toml']) assert.equal(blob.includes(needle), false, `sızıntı: ${needle}`);

// 10) Kayıt akışı sahte bir "onaylı" alanıyla yükseltilemez
const sneaky = await req('/api/satici', { method: 'POST', body: JSON.stringify({ ...goodApp, email: 'gizli@example.com', status: 'approved', id: 'x', pw: 'x', pwChangedAt: 1, mustChange: false, role: 'admin' }) });
assert.equal(sneaky.status, 201);
const rec = (await (await req('/moderator/api/state', { mod: true })).json()).sellerApps.find((a) => a.email === 'gizli@example.com');
assert.equal(rec.status, 'pending');
assert.notEqual(rec.id, 'x');
assert.equal('role' in rec, false);
assert.equal((await req('/api/satici/giris', { method: 'POST', body: JSON.stringify({ email: 'gizli@example.com', password: 'cok-gizli-sifre-1' }) })).status, 403); // onaysız giriş yok

console.log('Saldırı testleri geçti');
