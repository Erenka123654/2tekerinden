// Bike Fit (kadro ↔ sürücü) ve yedek parça uyumluluğu. Tarayıcıda ve Worker'da aynı kod çalışır.
// Hesaplar YAKLAŞIKTIR; bike fit uzmanının ölçümünün yerine geçmez. Üretici geometri değerleri
// bu dosyada YOKTUR: geometriyi satıcı girer, moderatör ekspertizle doğrular (geoVerified).

export const STYLES = { race: 'Yarış', endurance: 'Endurance', gravel: 'Gravel' };
export const BB_SHELLS = { bsa: 'BSA (dişli, 68/73 mm)', t47: 'T47', bb86_92: 'BB86/92 (PressFit)', pf30: 'PF30', bb30: 'BB30' };
export const SPINDLES = { shimano_24: 'Shimano 24 mm', dub_28_99: 'SRAM DUB 28.99 mm', spindle_30: '30 mm (BB30 / özel)' };
// Aynakol: bisiklet türü → o türde yaygın ön dişli kombinasyonları
export const CRANK_TYPES = { road: 'Yol (standart)', road_compact: 'Yol (kompakt)', mtb3: 'Dağ (3’lü)', mtb1: 'Dağ (tekli)', city: 'Şehir / Tur' };
export const CRANK_USE = {
  road: 'Yüksek hız, düz yol ve yarış temposu.',
  road_compact: 'Yokuş ağırlıklı sürüşler ve dayanıklılık.',
  mtb3: 'Dik arazi tırmanışları ve geniş vites aralığı.',
  mtb1: 'Basit vites geçişi, zincir atma riski az.',
  city: 'Yüklü uzun turlar, asfalt ve hafif arazi.'
};
export const CHAINRINGS_BY_TYPE = {
  road: ['53/39T', '52/36T'], road_compact: ['50/34T'], mtb3: ['42/32/22T', '44/32/22T'], mtb1: ['30T', '32T', '34T'], city: ['48/38/28T', '46/30T']
};
export const CHAINRINGS = Object.fromEntries(Object.entries(CHAINRINGS_BY_TYPE).flatMap(([type, list]) => list.map((c) => [c, `${c} · ${CRANK_TYPES[type]}`])));
export const BRAKES = { flat_mount: 'Flat Mount (disk)', post_mount: 'Post Mount (disk)', rim: 'Jant freni (rim)' };
export const BRAKE_TYPES = { hydraulic: 'Hidrolik disk fren', mechanical: 'Mekanik disk fren', rim: 'Jant freni' };
// 29″ ve 700C aynı jant çapıdır (ETRTO 622).
export const WHEEL_SIZES = { w29: '29″ / 700C', w275: '27,5″', w26: '26″' };
export const ROTORS = [140, 160, 180];
export const AXLES_FRONT = { thru_12x100: 'Thru-Axle 12×100', qr_100: 'QR 100 mm' };
export const AXLES_REAR = { thru_12x142: 'Thru-Axle 12×142', qr_130: 'QR 130 mm' };
export const FREEHUBS = { hg: 'Shimano HG', ms: 'Micro Spline', xdr: 'SRAM XDR' };
export const SPEEDS = [10, 11, 12];
export const ELECTRONIC = { mechanical: 'Mekanik', di2: 'Shimano Di2', etap: 'SRAM eTap AXS' };
export const CRANKS = [165, 167.5, 170, 172.5, 175];
export const PART_KINDS = {
  bb: 'Orta göbek (BB)', crank: 'Aynakol', brake: 'Fren kaliperi', rotor: 'Disk rotor',
  cassette: 'Kaset', wheel: 'Jant / tekerlek', tire: 'Lastik', groupset: 'Vites grubu / arka attırıcı'
};
export const AUTHENTICITY = { original: 'Orijinal (üretici ürünü)', aftermarket: 'Yan sanayi / uyumlu' };

// Kataloğa dayalı otomatik geometri doldurma için yer. Üretici verisi doğrulanıp eklenene kadar boştur:
// { 'giant|tcr advanced pro 0 disc': { 'M': { stackMm, reachMm, topTubeMm, seatAngleDeg, standoverMm } } }
export const GEOMETRY_CATALOG = {};
export function lookupGeometry(brand, model, size) {
  const entry = GEOMETRY_CATALOG[`${String(brand).trim().toLowerCase()}|${String(model).trim().toLowerCase()}`];
  return entry?.[String(size).trim().toUpperCase()] || null;
}

