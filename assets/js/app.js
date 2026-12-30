// 1. MULTI-LANGUAGE & DUAL-BRAND DICTIONARY (TR + 8 INTERNATIONAL LANGUAGES)
const I18N = {
  TR: {
    brand: '2 Tekerinden',
    tagline: 'mutluluk 2 bacak arasında 😅',
    back: '← 1 Adım Geri',
    menuBtn: '☰ Menü',
    heroHeading: 'Güvenli Bisiklet Pazaryeri, Kiralama, Servis & Sürüş Topluluğu',
    heroSub: 'Yalnızca moderatör onaylı satıcılar, kadro seri no sorgusu; kartla ödenen ürünlerde ücretsiz teslimat ve 14 gün cayma hakkı.',
    founderBtn: '🏅 Kurucu Üye Kodu',
    newListingBtn: '+ Yeni İlan Aç',
    tabs: { all: 'Tüm İlanlar', sale: 'Satılık', rent: 'Kiralık', service: 'Servis & Bikefit', events: 'Sürüş Grupları & Etkinlikler', frame: 'Kadro Seri No Sorgu', sos: 'Acil Durum' }
  },
  EN: {
    brand: '2WheelHub',
    tagline: 'Verified Cycling Marketplace, Rental & Peloton Hub',
    back: '← 1 Step Back',
    menuBtn: '☰ Menu',
    heroHeading: 'Trusted Cycling Marketplace, Rentals, Service & Ride Groups',
    heroSub: 'Moderator-approved sellers only, frame serial check and free delivery on card orders.',
    founderBtn: '🏅 Founding Member Code',
    newListingBtn: '+ Post Listing',
    tabs: { all: 'All Listings', sale: 'For Sale', rent: 'Rentals', service: 'Service & Bikefit', events: 'Ride Groups & Events', frame: 'Frame Serial Check', sos: 'Emergency' }
  },
  DE: {
    brand: '2WheelHub',
    tagline: 'Geprüfter Fahrrad-Marktplatz, Verleih & Community',
    back: '← 1 Schritt Zurück',
    menuBtn: '☰ Menü',
    heroHeading: 'Sicherer Fahrrad-Marktplatz, Verleih, Service & Gruppenfahrten',
    heroSub: 'Nur moderierte Verkäufer, Prüfung der Rahmennummer.',
    founderBtn: '🏅 Gründer-Code',
    newListingBtn: '+ Inserat erstellen',
    tabs: { all: 'Alle Inserate', sale: 'Verkauf', rent: 'Verleih', service: 'Service & Bikefit', events: 'Gruppenfahrten', frame: 'Rahmennummer', sos: 'Notfall' }
  },
  FR: {
    brand: '2WheelHub',
    tagline: 'Place de Marché Vélo Vérifiée, Location & Peloton',
    back: '← 1 Étape Arrière',
    menuBtn: '☰ Menu',
    heroHeading: 'Marché Vélo Sécurisé, Location, Atelier & Sorties Groupe',
    heroSub: 'Vendeurs approuvés par modérateur et contrôle du numéro de cadre.',
    founderBtn: '🏅 Code Membre Fondateur',
    newListingBtn: '+ Publier',
    tabs: { all: 'Toutes les annonces', sale: 'À vendre', rent: 'Location', service: 'Atelier & Bikefit', events: 'Sorties Groupe', frame: 'N° de Cadre', sos: 'Urgence' }
  },
  ES: {
    brand: '2WheelHub',
    tagline: 'Mercado Ciclista Verificado, Alquiler y Comunidad',
    back: '← 1 Paso Atrás',
    menuBtn: '☰ Menú',
    heroHeading: 'Mercado Seguro de Ciclismo, Alquiler, Taller y Rutas',
    heroSub: 'Solo vendedores aprobados y verificación del número de cuadro.',
    founderBtn: '🏅 Código Fundador',
    newListingBtn: '+ Publicar',
    tabs: { all: 'Todos', sale: 'En Venta', rent: 'Alquiler', service: 'Taller y Bikefit', events: 'Rutas Grupales', frame: 'N° de Cuadro', sos: 'Emergencia' }
  },
  IT: {
    brand: '2WheelHub',
    tagline: 'Marketplace Ciclismo Verificato, Noleggio & Community',
    back: '← 1 Passo Indietro',
    menuBtn: '☰ Menu',
    heroHeading: 'Marketplace Ciclismo Sicuro, Noleggio, Officina & Uscite',
    heroSub: 'Solo venditori approvati e controllo del numero di telaio.',
    founderBtn: '🏅 Codice Fondatore',
    newListingBtn: '+ Nuova Inserzione',
    tabs: { all: 'Tutti', sale: 'In Vendita', rent: 'Noleggio', service: 'Officina & Bikefit', events: 'Uscite di Gruppo', frame: 'Numero Telaio', sos: 'Emergenza' }
  },
  NL: {
    brand: '2WheelHub',
    tagline: 'Geverifieerde Fietsmarktplaats, Verhuur & Peloton',
    back: '← 1 Stap Terug',
    menuBtn: '☰ Menu',
    heroHeading: 'Veilige Fietsmarktplaats, Verhuur, Service & Groepsritten',
    heroSub: 'Alleen goedgekeurde verkopers en controle van het framenummer.',
    founderBtn: '🏅 Oprichterscode',
    newListingBtn: '+ Advertentie',
    tabs: { all: 'Alles', sale: 'Te Koop', rent: 'Verhuur', service: 'Service & Bikefit', events: 'Groepsritten', frame: 'Framenummer', sos: 'Noodgeval' }
  },
  JA: {
    brand: '2WheelHub',
    tagline: '認証済みサイクルマーケット・レンタル・コミュニティ',
    back: '← 1つ戻る',
    menuBtn: '☰ メニュー',
    heroHeading: '安心の自転車マーケット・レンタル・整備・グループライド',
    heroSub: 'モデレーター承認済み出品者のみ掲載、フレーム番号照会付き。',
    founderBtn: '🏅 創設メンバーコード',
    newListingBtn: '+ 出品する',
    tabs: { all: 'すべて', sale: '販売', rent: 'レンタル', service: '整備・バイクフィット', events: 'グループライド', frame: 'フレーム番号照会', sos: '緊急時' }
  },
  AR: {
    brand: '2WheelHub',
    tagline: 'سوق الدراجات الموثوق والتأجير ومجموعات الركوب',
    back: '→ خطوة للخلف',
    menuBtn: '☰ القائمة',
    heroHeading: 'سوق دراجات آمن، تأجير، صيانة وفعاليات ركوب جماعية',
    heroSub: 'بائعون معتمدون فقط، مع فحص الرقم التسلسلي للإطار.',
    founderBtn: '🏅 رمز العضو المؤسس',
    newListingBtn: '+ إضافة إعلان',
    tabs: { all: 'الكل', sale: 'للبيع', rent: 'للإيجار', service: 'صيانة وقياس', events: 'مجموعات الركوب', frame: 'فحص الإطار', sos: 'نداء طوارئ' }
  }
};

