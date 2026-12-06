import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker from '../src/index.js';

const env = { IYZICO_API_KEY: 'test-key', IYZICO_SECRET_KEY: 'test-secret', IYZICO_BASE_URL: 'https://iyzico.test' };
const sign = (text) => createHmac('sha256', env.IYZICO_SECRET_KEY).update(text).digest('hex');
const listing = '11111111-1111-4111-8111-111111111102';
const buyer = { name: 'Test', surname: 'Kisi', email: 'test@example.com', gsmNumber: '+905000000000', identityNumber: '11111111111', city: 'Izmir', address: 'Ornek Mahallesi Test Sokak 1' };

let sent; let tamper = false;
globalThis.fetch = async (url, init) => {
  const path = new URL(url).pathname;
  const decoded = Buffer.from(init.headers.Authorization.split(' ')[1], 'base64').toString();
  assert.equal(decoded, `apiKey:test-key&randomKey:${init.headers['x-iyzi-rnd']}&signature:${sign(init.headers['x-iyzi-rnd'] + path + init.body)}`);
  sent = JSON.parse(init.body);
  if (path.includes('initialize')) {
    return Response.json({ status: 'success', conversationId: sent.conversationId, token: 'tok', paymentPageUrl: 'https://pay.test/x', signature: sign(`${sent.conversationId}:tok`) });
  }
  const r = { status: 'success', paymentStatus: 'SUCCESS', paymentId: '1', currency: 'TRY', basketId: `${listing}_3`, conversationId: 'c', paidPrice: '5550.00', price: '5550.00', token: 'tok', fraudStatus: 1 };
  r.signature = sign(`SUCCESS:1:TRY:${r.basketId}:c:5550:5550:tok`);
  if (tamper) r.price = '1';
  return Response.json(r);
};

const post = (body, origin = 'https://w.test') => worker.fetch(new Request('https://w.test/api/checkout', { method: 'POST', headers: { Origin: origin }, body: JSON.stringify(body) }), env);
const callback = () => worker.fetch(new Request('https://w.test/api/callback', { method: 'POST', body: new URLSearchParams({ token: 'tok' }) }), env);

const ok = await post({ listingId: listing, days: 3, price: 1, buyer });
assert.equal(ok.status, 200);
assert.equal(sent.price, '5550');
assert.equal((await post({ listingId: 'yok', buyer })).status, 404);
assert.equal((await post({ listingId: listing, days: 0, buyer })).status, 400);
assert.equal((await post({ listingId: listing, days: 1, buyer: {} })).status, 400);
assert.equal((await post({}, 'https://kotu.test')).status, 403);
assert.match((await callback()).headers.get('location'), /odeme=basarili/);
tamper = true;
assert.match((await callback()).headers.get('location'), /odeme=basarisiz/);
env.ASSETS = { fetch: async () => new Response('site') };
assert.equal(await (await worker.fetch(new Request('https://w.test/'), env)).text(), 'site');
const home = await worker.fetch(new Request('https://w.test/'), env);
assert.match(home.headers.get('content-security-policy'), /script-src 'self'; /);
assert.equal(home.headers.get('x-frame-options'), 'DENY');
console.log('Ödeme testleri geçti');