// Arama ve karşılaştırma için sadeleştirme: "İzmir", "IZMIR" ve "izmir" aynı olur (İ küçültülünce birleşik nokta bırakır).
export const fold = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');

const has = (v) => v !== undefined && v !== null && v !== '';
const inObj = (obj, v) => typeof v === 'string' && Object.prototype.hasOwnProperty.call(obj, v);

// Alan tanımları: [anahtar, alt, üst]
const GEO_RANGES = [['stackMm', 450, 700], ['reachMm', 330, 500], ['topTubeMm', 480, 680], ['seatAngleDeg', 68, 78], ['standoverMm', 650, 950], ['handlebarMm', 360, 480], ['stemMm', 60, 140]];

// Geometri: yalnızca verilen alanlar döner. { value } ya da { error }
export function validateGeometry(raw) {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return { value: null };
  const out = {};
  if (has(raw.frameSize)) {
    const size = String(raw.frameSize).trim();
    if (!/^[0-9A-Za-z .\/-]{1,12}$/.test(size)) return { error: 'Kadro boyu geçersiz (en fazla 12 karakter).' };
    out.frameSize = size;
  }
  for (const [key, min, max] of GEO_RANGES) {
    if (!has(raw[key])) continue;
    const n = Number(raw[key]);
    if (!Number.isFinite(n) || n < min || n > max) return { error: `${key} ${min}–${max} arasında olmalı.` };
    out[key] = Math.round(n * 10) / 10;
  }
  if (has(raw.crankMm)) {
    const n = Number(raw.crankMm);
    if (!CRANKS.includes(n)) return { error: 'Krank boyu 165 / 167.5 / 170 / 172.5 / 175 mm olmalı.' };
    out.crankMm = n;
  }
  if (has(out.stackMm) !== has(out.reachMm)) return { error: 'Stack ve reach birlikte girilmeli.' };
  return { value: Object.keys(out).length ? out : null };
}

// Bisiklet / kadro standartları. Hepsi isteğe bağlı; bilinmeyen alan kontrolde "bilinmiyor" sayılır.
export function validateBike(raw) {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return { value: null };
  const out = {};
  const pick = (key, table) => {
    if (!has(raw[key])) return null;
    if (!inObj(table, raw[key])) return `${key} geçersiz.`;
    out[key] = raw[key];
    return null;
  };
  for (const [key, table] of [['bb', BB_SHELLS], ['crankSpindle', SPINDLES], ['brake', BRAKES], ['brakeType', BRAKE_TYPES], ['wheelSize', WHEEL_SIZES], ['crankType', CRANK_TYPES], ['chainring', CHAINRINGS], ['axleFront', AXLES_FRONT], ['axleRear', AXLES_REAR], ['freehub', FREEHUBS]]) {
    const error = pick(key, table);
    if (error) return { error };
  }
  if (out.chainring && out.crankType && !CHAINRINGS_BY_TYPE[out.crankType].includes(out.chainring)) return { error: 'Aynakol diş sayısı seçilen türe ait değil.' };
  // Fren tipi ile kaliper bağlantısı çelişemez; jant freni tek başına iki alanı da belirler.
  if (out.brakeType === 'rim') out.brake = 'rim';
  else if (out.brakeType && out.brake === 'rim') return { error: 'Disk frenli kadroda bağlantı "jant freni" olamaz.' };
  else if (out.brake === 'rim') out.brakeType = 'rim';
  if (has(raw.maxRotorMm)) { const n = Number(raw.maxRotorMm); if (!ROTORS.includes(n)) return { error: 'maxRotorMm geçersiz.' }; out.maxRotorMm = n; }
  if (has(raw.speeds)) { const n = Number(raw.speeds); if (!SPEEDS.includes(n)) return { error: 'Vites sayısı 10, 11 ya da 12 olmalı.' }; out.speeds = n; }
  if (has(raw.tireClearanceMm)) { const n = Number(raw.tireClearanceMm); if (!(n >= 23 && n <= 70)) return { error: 'Lastik boşluğu 23–70 mm olmalı.' }; out.tireClearanceMm = n; }
  if (has(raw.electronic)) {
    const list = Array.isArray(raw.electronic) ? raw.electronic : [raw.electronic];
    if (list.length > 3 || !list.every((e) => inObj(ELECTRONIC, e))) return { error: 'Elektronik standart geçersiz.' };
    out.electronic = [...new Set(list)];
  }
  if (has(raw.directMount)) out.directMount = raw.directMount === true || raw.directMount === 'true';
  return { value: Object.keys(out).length ? out : null };
}

