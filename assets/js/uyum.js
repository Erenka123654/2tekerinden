// Bike Fit (kadro ↔ sürücü) ve yedek parça uyumluluğu. Tarayıcıda ve Worker'da aynı kod çalışır.
// Hesaplar YAKLAŞIKTIR; bike fit uzmanının ölçümünün yerine geçmez. Üretici geometri değerleri
// bu dosyada YOKTUR: geometriyi satıcı girer, moderatör ekspertizle doğrular (geoVerified).

export const STYLES = { race: 'Yarış', endurance: 'Endurance', gravel: 'Gravel' };
export const BB_SHELLS = { bsa: 'BSA (dişli, 68/73 mm)', t47: 'T47', bb86_92: 'BB86/92 (PressFit)', pf30: 'PF30', bb30: 'BB30' };
export const SPINDLES = { shimano_24: 'Shimano 24 mm', dub_28_99: 'SRAM DUB 28.99 mm', spindle_30: '30 mm (BB30 / özel)' };
export const BRAKES = { flat_mount: 'Flat Mount (disk)', post_mount: 'Post Mount (disk)', rim: 'Jant freni (rim)' };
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
  for (const [key, table] of [['bb', BB_SHELLS], ['crankSpindle', SPINDLES], ['brake', BRAKES], ['axleFront', AXLES_FRONT], ['axleRear', AXLES_REAR], ['freehub', FREEHUBS]]) {
    const error = pick(key, table);
    if (error) return { error };
  }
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
    case 'crank': error = need('spindle', SPINDLES, 'Mil standardı'); if (!error && has(raw.crankMm)) error = needNum('crankMm', CRANKS, 'Krank boyu'); break;
    case 'brake': error = need('mount', BRAKES, 'Montaj tipi'); break;
    case 'rotor': error = needNum('rotorMm', ROTORS, 'Rotor çapı'); break;
    case 'cassette': error = need('freehub', FREEHUBS, 'Freehub') || needNum('speeds', SPEEDS, 'Vites sayısı'); break;
    case 'wheel': {
      if (!['front', 'rear', 'set'].includes(raw.position)) { error = 'Ön / arka / takım seçin.'; break; }
      out.position = raw.position;
      if (!['disc', 'rim'].includes(raw.brakeType)) { error = 'Disk / jant freni seçin.'; break; }
      out.brakeType = raw.brakeType;
      if (raw.position !== 'rear') error = error || need('axleFront', AXLES_FRONT, 'Ön aks');
      if (!error && raw.position !== 'front') error = need('axleRear', AXLES_REAR, 'Arka aks') || need('freehub', FREEHUBS, 'Freehub');
      break;
    }
    case 'tire': { const n = Number(raw.widthMm); if (!(n >= 23 && n <= 70)) error = 'Lastik genişliği 23–70 mm olmalı.'; else out.widthMm = n; break; }
    case 'groupset': error = need('electronic', ELECTRONIC, 'Vites tipi'); if (!error && has(raw.speeds)) error = needNum('speeds', SPEEDS, 'Vites sayısı'); if (!error) out.directMount = raw.directMount === true || raw.directMount === 'true'; break;
    default: error = 'Parça türü geçersiz.';
  }
  return error ? { error } : { value: out };
}

