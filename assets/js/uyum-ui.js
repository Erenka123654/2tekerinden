// Bike Fit ve parça uyumluluğu arayüzü. Hesap ve doğrulama assets/js/uyum.js içindedir.
// Profil bu tarayıcının localStorage'ında durur; kullanıcı onay verirse /api/bikefit ile sunucuya da kaydedilir (fitId = kaydın anahtarı).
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
    chainring: { l: 'Diş sayısı', o: U.CHAINRINGS },
    wheelSize: { l: 'Jant ölçüsü', o: U.WHEEL_SIZES },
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
// Her alanın görünür etiketi vardır; boş = "bilmiyorum". Kısa listeler düğme, uzun listeler açılır menü olur.
const BIKE_GROUPS = [
  ['Fren', ['brakeType', 'maxRotorMm']],
  ['Aynakol ve orta göbek', ['crankType', 'chainring', 'crankSpindle', 'bb']],
  ['Vites', ['speeds', 'freehub', 'electronic']],
  ['Jant ve lastik', ['wheelSize', 'tireClearanceMm']]
];
const BIKE_KEYS = BIKE_GROUPS.flatMap(([, keys]) => keys);
function bikeFieldDefs() {
  const U = uyumLib();
  return {
    brakeType: { l: 'Fren tipi', seg: { hydraulic: 'Hidrolik disk', mechanical: 'Mekanik disk', rim: 'Jant freni' }, h: 'Hidrolikte kolla kaliper arasında yağ hortumu, mekanikte çelik tel vardır.' },
    maxRotorMm: { l: 'En büyük rotor', seg: numTable(U.ROTORS, 'mm'), h: 'Kadronun izin verdiği en büyük disk çapı.' },
    crankType: { l: 'Bisiklet türü', seg: U.CRANK_TYPES, h: 'Seçtiğiniz türün yaygın diş sayıları listelenir.', wide: true },
    chainring: { l: 'Ön dişli (diş sayısı)', seg: Object.fromEntries(Object.keys(U.CHAINRINGS).map((c) => [c, c])), h: 'Diş sayısı aynakolun üzerinde yazar.', wide: true },
    bb: { l: 'Orta göbek (BB)', sel: U.BB_SHELLS, h: 'Aynakolun geçtiği kadro kovanı.' },
    crankSpindle: { l: 'Aynakol mili', sel: U.SPINDLES, h: 'Aynakolun mil çapı.' },
    speeds: { l: 'Vites sayısı', seg: Object.fromEntries(U.SPEEDS.map((n) => [n, String(n)])), h: 'Arka kasetteki dişli sayısı.' },
    freehub: { l: 'Freehub', seg: U.FREEHUBS, h: 'Kasetin takıldığı gövde.' },
    electronic: { l: 'Kadronun desteklediği vites', multi: U.ELECTRONIC, h: 'Birden fazla seçebilirsiniz.' },
    wheelSize: { l: 'Jant ölçüsü', seg: U.WHEEL_SIZES, h: 'Lastiğin yanağında yazar. Yol ve gravel bisikletlerin çoğu 700C jantlıdır.' },
    tireClearanceMm: { l: 'Azami lastik genişliği', num: [23, 70], h: 'Kadro ve çatalın aldığı en geniş lastik.' }
  };
}
const segHtml = (type, name, table, isOn) => Object.entries(table).map(([k, v]) =>
  `<label><input type="${type}" name="${name}" value="${escapeHtml(k)}"${isOn(k) ? ' checked' : ''} /><span>${escapeHtml(v)}</span></label>`).join('');