// 2. APPLICATION STATE & SEED DATA
const state = {
  lang: 'TR',
  view: 'public',
  activeTab: 'all',
  search: '',
  city: '',
  page: 1,
  pageSize: 6,
  historyStack: [],
  isFounder: false,
  quotaUsed: 2,
  stolenSerials: new Set(['SN-2026-STOLEN']),
  listings: [
    {
      id: '11111111-1111-4111-8111-111111111101',
      type: 'sale',
      title: 'Giant TCR Advanced Pro 0 Disc (Ultegra Di2)',
      brand: 'Giant',
      city: 'İzmir',
      price: 94500,
      unit: '₺',
      seller: 'Ege Peloton Garage',
      founder: true,
      weightKg: 7.18,
      serial: 'SN-2026-TCR01',
      expertise: 'Moderatör onaylı karbon kadro taraması temiz, yeni zincir ve fren balatası.',
      marketComp: 'Benzer piyasa satışları: 92.000 ₺ – 99.000 ₺ (Adil Fiyat)',
      sample: true,
      status: 'active'
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      type: 'rent',
      title: 'Cervélo Caledonia Karbon Yol Bisikleti Kiralama',
      brand: 'Cervélo',
      city: 'İzmir',
      price: 1850,
      unit: '₺ / gün',
      seller: 'Çeşme GranFondo Hub',
      founder: true,
      weightKg: 7.65,
      serial: 'SN-2026-CRV88',
      expertise: 'Her kiralama öncesi tork ve vites ayarı kontrol edilir, yedek iç lastik dahildir.',
      marketComp: 'Bölge günlük ortalama: 1.900 ₺ – 2.200 ₺',
      sample: true,
      status: 'active',
      bookings: [
        { start: '2026-12-12', end: '2026-12-15' }
      ]
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      type: 'service',
      title: '3D Dinamik Bikefit + Tam Yarış Bakımı Paketi',
      brand: 'Shimano / Retül',
      city: 'İstanbul',
      price: 4200,
      unit: '₺',
      seller: 'VeloLab Atölye',
      founder: false,
      weightKg: null,
      serial: '',
      expertise: 'Sele basıncı, kal ayarı, gidon uzanımı ve ultrasonik aktarma organı temizliği.',
      marketComp: 'İstanbul atölye ortalaması: 4.500 ₺',
      sample: true,
      status: 'active'
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      type: 'rent',
      title: 'Canyon Grizl CF SL 7 Gravel Kiralama',
      brand: 'Canyon',
      city: 'Muğla',
      price: 1650,
      unit: '₺ / gün',
      seller: 'Datça Gravel Base',
      founder: true,
      weightKg: 8.85,
      serial: 'SN-2026-GRZ14',
      expertise: '45mm tubeless gravel lastikler, bikepacking çanta bağlantıları hazır.',
      marketComp: 'Bölge günlük ortalama: 1.750 ₺',
      sample: true,
      status: 'active',
      bookings: []
    }
  ],
  events: null // sunucudan gelir (moderatör ekler); null: henüz yüklenmedi
};

// 3. UTILITIES & SINGLE-STEP HISTORY
function escapeHtml(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// Arama için sadeleştirme: "İzmir" ile "izmir", "Cervélo" ile "cervelo" eşleşir (uyum.js fold ile aynı).
const foldText = (text) => String(text ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i');

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.style.display = 'block';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3400);
}

function pushHistorySnapshot() {
  state.historyStack.push({
    view: state.view,
    activeTab: state.activeTab,
    city: state.city,
    search: state.search,
    page: state.page
  });
  if (state.historyStack.length > 25) state.historyStack.shift();
  document.getElementById('btnBackStep').disabled = state.historyStack.length === 0;
}

function stepBackOne() {
  const openModal = document.querySelector('.modal-backdrop.open');
  if (openModal) {
    openModal.classList.remove('open');
    return;
  }
  const prev = state.historyStack.pop();
  document.getElementById('btnBackStep').disabled = state.historyStack.length === 0;
  if (!prev) return;
  state.view = prev.view;
  state.activeTab = prev.activeTab;
  state.city = prev.city;
  state.search = prev.search;
  document.getElementById('searchInput').value = state.search;
  state.page = prev.page;
  document.getElementById('cityFilter').value = state.city;
  renderAll();
}

// 4. RENDERING FUNCTIONS
// Giriş yapmış satıcının görünen adı (yoksa null)
let sellerName = null;

// Satıcı hesabı arayüzü için çeviriler (ana sözlüğe dokunmadan)
const I18N_SELLER = {
  TR: { cat: 'Kategoriler', login: '🔑 Satıcı Girişi', seller: '🛡️ Satıcı Ol', logout: 'Çıkış', free: 'Lansman Ücretsiz' },
  EN: { cat: 'Categories', login: '🔑 Seller Login', seller: '🛡️ Become a Seller', logout: 'Log out', free: 'Launch period: free' },
  DE: { cat: 'Kategorien', login: '🔑 Verkäufer-Login', seller: '🛡️ Verkäufer werden', logout: 'Abmelden', free: 'Startphase kostenlos' },
  FR: { cat: 'Catégories', login: '🔑 Connexion vendeur', seller: '🛡️ Devenir vendeur', logout: 'Déconnexion', free: 'Lancement gratuit' },
  ES: { cat: 'Categorías', login: '🔑 Acceso vendedor', seller: '🛡️ Ser vendedor', logout: 'Salir', free: 'Lanzamiento gratis' },
  IT: { cat: 'Categorie', login: '🔑 Accesso venditore', seller: '🛡️ Diventa venditore', logout: 'Esci', free: 'Lancio gratuito' },
  NL: { cat: 'Categorieën', login: '🔑 Verkoper inloggen', seller: '🛡️ Verkoper worden', logout: 'Uitloggen', free: 'Lancering gratis' },
  JA: { cat: 'カテゴリ', login: '🔑 出品者ログイン', seller: '🛡️ 出品者になる', logout: 'ログアウト', free: 'ローンチ期間無料' },
  AR: { cat: 'الفئات', login: '🔑 دخول البائع', seller: '🛡️ كن بائعًا', logout: 'خروج', free: 'الإطلاق مجاني' }
};
const sellerText = () => I18N_SELLER[state.lang] || I18N_SELLER.TR;