// Yedek parça: tür + o türe ait alanlar + orijinallik beyanı (zorunlu).
export function validatePart(raw) {
  if (raw == null || typeof raw !== 'object' || !inObj(PART_KINDS, raw.kind)) return { error: 'Parça türü geçersiz.' };
  if (!inObj(AUTHENTICITY, raw.authenticity)) return { error: 'Orijinallik beyanı zorunlu (orijinal / yan sanayi).' };
  const out = { kind: raw.kind, authenticity: raw.authenticity };
  const need = (key, table, label) => { if (!inObj(table, raw[key])) return `${label} seçin.`; out[key] = raw[key]; return null; };
  const needNum = (key, allowed, label) => { const n = Number(raw[key]); if (!allowed.includes(n)) return `${label} geçersiz.`; out[key] = n; return null; };
  let error = null;
  switch (raw.kind) {
    case 'bb': error = need('shell', BB_SHELLS, 'Kadro (BB kovanı) standardı') || need('spindle', SPINDLES, 'Mil standardı'); break;
    case 'crank': error = need('spindle', SPINDLES, 'Mil standardı'); if (!error && has(raw.crankMm)) error = needNum('crankMm', CRANKS, 'Krank boyu'); if (!error && has(raw.chainring)) error = need('chainring', CHAINRINGS, 'Diş sayısı'); break;
    case 'brake': error = need('mount', BRAKES, 'Montaj tipi'); break;
    case 'rotor': error = needNum('rotorMm', ROTORS, 'Rotor çapı'); break;
    case 'cassette': error = need('freehub', FREEHUBS, 'Freehub') || needNum('speeds', SPEEDS, 'Vites sayısı'); break;
    case 'wheel': {
      if (!['front', 'rear', 'set'].includes(raw.position)) { error = 'Ön / arka / takım seçin.'; break; }
      out.position = raw.position;
      if (!['disc', 'rim'].includes(raw.brakeType)) { error = 'Disk / jant freni seçin.'; break; }
      out.brakeType = raw.brakeType;
      if (has(raw.wheelSize)) error = need('wheelSize', WHEEL_SIZES, 'Jant ölçüsü');
      if (raw.position !== 'rear') error = error || need('axleFront', AXLES_FRONT, 'Ön aks');
      if (!error && raw.position !== 'front') error = need('axleRear', AXLES_REAR, 'Arka aks') || need('freehub', FREEHUBS, 'Freehub');
      break;
    }
    case 'tire': { const n = Number(raw.widthMm); if (!(n >= 23 && n <= 70)) error = 'Lastik genişliği 23–70 mm olmalı.'; else out.widthMm = n; if (!error && has(raw.wheelSize)) error = need('wheelSize', WHEEL_SIZES, 'Jant ölçüsü'); break; }
    case 'groupset': error = need('electronic', ELECTRONIC, 'Vites tipi'); if (!error && has(raw.speeds)) error = needNum('speeds', SPEEDS, 'Vites sayısı'); if (!error) out.directMount = raw.directMount === true || raw.directMount === 'true'; break;
    default: error = 'Parça türü geçersiz.';
  }
  return error ? { error } : { value: out };
}

// Yan sanayi ürün, üretici markasını "orijinal" gibi başlıkta kullanamaz.
const PROTECTED_BRANDS = ['shimano', 'sram', 'campagnolo', 'garmin', 'wahoo', 'rotor', 'fsa', 'praxis', 'enve', 'zipp', 'mavic', 'continental', 'schwalbe', 'vittoria', 'pirelli', 'michelin'];
export function checkAuthenticity(title, authenticity) {
  if (authenticity !== 'aftermarket') return null;
  const text = fold(title);
  if (/uyumlu|compatible|muadil/.test(text)) return null;
  const hit = PROTECTED_BRANDS.find((b) => new RegExp(`(^|[^a-z0-9])${b}([^a-z0-9]|$)`).test(text));
  return hit ? `Yan sanayi ürünün başlığında "${hit}" markası orijinalmiş gibi geçemez. "… ile uyumlu" yazın.` : null;
}