function bikeFieldHtml(prefix, key, value) {
  const def = bikeFieldDefs()[key];
  const id = `${prefix}_${key}`;
  const help = def.h ? `<p class="pf-help" id="${id}_h">${escapeHtml(def.h)}</p>` : '';
  const desc = def.h ? ` aria-describedby="${id}_h"` : '';
  if (def.sel) return `<div class="pf-field" data-field="${key}"><label for="${id}">${escapeHtml(def.l)}</label><select id="${id}"${desc}>${asOptions(def.sel, value, 'Bilmiyorum')}</select>${help}</div>`;
  if (def.num) return `<div class="pf-field" data-field="${key}"><label for="${id}">${escapeHtml(def.l)}</label><div class="pf-unit"><input type="number" inputmode="decimal" step="any" id="${id}" min="${def.num[0]}" max="${def.num[1]}" placeholder="32" value="${escapeHtml(value ?? '')}"${desc} /><span>mm</span></div><p class="pf-error" id="${id}_err" hidden></p>${help}</div>`;
  const on = def.multi ? (k) => (value || []).includes(k) : (k) => String(value) === k;
  return `<fieldset class="pf-field${def.wide ? ' pf-wide' : ''}" data-field="${key}"${desc}><legend>${escapeHtml(def.l)}</legend><div class="pf-seg">${segHtml(def.multi ? 'checkbox' : 'radio', id, def.multi || def.seg, on)}</div>${help}</fieldset>`;
}
function bikeFormHtml(prefix, bike) {
  const b = { ...bike };
  if (b.brake === 'rim') b.brakeType = 'rim'; // eski kayıt
  return `<div class="pf-bike">${BIKE_GROUPS.map(([title, keys]) =>
    `<div class="pf-group"><h4>${escapeHtml(title)}</h4><div class="pf-grid">${keys.map((k) => bikeFieldHtml(prefix, k, b[k])).join('')}</div></div>`).join('')}</div>`;
}
// Rotor yalnızca disk frende sorulur. Seçili düğmeye yeniden basmak seçimi kaldırır (= bilmiyorum).
function bindBikeForm(prefix, box, onChange) {
  const sync = (e) => {
    const type = box.querySelector(`input[name="${prefix}_brakeType"]:checked`)?.value;
    box.querySelector('[data-field="maxRotorMm"]').hidden = type === 'rim';
    // Yalnızca seçilen türün diş sayıları görünür
    const U = uyumLib();
    const crank = box.querySelector(`input[name="${prefix}_crankType"]:checked`)?.value;
    const rings = box.querySelector('[data-field="chainring"]');
    const allowed = U.CHAINRINGS_BY_TYPE[crank] || [];
    rings.hidden = !crank;
    rings.querySelectorAll('input').forEach((i) => {
      const on = allowed.includes(i.value);
      i.parentElement.hidden = !on;
      if (!on) i.checked = false;
      else if (e?.target?.name === `${prefix}_crankType` && allowed.length === 1) i.checked = true; // tek seçenek
    });
    $u(`${prefix}_crankType_h`).textContent = U.CRANK_USE[crank] || bikeFieldDefs().crankType.h;
    onChange?.();
  };
  let last = null;
  const radioOf = (e) => e.target.closest?.('.pf-seg label')?.querySelector('input[type="radio"]');
  box.onpointerdown = (e) => { const r = radioOf(e); last = r?.checked ? r : null; };
  box.onclick = (e) => {
    if (e.target.type === 'radio' && e.target === last) { e.target.checked = false; last = null; sync(); }
  };
  box.onkeydown = (e) => {
    if ((e.key === 'Backspace' || e.key === 'Delete') && e.target.type === 'radio') { e.target.checked = false; sync(); }
  };
  box.oninput = sync;
  sync();
}
function readBikeForm(prefix) {
  const raw = {};
  const defs = bikeFieldDefs();
  for (const k of BIKE_KEYS) {
    const id = `${prefix}_${k}`;
    if (defs[k].multi) {
      const list = [...document.querySelectorAll(`input[name="${id}"]:checked`)].map((i) => i.value);
      if (list.length) raw[k] = list;
    } else {
      const v = defs[k].seg ? document.querySelector(`input[name="${id}"]:checked`)?.value : $u(id)?.value;
      if (v) raw[k] = v;
    }
  }
  if (raw.brakeType === 'rim') delete raw.maxRotorMm;
  return raw;
}

// ---- Profil penceresi ----
const STYLE_HELP = {
  race: 'Uzun ve alçak pozisyon; hız ve aerodinami öncelikli.',
  endurance: 'Daha kısa ve dik pozisyon; uzun mesafede rahatlık.',
  gravel: 'Dik ve kontrollü pozisyon; bozuk zemin için.'
};
const pfStyleValue = () => document.querySelector('input[name="pfStyleOpt"]:checked')?.value || 'race';
const pfInvalid = (id, min, max) => {
  const el = $u(id);
  if (el.validity.badInput) return true;
  return el.value !== '' && !(Number(el.value) >= min && Number(el.value) <= max);
};
function pfSetError(id, errId, text) {
  $u(errId).textContent = text || '';
  $u(errId).hidden = !text;
  if (text) $u(id).setAttribute('aria-invalid', 'true'); else $u(id).removeAttribute('aria-invalid');
}