function applyLanguage() {
  const t = I18N[state.lang] || I18N.TR;
  document.documentElement.lang = state.lang.toLowerCase();
  document.documentElement.dir = state.lang === 'AR' ? 'rtl' : 'ltr';
  document.getElementById('brandTitle').textContent = t.brand;
  document.getElementById('brandTagline').textContent = t.tagline;
  document.getElementById('btnBackStep').textContent = t.back;
  document.getElementById('btnOpenMenu').textContent = t.menuBtn;
  document.getElementById('heroHeading').textContent = t.heroHeading;
  document.getElementById('heroSub').textContent = t.heroSub;
  document.getElementById('btnOpenFounder').textContent = state.isFounder ? '🏅 Kurucu Üye Aktif' : t.founderBtn;
  document.getElementById('btnOpenNewListing').textContent = t.newListingBtn;

  document.getElementById('tabAll').textContent = t.tabs.all;
  document.getElementById('tabSale').textContent = t.tabs.sale;
  document.getElementById('tabRent').textContent = t.tabs.rent;
  document.getElementById('tabService').textContent = t.tabs.service;
  document.getElementById('tabPart').textContent = t.tabs.part || (state.lang === 'TR' ? 'Yedek Parça' : 'Spare Parts');
  document.getElementById('tabEvents').textContent = t.tabs.events;
  document.getElementById('tabFrame').textContent = t.tabs.frame;
  document.getElementById('tabSos').textContent = t.tabs.sos;

  document.querySelector('.category-title').textContent = sellerText().cat;
  document.getElementById('btnOpenSeller').textContent = sellerText().seller;
  renderSellerState();
}

let vitrinTimer;
function renderListings() {
  const more = Boolean(window.vitrin?.hasMore());
  if (window.vitrin?.needsFirst()) {
    clearTimeout(vitrinTimer);
    vitrinTimer = setTimeout(() => window.vitrin.more().then(renderListings, () => showToast('İlanların devamı yüklenemedi.')), 300);
  }
  const grid = document.getElementById('listingsGrid');
  const filtered = state.listings.filter((item) => {
    if (item.status !== 'active') return false;
    if (['sale', 'rent', 'service', 'part'].includes(state.activeTab) && item.type !== state.activeTab) return false;
    if (state.city && item.city !== state.city) return false;
    const q = foldText(state.search.trim());
    if (q) {
      const hay = foldText(`${item.title} ${item.brand} ${item.city} ${item.expertise} ${item.seller} ${item.serial || ''}`);
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
  state.totalPages = totalPages;
  if (state.page > totalPages) state.page = totalPages;
  const start = (state.page - 1) * state.pageSize;
  const pageItems = filtered.slice(start, start + state.pageSize);

  document.getElementById('pageInfo').textContent = `Sayfa ${state.page} / ${totalPages} (${filtered.length}${more ? '+' : ''} kayıt)`;
  document.getElementById('btnPrevPage').disabled = state.page <= 1;
  document.getElementById('btnNextPage').disabled = state.page >= totalPages && !more;

  if (pageItems.length === 0) {
    grid.innerHTML = `<div class="panel-box u-tam-genislik"><p class="card-meta">Aramanıza uygun aktif ilan bulunamadı.</p></div>`;
    return;
  }

  grid.innerHTML = pageItems.map((item) => {
    const visClass = item.type === 'rent' ? 'vis-rent' : item.type === 'service' || item.type === 'part' ? 'vis-service' : 'vis-sale';
    const typeLabel = item.type === 'rent' ? 'Kiralık' : item.type === 'service' ? 'Servis & Bikefit' : item.type === 'part' ? 'Yedek Parça' : 'Satılık';
    return `
      <article class="card">
        <div class="u-izgara-10">
          <div class="card-visual ${visClass}">
            <div>
              <span class="tag tag-sage">${typeLabel}</span>
              <div class="card-meta u-ust-bosluk">📍 ${escapeHtml(item.city)} · ${escapeHtml(item.brand)}</div>
            </div>
            <div class="card-price">${item.price.toLocaleString('tr-TR')} ${escapeHtml(item.unit)}</div>
          </div>

          <div class="badge-row">
            ${item.sample ? '<span class="tag tag-warn">Örnek ilan</span>' : ''}
            ${item.sample || item.verified === false ? '' : '<span class="tag tag-sage">🛡️ Onaylı Satıcı</span>'}
            ${item.founder ? '<span class="tag tag-peach">🏅 Kurucu Üye</span>' : ''}
            ${item.weightKg ? `<span class="tag tag-sky">⚖️ ${Number(item.weightKg)} kg</span>` : ''}
            ${uyumBadges(item)}
          </div>

          <h3 class="card-title">${escapeHtml(item.title)}</h3>
          <p class="card-meta u-bosluksuz">${escapeHtml(item.expertise)}</p>
          <div class="tag tag-warn u-kose-10">📊 ${escapeHtml(item.marketComp)}</div>
        </div>

        <div class="card-footer">
          <span class="card-meta">Satıcı: <strong>${escapeHtml(item.seller)}</strong></span>
          <button type="button" class="btn-primary" data-open-listing="${escapeHtml(item.id)}">
            ${item.type === 'rent' ? 'Takvim & Kirala' : 'İncele'}
          </button>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-open-listing]').forEach((btn) => {
    btn.addEventListener('click', () => openListingDetail(btn.getAttribute('data-open-listing')));
  });
}

const eventDay = (date) => new Date(`${date}T00:00:00Z`).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Sekme her açıldığında liste yenilenir; ulaşılamazsa önceki liste ekranda kalır.
async function loadEvents() {
  const grid = document.getElementById('eventsGrid');
  try {
    const response = await fetch(`${window.PAYMENT_API || ''}/api/etkinlik`);
    if (!response.ok) throw new Error('Etkinlikler alınamadı');
    state.events = (await response.json()).events;
    renderEvents();
  } catch {
    if (!state.events) grid.innerHTML = '<p class="card-meta u-tam-genislik">Etkinlikler yüklenemedi. Lütfen biraz sonra tekrar deneyin.</p>';
  }
}

// Katıldığı etkinliklerin iptal kodları yalnızca bu tarayıcıda durur: { etkinlik no: kod }
const JOIN_KEY = '2t_etkinlik_v1';
let joinCodes = (() => { try { return JSON.parse(localStorage.getItem(JOIN_KEY)) || {}; } catch { return {}; } })();
function saveJoinCodes() { try { localStorage.setItem(JOIN_KEY, JSON.stringify(joinCodes)); } catch { /* depolama kapalıysa sayfa açık kaldıkça geçerli */ } }

function openJoin(ev) {
  document.getElementById('joinEvent').textContent = `${ev.title} · ${eventDay(ev.date)} ${ev.time}`;
  document.getElementById('joinForm').dataset.event = ev.id;
  document.getElementById('joinModal').classList.add('open');
  document.getElementById('joinName').focus();
}
async function postEvent(path, body) {
  try {
    const response = await fetch(`${window.PAYMENT_API || ''}/api/etkinlik/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return data;
    showToast(data.error || 'İşlem tamamlanamadı.');
  } catch { showToast('Sunucuya ulaşılamadı.'); }
  return null;
}
document.getElementById('joinForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = document.getElementById('btnSubmitJoin');
  const eventId = e.currentTarget.dataset.event;
  button.disabled = true;
  const data = await postEvent('katil', { eventId, name: document.getElementById('joinName').value, phone: document.getElementById('joinPhone').value });
  button.disabled = false;
  if (data) {
    joinCodes[eventId] = data.code;
    saveJoinCodes();
    document.getElementById('joinModal').classList.remove('open');
    showToast('Sürüşe katıldınız!');
  }
  loadEvents(); // dolduysa ya da kaldırıldıysa liste güncellensin
});
document.getElementById('eventsGrid').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-join], [data-leave]');
  if (!button) return;
  if (button.dataset.join) {
    const ev = state.events.find((x) => x.id === button.dataset.join);
    if (ev) openJoin(ev);
    return;
  }
  const id = button.dataset.leave;
  if (!window.confirm('Katılımınız iptal edilsin mi?')) return;
  button.disabled = true;
  if (await postEvent('ayril', { code: joinCodes[id] })) {
    delete joinCodes[id];
    saveJoinCodes();
    showToast('Katılımınız iptal edildi.');
  }
  loadEvents();
});

