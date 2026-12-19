// Bike Fit ve parça uyumluluğu arayüzü. Hesap ve doğrulama assets/js/uyum.js içindedir.
// Sürücü ve bisiklet profili yalnızca bu tarayıcının localStorage'ında durur (sunucuya gitmez).
const PROFILE_KEY = '2t_profil_v1';
const uyumLib = () => globalThis.Uyum || null;
let uyumProfile = (() => {
  try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || { rider: null, bike: null }; } catch { return { rider: null, bike: null }; }
})();
function uyumSaveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(uyumProfile)); } catch { /* depolama kapalıysa oturum boyunca bellekte kalır */ }
}

const $u = (id) => document.getElementById(id);
const asOptions = (table, selected, placeholder) =>
  `<option value="">${escapeHtml(placeholder)}</option>` + Object.entries(table).map(([k, v]) => `<option value="${escapeHtml(k)}"${String(selected) === String(k) ? ' selected' : ''}>${escapeHtml(v)}</option>`).join('');
const numTable = (list, unit) => Object.fromEntries(list.map((n) => [n, `${n} ${unit}`]));

// Alan tanımları: etiket + seçenek tablosu ya da sayı kutusu
function fieldDefs() {
  const U = uyumLib();
  return {
    bb: { l: 'Kadro BB standardı', o: U.BB_SHELLS },
    shell: { l: 'Kadro (BB kovanı) standardı', o: U.BB_SHELLS },
    crankSpindle: { l: 'Aynakol mil standardı', o: U.SPINDLES },
    spindle: { l: 'Mil standardı', o: U.SPINDLES },
    brake: { l: 'Fren tipi', o: U.BRAKES },
    mount: { l: 'Fren montajı', o: U.BRAKES },
    maxRotorMm: { l: 'En büyük rotor', o: numTable(U.ROTORS, 'mm') },
    rotorMm: { l: 'Rotor çapı', o: numTable(U.ROTORS, 'mm') },
    axleFront: { l: 'Ön aks', o: U.AXLES_FRONT },
    axleRear: { l: 'Arka aks', o: U.AXLES_REAR },
    freehub: { l: 'Freehub', o: U.FREEHUBS },
    speeds: { l: 'Vites sayısı', o: numTable(U.SPEEDS, 'vites') },
    crankMm: { l: 'Krank boyu', o: numTable(U.CRANKS, 'mm') },
    electronic: { l: 'Vites tipi', o: U.ELECTRONIC },
    position: { l: 'Konum', o: { front: 'Ön', rear: 'Arka', set: 'Takım (ön + arka)' } },
    brakeType: { l: 'Fren tipi', o: { disc: 'Disk', rim: 'Jant freni' } },
    tireClearanceMm: { l: 'Azami lastik boşluğu (mm)', n: [23, 70] },
    widthMm: { l: 'Lastik genişliği (mm)', n: [23, 70] }
  };
}

function fieldHtml(prefix, key, value) {
  const def = fieldDefs()[key];
  const id = `${prefix}_${key}`;
  if (def.n) return `<input type="number" id="${id}" min="${def.n[0]}" max="${def.n[1]}" placeholder="${escapeHtml(def.l)}" aria-label="${escapeHtml(def.l)}" value="${escapeHtml(value ?? '')}" />`;
  return `<select id="${id}" aria-label="${escapeHtml(def.l)}">${asOptions(def.o, value, def.l)}</select>`;
}
const readField = (prefix, key) => { const el = $u(`${prefix}_${key}`); return el ? el.value : ''; };

// ---- Bisiklet standartları formu (profil + ilan) ----
const BIKE_KEYS = ['bb', 'crankSpindle', 'brake', 'maxRotorMm', 'axleFront', 'axleRear', 'freehub', 'speeds', 'tireClearanceMm'];
function bikeFormHtml(prefix, bike) {
  const U = uyumLib();
  const b = bike || {};
  const el = (list) => (b.electronic || []).includes(list);
  return `<div class="filter-bar" style="padding:0;border:none;background:transparent;">
      ${BIKE_KEYS.map((k) => fieldHtml(prefix, k, b[k])).join('')}
    </div>
    <div class="badge-row">
      ${['di2', 'etap'].map((k) => `<label class="card-meta"><input type="checkbox" id="${prefix}_el_${k}"${el(k) ? ' checked' : ''} /> ${escapeHtml(U.ELECTRONIC[k])} hazır</label>`).join('')}
      <label class="card-meta"><input type="checkbox" id="${prefix}_directMount"${b.directMount ? ' checked' : ''} /> Direct mount kulakçık</label>
    </div>`;
}
function readBikeForm(prefix) {
  const raw = {};
  for (const k of BIKE_KEYS) { const v = readField(prefix, k); if (v !== '') raw[k] = v; }
  const electronic = ['di2', 'etap'].filter((k) => $u(`${prefix}_el_${k}`)?.checked);
  if (electronic.length) raw.electronic = electronic;
  if ($u(`${prefix}_directMount`)?.checked) raw.directMount = true;
  return raw;
}