// Kadro şeması: ölçüler sürücünün yaklaşık hedefleridir.
function pfFrameSvg(t) {
  const v = (n) => (t ? Math.round(n) : '–');
  return `<svg class="pf-frame" viewBox="0 0 362 200" role="img" aria-label="${t ? `Hedef stack ${v(t.stackMm)} mm, reach ${v(t.reachMm)} mm` : 'Stack ve reach ölçülerini gösteren kadro şeması'}">
    <g class="w"><circle cx="66" cy="146" r="46" /><circle cx="254" cy="146" r="46" /></g>
    <g class="f"><path d="M66 146L142 154L118 62L66 146M118 62L214 58L142 154M214 58L219 76L254 146M118 62L112 40M100 40H126M214 58L211 46H232" /></g>
    <g class="d"><path d="M142 30V18M142 24H214M214 18V50M222 58H318M148 154H318M312 58V154" /></g>
    <circle class="b" cx="142" cy="154" r="5" />
    <text x="178" y="13" text-anchor="middle">Reach ${v(t?.reachMm)}</text>
    <text x="320" y="103">Stack</text><text x="320" y="118">${v(t?.stackMm)}</text>
  </svg>`;
}
function pfRenderResult() {
  const U = uyumLib();
  $u('pfStyleHelp').textContent = STYLE_HELP[pfStyleValue()];
  const rider = U.validateRider({ heightCm: $u('pfHeight').value, inseamCm: $u('pfInseam').value, style: pfStyleValue() }).value;
  const t = U.fitTargets(rider);
  const mm = (n) => (t ? `${String(Math.round(n * 10) / 10).replace('.', ',')} mm` : '–');
  const ratio = rider ? rider.inseamCm / rider.heightCm : 0;
  const odd = rider && (ratio < 0.41 || ratio > 0.52);
  $u('pfResult').innerHTML = `<h4>Size uygun ölçüler</h4>${pfFrameSvg(t)}
    <dl><div><dt>Sele yüksekliği</dt><dd>${mm(t?.seatHeightMm)}</dd></div><div><dt>Krank boyu</dt><dd>${mm(t?.crankMm)}</dd></div><div><dt>En fazla standover</dt><dd>${mm(t?.standoverMaxMm)}</dd></div></dl>
    ${odd ? '<p class="pf-warn">İç bacak ölçünüz boyunuza göre alışılmadık görünüyor. Bir kez daha ölçmenizi öneririz.</p>' : ''}
    <p class="pf-help">${t ? 'Yaklaşık değerlerdir; bike fit uzmanının ölçümünün yerine geçmez.' : 'Boy ve iç bacak ölçünüzü girince hesaplanır.'}</p>`;
  $u('pfRiderState').textContent = rider ? 'Tamam' : '';
}
function pfRenderBikeState() {
  const raw = readBikeForm('pf');
  const total = $u('pfBike').querySelectorAll('.pf-field:not([hidden])').length;
  $u('pfBikeState').textContent = `${Object.keys(raw).length}/${total}`;
}
function pfShowTab(bike) {
  for (const [tab, panel, on] of [['pfTabRider', 'pfPanelRider', !bike], ['pfTabBike', 'pfPanelBike', bike]]) {
    $u(tab).setAttribute('aria-selected', String(on));
    $u(tab).tabIndex = on ? 0 : -1;
    $u(panel).hidden = !on;
  }
  document.querySelector('#profileModal .pf-body').scrollTop = 0;
}
function pfClose() {
  $u('profileModal').classList.remove('open');
  $u('btnOpenProfile').focus();
}