function joinButton(ev) {
  if (joinCodes[ev.id]) return `<button type="button" class="btn-pill" data-leave="${escapeHtml(ev.id)}">Katılımdan Ayrıl</button>`;
  const full = ev.capacity && ev.joined >= ev.capacity;
  return `<button type="button" class="btn-primary" data-join="${escapeHtml(ev.id)}"${full ? ' disabled' : ''}>${full ? 'Kontenjan Dolu' : 'Sürüşe Katıl'}</button>`;
}

function renderEvents() {
  const grid = document.getElementById('eventsGrid');
  if (!state.events) { grid.innerHTML = '<p class="card-meta u-tam-genislik">Etkinlikler yükleniyor…</p>'; return; }
  grid.innerHTML = state.events.map((ev) => `
      <article class="card">
        <div class="u-izgara-8">
          <div class="badge-row">
            <span class="tag tag-sky">🚴 ${escapeHtml(ev.club)}</span>
            <span class="tag tag-sage">${ev.capacity ? `Kontenjan: ${Number(ev.joined)} / ${Number(ev.capacity)}` : `Katılan: ${Number(ev.joined)}`}</span>
          </div>
          <h3 class="card-title">${escapeHtml(ev.title)}</h3>
          <div class="card-meta">📅 ${escapeHtml(eventDay(ev.date))} · ${escapeHtml(ev.time)}</div>
          <div class="card-meta">📍 ${escapeHtml(ev.place)}</div>
          ${ev.pace ? `<div class="card-meta">⚡ ${escapeHtml(ev.pace)}</div>` : ''}
          ${ev.link ? `<div class="card-meta">🔗 <a href="${escapeHtml(ev.link)}" target="_blank" rel="noopener noreferrer">Etkinlik bilgisi</a></div>` : ''}
        </div>
        <div class="card-footer">
          <span class="card-meta">${joinCodes[ev.id] ? '✅ Katılıyorsunuz' : 'Açık grup sürüşü'}</span>
          ${joinButton(ev)}
        </div>
      </article>
    `).join('') || '<p class="card-meta u-tam-genislik">Yaklaşan etkinlik yok. Yeni etkinlikler burada duyurulur.</p>';
}

function renderAll() {
  applyLanguage();
  document.querySelectorAll('.tab-btn[data-tab]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-tab') === state.activeTab);
  });

  const isListingsTab = ['all', 'sale', 'rent', 'service', 'part'].includes(state.activeTab);
  document.getElementById('listingFilters').classList.toggle('hidden', !isListingsTab);
  document.getElementById('listingsGrid').classList.toggle('hidden', !isListingsTab);
  document.getElementById('paginationBar').classList.toggle('hidden', !isListingsTab);

  document.getElementById('framePanel').classList.toggle('hidden', state.activeTab !== 'frame');
  document.getElementById('eventsPanel').classList.toggle('hidden', state.activeTab !== 'events');
  document.getElementById('sosPanel').classList.toggle('hidden', state.activeTab !== 'sos');

  if (isListingsTab) renderListings();
  if (state.activeTab === 'events') { renderEvents(); loadEvents(); }

  runLayoutOverflowAudit();
}

// 5. LISTING DETAIL & RENTAL
const SELLER_KIND = { bireysel: 'Bireysel satıcı', esnaf: 'Esnaf', tacir: 'Tacir' };
// Satıcı kimliği (e-ticaret mevzuatı)
function sellerBlock(item) {
  if (item.sample) return '<div class="trust-pill"><strong>Örnek ilan</strong><span>Tanıtım amaçlıdır; gösterilen satıcı ve ürün gerçek değildir. Buradan yapılan sipariş test işlemidir.</span></div>';
  const s = item.sellerInfo;
  if (!s) return '';
  return `<div class="trust-pill"><strong>Satıcı: ${escapeHtml(s.name)}</strong>
    <span>${escapeHtml(SELLER_KIND[s.kind] || '')} · ${escapeHtml(item.city)}${s.mersis ? ` · MERSİS: ${escapeHtml(s.mersis)}` : ''}${s.kep ? ` · KEP: ${escapeHtml(s.kep)}` : ''}</span>
    <span>Satıcının telefon ve e-posta bilgisi platformda kayıtlıdır. Sorun mu var? <a href="iletisim.html#basvuru">Bildirin</a>.</span></div>`;
}

// Bugünden n gün sonrası, Türkiye saatiyle (YYYY-AA-GG).
const rentDay = (n = 0) => new Date(Date.now() + 3 * 3600000 + n * 86400000).toISOString().slice(0, 10);
const addDays = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);

// Takvimde elle yazılan tarihler min/max sınırını aşabildiği için gönderirken de denetlenir.
function rentDateError(start, end) {
  if (!start || !end) return 'Başlangıç ve bitiş tarihini seçin.';
  if (start < rentDay()) return 'Başlangıç tarihi geçmişte olamaz.';
  if (start >= end) return 'Bitiş tarihi başlangıçtan sonra olmalıdır.';
  if (end > addDays(start, 365)) return 'Kiralama süresi en fazla 365 gün olabilir.';
  return '';
}

