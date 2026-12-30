// Moderatör etkinlik ekler ve siler; sitede yalnızca yaklaşanlar görünür.
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import worker from '../src/index.js';
import { fakeD1 } from './d1.mjs';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
globalThis.fetch = async () => Response.json({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] });
const MODERATION = { get: async () => null, put: async () => {}, list: async () => ({ keys: [], list_complete: true }) };
const env = { DB: fakeD1(), TEAM_DOMAIN: 'https://team.cloudflareaccess.com', POLICY_AUD: 'aud1', MODERATION };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const data = `${b64({ alg: 'RS256', kid: 'k1' })}.${b64({ iss: env.TEAM_DOMAIN, aud: ['aud1'], exp: Date.now() / 1000 + 60 })}`;
const jwt = `${data}.${createSign('RSA-SHA256').update(data).sign(privateKey).toString('base64url')}`;
const act = (body, token = jwt) => worker.fetch(new Request('https://w.test/moderator/api/action', { method: 'POST', headers: { Origin: 'https://w.test', 'Cf-Access-Jwt-Assertion': token }, body: JSON.stringify(body) }), env);
const site = async () => (await (await worker.fetch(new Request('https://w.test/api/etkinlik'), env)).json()).events;

const good = { type: 'addEvent', title: 'Sahil Tempo Sürüşü', club: 'Sabah Pelotonu', date: '2099-05-10', time: '07:30', place: 'Göztepe İskele', pace: '', capacity: '24', link: 'https://example.com/katil' };
assert.deepEqual(await site(), []);
assert.equal((await act(good, '')).status, 403); // yalnızca moderatör
assert.equal((await worker.fetch(new Request('https://w.test/api/etkinlik', { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify(good) }), env)).status, 404);
for (const bad of [{ title: 'abc' }, { club: '' }, { date: '2020-01-01' }, { date: '2099-02-30' }, { time: '25:00' }, { place: '' }, { capacity: '0' }, { capacity: '1.5' }, { link: 'javascript:alert(1)' }, { link: 'http://example.com' }]) {
  assert.equal((await act({ ...good, ...bad })).status, 400, JSON.stringify(bad));
}
assert.deepEqual(await site(), []);

const added = await act(good);
assert.equal(added.status, 200);
assert.equal((await added.json()).events.length, 1);
await act({ ...good, title: 'Daha erken sürüş', date: '2099-05-09', capacity: '', link: '' });
const list = await site();
assert.deepEqual(list.map((e) => e.title), ['Daha erken sürüş', 'Sahil Tempo Sürüşü']); // tarih sırası
assert.equal(list[0].capacity, null);
assert.equal(list[1].capacity, 24);

// Günü geçen etkinlik siteden kalkar, panelde kalır
env.DB.sqlite.prepare("UPDATE events SET date = '2020-01-01' WHERE id = ?").run(list[0].id);
assert.equal((await site()).length, 1);
const removed = await act({ type: 'removeEvent', id: list[1].id });
assert.equal((await removed.json()).events.length, 1);
assert.deepEqual(await site(), []);
assert.equal((await act({ type: 'removeEvent', id: list[1].id })).status, 400);
console.log('Etkinlik testleri geçti');
