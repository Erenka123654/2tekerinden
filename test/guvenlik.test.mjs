// Saldırı senaryoları: kimlik doğrulama atlatma, yol hileleri, enjeksiyon, CSRF, başlıklar.
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign, createHmac, createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const stranger = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
globalThis.fetch = async () => Response.json({ keys: [jwk] });

const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const ASSETS = { fetch: async () => new Response('site', { status: 200 }) };
const DB = fakeD1();
const env = { DB, TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, ASSETS, PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'k', PAYTR_MERCHANT_SALT: 's' };
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
const claims = (over = {}) => ({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60, ...over });
const rs = (c = claims(), key = privateKey, head = { alg: 'RS256', kid: 'k1' }) => {
  const data = `${b64(head)}.${b64(c)}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(key).toString('base64url')}`;
};
const call = (path, { method = 'GET', token, body, origin, e = env, headers = {} } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, {
    method, body,
    headers: { ...(token ? { 'Cf-Access-Jwt-Assertion': token } : {}), ...(origin ? { Origin: origin } : {}), ...headers }
  }), e);

const ENDPOINTS = ['/moderator', '/moderator/', '/moderator/api/state'];

// 1) Token olmadan veya sahte tokenla yönetici uçlarına erişim
const hs = (() => { const d = `${b64({ alg: 'HS256', kid: 'k1' })}.${b64(claims())}`; return `${d}.${createHmac('sha256', JSON.stringify(jwk)).update(d).digest('base64url')}`; })();
const none = `${b64({ alg: 'none', kid: 'k1' })}.${b64(claims())}.`;
const good = rs();
const [h, p, s] = good.split('.');
const forged = {
  'token yok': undefined,
  'alg=none': none,
  'HS256 karışıklığı': hs,
  'başka anahtarla imza': rs(claims(), stranger.privateKey),
  'imzasız': `${h}.${p}.`,
  'yük değiştirilmiş': `${h}.${b64(claims({ aud: ['aud1'], email: 'x@y.z', exp: Date.now() / 1000 + 99999 }))}.${s}`,
  'süresi geçmiş': rs(claims({ exp: 1 })),
  'nbf gelecekte': rs(claims({ nbf: Date.now() / 1000 + 3600 })),
  'yanlış aud': rs(claims({ aud: ['baska'] })),
  'aud dizi değil, yanlış': rs(claims({ aud: 'baska' })),
  'yanlış iss': rs(claims({ iss: 'https://evil.cloudflareaccess.com' })),
  'bilinmeyen kid': rs(claims(), privateKey, { alg: 'RS256', kid: 'x' }),
  'dört parça': `${good}.fazla`,
  'çöp': 'abc'
};
for (const path of ENDPOINTS) {
  for (const [name, token] of Object.entries(forged)) {
    assert.equal((await call(path, { token })).status, 403, `${path} ← ${name}`);
  }
  assert.equal((await call(path, { token: good })).status, 200, `${path} ← geçerli`);
}
for (const e of [{ ...env, TEAM_DOMAIN: '' }, { ...env, POLICY_AUD: '' }, { ...env, TEAM_DOMAIN: undefined }]) {
  assert.equal((await call('/moderator', { token: good, e })).status, 403, 'ayar eksikse kapalı kalmalı');
}
// aud dizisinde birden çok değer
assert.equal((await call('/moderator', { token: rs(claims({ aud: ['x', 'aud1'] })) })).status, 200);

