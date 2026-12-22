import assert from 'node:assert/strict';
import { fitScore, fitTargets, checkPart, validateGeometry, validateBike, validatePart, validateRider, checkAuthenticity } from '../assets/js/uyum.js';

// ---- Geometri doğrulama ----
assert.deepEqual(validateGeometry({ frameSize: '54', stackMm: '540', reachMm: 385 }).value, { frameSize: '54', stackMm: 540, reachMm: 385 });
assert.equal(validateGeometry({ stackMm: 540 }).error, 'Stack ve reach birlikte girilmeli.');
assert.ok(validateGeometry({ stackMm: 5000, reachMm: 385 }).error);
assert.ok(validateGeometry({ crankMm: 171 }).error);
assert.ok(validateGeometry({ frameSize: '<script>' }).error);
assert.equal(validateGeometry(null).value, null);
assert.equal(validateGeometry({ crankMm: 172.5 }).value.crankMm, 172.5);

// ---- Sürücü doğrulama ----
assert.ok(validateRider({ heightCm: 100, inseamCm: 80, style: 'race' }).error);
assert.ok(validateRider({ heightCm: 175, inseamCm: 80, style: 'bmx' }).error);

// ---- Bike fit skoru (175 cm, 79 cm bacak, yarış: hedef reach ≈ 388, stack ≈ 543) ----
const rider = { heightCm: 175, inseamCm: 79, style: 'race' };
let fit = fitScore(rider, { reachMm: 388, stackMm: 543 });
assert.equal(fit.label, 'full'); assert.ok(fit.score >= 90);
fit = fitScore(rider, { reachMm: 400, stackMm: 543 });                       // +12 mm: boğaz ile uyarlanır
assert.equal(fit.label, 'adaptable'); assert.match(fit.text, /daha kısa boğaz/);
fit = fitScore(rider, { reachMm: 372, stackMm: 543 });                       // −16 mm
assert.equal(fit.label, 'adaptable'); assert.match(fit.text, /daha uzun boğaz/);
fit = fitScore(rider, { reachMm: 430, stackMm: 600 });                       // çok büyük
assert.equal(fit.label, 'poor'); assert.match(fit.text, /büyük/);
fit = fitScore(rider, { reachMm: 340, stackMm: 500 });
assert.equal(fit.label, 'poor'); assert.match(fit.text, /küçük/);
fit = fitScore(rider, { reachMm: 388, stackMm: 543, standoverMm: 780 });     // 790 − 780 = 10 mm pay: tehlikeli
assert.equal(fit.label, 'poor'); assert.match(fit.text, /standover/);
assert.equal(fitScore(rider, { reachMm: 388, stackMm: 543, standoverMm: 740 }).label, 'full');
assert.equal(fitScore(null, { reachMm: 388, stackMm: 543 }).label, 'unknown');
assert.equal(fitScore(rider, {}).label, 'unknown');
// stil: endurance daha kısa reach / yüksek stack ister
assert.equal(fitScore({ ...rider, style: 'endurance' }, { reachMm: 378, stackMm: 568 }).label, 'full');
assert.notEqual(fitScore(rider, { reachMm: 378, stackMm: 568 }).label, 'full');
// krank notu: 79 cm bacak ≈ 170 mm. 175 mm bir kademe fark, not yok; 74 cm bacakta 175 mm uyarı verir
assert.equal(fitScore(rider, { reachMm: 388, stackMm: 543, crankMm: 170 }).notes.length, 0);
assert.equal(fitScore(rider, { reachMm: 388, stackMm: 543, crankMm: 175 }).notes.length, 0);
const short = fitScore({ ...rider, inseamCm: 74 }, { reachMm: 388, stackMm: 543, crankMm: 175 });
assert.equal(short.notes.length, 1); assert.match(short.notes[0], /160|165/);

// ---- Profil penceresindeki hedefler skorla aynı kaynaktan gelir ----
const target = fitTargets(rider);
assert.equal(target.seatHeightMm, 698);                                                      // 790 × 0,883
assert.equal(target.standoverMaxMm, 770);
assert.equal(target.crankMm, 170);
for (const style of ['race', 'endurance', 'gravel']) {
  const t = fitTargets({ ...rider, style });
  assert.equal(fitScore({ ...rider, style }, { reachMm: t.reachMm, stackMm: t.stackMm }).score, 100);
}
assert.equal(fitTargets(null), null);
assert.equal(validateBike({ directMount: 'false' }).value.directMount, false);               // "Yok" seçimi bilinmiyor sayılmaz

