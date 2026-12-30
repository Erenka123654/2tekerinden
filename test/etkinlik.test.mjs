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

// Katılım: kontenjan aşılmaz, aynı telefon iki kez yazılmaz, kişisel veri dışarı çıkmaz
const post = (path, body, origin = 'https://w.test') => worker.fetch(new Request(`https://w.test/api/etkinlik/${path}`, { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env);
await act({ ...good, title: 'İki kişilik sürüş', capacity: '2', date: '2099-06-01' });
const small = (await site()).find((e) => e.capacity === 2).id;
const who = (n, name = 'Ayşe Yılmaz') => ({ eventId: small, name, phone: `0555 000 00 0${n}` });
for (const bad of [{ name: 'A' }, { phone: '123' }]) assert.equal((await post('katil', { ...who(1), ...bad })).status, 400);
assert.equal((await post('katil', who(1), 'https://evil.test')).status, 403);
assert.equal((await post('katil', { ...who(1), eventId: 'yok' })).status, 404);
const first = await post('katil', who(1));
assert.equal(first.status, 201);
const { code } = await first.json();
assert.match((await (await post('katil', { ...who(1), phone: '+905550000001' })).json()).error, /zaten kayıtlı/);
const rush = await Promise.all([2, 3, 4].map((n) => post('katil', who(n))));
assert.deepEqual(rush.map((r) => r.status).sort(), [201, 409, 409]);
const shown = await (await worker.fetch(new Request('https://w.test/api/etkinlik'), env)).text();
assert.equal(JSON.parse(shown).events.find((e) => e.id === small).joined, 2);
assert.doesNotMatch(shown, /Ayşe|555/);
assert.equal((await post('ayril', { code: 'x' })).status, 400);
assert.equal((await post('ayril', { code })).status, 200);
assert.equal((await post('katil', who(5, 'Mehmet Kaya'))).status, 201);
let panel = (await (await act({ type: 'removeEvent', id: 'yok' }).then(() => worker.fetch(new Request('https://w.test/moderator/api/state', { headers: { 'Cf-Access-Jwt-Assertion': jwt } }), env))).json()).events.find((e) => e.id === small);
assert.equal(panel.people.length, 2);
assert.ok(panel.people.some((p) => p.name === 'Mehmet Kaya' && p.phone === '+905550000005'));
assert.equal((await act({ type: 'removeJoin', id: panel.people[0].id })).status, 200);
assert.equal((await act({ type: 'removeJoin', id: panel.people[0].id })).status, 400);
const rows = () => env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM joins').get().n;
assert.equal(rows(), 1);
await act({ type: 'removeEvent', id: small }); // etkinlikle birlikte katılımcı bilgileri de silinir
assert.equal(rows(), 0);
assert.equal((await post('katil', { ...who(6), eventId: list[0].id })).status, 201);
env.DB.sqlite.prepare("UPDATE events SET date = '2020-01-01' WHERE id = ?").run(list[0].id);
await worker.scheduled({}, env); // süresi dolan katılım kaydı
assert.equal(rows(), 0);
assert.equal((await post('katil', { ...who(6), eventId: list[0].id })).status, 404);

// Günü geçen etkinlik siteden kalkar, panelde kalır
env.DB.sqlite.prepare("UPDATE events SET date = '2020-01-01' WHERE id = ?").run(list[0].id);
assert.equal((await site()).length, 1);
const removed = await act({ type: 'removeEvent', id: list[1].id });
assert.equal((await removed.json()).events.length, 1);
assert.deepEqual(await site(), []);
assert.equal((await act({ type: 'removeEvent', id: list[1].id })).status, 400);
console.log('Etkinlik testleri geçti');
{ // DATA_KEY varsa ad ve telefon şifreli yazılır
  const locked = { ...env, DB: fakeD1(), DATA_KEY: Buffer.alloc(32, 7).toString('base64') };
  const mod = (body) => worker.fetch(new Request('https://w.test/moderator/api/action', { method: 'POST', headers: { Origin: 'https://w.test', 'Cf-Access-Jwt-Assertion': jwt }, body: JSON.stringify(body) }), locked);
  const [event] = (await (await mod(good)).json()).events;
  await worker.fetch(new Request('https://w.test/api/etkinlik/katil', { method: 'POST', headers: { Origin: 'https://w.test' }, body: JSON.stringify({ eventId: event.id, name: 'Gizli Kişi', phone: '05551112233' }) }), locked);
  assert.doesNotMatch(JSON.stringify(locked.DB.sqlite.prepare('SELECT * FROM joins').all()), /Gizli|555111/);
}
console.log('Katılım testleri geçti');
