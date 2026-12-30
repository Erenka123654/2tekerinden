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

const good = { type: "sale", title: "Specialized Tarmac SL7", price: 120000, city: "İzmir", note: "Temiz." };

// Onaylı satıcı hesabı: başvur, moderatör onaylasın, giriş yap
const PASSWORD = 'dogru-sifre-2026';
await pub('/api/satici', { method: 'POST', body: { name: 'Ali Veli', city: 'İzmir', email: 'Ali@Example.com', phone: '+905000000000', about: 'Bisiklet satıcısıyım.', password: PASSWORD, adult: true, consent: true, terms: true } });
const appId = (await (await mod('/moderator/api/state')).json()).sellerApps[0].id;
await mod('/moderator/api/action', { type: 'approveSellerApp', id: appId });
const loginRes = await pub('/api/satici/giris', { method: 'POST', body: { email: 'ali@example.com', password: PASSWORD } });
assert.equal(loginRes.status, 200);
const cookie = loginRes.headers.get('Set-Cookie').split(';')[0];
const send = (extra = {}) => pub('/api/ilan', { method: 'POST', cookie, body: { ...good, ...extra } });
const approvedList = async () => (await (await pub('/api/ilan/onayli')).json()).listings;

// Bisiklet ilanı geometri + standartlarla
const geo = { frameSize: '54', stackMm: 540, reachMm: 385, topTubeMm: 545, seatAngleDeg: 73.5, standoverMm: 760 };
const bike = { bb: 'bsa', crankSpindle: 'shimano_24', brake: 'flat_mount', maxRotorMm: 160, freehub: 'hg', speeds: 12, electronic: ['di2'] };
const r1 = await send({ geo, bike });
assert.equal(r1.status, 201);
const bikeId = (await r1.json()).id;
// Hatalı geometri / standart reddedilir
assert.equal((await send({ geo: { stackMm: 540 } })).status, 400);            // reach yok
assert.equal((await send({ geo: { stackMm: 9999, reachMm: 385 } })).status, 400);
assert.equal((await send({ geo: { crankMm: 171 } })).status, 400);
assert.equal((await send({ bike: { bb: 'uydurma' } })).status, 400);

// Moderatör ekspertizi: ağırlık, gidon, krank, boğaz, doğrulama
await mod('/moderator/api/action', { type: 'approveListing', id: bikeId });
let out = await approvedList();
assert.equal(out[0].geo.reachMm, 385);
assert.equal(out[0].geoVerified, false);                                         // henüz doğrulanmadı
assert.equal(out[0].bike.bb, 'bsa');
const ex = await mod('/moderator/api/action', { type: 'expertise', id: bikeId, weightKg: '7.4', handlebarMm: 420, stemMm: 100, crankMm: 172.5, expertNote: 'Saha ölçümü', geoVerified: true });
assert.equal(ex.status, 200);
out = await approvedList();
assert.equal(out[0].weightKg, 7.4);
assert.equal(out[0].geo.handlebarMm, 420);
assert.equal(out[0].geo.crankMm, 172.5);
assert.equal(out[0].geo.reachMm, 385);                                           // satıcı geometrisi korunur
assert.equal(out[0].geoVerified, true);
assert.equal(out[0].expertNote, 'Saha ölçümü');
for (const bad of [{ weightKg: 900 }, { crankMm: 171 }, { handlebarMm: 5 }]) {
  assert.equal((await mod('/moderator/api/action', { type: 'expertise', id: bikeId, ...bad })).status, 400, JSON.stringify(bad));
}
assert.equal((await mod('/moderator/api/action', { type: 'expertise', id: 'yok' })).status, 400);

// Yedek parça ilanı
const part = { kind: 'cassette', authenticity: 'original', freehub: 'hg', speeds: 12 };
const p1 = await send({ type: 'part', title: 'Shimano 105 12 vites kaset', part });
assert.equal(p1.status, 201);
assert.equal((await send({ type: 'part', title: 'Shimano 105 12 vites kaset' })).status, 400);                          // parça bilgisi yok
assert.equal((await send({ type: 'part', title: 'Shimano 105 12 vites kaset', part: { ...part, authenticity: undefined } })).status, 400); // beyan yok
const fake = await send({ type: 'part', title: 'Shimano Ultegra kaset', part: { ...part, authenticity: 'aftermarket' } });
assert.equal(fake.status, 400);                                                  // yan sanayi, marka adını orijinalmiş gibi kullanamaz
assert.match((await fake.json()).error, /uyumlu/);
const ok2 = await send({ type: 'part', title: 'Shimano 105 ile uyumlu 12 vites kaset', part: { ...part, authenticity: 'aftermarket' } });
assert.equal(ok2.status, 201);
// Parça ilanına geometri konamaz (yok sayılır) ve ekspertiz uygulanamaz
const partId = (await p1.json()).id;
await mod('/moderator/api/action', { type: 'approveListing', id: partId });
const pub2 = (await approvedList()).find((x) => x.id === partId);
assert.equal(pub2.type, 'part');
assert.equal(pub2.part.freehub, 'hg');
assert.equal(pub2.geo, null);
assert.equal((await mod('/moderator/api/action', { type: 'expertise', id: partId, weightKg: 1 })).status, 400);

// Kişisel veri sızmaz
assert.equal(JSON.stringify(await approvedList()).includes('example.com'), false);
console.log('uyum ilan testleri geçti');