// Yan sanayi ürün, üretici markasını "orijinal" gibi başlıkta kullanamaz.
const PROTECTED_BRANDS = ['shimano', 'sram', 'campagnolo', 'garmin', 'wahoo', 'rotor', 'fsa', 'praxis', 'enve', 'zipp', 'mavic', 'continental', 'schwalbe', 'vittoria', 'pirelli', 'michelin'];
export function checkAuthenticity(title, authenticity) {
  if (authenticity !== 'aftermarket') return null;
  const text = String(title || '').toLowerCase();
  if (/uyumlu|compatible|muadil/.test(text)) return null;
  const hit = PROTECTED_BRANDS.find((b) => new RegExp(`(^|[^a-zçğıöşü0-9])${b}([^a-zçğıöşü0-9]|$)`).test(text));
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

export function fitScore(rider, geo) {
  if (!rider || !geo || !geo.reachMm || !geo.stackMm) return { label: 'unknown', score: null, text: 'Geometri ya da profil eksik.' };
  const off = STYLE_OFFSET[rider.style] || STYLE_OFFSET.race;
  const reachT = rider.heightCm * 2.215 + off.reach;
  const stackT = rider.heightCm * 3.10 + off.stack;
  const dr = Math.round(geo.reachMm - reachT);
  const ds = Math.round(geo.stackMm - stackT);
  const score = Math.max(0, Math.round(100 - Math.abs(dr) - Math.max(0, Math.abs(ds) - 20) * 0.5));
  const notes = [];
  if (geo.crankMm) {
    const ideal = rider.inseamCm * 10 * 0.216;
    if (Math.abs(geo.crankMm - ideal) >= 5) notes.push(`Krank ${geo.crankMm} mm; bacak boyunuza göre yaklaşık ${CRANKS.reduce((a, b) => (Math.abs(b - ideal) < Math.abs(a - ideal) ? b : a))} mm daha uygun olabilir.`);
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
  const side = dr > 0 || ds > 0 ? 'büyük' : 'küçük';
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
      break;
    case 'brake':
      add('Fren & montaj', eq(part.mount, b.brake, 'Montaj tipi uyuyor.', `Kadro ${name(BRAKES, b.brake)}; bu kaliper ${name(BRAKES, part.mount)}.`, 'Kadronuzun fren montajını girin.'));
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
      if (!has(b.brake)) add('Fren & montaj', { status: UNK, text: 'Kadronuzun fren tipini girin.' });
      else add('Fren & montaj', wantsDisc === (b.brake !== 'rim') ? { status: OK, text: wantsDisc ? 'Disk freni uyuyor.' : 'Jant freni uyuyor.' } : { status: BAD, text: wantsDisc ? 'Tekerlek diskli; kadronuz jant frenli.' : 'Tekerlek jant frenli; kadronuz diskli.' });
      if (part.axleFront) add('Aks (ön)', eq(part.axleFront, b.axleFront, 'Ön aks uyuyor.', `Kadro ${name(AXLES_FRONT, b.axleFront)}; tekerlek ${name(AXLES_FRONT, part.axleFront)}.`, 'Ön aks standardınızı girin.'));
      if (part.axleRear) add('Aks (arka)', eq(part.axleRear, b.axleRear, 'Arka aks uyuyor.', `Kadro ${name(AXLES_REAR, b.axleRear)}; tekerlek ${name(AXLES_REAR, part.axleRear)}.`, 'Arka aks standardınızı girin.'));
      if (part.freehub) add('Freehub & vites', eq(part.freehub, b.freehub, 'Freehub gövdesi uyuyor.', `Mevcut kasetiniz ${name(FREEHUBS, b.freehub)}; tekerlek ${name(FREEHUBS, part.freehub)} gövdeli (gövde değişimi gerekebilir).`, 'Freehub tipinizi girin.'));
      break;
    }
    case 'tire':
      if (!has(b.tireClearanceMm)) add('Aks & lastik boşluğu', { status: UNK, text: 'Kadronuzun azami lastik boşluğunu girin.' });
      else if (part.widthMm <= b.tireClearanceMm - 4) add('Aks & lastik boşluğu', { status: OK, text: `${part.widthMm} mm lastik, ${b.tireClearanceMm} mm boşluğa rahat sığar.` });
      else if (part.widthMm <= b.tireClearanceMm) add('Aks & lastik boşluğu', { status: WARN, text: `${part.widthMm} mm lastik sınırda (boşluk ${b.tireClearanceMm} mm); çamurluk/şişme payı kalmaz.` });
      else add('Aks & lastik boşluğu', { status: BAD, text: `Kadro en fazla ${b.tireClearanceMm} mm alır; bu lastik ${part.widthMm} mm.` });
      break;
    case 'groupset': {
      const list = Array.isArray(b.electronic) ? b.electronic : [];
      if (!list.length && part.electronic !== 'mechanical') add('Vites grubu & elektronik', { status: UNK, text: 'Kadronuzun desteklediği elektronik grubu girin.' });
      else add('Vites grubu & elektronik', part.electronic === 'mechanical' || list.includes(part.electronic) ? { status: OK, text: `${name(ELECTRONIC, part.electronic)} ile uyumlu.` } : { status: BAD, text: `Kadro ${list.map((e) => name(ELECTRONIC, e)).join(' / ')} için hazır; bu grup ${name(ELECTRONIC, part.electronic)}.` });
      if (has(part.speeds)) add('Vites sayısı', eq(part.speeds, b.speeds, `${part.speeds} vites uyuyor.`, `Mevcut kaset/kol ${b.speeds} vites; bu grup ${part.speeds} vites.`, 'Vites sayınızı girin.'));
      if (part.directMount) add('Direct mount', b.directMount === true ? { status: OK, text: 'Direct mount kulakçık var.' } : b.directMount === false ? { status: BAD, text: 'Kadroda direct mount kulakçık yok.' } : { status: UNK, text: 'Kadronuzda direct mount olup olmadığını girin.' });
      break;
    }
    default: break;
  }
  const statuses = checks.map((c) => c.status);
  const overall = statuses.includes(BAD) ? BAD : statuses.includes(WARN) ? WARN : statuses.includes(UNK) ? UNK : OK;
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
  if (part.widthMm) bits.push(`${part.widthMm} mm lastik`);
  if (part.electronic) bits.push(t(ELECTRONIC, part.electronic));
  if (part.directMount) bits.push('Direct mount');
  if (part.crankMm) bits.push(`${part.crankMm} mm krank`);
  return bits.join(' · ');
};

globalThis.Uyum = {
  STYLES, BB_SHELLS, SPINDLES, BRAKES, ROTORS, AXLES_FRONT, AXLES_REAR, FREEHUBS, SPEEDS, ELECTRONIC, CRANKS, PART_KINDS, AUTHENTICITY,
  lookupGeometry, validateGeometry, validateBike, validatePart, validateRider, checkAuthenticity, fitScore, checkPart, PART_SUMMARY
};