export function validateRider(raw) {
  if (raw == null || typeof raw !== 'object') return { value: null };
  const height = Number(raw.heightCm);
  const inseam = Number(raw.inseamCm);
  if (!(height >= 140 && height <= 210)) return { error: 'Boy 140–210 cm olmalı.' };
  if (!(inseam >= 60 && inseam <= 100)) return { error: 'İç bacak boyu 60–100 cm olmalı.' };
  if (!inObj(STYLES, raw.style)) return { error: 'Sürüş stilini seçin.' };
  return { value: { heightCm: height, inseamCm: inseam, style: raw.style } };
}

// ---- Bike fit uyum skoru ------------------------------------------------------------------
// Hedefler boy ve stile göre kaba oranlardır (yol bisikleti için tipik reach/stack ≈ boy × 2.215 / 3.10).
const STYLE_OFFSET = { race: { reach: 0, stack: 0 }, endurance: { reach: -10, stack: 25 }, gravel: { reach: -5, stack: 30 } };

// Sürücü ölçülerinden yaklaşık hedefler. Skor da profil penceresindeki öneri de buradan hesaplanır.
// Sele yüksekliği (orta göbek merkezi → sele üstü): iç bacak × 0,883 (LeMond yöntemi).
export function fitTargets(rider) {
  if (!rider) return null;
  const off = STYLE_OFFSET[rider.style] || STYLE_OFFSET.race;
  const inseamMm = rider.inseamCm * 10;
  const crankIdeal = inseamMm * 0.216;
  return {
    reachMm: rider.heightCm * 2.215 + off.reach,
    stackMm: rider.heightCm * 3.10 + off.stack,
    seatHeightMm: Math.round(inseamMm * 0.883),
    standoverMaxMm: Math.round(inseamMm - 20),
    crankIdeal,
    crankMm: CRANKS.reduce((a, b) => (Math.abs(b - crankIdeal) < Math.abs(a - crankIdeal) ? b : a))
  };
}

export function fitScore(rider, geo) {
  if (!rider || !geo || !geo.reachMm || !geo.stackMm) return { label: 'unknown', score: null, text: 'Geometri ya da profil eksik.' };
  const target = fitTargets(rider);
  const dr = Math.round(geo.reachMm - target.reachMm);
  const ds = Math.round(geo.stackMm - target.stackMm);
  const score = Math.max(0, Math.round(100 - Math.abs(dr) - Math.max(0, Math.abs(ds) - 20) * 0.5));
  const notes = [];
  if (geo.crankMm) {
    if (Math.abs(geo.crankMm - target.crankIdeal) >= 5) notes.push(`Krank ${geo.crankMm} mm; bacak boyunuza göre yaklaşık ${target.crankMm} mm daha uygun olabilir.`);
  }
  if (geo.standoverMm) {
    const clearance = Math.round(rider.inseamCm * 10 - geo.standoverMm);
    if (clearance < 20) return { label: 'poor', score: Math.min(score, 60), dr, ds, text: `Uyumsuz: standover payı yalnızca ${clearance} mm (en az 20 mm önerilir).`, notes };
  }
  if (score >= 90) return { label: 'full', score, dr, ds, text: 'Tam uyum: kadro boyu ve reach aralığı sürücüye uygun.', notes };
  if (Math.abs(dr) <= 20 && Math.abs(ds) <= 40) {
    const stem = dr === 0 ? '' : dr < 0 ? `${Math.abs(dr)} mm daha uzun boğaz` : `${dr} mm daha kısa boğaz`;
    const spacer = Math.abs(ds) > 20 ? (ds > 0 ? ' ve gidonu alçaltmak için spacer eksiltme' : ' ve gidonu yükseltmek için spacer ekleme') : '';
    return { label: 'adaptable', score, dr, ds, text: `Gidon boğazı ile uyarlanabilir: ${stem}${spacer}.`.replace(': ve', ':'), notes };
  }
  const side = (Math.abs(dr) >= Math.abs(ds) ? dr : ds) > 0 ? 'büyük' : 'küçük'; // farkı büyük olan ölçü belirler
  return { label: 'poor', score, dr, ds, text: `Uyumsuz: kadro sürücüye ${side} (reach farkı ${dr > 0 ? '+' : ''}${dr} mm); diz veya bel açısı için önerilmez.`, notes };
}