function bindRentDates() {
  const start = document.getElementById('rentStart');
  const end = document.getElementById('rentEnd');
  const sync = () => {
    start.min = rentDay();
    if (!start.value || start.value < start.min) return;
    end.min = addDays(start.value, 1);
    end.max = addDays(start.value, 365);
    if (end.value && end.value < end.min) end.value = end.min;
  };
  start.addEventListener('change', sync);
  sync();
}

function openListingDetail(id) {
  const item = state.listings.find((x) => x.id === id);
  if (!item) return;
  document.getElementById('detailModalTitle').textContent = item.title;
  const body = document.getElementById('detailModalBody');

  if (item.type === 'rent') {
    body.innerHTML = `
      <div class="trust-pill">
        <strong>Kiralama Takvimi &amp; Çakışma Kilidi (1–365 Gün)</strong>
        <span>Mevcut dolu aralıklar:</span>
        <ul class="u-liste" id="bookedList"></ul>
        <span id="rentBusy" role="status"></span>
      </div>
      <div class="filter-bar u-cercevesiz">
        <div>
          <label class="card-meta" for="rentStart">Başlangıç Tarihi</label>
          <input type="date" id="rentStart" value="${rentDay(1)}" />
        </div>
        <div>
          <label class="card-meta" for="rentEnd">Bitiş Tarihi</label>
          <input type="date" id="rentEnd" value="${rentDay(4)}" />
        </div>
      </div>
      <div class="filter-bar u-cercevesiz">
        <input id="rentName" autocomplete="name" placeholder="Ad Soyad" aria-label="Ad Soyad" maxlength="60" />
        <input id="rentEmail" type="email" autocomplete="email" placeholder="E-posta" aria-label="E-posta" />
        <input id="rentPhone" type="tel" autocomplete="tel" placeholder="Telefon (+905XXXXXXXXX)" aria-label="Telefon" />
        <button type="button" class="btn-primary" id="btnConfirmRent">Ödemesiz Rezervasyon Yap</button>
      </div>
      <label class="onay"><input type="checkbox" id="rentTerms" /> <span><a href="kosullar.html" target="_blank" rel="noopener">Kullanım Koşulları</a>'nı kabul ediyorum, <a href="kvkk.html" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>'ni okudum. Başlangıç gününden önce ücretsiz iptal edebilirim.</span></label>
      <div id="rentFeedback" class="result-banner res-neutral">Tarih ve iletişim bilgisi girin. Rezervasyon sunucuda kaydedilir, size bir rezervasyon kodu verilir.</div>
    `;
    bindRentDates();
    let booked = [];
    // Yalnızca uyarır: dolu günler müşterinin kendi rezervasyonu olabilir. Son kararı sunucu verir.
    const warnBusy = () => {
      const s = document.getElementById('rentStart').value;
      const e = document.getElementById('rentEnd').value;
      const busy = s && e && booked.some((r) => s < r.end && e > r.start);
      document.getElementById('rentBusy').textContent = busy ? 'Seçtiğiniz günler dolu, başka tarih seçin. Bu günler sizin rezervasyonunuzsa aynı e-postayla ödeyebilirsiniz.' : '';
    };
    ['rentStart', 'rentEnd'].forEach((key) => document.getElementById(key).addEventListener('change', warnBusy));
    const renderBooked = (ranges) => {
      booked = ranges;
      warnBusy();
      document.getElementById('bookedList').innerHTML = ranges.map((r) => `<li>${escapeHtml(r.start)} → ${escapeHtml(r.end)} (Dolu)</li>`).join('') || '<li>Henüz dolu tarih yok</li>';
    };
    renderBooked(item.bookings || []);
    if (uyumProfile.fitId) {
      document.getElementById('rentName').value = uyumProfile.name || '';
      document.getElementById('rentFeedback').textContent += ' Kayıtlı Bike Fit ölçüleriniz de rezervasyona eklenir.';
    }
    fetch(`${window.PAYMENT_API || ''}/api/rezervasyon/musaitlik?listingId=${encodeURIComponent(id)}`)
      .then((r) => r.json()).then((d) => { if (Array.isArray(d.booked)) renderBooked(d.booked); }).catch(() => {});

    document.getElementById('btnConfirmRent').addEventListener('click', async () => {
      const s = document.getElementById('rentStart').value;
      const e = document.getElementById('rentEnd').value;
      const fb = document.getElementById('rentFeedback');
      const btn = document.getElementById('btnConfirmRent');
      const fail = (m) => { fb.className = 'result-banner res-stolen'; fb.textContent = m; btn.disabled = false; };
      const dateError = rentDateError(s, e);
      if (dateError) return fail(dateError);
      btn.disabled = true;
      fb.className = 'result-banner res-neutral';
      fb.textContent = 'Rezervasyon kaydediliyor…';
      try {
        const response = await fetch(`${window.PAYMENT_API || ''}/api/rezervasyon`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            listingId: id, start: s, end: e,
            name: document.getElementById('rentName').value,
            email: document.getElementById('rentEmail').value,
            phone: document.getElementById('rentPhone').value,
            fitId: uyumProfile.fitId,
            terms: document.getElementById('rentTerms').checked
          })
        });
        const data = await response.json();
        if (!response.ok) return fail(data.error || 'Rezervasyon yapılamadı.');
        window.location.assign(`rezervasyon.html?kod=${encodeURIComponent(data.code)}`);
      } catch {
        fail('Sunucuya ulaşılamadı.');
      }
    });
  } else {
    body.innerHTML = `
      <div class="trust-pill">
        <strong>Haklarınız</strong>
        ${item.verified === undefined
          ? `<div>• Teslimat ücretsizdir. ${item.type === 'service' ? 'Hizmet randevu günü verilir.' : 'Ürün en geç 30 gün içinde teslim edilir.'}</div>
             <div>• 14 gün içinde gerekçe göstermeden cayabilirsiniz. Ayrıntı: <a href="iade.html" target="_blank" rel="noopener">Cayma, İade ve Teslimat</a>.</div>`
          : `<div>• Sözleşme, satıcı ile aranızda kurulur. Satıcı ticari ise ön bilgilendirme ve 14 gün cayma hakkı sağlamak zorundadır.</div>
             <div>• Bireysel satıcıdan alışverişte tüketici mevzuatındaki cayma hakkı uygulanmaz.</div>`}
      </div>
    `;
  }

  body.insertAdjacentHTML('afterbegin', sellerBlock(item) + uyumDetail(item));
  uyumBindDetail();
  document.getElementById('detailModal').classList.add('open');
}