// ---- Profil penceresi ----
function uyumOpenProfile() {
  if (!uyumLib()) return showToast('Uyum modülü yüklenemedi, sayfayı yenileyin.');
  const r = uyumProfile.rider || {};
  $u('pfHeight').value = r.heightCm ?? '';
  $u('pfInseam').value = r.inseamCm ?? '';
  $u('pfStyle').value = r.style || 'race';
  $u('pfBike').innerHTML = bikeFormHtml('pf', uyumProfile.bike);
  $u('profileModal').classList.add('open');
}
$u('btnOpenProfile').addEventListener('click', uyumOpenProfile);
$u('btnSaveProfile').addEventListener('click', () => {
  const U = uyumLib();
  if (!U) return;
  const height = $u('pfHeight').value;
  const inseam = $u('pfInseam').value;
  let rider = null;
  if (height !== '' || inseam !== '') {
    const res = U.validateRider({ heightCm: height, inseamCm: inseam, style: $u('pfStyle').value });
    if (res.error) return showToast(res.error);
    rider = res.value;
  }
  const bikeRes = U.validateBike(readBikeForm('pf'));
  if (bikeRes.error) return showToast(bikeRes.error);
  uyumProfile = { rider, bike: bikeRes.value };
  uyumSaveProfile();
  $u('profileModal').classList.remove('open');
  showToast('Profil kaydedildi. Uyum etiketleri güncellendi.');
  renderAll();
});
$u('btnClearProfile').addEventListener('click', () => {
  uyumProfile = { rider: null, bike: null };
  uyumSaveProfile();
  $u('profileModal').classList.remove('open');
  showToast('Profil temizlendi.');
  renderAll();
});

// ---- Kart rozetleri ----
const FIT_TAG = { full: ['tag-sage', '🎯 Tam Uyum'], adaptable: ['tag-warn', '🔧 Boğazla Uyarlanabilir'], poor: ['tag-danger', '⛔ Uyumsuz'] };
const COMPAT_TAG = { ok: ['tag-sage', '✅ Kadronuza uyar'], bad: ['tag-danger', '⛔ Kadronuza uymaz'], warn: ['tag-warn', '⚠️ Dikkat'], unknown: ['tag-sky', '❔ Standartlarınızı girin'] };

function uyumBadges(item) {
  const U = uyumLib();
  if (!U) return '';
  let html = '';
  if (item.geo && uyumProfile.rider) {
    const fit = U.fitScore(uyumProfile.rider, item.geo);
    const t = FIT_TAG[fit.label];
    if (t) html += `<span class="tag ${t[0]}">${t[1]} %${fit.score}</span>`;
  }
  if (item.part) {
    html += `<span class="tag ${item.part.authenticity === 'original' ? 'tag-sage' : 'tag-peach'}">${escapeHtml(U.AUTHENTICITY[item.part.authenticity] || '')}</span>`;
    if (uyumProfile.bike) {
      const t = COMPAT_TAG[U.checkPart(item.part, uyumProfile.bike).overall];
      html += `<span class="tag ${t[0]}">${t[1]}</span>`;
    }
  }
  return html;
}

// ---- Detay penceresi ----
const GEO_LABELS = [['frameSize', 'Kadro boyu', ''], ['stackMm', 'Stack', ' mm'], ['reachMm', 'Reach', ' mm'], ['topTubeMm', 'Üst boru', ' mm'], ['seatAngleDeg', 'Sele borusu açısı', '°'], ['standoverMm', 'Standover', ' mm'], ['handlebarMm', 'Gidon genişliği', ' mm'], ['stemMm', 'Gidon boğazı', ' mm'], ['crankMm', 'Krank', ' mm']];
const STATUS_ICON = { ok: '✅', bad: '⛔', warn: '⚠️', unknown: '❔' };
const BANNER = { ok: 'res-clean', bad: 'res-stolen', warn: 'res-neutral', unknown: 'res-neutral' };
const FIT_BANNER = { full: 'res-clean', adaptable: 'res-neutral', poor: 'res-stolen', unknown: 'res-neutral' };