// 2) Yol hileleri: yönetici sayfası hiçbir yazımla token'sız açılmamalı
const PAGE_MARK = 'Moderatör Konsolu';
for (const path of ['/moderator/../moderator', '/moderator/%2e%2e/moderator', '/moderator//api/state', '/MODERATOR', '/Moderator', '/moderator%2Fapi%2Fstate', '/moderator;x', '/moderator/api/state/', '/moderator/api/../api/state']) {
  const r = await call(path);
  const text = await r.text();
  assert.ok(!text.includes(PAGE_MARK) && !text.includes('stolenSerials') && !text.includes('"reservations"'), `${path} yönetici verisi sızdırdı`);
}
for (const method of ['PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
  assert.notEqual((await call('/moderator/api/action', { method, token: good, origin: 'https://w.test' })).status, 200, method);
}

// 3) CSRF / Origin
const act = JSON.stringify({ type: 'stolen', serial: 'AB-1234' });
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, body: act })).status, 403);                               // Origin yok
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, body: act, origin: 'https://evil.test' })).status, 403);
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, body: act, origin: 'null' })).status, 403);
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, body: act, origin: 'https://w.test.evil.test' })).status, 403);
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, body: act, origin: 'https://w.test' })).status, 200);
for (const path of ['/api/checkout', '/api/rezervasyon', '/api/ilan']) {
  assert.equal((await call(path, { method: 'POST', body: '{}' })).status, 403, `${path} Origin yok`);
  assert.equal((await call(path, { method: 'POST', body: '{}', origin: 'https://evil.test' })).status, 403, `${path} yabancı Origin`);
}
assert.equal((await call('/api/rezervasyon/AAAAAAAAAAAA/iptal', { method: 'POST', origin: 'https://evil.test' })).status, 403);

// 4) Enjeksiyon: prototip anahtarları, JSON bombası, çok büyük gövde
for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
  const r = await call('/api/checkout', { method: 'POST', origin: 'https://w.test', body: JSON.stringify({ listingId: key, buyer: {} }) });
  assert.equal(r.status, 404, key);
  const q = await call(`/api/rezervasyon/musaitlik?listingId=${key}`);
  assert.equal(q.status, 404, key);
}
const big = JSON.stringify({ title: 'x'.repeat(50_000) });
for (const path of ['/api/checkout', '/api/rezervasyon', '/api/ilan']) {
  assert.equal((await call(path, { method: 'POST', origin: 'https://w.test', body: big })).status, 400, `${path} büyük gövde`);
}
assert.equal((await call('/moderator/api/action', { method: 'POST', token: good, origin: 'https://w.test', body: big })).status, 400);
assert.ok([400, 401].includes((await call('/api/ilan', { method: 'POST', origin: 'https://w.test', body: '{"__proto__":{"admin":true}}' })).status));
assert.equal(({}).admin, undefined);
assert.equal((await call('/api/ilan', { method: 'POST', origin: 'https://w.test', body: '[[[[' })).status, 400);

// 5) Rezervasyon kodu tahmini ve biçim kontrolü
for (const code of ['', 'short', '..%2F..%2Fstate', 'AAAAAAAAAAAA', 'a'.repeat(200), '%00%00']) {
  const r = await call(`/api/rezervasyon/${code}`);
  assert.ok([400, 404].includes(r.status), code);
}

// 6) Sızıntı: açık uçlar kişisel veri vermez
await call('/api/ilan', { method: 'POST', origin: 'https://w.test', body: JSON.stringify({ type: 'sale', title: 'Test ilan basligi', price: 10, city: 'İzmir', note: 'x', seller: 'Satici', email: 'gizli@example.com', phone: '+905001112233' }) });
for (const path of ['/api/moderation', '/api/ilan/onayli', '/api/rezervasyon/musaitlik?listingId=11111111-1111-4111-8111-111111111102']) {
  const text = await (await call(path)).text();
  assert.ok(!text.includes('gizli@example.com') && !text.includes('+90500'), path);
}

// 7) Güvenlik başlıkları her yanıt türünde
for (const path of ['/', '/api/moderation', '/api/yok', '/moderator', '/bilinmeyen']) {
  const r = await call(path, { token: path === '/moderator' ? good : undefined });
  assert.match(r.headers.get('content-security-policy'), /default-src 'none'/, path);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/, path);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff', path);
  assert.equal(r.headers.get('x-frame-options'), 'DENY', path);
  assert.ok(r.headers.get('strict-transport-security'), path);
  assert.ok(r.headers.get('referrer-policy'), path);
}
assert.ok(!/unsafe-inline.*script|script-src[^;]*unsafe/.test((await call('/')).headers.get('content-security-policy')));
assert.equal((await call('/api/moderation')).headers.get('access-control-allow-origin'), null);   // CORS açık değil
const m1 = (await call('/moderator', { token: good })).headers.get('content-security-policy');
const m2 = (await call('/moderator', { token: good })).headers.get('content-security-policy');
assert.notEqual(m1, m2, 'her yanıtta farklı nonce');