// ---- Parça ↔ kadro uyumluluğu -----------------------------------------------------------------
const OK = 'ok';
const BAD = 'bad';
const WARN = 'warn';
const UNK = 'unknown';

function eq(a, b, okText, badText, unkText) {
  if (!has(a) || !has(b)) return { status: UNK, text: unkText };
  return a === b ? { status: OK, text: okText } : { status: BAD, text: badText };
}

// Jant ölçüsü: bisiklette girilmişse karşılaştırılır; ilan belirtmemişse "uyar" denmez.
function sizeCheck(part, b) {
  if (!has(part.wheelSize) && !has(b.wheelSize)) return null;
  if (!has(part.wheelSize)) return { status: UNK, text: 'İlanda jant ölçüsü belirtilmemiş; satıcıya sorun.' };
  return eq(part.wheelSize, b.wheelSize, `${WHEEL_SIZES[part.wheelSize]} ölçüsü uyuyor.`, `Bisikletiniz ${WHEEL_SIZES[b.wheelSize]}; bu parça ${WHEEL_SIZES[part.wheelSize]}.`, 'Jant ölçünüzü girin.');
}
// Diş sayısı tek başına "uymaz" yapmaz; ön dişli adedi değişirse vites kolu ve aktarıcı da değişebilir.
function chainringCheck(mine, theirs) {
  const count = (c) => c.split('/').length;
  if (mine === theirs) return { status: OK, text: `${theirs}, mevcut aynakolunuzla aynı.` };
  if (count(mine) !== count(theirs)) return { status: WARN, text: `Sizinki ${count(mine)} dişlili (${mine}), bu aynakol ${count(theirs)} dişlili (${theirs}); ön vites kolu ve aktarıcı değişimi gerekebilir.` };
  return { status: OK, text: `Sizinki ${mine}, bu aynakol ${theirs}. Zincir boyu ve varsa ön aktarıcı yeniden ayarlanmalı.` };
}
// Kaliper bağlantısı profilde sorulmaz: disk / jant freni ayrımı kesin söylenir, bağlantı tipi için alıcı uyarılır.
function mountCheck(mount, b) {
  const type = b.brakeType || b.brake;
  if (!has(type)) return { status: UNK, text: 'Kadronuzun fren tipini girin.' };
  if ((mount === 'rim') !== (type === 'rim')) return { status: BAD, text: mount === 'rim' ? 'Bu kaliper jant freni içindir; kadronuz diskli.' : 'Bu kaliper disk freni içindir; kadronuz jant frenli.' };
  if (mount === 'rim') return { status: OK, text: 'Jant freni uyuyor.' };
  if (!has(b.brake)) return { status: WARN, text: `Bu kaliper ${BRAKES[mount]} bağlantılıdır; kadronuzun bağlantısının aynı olduğunu satın almadan önce kontrol edin.` };
  return eq(mount, b.brake, 'Montaj tipi uyuyor.', `Kadro ${BRAKES[b.brake]}; bu kaliper ${BRAKES[mount]}.`, '');
}
// Aks profilde sorulmaz: bilinmiyorsa alıcıya neyi kontrol edeceği söylenir.
function axleCheck(partAxle, bikeAxle, table, okText) {
  if (!has(bikeAxle)) return { status: WARN, text: `Tekerlek ${table[partAxle]} aks ister; kadronuzun aksının aynı olduğunu satın almadan önce kontrol edin.` };
  return eq(partAxle, bikeAxle, okText, `Kadro ${table[bikeAxle]}; tekerlek ${table[partAxle]}.`, '');
}

