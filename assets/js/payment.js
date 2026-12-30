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
      <div class="trust-pill"><strong>Kartla öde (PayTR${test ? ', test modu' : ''})</strong>
      <span>${test ? 'Şu an gerçek para çekilmez, gerçek kart bilgisi girmeyin.' : 'Kart bilgisi yalnızca PayTR ekranında girilir.'} Bilgileriniz siparişi yürütmek için işlenir: <a href="kvkk.html" target="_blank" rel="noopener">KVKK Aydınlatma Metni</a>.${rent ? ' Yukarıdaki tarihler kullanılır; ödeme tamamlanınca rezervasyon da yapılır.' : ''}</span></div>
      ${FIELDS.map(([key, label, type, auto]) =>
        `<input name="${key}" type="${type}" autocomplete="${auto}" placeholder="${label}" aria-label="${label}" required />`).join('')}
      <button type="submit" class="btn-primary">Devam et</button>
      <div class="result-banner res-neutral" id="payFeedback" role="status">Sonraki adımda toplam tutarı ve sözleşmeyi görürsünüz.</div>`;
    document.getElementById('detailModalBody').appendChild(form);

    const feedback = form.querySelector('#payFeedback');
    const fail = (message) => {
      feedback.className = 'result-banner res-stolen';
      feedback.textContent = message;
    };
    async function send(body) {
      const response = await fetch(`${window.PAYMENT_API}/api/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Ödeme başlatılamadı.');
      return data;
    }
    const reason = (error) => (error instanceof TypeError || error instanceof SyntaxError ? 'Ödeme sunucusuna ulaşılamadı.' : error.message);

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const button = form.querySelector('button');
      const order = { listingId: id, buyer: Object.fromEntries(new FormData(form)) };
      if (rent) {
        order.start = document.getElementById('rentStart').value;
        order.end = document.getElementById('rentEnd').value;
        const dateError = rentDateError(order.start, order.end);
        if (dateError) return fail(dateError);
      }
      button.disabled = true;
      feedback.className = 'result-banner res-neutral';
      feedback.textContent = 'Sipariş özeti hazırlanıyor…';
      try {
        showReview(order, await send(order), item);
      } catch (error) {
        fail(reason(error));
        button.disabled = false;
      }
    });

    // Sipariş özeti: metinler sunucudan gelir, alıcı tam olarak bu metinleri onaylar.
    function showReview(order, texts, listing) {
      const review = document.createElement('div');
      review.style.cssText = 'display:grid;gap:12px;';
      review.innerHTML = `
        <div class="trust-pill siparis-ozet"><span>${escapeHtml(listing.title)}</span>
          ${rent ? `<span>${escapeHtml(order.start)} → ${escapeHtml(order.end)}</span>` : ''}
          <strong>Toplam: ${Number(texts.total).toLocaleString('tr-TR')} ₺ (vergiler ve teslimat dahil)</strong></div>
        <h4 class="u-bosluksuz">Ön Bilgilendirme Formu</h4>
        <div class="metin metin-kutu" tabindex="0" data-text="preInfo"></div>
        <h4 class="u-bosluksuz">Mesafeli Satış Sözleşmesi</h4>
        <div class="metin metin-kutu" tabindex="0" data-text="contract"></div>
        <label class="onay"><input type="checkbox" data-ok="preInfo" /> <span>Ön Bilgilendirme Formu'nu okudum, bilgilendirildim.</span></label>
        <label class="onay"><input type="checkbox" data-ok="contract" /> <span>Mesafeli Satış Sözleşmesi'ni okudum ve kabul ediyorum.</span></label>
        <p class="card-meta u-bosluksuz">Siparişi onayladığınızda ödeme yükümlülüğü altına girersiniz.</p>
        <button type="button" class="btn-primary" data-act="pay">Siparişi onayla ve öde</button>
        <button type="button" class="btn-pill" data-act="back">Bilgileri değiştir</button>`;
      review.querySelectorAll('[data-text]').forEach((box) => { box.textContent = texts[box.dataset.text]; });
      const checked = (key) => review.querySelector(`[data-ok="${key}"]`).checked;
      const pay = review.querySelector('[data-act="pay"]');
      review.append(feedback);
      feedback.className = 'result-banner res-neutral';
      feedback.textContent = 'Metinleri okuyup iki kutuyu da işaretleyin.';
      form.hidden = true;
      form.after(review);
      review.scrollIntoView({ block: 'start' });

      review.querySelector('[data-act="back"]').addEventListener('click', () => {
        form.append(feedback);
        feedback.textContent = 'Bilgileri düzenleyip devam edin.';
        form.querySelector('button').disabled = false;
        form.hidden = false;
        review.remove();
      });
      pay.addEventListener('click', async () => {
        if (!checked('preInfo') || !checked('contract')) return fail('Devam etmek için iki metni de onaylayın.');
        pay.disabled = true;
        feedback.className = 'result-banner res-neutral';
        feedback.textContent = 'PayTR ödeme ekranı hazırlanıyor…';
        try {
          const data = await send({ ...order, approve: { preInfo: true, contract: true, textId: texts.textId } });
          showFrame(data);
        } catch (error) {
          fail(reason(error));
          pay.disabled = false;
        }
      });
    }

    function showFrame(data) {
      const copy = document.createElement('a');
      copy.className = 'btn-pill';
      copy.style.textDecoration = 'none';
      copy.textContent = 'Sözleşmeyi indir ve sakla';
      copy.download = `2tekerinden-sozlesme-${data.orderNo}.txt`;
      copy.href = URL.createObjectURL(new Blob([`\uFEFFSipariş no: ${data.orderNo}\n\n${data.preInfo}\n\n\n${data.contract}\n`], { type: 'text/plain;charset=utf-8' }));
      const number = document.createElement('p');
      number.className = 'card-meta';
      number.style.margin = '0';
      number.textContent = `Sipariş no: ${data.orderNo}`;
      const frame = document.createElement('iframe');
      frame.src = data.frameUrl;
      frame.title = 'PayTR güvenli ödeme';
      frame.style.cssText = 'width:100%;height:72vh;border:0;';
      document.getElementById('detailModalBody').replaceChildren(number, copy, frame);
    }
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
    if (message) {
      if (order.reservation) return window.location.assign(`rezervasyon.html?kod=${encodeURIComponent(order.reservation)}`);
      const note = order.refundDue ? 'Ödemeniz alındı ancak seçtiğiniz tarih bu arada doldu. Bedel en geç 14 gün içinde iade edilecek.' : message;
      return showToast(order.test ? `${note} (Test işlemi)` : note);
    }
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
