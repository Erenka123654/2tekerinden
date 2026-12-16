// iyzico ödeme formu. Kart bilgisi bu sitede alınmaz; iyzico'nun ödeme sayfasında girilir.
(() => {
  const PAYABLE = new Set([1, 2, 3, 4].map((n) => `11111111-1111-4111-8111-11111111110${n}`));
  const FIELDS = [
    ['name', 'Ad', 'text', 'given-name'],
    ['surname', 'Soyad', 'text', 'family-name'],
    ['email', 'E-posta', 'email', 'email'],
    ['gsmNumber', 'Telefon (+905XXXXXXXXX)', 'tel', 'tel'],
    ['identityNumber', 'Test kimlik no (gerçek T.C. girmeyin)', 'text', 'off'],
    ['city', 'Şehir', 'text', 'address-level2'],
    ['address', 'Adres', 'text', 'street-address']
  ];

  const showDetail = window.openListingDetail;
  window.openListingDetail = (id) => {
    showDetail(id);
    const item = state.listings.find((x) => x.id === id);
    if (!item || !PAYABLE.has(id) || item.status !== 'active') return;

    const rent = item.type === 'rent';
    const form = document.createElement('form');
    form.id = 'payForm';
    form.style.cssText = 'display:grid;gap:8px;';
    form.innerHTML = `
      <div class="trust-pill"><strong>iyzico ile Öde (Test Modu)</strong>
      <span>Bu bir demodur. Gerçek kart veya gerçek kimlik bilgisi girmeyin. <a href="kvkk.html" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>.${rent ? ' Gün sayısı yukarıdaki tarihlerden hesaplanır.' : ''}</span></div>
      ${FIELDS.map(([key, label, type, auto]) =>
        `<input name="${key}" type="${type}" autocomplete="${auto}" placeholder="${label}" aria-label="${label}" required />`).join('')}
      <button type="submit" class="btn-primary">Ödemeye Geç</button>
      <div class="result-banner res-neutral" id="payFeedback" role="status">Tutar sunucuda hesaplanır.</div>`;
    document.getElementById('detailModalBody').appendChild(form);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const feedback = form.querySelector('#payFeedback');
      const button = form.querySelector('button');
      const fail = (message) => {
        feedback.className = 'result-banner res-stolen';
        feedback.textContent = message;
        button.disabled = false;
      };
      if (!window.PAYMENT_API) return fail('Ödeme sunucusu ayarlanmamış (assets/js/config.js).');

      let days = 1;
      if (rent) {
        const start = document.getElementById('rentStart').value;
        const end = document.getElementById('rentEnd').value;
        days = Math.round((new Date(end) - new Date(start)) / 86400000);
        if (!(days >= 1 && days <= 365)) return fail('Geçerli bir kiralama tarih aralığı seçin.');
      }

      button.disabled = true;
      feedback.className = 'result-banner res-neutral';
      feedback.textContent = 'iyzico ödeme sayfası hazırlanıyor…';
      try {
        const response = await fetch(`${window.PAYMENT_API}/api/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listingId: id, days, buyer: Object.fromEntries(new FormData(form)) })
        });
        const data = await response.json();
        if (!response.ok || !data.paymentPageUrl) return fail(data.error || 'Ödeme başlatılamadı.');
        window.location.assign(data.paymentPageUrl);
      } catch {
        fail('Ödeme sunucusuna ulaşılamadı.');
      }
    });
  };

  const result = new URLSearchParams(window.location.search).get('odeme');
  if (result) {
    window.addEventListener('load', () => {
      showToast(result === 'basarili'
        ? 'Test ödemesi tamamlandı. Kesin durum iyzico panelinden kontrol edilir.'
        : 'Ödeme tamamlanamadı.');
      window.history.replaceState({}, '', window.location.pathname);
    });
  }
})();
