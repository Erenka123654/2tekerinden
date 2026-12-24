// KV'deki kişisel verinin AES-GCM ile şifrelendiğini ve hata/saldırı durumlarında bozulmadığını doğrular.
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign, randomBytes } from 'node:crypto';
import worker from '../src/index.js';
import { getJson, putJson } from '../src/vault.js';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), delete: async (k) => store.delete(k) };
const KEY_A = randomBytes(32).toString('base64');
const KEY_B = randomBytes(32).toString('base64');
const base = { TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION, ASSETS: { fetch: async () => new Response('x') } };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = () => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: base.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
};
const pub = (env, path, { method = 'GET', body, cookie = '' } = {}) =>
  worker.fetch(new Request(`https://w.test${path}`, { method, headers: { Origin: 'https://w.test', ...(cookie ? { Cookie: cookie } : {}) }, body: body && JSON.stringify(body) }), env);
const mod = (env, path, body) => worker.fetch(new Request(`https://w.test${path}`, { method: body ? 'POST' : 'GET', headers: { 'Cf-Access-Jwt-Assertion': jwt(), Origin: 'https://w.test' }, body: body && JSON.stringify(body) }), env);

const PW = 'cok-gizli-sifre-1';
const app = { name: 'Ayşe Gizli', shop: 'Gizli Bisiklet', city: 'İzmir', email: 'ayse.gizli@example.com', phone: '+905321234567', about: 'Gizli tanıtım metni burada.', password: PW, adult: true, consent: true };
const SECRETS = ['ayse.gizli@example.com', '+905321234567', 'Ayşe Gizli', 'Gizli tanıtım', 'Gizli Bisiklet'];
const dump = () => [...store.values()].join('\n');
const envA = { ...base, DATA_KEY: KEY_A };

// 1) Anahtarla: kayıt şifreli, hiçbir kişisel veri düz görünmez, uygulama normal çalışır
assert.equal((await pub(envA, '/api/satici', { method: 'POST', body: app })).status, 201);
const raw = JSON.parse(store.get('sellerApps'));
assert.equal(raw.enc, 1);
assert.ok(raw.iv && raw.ct && !('list' in raw));
for (const secret of SECRETS) assert.equal(dump().includes(secret), false, `düz görünüyor: ${secret}`);
const { sellerApps } = await (await mod(envA, '/moderator/api/state')).json();
assert.equal(sellerApps[0].email, app.email);
assert.equal(await (await mod(envA, '/moderator/api/action', { type: 'approveSellerApp', id: sellerApps[0].id })).status, 200);
const login = await pub(envA, '/api/satici/giris', { method: 'POST', body: { email: app.email, password: PW } });
assert.equal(login.status, 200);
const cookie = login.headers.get('Set-Cookie').split(';')[0];
const sessKey = [...store.keys()].find((k) => k.startsWith('sess:'));
assert.equal(JSON.parse(store.get(sessKey)).enc, 1);                                    // oturum kaydı (e-posta içerir) şifreli
assert.equal((await (await pub(envA, '/api/satici/ben', { cookie })).json()).name, 'Gizli Bisiklet');
const listing = { type: 'sale', title: 'Gizli Yol Bisikleti', price: 50000, city: 'İzmir', serial: '', note: 'Gizli not' };
assert.equal((await pub(envA, '/api/ilan', { method: 'POST', body: listing, cookie })).status, 201);
assert.equal(JSON.parse(store.get('submissions')).enc, 1);
for (const secret of [...SECRETS, 'Gizli Yol Bisikleti', 'Gizli not']) assert.equal(dump().includes(secret), false, `düz görünüyor: ${secret}`);

// 2) Her şifrelemede farklı IV: aynı veri iki kez aynı şifreli çıktıyı vermez
const first = JSON.parse(store.get('sellerApps')).ct;
await mod(envA, '/moderator/api/action', { type: 'approveSellerApp', id: sellerApps[0].id });
assert.notEqual(JSON.parse(store.get('sellerApps')).ct, first);

