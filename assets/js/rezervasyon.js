// Rezervasyon sorgulama sayfası. Veriler textContent ile yazılır.
(() => {
  const $ = (id) => document.getElementById(id);
  const money = (n) => `${Number(n).toLocaleString('tr-TR')} ₺`;
  let current = null;

  function show(data, note) {
    current = data;
    $('result').hidden = false;
    const cancelled = data.status === 'cancelled';
    $('banner').className = `result-banner ${cancelled ? 'res-stolen' : 'res-clean'}`;
    $('banner').textContent = note || (cancelled ? `Bu rezervasyon iptal edilmiş.${data.refundDue ? ' Ödediğiniz bedel en geç 14 gün içinde iade edilir.' : ''}` : 'Rezervasyonunuz onaylandı. Bu kodu saklayın.');
    const rows = [
      ['Kod', data.code], ['İlan', data.title], ['Başlangıç', data.start], ['Bitiş', data.end],
      ['Süre', `${data.days} gün`], ['Toplam', `${money(data.total)}${data.paid ? ' (ödendi)' : ''}`], ['Ad Soyad', data.name]
    ];
    $('details').replaceChildren(...rows.flatMap(([k, v]) => {
      const dt = document.createElement('dt'); dt.className = 'card-meta'; dt.textContent = k;
      const dd = document.createElement('dd'); dd.style.margin = '0'; dd.style.fontWeight = '600'; dd.textContent = v;
      return [dt, dd];
    }));
    $('cancel').hidden = cancelled;
  }

  async function lookup(code) {
    $('result').hidden = true;
    try {
      const response = await fetch(`/api/rezervasyon/${encodeURIComponent(code.trim().toUpperCase())}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Bulunamadı.');
      show(data);
    } catch (error) {
      $('result').hidden = false;
      $('banner').className = 'result-banner res-stolen';
      $('banner').textContent = error.message;
      $('details').replaceChildren();
      $('cancel').hidden = true;
      current = null;
    }
  }

  $('lookup').addEventListener('submit', (event) => { event.preventDefault(); lookup($('code').value); });
  $('cancel').addEventListener('click', async () => {
    if (!current || !window.confirm('Rezervasyon iptal edilsin mi?')) return;
    try {
      const response = await fetch(`/api/rezervasyon/${encodeURIComponent(current.code)}/iptal`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'İptal edilemedi.');
      show(data, `Rezervasyon iptal edildi.${data.refundDue ? ' Ödediğiniz bedel en geç 14 gün içinde kartınıza iade edilir.' : ''}`);
    } catch (error) {
      $('banner').className = 'result-banner res-stolen';
      $('banner').textContent = error.message;
    }
  });

  const code = new URLSearchParams(window.location.search).get('kod');
  if (code) { $('code').value = code; lookup(code); }
})();