export function checkPart(part, bike) {
  const checks = [];
  const add = (area, result) => checks.push({ area, ...result });
  const b = bike || {};
  const name = (table, key) => table[key] || key;
  if (!part) return { overall: UNK, checks };

  switch (part.kind) {
    case 'bb': {
      add('Orta göbek (BB)', eq(part.shell, b.bb, `Kadro ${name(BB_SHELLS, b.bb)} ile aynı.`, `Kadro ${name(BB_SHELLS, b.bb)}; bu BB ${name(BB_SHELLS, part.shell)} içindir.`, 'Kadronuzun BB standardını girin.'));
      add('Orta göbek (mil)', eq(part.spindle, b.crankSpindle, 'Aynakol mil standardı uyuyor.', `Aynakolunuz ${name(SPINDLES, b.crankSpindle)}; bu BB ${name(SPINDLES, part.spindle)} içindir. Adaptör/özel BB gerekir.`, 'Aynakol mil standardınızı girin.'));
      break;
    }
    case 'crank':
      add('Orta göbek (mil)', eq(part.spindle, b.crankSpindle, 'Mil standardı uyuyor.', `Sizin standardınız ${name(SPINDLES, b.crankSpindle)}; bu aynakol ${name(SPINDLES, part.spindle)}. Uygun BB gerekir.`, 'Mil standardınızı girin.'));
      if (part.chainring && b.chainring) add('Diş sayısı', chainringCheck(b.chainring, part.chainring));
      break;
    case 'brake':
      add('Fren & montaj', mountCheck(part.mount, b));
      break;
    case 'rotor':
      if (b.brake === 'rim') add('Fren & montaj', { status: BAD, text: 'Kadronuz jant frenli; disk rotor takılamaz.' });
      else if (!has(b.maxRotorMm)) add('Fren & montaj', { status: UNK, text: 'Kadronuzun en büyük rotor çapını girin.' });
      else add('Fren & montaj', part.rotorMm <= b.maxRotorMm ? { status: OK, text: `${part.rotorMm} mm rotor kadro sınırı (${b.maxRotorMm} mm) içinde.` } : { status: BAD, text: `Kadro en fazla ${b.maxRotorMm} mm rotor alır; bu ${part.rotorMm} mm.` });
      break;
    case 'cassette':
      add('Freehub & vites', eq(part.freehub, b.freehub, 'Freehub gövdesi uyuyor.', `Tekerleğiniz ${name(FREEHUBS, b.freehub)}; kaset ${name(FREEHUBS, part.freehub)} gerektirir.`, 'Freehub tipinizi girin.'));
      add('Vites sayısı', eq(part.speeds, b.speeds, `${part.speeds} vites uyuyor.`, `Grubunuz ${b.speeds} vites; kaset ${part.speeds} vites.`, 'Vites sayınızı girin.'));
      break;
    case 'wheel': {
      const wantsDisc = part.brakeType === 'disc';
      const brakeKnown = b.brakeType || b.brake;
      if (!has(brakeKnown)) add('Fren & montaj', { status: UNK, text: 'Kadronuzun fren tipini girin.' });
      else add('Fren & montaj', wantsDisc === (brakeKnown !== 'rim') ? { status: OK, text: wantsDisc ? 'Disk freni uyuyor.' : 'Jant freni uyuyor.' } : { status: BAD, text: wantsDisc ? 'Tekerlek diskli; kadronuz jant frenli.' : 'Tekerlek jant frenli; kadronuz diskli.' });
      if (part.axleFront) add('Aks (ön)', axleCheck(part.axleFront, b.axleFront, AXLES_FRONT, 'Ön aks uyuyor.'));
      if (part.axleRear) add('Aks (arka)', axleCheck(part.axleRear, b.axleRear, AXLES_REAR, 'Arka aks uyuyor.'));
      const size = sizeCheck(part, b);
      if (size) add('Jant ölçüsü', size);
      if (part.freehub) add('Freehub & vites', eq(part.freehub, b.freehub, 'Freehub gövdesi uyuyor.', `Mevcut kasetiniz ${name(FREEHUBS, b.freehub)}; tekerlek ${name(FREEHUBS, part.freehub)} gövdeli (gövde değişimi gerekebilir).`, 'Freehub tipinizi girin.'));
      break;
    }
    case 'tire': {
      const size = sizeCheck(part, b);
      if (size) add('Jant ölçüsü', size);
      if (!has(b.tireClearanceMm)) add('Lastik boşluğu', { status: UNK, text: 'Kadronuzun azami lastik boşluğunu girin.' });
      else if (part.widthMm <= b.tireClearanceMm - 4) add('Lastik boşluğu', { status: OK, text: `${part.widthMm} mm lastik, ${b.tireClearanceMm} mm boşluğa rahat sığar.` });
      else if (part.widthMm <= b.tireClearanceMm) add('Lastik boşluğu', { status: WARN, text: `${part.widthMm} mm lastik sınırda (boşluk ${b.tireClearanceMm} mm); çamurluk/şişme payı kalmaz.` });
      else add('Lastik boşluğu', { status: BAD, text: `Kadro en fazla ${b.tireClearanceMm} mm alır; bu lastik ${part.widthMm} mm.` });
      break;
    }
    case 'groupset': {
      const list = Array.isArray(b.electronic) ? b.electronic : [];
      if (!list.length && part.electronic !== 'mechanical') add('Vites grubu & elektronik', { status: UNK, text: 'Kadronuzun desteklediği elektronik grubu girin.' });
      else add('Vites grubu & elektronik', part.electronic === 'mechanical' || list.includes(part.electronic) ? { status: OK, text: `${name(ELECTRONIC, part.electronic)} ile uyumlu.` } : { status: BAD, text: `Kadro ${list.map((e) => name(ELECTRONIC, e)).join(' / ')} için hazır; bu grup ${name(ELECTRONIC, part.electronic)}.` });
      if (has(part.speeds)) add('Vites sayısı', eq(part.speeds, b.speeds, `${part.speeds} vites uyuyor.`, `Mevcut kaset/kol ${b.speeds} vites; bu grup ${part.speeds} vites.`, 'Vites sayınızı girin.'));
      if (part.directMount) add('Direct mount', b.directMount === true ? { status: OK, text: 'Direct mount kulakçık var.' } : b.directMount === false ? { status: BAD, text: 'Kadroda direct mount kulakçık yok.' } : { status: WARN, text: 'Bu arka attırıcı direct mount kulakçık ister; kadronuzda olduğunu satın almadan önce kontrol edin.' });
      break;
    }
    default: break;
  }
  const statuses = checks.map((c) => c.status);
  // Eksik bilgi uyarıdan önce gelir: "warn" sonucu "uyar ama dikkat" demektir.
  const overall = statuses.includes(BAD) ? BAD : statuses.includes(UNK) ? UNK : statuses.includes(WARN) ? WARN : OK;
  return { overall, checks };
}

