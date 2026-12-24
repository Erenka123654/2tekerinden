// Ana ekrana eklenen sürümün dosyaları sunuluyor mu, uygulama projesi dışarı sızmıyor mu?
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import worker from '../src/index.js';

const env = { ASSETS: { fetch: async () => new Response('site') } };
const get = (path) => worker.fetch(new Request(`https://w.test${path}`), env);

for (const path of ['/manifest.webmanifest', '/sw.js', '/offline', '/assets/icons/icon-192.png']) {
  assert.equal((await get(path)).status, 200, path);
}
for (const path of ['/mobile/package.json', '/mobile/capacitor.config.json', '/mobile/www/index.html']) {
  assert.equal((await get(path)).status, 404, path);
}
assert.ok(readFileSync('.assetsignore', 'utf8').split('\n').includes('mobile'));

const csp = (await get('/')).headers.get('content-security-policy');
assert.match(csp, /manifest-src 'self'/);
assert.match(csp, /worker-src 'self'/);

const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
for (const { src } of manifest.icons) assert.ok(existsSync(`.${src}`), src);
console.log('mobil testleri geçti');
