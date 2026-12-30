// Cayma, şikâyet ve KVKK başvuruları
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import { closeRequest, listRequests } from '../src/talep.js';
import { fakeD1 } from './d1.mjs';

const MODERATION = { get: async () => null, put: async () => {}, list: async () => ({ keys: [], list_complete: true }) };
const env = { DB: fakeD1(), MODERATION, DATA_KEY: Buffer.alloc(32, 3).toString('base64') };
const send = (body, origin = 'https://w.test') => worker.fetch(new Request('https://w.test/api/talep', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env);
const good = { type: 'cayma', name: 'Ayşe Yılmaz', email: 'ayse@example.com', ref: 'ABC123', message: '' };

const made = await send(good);
assert.equal(made.status, 201);
const { code, createdAt } = await made.json();
assert.match(code, /^[A-Z2-9]{10}$/);
assert.ok(createdAt);
for (const bad of [{ type: 'x' }, { name: 'A' }, { email: 'x' }, { ref: '' }, { type: 'kvkk' }, { message: 'x'.repeat(2001) }]) {
  assert.equal((await send({ ...good, ...bad })).status, 400, JSON.stringify(bad).slice(0, 40));
}
assert.equal((await send(good, 'https://kotu.test')).status, 403);
assert.equal((await worker.fetch(new Request('https://w.test/api/talep'), env)).status, 404);
assert.equal((await listRequests(env)).length, 1);
assert.equal(await closeRequest(env, code), null);
assert.notEqual(await closeRequest(env, code), null);
assert.ok((await listRequests(env, 'AYSE@example.com'))[0].closedAt);
assert.doesNotMatch(JSON.stringify(env.DB.sqlite.prepare('SELECT * FROM requests').all()), /Ayşe|ayse@/); // şifreli
await worker.scheduled({}, env);
assert.equal((await listRequests(env)).length, 1);
env.DB.sqlite.exec("UPDATE requests SET closed_at = '2020-01-01'");
await worker.scheduled({}, env); // üç yıl dolunca silinir
assert.equal((await listRequests(env)).length, 0);
console.log('Başvuru testleri geçti');