function uyumDetail(item) {
  const U = uyumLib();
  if (!U) return '';
  let html = '';
  if (item.geo) {
    const rows = GEO_LABELS.filter(([k]) => item.geo[k] !== undefined).map(([k, label, unit]) => `<li>${label}: <strong>${escapeHtml(item.geo[k])}${unit}</strong></li>`).join('');
    html += `<div class="trust-pill"><strong>📐 Geometri</strong> <span class="tag ${item.geoVerified ? 'tag-sage' : 'tag-warn'}">${item.geoVerified ? '✅ Moderatör doğruladı' : 'Satıcı beyanı, doğrulanmadı'}</span>
      <ul style="margin:6px 0 0;padding-left:18px;">${rows}</ul></div>`;
    if (uyumProfile.rider) {
      const fit = U.fitScore(uyumProfile.rider, item.geo);
      const notes = (fit.notes || []).map((n) => `<div>• ${escapeHtml(n)}</div>`).join('');
      html += `<div class="result-banner ${FIT_BANNER[fit.label]}">🎯 ${escapeHtml(fit.text)}${fit.score != null ? ` (uyum %${fit.score})` : ''}${notes}<div class="card-meta">Yaklaşık hesap: boy, bacak boyu ve sürüş stilinden. Bike fit uzmanının ölçümünün yerine geçmez.</div></div>`;
    } else {
      html += `<div class="result-banner res-neutral">Bu bisiklet size olur mu? Boyunuzu ve iç bacak ölçünüzü girin. <button type="button" class="btn-pill" data-open-profile>Profilimi gir</button></div>`;
    }
  }
  if (item.weightKg || item.expertNote) {
    html += `<div class="trust-pill"><strong>🔧 Ekspertiz</strong>${item.weightKg ? ` · gerçek ağırlık <strong>${escapeHtml(item.weightKg)} kg</strong>` : ''}${item.expertNote ? `<div>${escapeHtml(item.expertNote)}</div>` : ''}</div>`;
  }
  if (item.bike) {
    const chips = [];
    const add = (table, key) => { if (item.bike[key]) chips.push(table[item.bike[key]] || item.bike[key]); };
    add(U.BB_SHELLS, 'bb'); add(U.SPINDLES, 'crankSpindle'); add(U.BRAKES, 'brake'); add(U.AXLES_FRONT, 'axleFront'); add(U.AXLES_REAR, 'axleRear'); add(U.FREEHUBS, 'freehub');
    if (item.bike.maxRotorMm) chips.push(`en fazla ${item.bike.maxRotorMm} mm rotor`);
    if (item.bike.speeds) chips.push(`${item.bike.speeds} vites`);
    if (item.bike.tireClearanceMm) chips.push(`${item.bike.tireClearanceMm} mm lastik boşluğu`);
    for (const e of item.bike.electronic || []) chips.push(`${U.ELECTRONIC[e]} hazır`);
    if (item.bike.directMount) chips.push('direct mount');
    html += `<div class="trust-pill"><strong>🔩 Parça standartları (bu bisiklete takılacak parçalar için)</strong><div class="badge-row">${chips.map((c) => `<span class="tag tag-sky">${escapeHtml(c)}</span>`).join('')}</div></div>`;
  }
  if (item.part) {
    const part = item.part;
    html += `<div class="trust-pill"><strong>🧩 ${escapeHtml(U.PART_KINDS[part.kind] || part.kind)}</strong> <span class="tag ${part.authenticity === 'original' ? 'tag-sage' : 'tag-peach'}">${escapeHtml(U.AUTHENTICITY[part.authenticity])}</span><div class="card-meta">${escapeHtml(U.PART_SUMMARY(part))}</div></div>`;
    if (uyumProfile.bike) {
      const res = U.checkPart(part, uyumProfile.bike);
      const rows = res.checks.map((c) => `<li>${STATUS_ICON[c.status]} <strong>${escapeHtml(c.area)}:</strong> ${escapeHtml(c.text)}</li>`).join('');
      const head = { ok: 'Bu parça bisikletinize uyar.', bad: 'Bu parça bisikletinize uymaz.', warn: 'Uyar ama dikkat edilecek nokta var.', unknown: 'Kesin sonuç için eksik bilgi var.' }[res.overall];
      html += `<div class="result-banner ${BANNER[res.overall]}"><strong>${head}</strong><ul style="margin:6px 0 0;padding-left:18px;">${rows}</ul></div>`;
    } else {
      html += `<div class="result-banner res-neutral">Aldığınız parça kadronuza uyar mı? Bisiklet standartlarınızı bir kez girin. <button type="button" class="btn-pill" data-open-profile>Bisikletimi gir</button></div>`;
    }
  }
  return html;
}
function uyumBindDetail() {
  document.querySelectorAll('#detailModalBody [data-open-profile]').forEach((b) => b.addEventListener('click', () => {
    $u('detailModal').classList.remove('open');
    uyumOpenProfile();
  }));
}