function uyumOpenProfile(section) {
  const U = uyumLib();
  if (!U) return showToast('Uyum modülü yüklenemedi, sayfayı yenileyin.');
  const r = uyumProfile.rider || {};
  $u('pfName').value = uyumProfile.name || '';
  $u('pfConsent').checked = Boolean(uyumProfile.fitId);
  pfSetError('pfName', 'pfNameErr');
  $u('pfHeight').value = r.heightCm ?? '';
  $u('pfInseam').value = r.inseamCm ?? '';
  pfSetError('pfHeight', 'pfHeightErr');
  pfSetError('pfInseam', 'pfInseamErr');
  $u('pfStyle').innerHTML = segHtml('radio', 'pfStyleOpt', U.STYLES, (k) => k === (r.style || 'race'));
  $u('pfBike').innerHTML = bikeFormHtml('pf', uyumProfile.bike);
  bindBikeForm('pf', $u('pfBike'), pfRenderBikeState);
  $u('btnClearProfile').hidden = !uyumProfile.rider && !uyumProfile.bike && !uyumProfile.name && !uyumProfile.fitId;
  pfRenderResult();
  $u('profileModal').classList.add('open');
  pfShowTab(section === 'bike');
  $u(section === 'bike' ? 'pfTabBike' : 'pfTabRider').focus();
}
$u('btnOpenProfile').addEventListener('click', () => uyumOpenProfile());
$u('pfTabRider').addEventListener('click', () => pfShowTab(false));
$u('pfTabBike').addEventListener('click', () => pfShowTab(true));
document.querySelector('#profileModal .pf-tabs').addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const toBike = $u('pfTabRider').getAttribute('aria-selected') === 'true';
  pfShowTab(toBike);
  $u(toBike ? 'pfTabBike' : 'pfTabRider').focus();
});
$u('profileModal').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return pfClose();
  if (e.key !== 'Tab') return;
  // Odak pencerenin içinde kalır
  const items = [...$u('pfForm').querySelectorAll('button, input, select, a[href]')].filter((el) => el.offsetParent && el.tabIndex >= 0);
  const edge = e.shiftKey ? items[0] : items[items.length - 1];
  if (document.activeElement === edge) { e.preventDefault(); (e.shiftKey ? items[items.length - 1] : items[0]).focus(); }
});
$u('pfPanelRider').addEventListener('input', pfRenderResult);
// Hata, yazarken değil alandan çıkınca gösterilir; düzeltilince hemen kalkar.
for (const [id, err, min, max, text] of [['pfHeight', 'pfHeightErr', 140, 210, 'Boy 140–210 cm arasında olmalı.'], ['pfInseam', 'pfInseamErr', 60, 100, 'İç bacak 60–100 cm arasında olmalı.']]) {
  $u(id).addEventListener('blur', () => pfSetError(id, err, pfInvalid(id, min, max) ? text : ''));
  $u(id).addEventListener('input', () => { if (!pfInvalid(id, min, max)) pfSetError(id, err); });
}
$u('pfName').addEventListener('input', () => pfSetError('pfName', 'pfNameErr'));
async function pfPost(path, body) {
  const response = await fetch(`${window.PAYMENT_API || ''}/api/bikefit${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Sunucuya kaydedilemedi.');
  return data;
}
const pfReason = (error) => (error instanceof TypeError ? 'Sunucuya ulaşılamadı.' : error.message);
$u('pfForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const U = uyumLib();
  if (!U) return;
  const name = $u('pfName').value.trim();
  const consent = $u('pfConsent').checked;
  pfSetError('pfName', 'pfNameErr', consent && name.length < 2 ? 'Kaydetmek için adınızı ve soyadınızı girin.' : '');
  if (consent && name.length < 2) { pfShowTab(false); $u('pfName').focus(); return; }
  const height = $u('pfHeight').value;
  const inseam = $u('pfInseam').value;
  const badHeight = pfInvalid('pfHeight', 140, 210);
  const badInseam = pfInvalid('pfInseam', 60, 100);
  let rider = null;
  if (height !== '' || inseam !== '' || badHeight || badInseam) {
    pfSetError('pfHeight', 'pfHeightErr', badHeight ? 'Boy 140–210 cm arasında olmalı.' : height === '' ? 'Boyunuzu da girin.' : '');
    pfSetError('pfInseam', 'pfInseamErr', badInseam ? 'İç bacak 60–100 cm arasında olmalı.' : inseam === '' ? 'İç bacak ölçünüzü de girin.' : '');
    const wrong = ['pfHeight', 'pfInseam'].find((id) => $u(id).hasAttribute('aria-invalid'));
    if (wrong) { pfShowTab(false); $u(wrong).focus(); return; }
    const res = U.validateRider({ heightCm: height, inseamCm: inseam, style: pfStyleValue() });
    if (res.error) return showToast(res.error);
    rider = res.value;
  }
  const tire = 'pf_tireClearanceMm';
  const badTire = pfInvalid(tire, 23, 70);
  pfSetError(tire, `${tire}_err`, badTire ? 'Lastik genişliği 23–70 mm arasında olmalı.' : '');
  if (badTire) { pfShowTab(true); $u(tire).focus(); return; }
  const bikeRes = U.validateBike(readBikeForm('pf'));
  if (bikeRes.error) return showToast(bikeRes.error);
  const bike = bikeRes.value;
  if (consent && !rider && !bike) return showToast('Ölçülerinizi veya bisiklet bilgilerinizi girin.');
  let fitId = uyumProfile.fitId;
  uyumProfile = { rider, bike, name, fitId };
  uyumSaveProfile(); // sunucu yanıt vermese de bu tarayıcıda kalır
  renderAll();
  const button = $u('btnSaveProfile');
  button.disabled = true;
  try {
    if (consent) fitId = (await pfPost('', { id: fitId, name, rider, bike, consent: true })).id;
    else if (fitId) { await pfPost('/sil', { id: fitId }); fitId = undefined; } // onay geri alındı
  } catch (error) {
    showToast(`${pfReason(error)} ${consent ? 'Bilgiler şimdilik yalnızca bu tarayıcıda.' : 'Sunucudaki kayıt silinemedi, tekrar deneyin.'}`);
    return;
  } finally {
    button.disabled = false;
  }
  uyumProfile = { rider, bike, name, fitId };
  uyumSaveProfile();
  pfClose();
  showToast(consent ? 'Bilgileriniz kaydedildi. Uyum etiketleri güncellendi.' : 'Profil yalnızca bu tarayıcıya kaydedildi.');
});
$u('btnClearProfile').addEventListener('click', async () => {
  if (uyumProfile.fitId) {
    try { await pfPost('/sil', { id: uyumProfile.fitId }); } catch (error) { showToast(`${pfReason(error)} Kayıt silinemedi, tekrar deneyin.`); return; }
  }
  uyumProfile = { rider: null, bike: null };
  uyumSaveProfile();
  pfClose();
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
      html += `<div class="result-banner res-neutral">Bu bisiklet size olur mu? Boyunuzu ve iç bacak ölçünüzü girin. <button type="button" class="btn-pill" data-open-profile="rider">Profilimi gir</button></div>`;
    }
  }
  if (item.weightKg || item.expertNote) {
    html += `<div class="trust-pill"><strong>🔧 Ekspertiz</strong>${item.weightKg ? ` · gerçek ağırlık <strong>${escapeHtml(item.weightKg)} kg</strong>` : ''}${item.expertNote ? `<div>${escapeHtml(item.expertNote)}</div>` : ''}</div>`;
  }
  if (item.bike) {
    const chips = [];
    const add = (table, key) => { if (item.bike[key]) chips.push(table[item.bike[key]] || item.bike[key]); };
    add(U.BB_SHELLS, 'bb'); add(U.SPINDLES, 'crankSpindle'); add(U.BRAKE_TYPES, 'brakeType'); if (item.bike.brake !== 'rim') add(U.BRAKES, 'brake'); add(U.WHEEL_SIZES, 'wheelSize'); add(U.AXLES_FRONT, 'axleFront'); add(U.AXLES_REAR, 'axleRear'); add(U.FREEHUBS, 'freehub');
    if (item.bike.chainring) chips.push(`${item.bike.chainring} aynakol`);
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
      html += `<div class="result-banner res-neutral">Aldığınız parça kadronuza uyar mı? Bisiklet standartlarınızı bir kez girin. <button type="button" class="btn-pill" data-open-profile="bike">Bisikletimi gir</button></div>`;
    }
  }
  return html;
}
function uyumBindDetail() {
  document.querySelectorAll('#detailModalBody [data-open-profile]').forEach((b) => b.addEventListener('click', () => {
    $u('detailModal').classList.remove('open');
    uyumOpenProfile(b.dataset.openProfile);
  }));
}

// ---- Yeni ilan formu: türe göre ek alanlar ----
const PART_FIELDS = { bb: ['shell', 'spindle'], crank: ['spindle', 'chainring', 'crankMm'], brake: ['mount'], rotor: ['rotorMm'], cassette: ['freehub', 'speeds'], wheel: ['position', 'wheelSize', 'brakeType', 'axleFront', 'axleRear', 'freehub'], tire: ['wheelSize', 'widthMm'], groupset: ['electronic', 'speeds'] };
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
      <details><summary class="card-meta">🔩 Kadro / bisiklet standartları (parça uyumu için, isteğe bağlı)</summary><div id="nbBike">${bikeFormHtml('nb')}</div></details>`;
    bindBikeForm('nb', $u('nbBike'));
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
