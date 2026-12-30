// PayTR ödeme formu. Kart bilgisi bu sitede alınmaz; PayTR'nin ödeme ekranında (iframe) girilir.
(() => {
  const PAYABLE = new Set([1, 2, 3, 4].map((n) => `11111111-1111-4111-8111-11111111110${n}`));
  const FIELDS = [
    ['name', 'Ad', 'text', 'given-name'],
    ['surname', 'Soyad', 'text', 'family-name'],
    ['email', 'E-posta', 'email', 'email'],
    ['gsmNumber', 'Telefon (+905XXXXXXXXX)', 'tel', 'tel'],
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
    const test = state.testPayments !== false; // sunucu söyleyene kadar test sayılır
    form.innerHTML = `
      <div class="trust-pill"><strong>PayTR ile Öde${test ? ' (Test Modu)' : ''}</strong>
      <span>${test ? 'Bu bir demodur. Gerçek kart bilgisi girmeyin. ' : 'Kart bilgisi yalnızca PayTR ekranında girilir. '}<a href="kvkk.html" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>.${rent ? ' Gün sayısı yukarıdaki tarihlerden hesaplanır.' : ''}</span></div>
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
      let dates = {};
      if (rent) {
        const start = document.getElementById('rentStart').value;
        const end = document.getElementById('rentEnd').value;
        const dateError = rentDateError(start, end);
        if (dateError) return fail(dateError);
        days = Math.round((new Date(end) - new Date(start)) / 86400000);
        dates = { start, end };
      }

      button.disabled = true;
      feedback.className = 'result-banner res-neutral';
      feedback.textContent = 'PayTR ödeme ekranı hazırlanıyor…';
      try {
        const response = await fetch(`${window.PAYMENT_API}/api/checkout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ listingId: id, days, ...dates, buyer: Object.fromEntries(new FormData(form)) })
        });
        const data = await response.json();
        if (!response.ok || !data.frameUrl) return fail(data.error || 'Ödeme başlatılamadı.');
        const frame = document.createElement('iframe');
        frame.src = data.frameUrl;
        frame.title = 'PayTR güvenli ödeme';
        frame.style.cssText = 'width:100%;height:72vh;border:0;';
        document.getElementById('detailModalBody').replaceChildren(frame);
      } catch {
        fail('Ödeme sunucusuna ulaşılamadı.');
      }
    });
  };

  // Ödeme sonrası dönüş: sonuç adresten değil, sunucudaki sipariş kaydından okunur.
  const orderNo = new URLSearchParams(window.location.search).get('siparis');
  const MESSAGES = {
    paid: 'Ödemeniz alındı.',
    failed: 'Ödeme tamamlanamadı.',
    mismatch: 'Ödeme tutarı uyuşmuyor, sipariş incelenecek.'
  };
  async function showResult(tries) {
    let order = {};
    try {
      order = await (await fetch(`${window.PAYMENT_API}/api/siparis?no=${encodeURIComponent(orderNo)}`)).json();
    } catch { /* aşağıda yeniden denenir */ }
    const message = MESSAGES[order.status];
    if (message) return showToast(order.test ? `${message} (Test işlemi)` : message);
    if (tries > 1) setTimeout(() => showResult(tries - 1), 15000);
    else showToast('Ödeme sonucu henüz kesinleşmedi.');
  }
  if (orderNo) {
    window.addEventListener('load', () => {
      showToast('Ödeme sonucu kontrol ediliyor…');
      showResult(6);
      window.history.replaceState({}, '', window.location.pathname);
    });
  }
})();