// 6. GEMINI ASSISTANT (PROMPT INJECTION & EXTERNAL LINK SANITIZED)
function sanitizeGeminiReply(text) {
  return String(text || '').replace(
    /https?:\/\/(?!(?:www\.)?(?:2tekerinden\.com|2wheelhub\.com)\b)[^\s)]+/gi,
    '[güvenlik nedeniyle dış bağlantı engellendi]'
  );
}

function generateAssistantReply(prompt) {
  const q = foldText(prompt);
  const openTab = (tab) => {
    pushHistorySnapshot();
    state.activeTab = tab;
    state.page = 1;
    renderAll();
  };
  if (q.includes('kiralik') || q.includes('rent')) {
    openTab('rent');
    return 'Seni doğrudan Kiralık Bisikletler sekmesine yönlendirdim. Takvimde çakışan tarihler otomatik olarak engellenir.';
  }
  if (q.includes('kadro') || q.includes('seri') || q.includes('calinti')) {
    openTab('frame');
    return 'Kadro Seri No Sorgu ekranını açtım. Örnek olarak SN-2026-STOLEN veya SN-2026-TCR01 kodlarını test edebilirsin.';
  }
  if (q.includes('surus') || q.includes('etkinlik') || q.includes('grup')) {
    openTab('events');
    return 'Sürüş Grupları & Etkinlikler bölümüne geçtik. Yaklaşan sürüşlerin tarihini ve buluşma yerini burada görebilirsin.';
  }
  if (q.includes('iade') || q.includes('kargo') || q.includes('hakem')) {
    return 'Kartla ödenen ürünlerde teslimat ücretsizdir. Teslimattan itibaren 14 gün içinde gerekçe göstermeden cayabilirsin; anlaşmalı kargoyla iade ücretsizdir ve bedel en geç 14 gün içinde iade edilir. Kiralamayı başlangıç gününden önce ücretsiz iptal edebilirsin. Ayrıntılar sayfanın altındaki Cayma, İade ve Teslimat bağlantısında.';
  }
  return '2 Tekerinden & 2WheelHub üzerinde yalnızca moderatör onaylı satıcılar ilan açabilir. İlk 3 ay ücretsizdir, sonrasında aylık 10 ilan ücretsizdir. Hangi kategoriye geçmek istersin?';
}

function sendGeminiMessage(customText) {
  const input = document.getElementById('geminiInput');
  const msg = (customText ?? input.value).trim();
  if (!msg) return;
  input.value = '';
  const log = document.getElementById('geminiChatLog');
  log.innerHTML += `<div class="chat-msg chat-user">${escapeHtml(msg)}</div>`;
  const reply = sanitizeGeminiReply(generateAssistantReply(msg));
  log.innerHTML += `<div class="chat-msg chat-ai">${escapeHtml(reply)}</div>`;
  log.scrollTop = log.scrollHeight;
}

// 7. AUTOMATIC DOM OVERFLOW AUDIT (320px - 1440px)
function runLayoutOverflowAudit() {
  const viewportWidth = window.innerWidth;
  const docScrollWidth = document.documentElement.scrollWidth;
  const offenders = [];

  document.querySelectorAll('body *').forEach((el) => {
    if (el.offsetParent === null) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && (rect.right > viewportWidth + 1 || rect.left < -1)) {
      el.style.maxWidth = '100%';
      el.style.overflowWrap = 'anywhere';
      offenders.push({
        tag: el.tagName.toLowerCase(),
        id: el.id || null,
        right: Math.round(rect.right),
        viewportWidth
      });
    }
  });

  const report = {
    viewportWidth,
    documentScrollWidth: document.documentElement.scrollWidth,
    hasHorizontalOverflow: document.documentElement.scrollWidth > viewportWidth + 1,
    offendersCount: offenders.length,
    offenders: offenders.slice(0, 10)
  };
  window.__lastLayoutAudit = report;
  return report;
}

window.__layoutAuditReport = runLayoutOverflowAudit;

// 8. EVENT LISTENERS
document.getElementById('btnBackStep').addEventListener('click', stepBackOne);
document.getElementById('brandHome').addEventListener('click', () => {
  pushHistorySnapshot();
  state.view = 'public';
  state.activeTab = 'all';
  state.city = '';
  state.search = '';
  state.page = 1;
  document.getElementById('searchInput').value = '';
  document.getElementById('cityFilter').value = '';
  renderAll();
});

document.getElementById('langSelect').addEventListener('change', (e) => {
  state.lang = e.target.value;
  renderAll();
});

document.querySelectorAll('.tab-btn[data-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    pushHistorySnapshot();
    state.activeTab = btn.getAttribute('data-tab');
    state.page = 1;
    renderAll();
  });
});

document.getElementById('searchInput').addEventListener('input', (e) => {
  state.search = e.target.value;
  state.page = 1;
  renderListings();
});

document.getElementById('cityFilter').addEventListener('change', (e) => {
  pushHistorySnapshot();
  state.city = e.target.value;
  state.page = 1;
  renderListings();
});

document.getElementById('btnResetFilters').addEventListener('click', () => {
  state.search = '';
  state.city = '';
  state.page = 1;
  document.getElementById('searchInput').value = '';
  document.getElementById('cityFilter').value = '';
  renderListings();
});

document.getElementById('btnPrevPage').addEventListener('click', () => {
  if (state.page > 1) {
    pushHistorySnapshot();
    state.page--;
    renderListings();
  }
});

document.getElementById('btnNextPage').addEventListener('click', async () => {
  pushHistorySnapshot();
  // Son sayfadaysak ilanların devamını sunucudan iste (renderListings, sayfa yoksa sonuncuya döner).
  if (state.page >= state.totalPages && window.vitrin?.hasMore()) {
    try { await window.vitrin.more(); } catch { showToast('İlanların devamı yüklenemedi.'); return; }
  }
  state.page++;
  renderListings();
});

document.getElementById('brandHome').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  e.preventDefault();
  e.currentTarget.click();
});