// ---- Yeni ilan formu: türe göre ek alanlar ----
const PART_FIELDS = { bb: ['shell', 'spindle'], crank: ['spindle', 'crankMm'], brake: ['mount'], rotor: ['rotorMm'], cassette: ['freehub', 'speeds'], wheel: ['position', 'brakeType', 'axleFront', 'axleRear', 'freehub'], tire: ['widthMm'], groupset: ['electronic', 'speeds'] };
const GEO_INPUTS = [['frameSize', 'Kadro boyu (ör. 54 / M)', 'text'], ['stackMm', 'Stack (mm)'], ['reachMm', 'Reach (mm)'], ['topTubeMm', 'Üst boru (mm)'], ['seatAngleDeg', 'Sele borusu açısı (°)'], ['standoverMm', 'Standover (mm)'], ['handlebarMm', 'Gidon genişliği (mm)'], ['stemMm', 'Boğaz (mm)']];

function uyumRenderNewListing() {
  const U = uyumLib();
  const box = $u('nlExtra');
  if (!U || !box) return;
  const type = $u('nlType').value;
  if (type === 'sale' || type === 'rent') {
    box.innerHTML = `<details><summary class="card-meta">📐 Geometri (Bike Fit için, isteğe bağlı)</summary>
        <p class="card-meta">Üretici tablosundan kadro boyunuza ait değerleri girin. Moderatör ölçüp doğrularsa ilanda "doğrulandı" rozeti görünür.</p>
        <div class="filter-bar" style="padding:0;border:none;background:transparent;">
          ${GEO_INPUTS.map(([k, ph, t]) => `<input type="${t || 'number'}" id="ng_${k}" placeholder="${ph}" aria-label="${ph}" />`).join('')}
          ${fieldHtml('ng', 'crankMm')}
        </div></details>
      <details><summary class="card-meta">🔩 Kadro / bisiklet standartları (parça uyumu için, isteğe bağlı)</summary>${bikeFormHtml('nb')}</details>`;
  } else if (type === 'part') {
    box.innerHTML = `<div class="filter-bar" style="padding:0;border:none;background:transparent;">
        <select id="np_kind" aria-label="Parça türü">${asOptions(U.PART_KINDS, '', 'Parça türü')}</select>
        <select id="np_authenticity" aria-label="Orijinallik beyanı">${asOptions(U.AUTHENTICITY, '', 'Orijinallik beyanı (zorunlu)')}</select>
      </div>
      <div id="npFields" class="filter-bar" style="padding:0;border:none;background:transparent;"></div>`;
    $u('np_kind').addEventListener('change', () => {
      const kind = $u('np_kind').value;
      $u('npFields').innerHTML = (PART_FIELDS[kind] || []).map((k) => fieldHtml('np', k)).join('') + (kind === 'groupset' ? '<label class="card-meta"><input type="checkbox" id="np_directMount" /> Direct mount arka attırıcı</label>' : '');
    });
  } else {
    box.innerHTML = '';
  }
}
$u('nlType').addEventListener('change', uyumRenderNewListing);

// Yeni ilan gövdesine eklenecek alanlar. { error } ya da { extra }
function uyumListingPayload(type) {
  const U = uyumLib();
  if (!U) return { extra: {} };
  if (type === 'sale' || type === 'rent') {
    const geo = {};
    for (const [k] of GEO_INPUTS) { const v = $u(`ng_${k}`)?.value; if (v) geo[k] = v; }
    const crank = readField('ng', 'crankMm');
    if (crank) geo.crankMm = crank;
    const g = U.validateGeometry(geo);
    if (g.error) return { error: g.error };
    const b = U.validateBike(readBikeForm('nb'));
    if (b.error) return { error: b.error };
    return { extra: { geo: g.value, bike: b.value } };
  }
  if (type === 'part') {
    const kind = $u('np_kind')?.value;
    const part = { kind, authenticity: $u('np_authenticity')?.value };
    for (const k of PART_FIELDS[kind] || []) { const v = readField('np', k); if (v !== '') part[k] = v; }
    if ($u('np_directMount')?.checked) part.directMount = true;
    const p = U.validatePart(part);
    if (p.error) return { error: p.error };
    return { extra: { part: p.value } };
  }
  return { extra: {} };
}