// ---- Parça doğrulama ----
assert.ok(validatePart({ kind: 'bb', shell: 'bsa', spindle: 'shimano_24' }).error);              // orijinallik beyanı yok
assert.ok(validatePart({ kind: 'xx', authenticity: 'original' }).error);
assert.ok(validatePart({ kind: 'bb', authenticity: 'original', shell: 'yok', spindle: 'shimano_24' }).error);
assert.ok(validatePart({ kind: 'rotor', authenticity: 'original', rotorMm: 150 }).error);
assert.ok(validatePart({ kind: 'cassette', authenticity: 'original', freehub: 'hg', speeds: 9 }).error);
assert.ok(validatePart({ kind: 'wheel', authenticity: 'original', position: 'rear', brakeType: 'disc', axleRear: 'thru_12x142' }).error); // freehub eksik
assert.ok(validatePart({ kind: 'wheel', authenticity: 'original', position: 'set', brakeType: 'disc', axleFront: 'thru_12x100', axleRear: 'thru_12x142', freehub: 'xdr' }).value);

// ---- Orijinallik: yan sanayi, marka adını orijinalmiş gibi kullanamaz ----
assert.ok(checkAuthenticity('Shimano Ultegra kaset', 'aftermarket'));
assert.ok(checkAuthenticity('SRAM GX muadili', 'aftermarket') === null);                         // "muadil" yazılırsa serbest
assert.equal(checkAuthenticity('Shimano 105 ile uyumlu kaset', 'aftermarket'), null);
assert.equal(checkAuthenticity('Shimano Ultegra kaset', 'original'), null);
assert.equal(checkAuthenticity('Rotorua tur lastiği', 'aftermarket'), null);                     // "rotor" kelime içinde geçse de marka değil

// ---- Parça ↔ kadro ----
const bike = { bb: 'bsa', crankSpindle: 'shimano_24', brake: 'flat_mount', maxRotorMm: 160, axleFront: 'thru_12x100', axleRear: 'thru_12x142', freehub: 'hg', speeds: 12, tireClearanceMm: 32, electronic: ['di2'], directMount: true };
const status = (part, b = bike) => checkPart(validatePart({ authenticity: 'original', ...part }).value, b);
assert.equal(status({ kind: 'bb', shell: 'bsa', spindle: 'shimano_24' }).overall, 'ok');
assert.equal(status({ kind: 'bb', shell: 'pf30', spindle: 'shimano_24' }).overall, 'bad');        // kovan uymuyor
assert.equal(status({ kind: 'bb', shell: 'bsa', spindle: 'dub_28_99' }).overall, 'bad');          // mil uymuyor
assert.equal(status({ kind: 'crank', spindle: 'dub_28_99' }).overall, 'bad');
assert.equal(status({ kind: 'brake', mount: 'post_mount' }).overall, 'bad');
assert.equal(status({ kind: 'brake', mount: 'flat_mount' }).overall, 'ok');
assert.equal(status({ kind: 'rotor', rotorMm: 160 }).overall, 'ok');
assert.equal(status({ kind: 'rotor', rotorMm: 180 }).overall, 'bad');
assert.equal(status({ kind: 'rotor', rotorMm: 140 }, { ...bike, brake: 'rim' }).overall, 'bad');
assert.equal(status({ kind: 'cassette', freehub: 'hg', speeds: 12 }).overall, 'ok');
assert.equal(status({ kind: 'cassette', freehub: 'xdr', speeds: 12 }).overall, 'bad');
assert.equal(status({ kind: 'cassette', freehub: 'hg', speeds: 11 }).overall, 'bad');
assert.equal(status({ kind: 'wheel', position: 'set', brakeType: 'disc', axleFront: 'thru_12x100', axleRear: 'thru_12x142', freehub: 'hg' }).overall, 'ok');
assert.equal(status({ kind: 'wheel', position: 'set', brakeType: 'rim', axleFront: 'qr_100', axleRear: 'qr_130', freehub: 'hg' }).overall, 'bad');
assert.equal(status({ kind: 'tire', widthMm: 28 }).overall, 'ok');
assert.equal(status({ kind: 'tire', widthMm: 30 }).overall, 'warn');                              // sınırda
assert.equal(status({ kind: 'tire', widthMm: 35 }).overall, 'bad');
assert.equal(status({ kind: 'groupset', electronic: 'di2', speeds: 12, directMount: true }).overall, 'ok');
assert.equal(status({ kind: 'groupset', electronic: 'etap', speeds: 12 }).overall, 'bad');
assert.equal(status({ kind: 'groupset', electronic: 'mechanical', speeds: 12 }).overall, 'ok');
assert.equal(status({ kind: 'groupset', electronic: 'mechanical', directMount: true }, { ...bike, directMount: false }).overall, 'bad');
// Bilinmeyen bilgi "uyar" sayılmaz
assert.equal(status({ kind: 'bb', shell: 'bsa', spindle: 'shimano_24' }, {}).overall, 'unknown');
assert.equal(status({ kind: 'bb', shell: 'bsa', spindle: 'shimano_24' }, { bb: 'bsa' }).overall, 'unknown');
assert.equal(checkPart(null, bike).overall, 'unknown');