// Frame Checker
async function checkFrameSerial(serialRaw) {
  const serial = String(serialRaw || '').trim().toUpperCase();
  const box = document.getElementById('frameCheckResult');
  if (serial.length < 4) {
    box.className = 'result-banner res-neutral';
    box.textContent = 'Lütfen en az 4 karakterli geçerli bir kadro seri numarası girin.';
    return;
  }
  if (state.stolenSerials.has(serial)) {
    box.className = 'result-banner res-stolen';
    box.textContent = `🚨 UYARI (${serial}): Bu kadro seri numarası bu siteye ÇALINTI olarak bildirilmiştir! İlan açılması ve satışı engellenmiştir.`;
    return;
  }
  await window.vitrin?.findSerial(serial).catch(() => {});
  const found = state.listings.find((l) => l.serial === serial);
  if (found) {
    box.className = 'result-banner res-clean';
    box.textContent = `✅ (${serial}): "${found.title}" ilanıyla eşleşti. Bu siteye yapılmış çalıntı bildirimi yok. Resmî kayıt sorgusu değildir.`;
  } else {
    box.className = 'result-banner res-neutral';
    box.textContent = `ℹ️ KAYIT BULUNAMADI (${serial}): Bu siteye yapılmış çalıntı bildirimi yok. Resmî kayıt sorgusu değildir.`;
  }
}

document.getElementById('btnCheckFrame').addEventListener('click', () => {
  checkFrameSerial(document.getElementById('frameQueryInput').value);
});
document.getElementById('btnSampleStolen').addEventListener('click', () => {
  document.getElementById('frameQueryInput').value = 'SN-2026-STOLEN';
  checkFrameSerial('SN-2026-STOLEN');
});

// Menu Drawer Content
const legalLink = (href, text) => `<a href="${href}">${text}</a>`;
const MENU_DOCS = {
  account: '<strong>Hesabım:</strong> İlan açmak için satıcı başvurusu yapıp onay almanız gerekir. Rezervasyonunuzu kodunuzla görüntüleyebilir ve iptal edebilirsiniz.',
  permissions: '<strong>İzinler:</strong> Site konum, kamera veya mikrofon izni istemez.',
  privacy: `<strong>Gizlilik:</strong> Kimlik belgesi ve kart bilgisi bu sitede alınmaz. Reklam ve izleme çerezi kullanılmaz. Ayrıntı: ${legalLink('kvkk.html', 'KVKK Aydınlatma Metni')}.`,
  about: `<strong>Hakkımızda:</strong> 2 Tekerinden ("mutluluk 2 bacak arasında 😅"), 2WheelHub adıyla da bisiklet alım-satım, kiralama, servis ve sürüş gruplarını bir araya getirir. ${legalLink('iletisim.html', 'İletişim ve künye')}.`,
  terms: `<strong>Satıcı Şartları:</strong> Yalnızca moderatör onaylı satıcılar ilan açabilir. Ticari satıcılar tüketiciye 14 gün cayma hakkı tanımak zorundadır. Tüm kurallar: ${legalLink('kosullar.html#satici', 'Kullanım Koşulları ve Satıcı Kuralları')}.`
};

function openMenuSection(key) {
  document.querySelectorAll('[data-menu-sec]').forEach((b) => {
    b.classList.toggle('active', b.getAttribute('data-menu-sec') === key);
  });
  document.getElementById('menuSectionContent').innerHTML = MENU_DOCS[key] || MENU_DOCS.account;
  document.getElementById('menuModal').classList.add('open');
}

document.getElementById('btnOpenMenu').addEventListener('click', () => openMenuSection('account'));
document.querySelectorAll('[data-menu-sec]').forEach((btn) => {
  btn.addEventListener('click', () => openMenuSection(btn.getAttribute('data-menu-sec')));
});

// Founder Code Modal
document.getElementById('btnOpenFounder').addEventListener('click', () => {
  document.getElementById('founderModal').classList.add('open');
});
document.getElementById('btnRedeemFounder').addEventListener('click', () => {
  const code = document.getElementById('founderCodeInput').value.trim().toUpperCase();
  if (code === 'PELOTON2026') {
    state.isFounder = true;
    document.getElementById('founderModal').classList.remove('open');
    renderAll();
    showToast('🏅 Kurucu Üye rozeti bu ziyaret için açıldı!');
  } else {
    showToast('Geçersiz davet kodu. Test için: PELOTON2026');
  }
});