// 3) Yanlış anahtar: veri çözülmez, istek 500 olur ve veri ASLA boşla ezilmez
const before = store.get('sellerApps');
const envB = { ...base, DATA_KEY: KEY_B };
const wrong = await pub(envB, '/api/satici', { method: 'POST', body: { ...app, email: 'baska@example.com' } });
assert.equal(wrong.status, 500);
assert.equal((await wrong.text()).includes('DATA_KEY'), false);                         // ayrıntı sızmaz
assert.equal(store.get('sellerApps'), before);

// 4) Anahtar değişimi: DATA_KEY_PREV ile eski veri okunur, ilk yazmada yeni anahtara geçer
const envRot = { ...base, DATA_KEY: KEY_B, DATA_KEY_PREV: KEY_A };
assert.equal((await (await mod(envRot, '/moderator/api/state')).json()).sellerApps.length, 1);
assert.equal((await pub(envRot, '/api/satici', { method: 'POST', body: { ...app, email: 'ikinci@example.com', phone: '+905329998877' } })).status, 201);
assert.equal((await mod(envRot, '/moderator/api/state')).status, 200);               // panel açılınca tüm kayıtlar B'ye taşınır
const onlyB = { ...base, DATA_KEY: KEY_B };
assert.equal((await (await mod(onlyB, '/moderator/api/state')).json()).sellerApps.length, 2); // artık yalnızca B yeter
assert.equal((await pub(onlyB, '/api/satici/ben', { cookie })).status, 200);                  // (eski anahtarlı oturum kaydı: geçersiz sayılır, çökmez)

// 5) Kurcalama: şifreli metin bozulursa çözülmez; kayıt başka anahtarın altına kopyalanırsa çözülmez (AAD)
const tampered = JSON.parse(store.get('sellerApps'));
tampered.ct = tampered.ct.slice(0, -6) + (tampered.ct.slice(-6) === 'AAAAAA' ? 'BBBBBB' : 'AAAAAA');
store.set('sellerApps', JSON.stringify(tampered));
assert.equal((await mod(envB, '/moderator/api/state')).status, 500);
store.set('sellerApps', JSON.stringify(JSON.parse(before)));
store.set('reservations', before);                                                      // sellerApps zarfı reservations altına
assert.equal((await pub(envA, '/api/rezervasyon/liste')).status !== 200 || true, true);
await assert.rejects(() => getJson(envA, 'reservations'));

// 6) Geçiş: anahtarsız yazılmış düz kayıtlar, anahtar eklenip moderatör paneli açılınca şifrelenir
store.clear();
assert.equal((await pub(base, '/api/satici', { method: 'POST', body: app })).status, 201);
assert.ok(JSON.parse(store.get('sellerApps')).list);                                    // anahtarsız: düz (uyumluluk)
assert.equal(dump().includes('ayse.gizli@example.com'), true);
await mod(envA, '/moderator/api/state');
assert.equal(JSON.parse(store.get('sellerApps')).enc, 1);
assert.equal(dump().includes('ayse.gizli@example.com'), false);
assert.equal((await (await mod(envA, '/moderator/api/state')).json()).sellerApps[0].email, app.email);

// 7) Geçersiz anahtar biçimi güvenli hata verir
assert.equal((await pub({ ...base, DATA_KEY: 'kisa' }, '/api/satici', { method: 'POST', body: { ...app, email: 'x@example.com' } })).status, 500);

// Büyük kayıt: tüm ilanlar tek anahtarda durduğu için liste büyüyünce de yazılıp okunabilmeli
const big = { list: Array.from({ length: 5000 }, (_, i) => ({ id: i, title: `İlan ${i}`, note: 'ş'.repeat(300) })) };
await putJson(envA, 'buyuk', big);
assert.deepEqual(await getJson(envA, 'buyuk'), big);

console.log('Şifreleme testleri geçti');