// ---- Fren tipi ve jant ölçüsü ----
assert.equal(validateBike({ brakeType: 'rim' }).value.brake, 'rim');
assert.equal(validateBike({ brake: 'rim' }).value.brakeType, 'rim');                               // eski kayıt
assert.ok(validateBike({ brakeType: 'hydraulic', brake: 'rim' }).error);
assert.ok(validateBike({ brakeType: 'x' }).error);
assert.ok(validateBike({ wheelSize: '29' }).error);
const wheel = { kind: 'wheel', position: 'front', brakeType: 'disc', axleFront: 'thru_12x100', wheelSize: 'w29' };
for (const brakeType of ['hydraulic', 'mechanical']) assert.equal(status(wheel, { brakeType, wheelSize: 'w29' }).checks[0].status, 'ok');
assert.equal(status(wheel, { brakeType: 'rim', brake: 'rim', wheelSize: 'w29' }).overall, 'bad');
assert.equal(status(wheel, { brakeType: 'hydraulic', wheelSize: 'w29' }).overall, 'warn');         // aks bilinmiyor: "uyar" denmez, uyarılır
assert.equal(status(wheel, { brakeType: 'hydraulic', wheelSize: 'w275' }).overall, 'bad');
assert.equal(status({ kind: 'tire', widthMm: 28, wheelSize: 'w26' }, { ...bike, wheelSize: 'w29' }).overall, 'bad');
assert.equal(status({ kind: 'tire', widthMm: 28, wheelSize: 'w29' }, { ...bike, wheelSize: 'w29' }).overall, 'ok');
assert.equal(status({ kind: 'tire', widthMm: 28 }, { ...bike, wheelSize: 'w29' }).overall, 'unknown');
assert.ok(validatePart({ kind: 'tire', authenticity: 'original', widthMm: 28, wheelSize: 'w24' }).error);

// ---- Kaliper bağlantısı ve direct mount profilde sorulmaz: bilinmiyorsa uyarı, "uyar" değil ----
assert.equal(status({ kind: 'brake', mount: 'flat_mount' }, { brakeType: 'hydraulic' }).overall, 'warn');
assert.equal(status({ kind: 'brake', mount: 'rim' }, { brakeType: 'hydraulic' }).overall, 'bad');
assert.equal(status({ kind: 'brake', mount: 'post_mount' }, { brakeType: 'rim', brake: 'rim' }).overall, 'bad');
assert.equal(status({ kind: 'brake', mount: 'rim' }, { brakeType: 'rim', brake: 'rim' }).overall, 'ok');
assert.equal(status({ kind: 'brake', mount: 'flat_mount' }, {}).overall, 'unknown');
assert.equal(status({ kind: 'groupset', electronic: 'mechanical', directMount: true }, { brakeType: 'rim' }).overall, 'warn');

// ---- Aynakol türü ve diş sayısı ----
assert.deepEqual(validateBike({ crankType: 'road', chainring: '52/36T' }).value, { crankType: 'road', chainring: '52/36T' });
assert.ok(validateBike({ crankType: 'mtb1', chainring: '52/36T' }).error);                         // tür ile diş uyuşmuyor
assert.ok(validateBike({ chainring: '99T' }).error);
const crank = (chainring) => ({ kind: 'crank', spindle: 'shimano_24', chainring });
assert.equal(status(crank('50/34T'), { ...bike, chainring: '50/34T' }).overall, 'ok');
assert.equal(status(crank('50/34T'), { ...bike, chainring: '52/36T' }).overall, 'ok');             // ikisi de 2'li
assert.equal(status(crank('32T'), { ...bike, chainring: '42/32/22T' }).overall, 'warn');           // 3'lü → tekli
assert.ok(validatePart({ ...crank('99T'), authenticity: 'original' }).error);

// ---- Bisiklet standardı doğrulama ----
assert.ok(validateBike({ bb: 'uydurma' }).error);
assert.ok(validateBike({ speeds: 9 }).error);
assert.ok(validateBike({ electronic: ['x'] }).error);
assert.deepEqual(validateBike({ bb: 'bsa', electronic: 'di2', directMount: 'true' }).value, { bb: 'bsa', electronic: ['di2'], directMount: true });

console.log('uyum testleri geçti');
