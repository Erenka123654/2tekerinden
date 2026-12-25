import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });

const store = new Map();
const MODERATION = { get: async (k) => (store.has(k) ? JSON.parse(store.get(k)) : null), put: async (k, v) => store.set(k, v), list: async ({ prefix }) => ({ keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }) };
const DB = fakeD1();
const env = { DB, TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims = {}, key = privateKey) => {
  const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60, ...claims })}`;
  return `${data}.${createSign('RSA-SHA256').update(data).sign(key).toString('base64url')}`;
};
const req = (path, { token = jwt(), body, origin = 'https://m.test', e = env } = {}) =>
  worker.fetch(new Request(`https://m.test${path}`, { method: body ? 'POST' : 'GET', headers: { 'Cf-Access-Jwt-Assertion': token, Origin: origin }, body: body && JSON.stringify(body) }), e);

assert.equal((await req('/moderator')).status, 200);
assert.equal((await req('/moderator', { token: '' })).status, 403);
assert.equal((await req('/moderator', { token: jwt({}, other) })).status, 403);
assert.equal((await req('/moderator', { token: jwt({ aud: ['x'] }) })).status, 403);
assert.equal((await req('/moderator', { token: jwt({ exp: 1 }) })).status, 403);
assert.equal((await req('/moderator', { token: jwt({ iss: 'https://evil.test' }) })).status, 403);
assert.equal((await req('/moderator', { e: { MODERATION } })).status, 403);
const flag = { type: 'stolen', serial: 'sn-2026-tcr01' };
assert.equal((await req('/moderator/api/action', { body: flag, origin: 'https://evil.test' })).status, 403);
assert.equal((await req('/moderator/api/action', { body: flag })).status, 200);
assert.equal((await req('/moderator/api/action', { body: { type: 'stolen', serial: '<x>' } })).status, 400);

assert.equal((await req('/moderator/api/state', { token: '' })).status, 403);
assert.equal((await req('/moderator/')).status, 200);
const open = await worker.fetch(new Request('https://m.test/api/moderation'), env);
const data = await open.json();
assert.deepEqual(data.stolenSerials, ['SN-2026-TCR01']);
assert.equal('approvedSellers' in data, false);
const payEnv = { PAYTR_MERCHANT_ID: '1', PAYTR_MERCHANT_KEY: 'a', PAYTR_MERCHANT_SALT: 'b', MODERATION };
const buy = await worker.fetch(new Request('https://m.test/api/checkout', { method: 'POST', headers: { Origin: 'https://m.test' }, body: JSON.stringify({ listingId: '11111111-1111-4111-8111-111111111101' }) }), payEnv);
assert.equal(buy.status, 409);
console.log('Moderatör testleri geçti');
const page = await req('/moderator');
assert.match(page.headers.get('content-security-policy'), /nonce-/);
const nonce = /nonce-([^']+)'/.exec(page.headers.get('content-security-policy'))[1];
assert.ok((await page.text()).includes(`<script nonce="${nonce}">`));
console.log('Başlık testleri geçti');
const listState = await (await req('/moderator/api/state')).json();
assert.ok(Array.isArray(listState.reservations));
assert.equal((await req('/moderator/api/action', { body: { type: 'cancelReservation', code: 'AAAAAAAAAAAA' } })).status, 400);
console.log('Moderatör rezervasyon testleri geçti');