// 7b) CSP: satır içi stil yok, https: çerçeve yalnızca ödeme sayfasında; HTTP isteği HTTPS'e yönlenir
const csp = async (path) => (await call(path)).headers.get('content-security-policy');
for (const path of ['/', '/index.html', '/rezervasyon', '/kvkk', '/offline', '/api/yok', '/bilinmeyen', '/assets/js/app.js']) {
  assert.ok(!(await csp(path)).includes('unsafe-inline'), path);
  assert.match(await csp(path), ['/', '/index.html'].includes(path) ? /frame-src https:/ : /frame-src 'none'/, path);
}
const offlineHash = createHash('sha256').update(readFileSync('offline.html', 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1]).digest('base64');
assert.ok((await csp('/offline')).includes(`'sha256-${offlineHash}'`), `src/index.js OFFLINE_STYLE şu olmalı: 'sha256-${offlineHash}'`);
const missing = await call('/bilinmeyen');
assert.ok(missing.headers.get('content-security-policy').includes(`'nonce-${(await missing.text()).match(/nonce="([^"]+)"/)[1]}'`));
const plain = await worker.fetch(new Request('http://w.test/rezervasyon?a=1'), env);
assert.equal(plain.status, 308);
assert.equal(plain.headers.get('location'), 'https://w.test/rezervasyon?a=1');
assert.equal((await worker.fetch(new Request('http://localhost:8787/'), env)).status, 200);

// 8) Kaynak kod taraması
for (const f of [...readdirSync('.').filter((f) => f.endsWith('.html')), ...readdirSync('assets/js').map((f) => `assets/js/${f}`)]) {
  const text = readFileSync(f, 'utf8');
  assert.ok(!/\sstyle=["']/.test(text) && (f === 'offline.html' || !text.includes('<style')), `${f}: satır içi stil CSP tarafından engellenir, styles.css içinde sınıf kullanın`);
}
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { if (['node_modules', '.git', '.wrangler'].includes(f)) continue; const p = join(d, f); const st = lstatSync(p); if (st.isSymbolicLink()) continue; st.isDirectory() ? walk(p) : files.push(p); } })('.');
const source = files.filter((f) => !f.startsWith('test/') && /\.(js|html|toml|md|json)$/.test(f));
for (const f of source) {
  const text = readFileSync(f, 'utf8');
  assert.ok(!/PAYTR_MERCHANT_(ID|KEY|SALT)\s*=\s*["'][^"']+["']/.test(text), `${f}: gömülü anahtar`);
  assert.ok(!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(text), `${f}: özel anahtar`);
  assert.ok(!/\beval\(|new Function\(|document\.write\(/.test(text), `${f}: tehlikeli çağrı`);
}
assert.ok(!readFileSync('src/page.js', 'utf8').includes('innerHTML'), 'yönetici sayfası innerHTML kullanmamalı');
assert.ok(!files.some((f) => /\.dev\.vars$|\.env$/.test(f)), 'gizli dosya reponun içinde');
assert.ok(readFileSync('.gitignore', 'utf8').includes('.dev.vars'));
// Kaynak kod ve yapılandırma dosyaları dışarı sunulmaz
for (const path of ['/wrangler.toml', '/package.json', '/README.md', '/src/page.js', '/src/odeme.js', '/test/ilan.test.mjs', '/.git/config', '/.assetsignore', '/assets/../src/index.js', '/assets/js/../../wrangler.toml']) {
  assert.equal((await call(path)).status, 404, path);
}
for (const path of ['/', '/index.html', '/rezervasyon', '/rezervasyon.html', '/kvkk', '/kvkk.html', '/iletisim', '/kosullar', '/sozlesme', '/iade.html', '/robots.txt', '/assets/js/app.js', '/assets/css/styles.css']) {
  assert.equal((await call(path)).status, 200, path);
}
console.log('Güvenlik testleri geçti');