export const PART_SUMMARY = (part) => {
  if (!part) return '';
  const bits = [];
  const t = (table, key) => table[key] || key;
  if (part.shell) bits.push(t(BB_SHELLS, part.shell));
  if (part.spindle) bits.push(t(SPINDLES, part.spindle));
  if (part.mount) bits.push(t(BRAKES, part.mount));
  if (part.rotorMm) bits.push(`${part.rotorMm} mm rotor`);
  if (part.freehub) bits.push(t(FREEHUBS, part.freehub));
  if (part.speeds) bits.push(`${part.speeds} vites`);
  if (part.axleFront) bits.push(t(AXLES_FRONT, part.axleFront));
  if (part.axleRear) bits.push(t(AXLES_REAR, part.axleRear));
  if (part.wheelSize) bits.push(t(WHEEL_SIZES, part.wheelSize));
  if (part.widthMm) bits.push(`${part.widthMm} mm lastik`);
  if (part.electronic) bits.push(t(ELECTRONIC, part.electronic));
  if (part.directMount) bits.push('Direct mount');
  if (part.chainring) bits.push(part.chainring);
  if (part.crankMm) bits.push(`${part.crankMm} mm krank`);
  return bits.join(' · ');
};

globalThis.Uyum = {
  STYLES, BB_SHELLS, SPINDLES, BRAKES, BRAKE_TYPES, WHEEL_SIZES, CRANK_TYPES, CRANK_USE, CHAINRINGS_BY_TYPE, CHAINRINGS, ROTORS, AXLES_FRONT, AXLES_REAR, FREEHUBS, SPEEDS, ELECTRONIC, CRANKS, PART_KINDS, AUTHENTICITY,
  lookupGeometry, validateGeometry, validateBike, validatePart, validateRider, checkAuthenticity, fitTargets, fitScore, checkPart, PART_SUMMARY
};