// Seller session (cookie tabanlı; şifre hiçbir yerde saklanmaz)
function renderSellerState() {
  const text = sellerText();
  document.getElementById('btnLogin').textContent = sellerName ? `👤 ${sellerName} · ${text.logout}` : text.login;
  const badge = document.getElementById('userQuotaBadge');
  badge.hidden = !sellerName;
  badge.textContent = sellerName ? `${sellerName} · ${text.free}` : '';
}
function setSeller(name, mustChange = false) {
  sellerName = name;
  renderSellerState();
  document.getElementById('btnChangePw').hidden = !name;
  if (name && mustChange) openPasswordModal(true);
}
function openPasswordModal(forced) {
  document.getElementById('pwNote').textContent = forced
    ? 'Moderatör şifrenizi sıfırladı. Devam etmek için kendi şifrenizi belirleyin.'
    : 'Şifrenizi değiştirince diğer cihazlardaki oturumlarınız kapanır.';
  document.getElementById('pwModal').classList.add('open');
}
function api(path, body) {
  return fetch(`${window.PAYMENT_API || ''}${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
}
fetch(`${window.PAYMENT_API || ''}/api/satici/ben`).then(async (response) => {
  const data = await response.json().catch(() => ({}));
  if (response.ok && data.name) setSeller(data.name, data.mustChange);
}).catch(() => {});

document.getElementById('btnLogin').addEventListener('click', () => {
  if (!sellerName) return document.getElementById('loginModal').classList.add('open');
  api('/api/satici/cikis', {}).finally(() => {
    setSeller(null);
    showToast('Çıkış yapıldı.');
  });
});
document.getElementById('btnLoginToSeller').addEventListener('click', () => {
  document.getElementById('loginModal').classList.remove('open');
  document.getElementById('sellerModal').classList.add('open');
});
function submitLogin() {
  const button = document.getElementById('btnSubmitLogin');
  button.disabled = true;
  api('/api/satici/giris', {
    email: document.getElementById('lgEmail').value,
    password: document.getElementById('lgPassword').value
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return showToast(data.error || 'Giriş yapılamadı.');
    document.getElementById('lgPassword').value = '';
    document.getElementById('loginModal').classList.remove('open');
    setSeller(data.name, data.mustChange);
    showToast(data.mustChange ? 'Giriş yapıldı. Lütfen yeni şifrenizi belirleyin.' : 'Giriş yapıldı. Artık ilan açabilirsiniz.');
  }).catch(() => showToast('Sunucuya ulaşılamadı.')).finally(() => { button.disabled = false; });
}
document.getElementById('btnSubmitLogin').addEventListener('click', submitLogin);

document.getElementById('btnChangePw').addEventListener('click', () => openPasswordModal(false));
document.getElementById('btnSubmitPw').addEventListener('click', () => {
  const next = document.getElementById('pwNew').value;
  if (next !== document.getElementById('pwNew2').value) return showToast('Yeni şifreler birbiriyle aynı değil.');
  const button = document.getElementById('btnSubmitPw');
  button.disabled = true;
  api('/api/satici/sifre', { current: document.getElementById('pwCurrent').value, next }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return showToast(data.error || 'Şifre değiştirilemedi.');
    ['pwCurrent', 'pwNew', 'pwNew2'].forEach((id) => { document.getElementById(id).value = ''; });
    document.getElementById('pwModal').classList.remove('open');
    showToast('Şifreniz değiştirildi.');
  }).catch(() => showToast('Sunucuya ulaşılamadı.')).finally(() => { button.disabled = false; });
});
document.getElementById('lgPassword').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') submitLogin();
});

// Seller Application Modal
document.getElementById('btnOpenSeller').addEventListener('click', () => {
  document.getElementById('sellerModal').classList.add('open');
});
document.getElementById('slKind').addEventListener('change', (e) => {
  document.getElementById('slBusiness').hidden = e.target.value === 'bireysel';
  document.getElementById('slMersis').hidden = e.target.value !== 'tacir';
});
document.getElementById('btnSubmitSeller').addEventListener('click', () => {
  if (document.getElementById('slPassword').value !== document.getElementById('slPassword2').value) {
    return showToast('Şifreler birbiriyle aynı değil.');
  }
  const button = document.getElementById('btnSubmitSeller');
  button.disabled = true;
  fetch(`${window.PAYMENT_API || ''}/api/satici`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('slName').value,
      shop: document.getElementById('slShop').value,
      city: document.getElementById('slCity').value,
      email: document.getElementById('slEmail').value,
      phone: document.getElementById('slPhone').value,
      about: document.getElementById('slAbout').value,
      password: document.getElementById('slPassword').value,
      adult: document.getElementById('slAdult').checked,
      consent: document.getElementById('slConsent').checked,
      terms: document.getElementById('slTerms').checked,
      kind: document.getElementById('slKind').value,
      legalName: document.getElementById('slLegalName').value,
      address: document.getElementById('slAddress').value,
      taxNo: document.getElementById('slTaxNo').value,
      kep: document.getElementById('slKep').value,
      mersis: document.getElementById('slMersis').value
    })
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return showToast(data.error || 'Başvuru gönderilemedi.');
    document.getElementById('sellerModal').classList.remove('open');
    ['slName', 'slShop', 'slEmail', 'slPhone', 'slAbout', 'slPassword', 'slPassword2', 'slLegalName', 'slAddress', 'slTaxNo', 'slKep', 'slMersis'].forEach((id) => { document.getElementById(id).value = ''; });
    ['slAdult', 'slConsent', 'slTerms'].forEach((id) => { document.getElementById(id).checked = false; });
    showToast('Başvurunuz alındı. Onaylanınca belirlediğiniz şifreyle giriş yapabilirsiniz.');
  }).catch(() => showToast('Sunucuya ulaşılamadı.')).finally(() => { button.disabled = false; });
});

// New Listing Modal
document.getElementById('btnOpenNewListing').addEventListener('click', () => {
  if (!sellerName) {
    showToast('İlan açmak için önce onaylı satıcı hesabınızla giriş yapın.');
    return document.getElementById('loginModal').classList.add('open');
  }
  document.getElementById('nlWho').textContent = `Satıcı: ${sellerName}. İlk 3 ay ücretsiz lansman kapsamında kotanızdan düşülmez.`;
  uyumRenderNewListing();
  document.getElementById('newListingModal').classList.add('open');
});
document.getElementById('btnSubmitListing').addEventListener('click', () => {
  const title = document.getElementById('nlTitle').value.trim();
  const type = document.getElementById('nlType').value;
  const price = Number(document.getElementById('nlPrice').value);
  const city = document.getElementById('nlCity').value;
  const serial = document.getElementById('nlSerial').value.trim().toUpperCase();
  const note = document.getElementById('nlNote').value.trim() || 'Moderatör onaylı satıcı ilanı.';

  if (!title || !price || price <= 0) {
    return showToast('Başlık ve geçerli fiyat girin.');
  }
  if (serial && state.stolenSerials.has(serial)) {
    return showToast('🚨 Bu kadro seri numarası çalıntı sicilinde olduğu için ilan açılamaz!');
  }

  const payload = uyumListingPayload(type);
  if (payload.error) return showToast(payload.error);

  const button = document.getElementById('btnSubmitListing');
  button.disabled = true;
  fetch(`${window.PAYMENT_API || ''}/api/ilan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, title, price, city, serial, note, ...payload.extra })
  }).then(async (response) => {
    const data = await response.json().catch(() => ({}));
    if (response.status === 401) {
      setSeller(null);
      document.getElementById('newListingModal').classList.remove('open');
      document.getElementById('loginModal').classList.add('open');
      return showToast(data.error || 'Oturumunuz sona erdi, tekrar giriş yapın.');
    }
    if (!response.ok) return showToast(data.error || 'İlan gönderilemedi.');
    document.getElementById('newListingModal').classList.remove('open');
    ['nlTitle', 'nlPrice', 'nlSerial', 'nlNote'].forEach((id) => { document.getElementById(id).value = ''; });
    uyumRenderNewListing();
    showToast('İlanınız moderatör onayına gönderildi. Onaylanınca yayınlanır.');
  }).catch(() => showToast('Sunucuya ulaşılamadı.')).finally(() => { button.disabled = false; });
});

// Gemini Modal Triggers
document.getElementById('btnOpenGeminiTop').addEventListener('click', () => {
  document.getElementById('geminiModal').classList.add('open');
});
document.getElementById('btnGeminiFab').addEventListener('click', () => {
  document.getElementById('geminiModal').classList.add('open');
});
document.getElementById('btnSendGemini').addEventListener('click', () => sendGeminiMessage());
document.getElementById('geminiInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') sendGeminiMessage();
});
document.querySelectorAll('[data-gemini-prompt]').forEach((btn) => {
  btn.addEventListener('click', () => sendGeminiMessage(btn.getAttribute('data-gemini-prompt')));
});

// Close Modals
document.querySelectorAll('[data-close-modal]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.getAttribute('data-close-modal')).classList.remove('open');
  });
});
document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) backdrop.classList.remove('open');
  });
});

// Escape açık pencereyi kapatır (profil penceresi kendi içinde yönetir).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  document.querySelector('.modal-backdrop.open:not(#profileModal)')?.classList.remove('open');
});

window.addEventListener('resize', runLayoutOverflowAudit);
window.addEventListener('load', () => {
  renderAll();
});

