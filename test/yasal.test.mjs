// Künye boşken yasal metinlerde parantezli boş alan değil, "hazırlanıyor" bilgisi görünür.
import assert from 'node:assert/strict';
import { ISLETME, eksikBilgiler } from '../assets/js/isletme.js';
import { onBilgilendirme, mesafeliSozlesme } from '../assets/js/sozlesme.js';

const kinds = ['sale', 'rent', 'service'];
const texts = () => kinds.flatMap((kind) => [onBilgilendirme, mesafeliSozlesme].map((f) => f({ kind, name: 'Örnek', price: 1, total: 1, days: 1, start: '2099-01-01', end: '2099-01-02' }))).join('\n');
const saved = { ...ISLETME };
for (const key of Object.keys(ISLETME)) ISLETME[key] = '';
assert.ok(eksikBilgiler().length > 0);
assert.match(texts(), /Satıcı bilgileri hazırlanıyor/);
assert.doesNotMatch(texts(), /[[\]]|undefined/);
for (const key of Object.keys(ISLETME)) ISLETME[key] = `dolu-${key}`;
assert.deepEqual(eksikBilgiler(), []);
assert.doesNotMatch(texts(), /hazırlanıyor/);
for (const key of ['unvan', 'adres', 'telefon', 'eposta', 'kep', 'vergiNo', 'iadeKargo']) assert.ok(texts().includes(`dolu-${key}`), key);
Object.assign(ISLETME, saved);
console.log('Yasal metin testleri geçti');
