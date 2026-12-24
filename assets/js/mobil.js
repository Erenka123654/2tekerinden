// Telefon arayüzü: alt gezinme çubuğu, hesap paneli, geri tuşu ve çevrimdışı desteği.
(() => {
  const $ = (id) => document.getElementById(id);
  const TEXT = {
    TR: { explore: 'Keşfet', booking: 'Rezervasyon', add: 'İlan ver', fit: 'Bike Fit', account: 'Hesap', assistant: '✨ Asistan', rules: '📄 Bilgi ve kurallar', admin: '🛠️ Yönetici', nav: 'Alt gezinme' },
    EN: { explore: 'Explore', booking: 'Booking', add: 'Sell', fit: 'Bike Fit', account: 'Account', assistant: '✨ Assistant', rules: '📄 Info and rules', admin: '🛠️ Admin', nav: 'Bottom navigation' },
    DE: { explore: 'Entdecken', booking: 'Buchung', add: 'Inserieren', fit: 'Bike Fit', account: 'Konto', assistant: '✨ Assistent', rules: '📄 Infos und Regeln', admin: '🛠️ Admin', nav: 'Untere Navigation' },
    FR: { explore: 'Explorer', booking: 'Réservation', add: 'Publier', fit: 'Bike Fit', account: 'Compte', assistant: '✨ Assistant', rules: '📄 Infos et règles', admin: '🛠️ Admin', nav: 'Navigation du bas' },
    ES: { explore: 'Explorar', booking: 'Reserva', add: 'Publicar', fit: 'Bike Fit', account: 'Cuenta', assistant: '✨ Asistente', rules: '📄 Información y reglas', admin: '🛠️ Admin', nav: 'Navegación inferior' },
    IT: { explore: 'Esplora', booking: 'Prenotazione', add: 'Pubblica', fit: 'Bike Fit', account: 'Account', assistant: '✨ Assistente', rules: '📄 Info e regole', admin: '🛠️ Admin', nav: 'Navigazione inferiore' },
    NL: { explore: 'Ontdek', booking: 'Reservering', add: 'Plaatsen', fit: 'Bike Fit', account: 'Account', assistant: '✨ Assistent', rules: '📄 Info en regels', admin: '🛠️ Beheer', nav: 'Navigatie onderaan' },
    JA: { explore: '探す', booking: '予約', add: '出品', fit: 'Bike Fit', account: 'アカウント', assistant: '✨ アシスタント', rules: '📄 情報とルール', admin: '🛠️ 管理者', nav: '下部ナビゲーション' },
    AR: { explore: 'استكشف', booking: 'الحجز', add: 'أضف إعلانًا', fit: 'Bike Fit', account: 'الحساب', assistant: '✨ مساعد', rules: '📄 معلومات وقواعد', admin: '🛠️ المشرف', nav: 'التنقل السفلي' }
  };
  const text = () => TEXT[state.lang] || TEXT.TR;

  // Alt çubuk
  function renderNav() {
    const t = text();
    $('mobileNav').setAttribute('aria-label', t.nav);
    document.querySelectorAll('[data-mobile-label]').forEach((el) => { el.textContent = t[el.dataset.mobileLabel]; });
  }
  $('mnExplore').addEventListener('click', () => {
    document.querySelectorAll('.modal-backdrop.open').forEach((m) => m.classList.remove('open'));
    if (state.activeTab !== 'all') $('tabAll').click();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('mnAdd').addEventListener('click', () => $('btnOpenNewListing').click());
  $('mnFit').addEventListener('click', () => $('btnOpenProfile').click());
  $('mnAccount').addEventListener('click', () => {
    renderSheet();
    $('accountModal').classList.add('open');
  });

  // Hesap paneli: telefonda gizlenen üst düğmelerin aynısını çalıştırır.
  function renderSheet() {
    const t = text();
    const list = $('accountList');
    list.textContent = '';
    $('accountTitle').textContent = sellerName || t.account;
    [
      ['btnLogin'], ['btnChangePw'], ['btnOpenSeller'], ['btnOpenFounder'],
      ['btnOpenGeminiTop', t.assistant], ['btnOpenMenu', t.rules]
    ].forEach(([id, label]) => {
      const source = $(id);
      if (source.hidden) return;
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'account-row';
      row.textContent = label || source.textContent;
      row.addEventListener('click', () => {
        $('accountModal').classList.remove('open');
        source.click();
      });
      list.appendChild(row);
    });
    [['iletisim.html', '✉️ İletişim ve başvuru'], ['iade.html', '↩️ Cayma ve iade'], ['kvkk.html', '🔐 KVKK'], ['moderator', t.admin]].forEach(([href, label]) => {
      const row = document.createElement('a');
      row.className = 'account-row';
      row.href = href;
      row.textContent = label;
      list.appendChild(row);
    });
  }

  // Dil değişince alt çubuk da değişsin.
  const applySiteLanguage = window.applyLanguage;
  window.applyLanguage = () => { applySiteLanguage(); renderNav(); };
  renderNav();

  // Telefonun geri tuşu: önce açık pencereyi kapatır, sonra bir önceki sekmeye döner, en son çıkar.
  // Tarayıcı geçmişindeki adım sayısı, sitede geri alınabilecek adım sayısına eşit tutulur.
  const depth = () => document.querySelectorAll('.modal-backdrop.open').length + state.historyStack.length;
  let pushed = 0;
  let rewinding = false;
  window.history.replaceState({ depth: 0 }, '');
  function syncHistory() {
    if (rewinding) return;
    const target = depth();
    while (pushed < target) window.history.pushState({ depth: ++pushed }, '');
    if (pushed > target) {
      rewinding = true;
      window.history.go(target - pushed);
    }
  }
  window.addEventListener('popstate', (event) => {
    pushed = event.state?.depth || 0;
    if (rewinding) rewinding = false;
    else while (depth() > pushed) stepBackOne();
    syncHistory();
  });
  document.addEventListener('click', syncHistory);
  document.addEventListener('change', syncHistory);
  const observer = new MutationObserver(syncHistory);
  document.querySelectorAll('.modal-backdrop').forEach((m) => observer.observe(m, { attributes: true, attributeFilter: ['class'] }));

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.warn('Çevrimdışı desteği açılamadı:', error.message));
  }
})();
