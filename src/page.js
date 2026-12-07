// Moderatör arayüzü. Veriler textContent ile yazılır (HTML enjeksiyonu yok).
export const PAGE = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>2 Tekerinden Moderatör</title>
<style>
body{font-family:system-ui,sans-serif;background:#faf7f2;color:#2c3532;max-width:760px;margin:0 auto;padding:16px}
section,article{background:#fffdfa;border:1px solid #e5dfd5;border-radius:14px;padding:14px;margin-bottom:12px;display:grid;gap:8px}
input,select,button{font:inherit;padding:9px;border-radius:9px;border:1px solid #e5dfd5;min-width:0}
button{background:#5b8c78;color:#fff;cursor:pointer}
#msg{position:sticky;top:0;background:#e8f2ed;padding:10px;border-radius:9px}
</style></head><body>
<h1>Moderatör Konsolu</h1>
<div id="msg" role="status">Yükleniyor…</div>
<section><h2>Satıcı başvuruları (örnek veri)</h2><div id="sellers"></div></section>
<section><h2>Çalıntı kadro seri numaraları</h2>
<input id="serial" placeholder="Seri numarası"><button id="flag">Çalıntı olarak işaretle</button><div id="serials"></div></section>
<section><h2>İlan onayları</h2><div id="submissions"></div></section>
<section><h2>Rezervasyonlar</h2><div id="reservations"></div></section>
<section><h2>İlanlar</h2><div id="listings"></div></section>
<script>
const $ = (id) => document.getElementById(id);
function el(tag, props, ...children) { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; }
async function call(body) {
  try {
    const res = await fetch(body ? '/moderator/api/action' : '/moderator/api/state', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    render(data);
    $('msg').textContent = body ? 'Kaydedildi. Sitede görünmesi yaklaşık 1 dakika sürebilir.' : 'Hazır.';
  } catch (error) { $('msg').textContent = 'Hata: ' + (error.message || 'Oturumu yenileyin.'); }
}
function render(data) {
  $('sellers').replaceChildren(...data.sellers.map((s) => el('article', {},
    el('strong', { textContent: s.name + (s.approved ? ' (onaylı)' : '') }),
    el('button', { textContent: 'Onayla', hidden: s.approved, onclick: () => call({ type: 'approveSeller', id: s.id }) }))));
  $('serials').replaceChildren(...data.stolenSerials.map((serial) => el('article', {},
    el('strong', { textContent: serial }),
    el('button', { textContent: 'İşareti kaldır', onclick: () => call({ type: 'stolen', serial, remove: true }) }))));
  const label = { pending: 'Onay bekliyor', approved: 'Onaylandı', rejected: 'Reddedildi' };
  $('submissions').replaceChildren(...(data.submissions.length ? data.submissions : [null]).map((x) => x === null ? el('em', { textContent: 'İlan başvurusu yok.' }) : el('article', {},
    el('strong', { textContent: x.title + ' — ' + label[x.status] }),
    el('span', { textContent: x.type + ' · ' + x.city + ' · ' + x.price + ' ₺' + (x.serial ? ' · Seri: ' + x.serial : '') }),
    el('span', { textContent: x.note }),
    el('span', { textContent: x.seller + ' · ' + x.email + ' · ' + x.phone }),
    el('button', { textContent: 'Onayla', hidden: x.status === 'approved', onclick: () => call({ type: 'approveListing', id: x.id }) }),
    el('button', { textContent: 'Reddet', hidden: x.status !== 'pending', onclick: () => call({ type: 'rejectListing', id: x.id }) }))));
  $('reservations').replaceChildren(...(data.reservations.length ? data.reservations : [null]).map((r) => r === null ? el('em', { textContent: 'Rezervasyon yok.' }) : el('article', {},
    el('strong', { textContent: r.code + ' · ' + r.title + (r.status === 'cancelled' ? ' (iptal)' : '') }),
    el('span', { textContent: r.start + ' → ' + r.end + ' · ' + r.total + ' ₺' }),
    el('span', { textContent: r.name + ' · ' + r.email + ' · ' + r.phone }),
    el('button', { textContent: 'İptal et', hidden: r.status === 'cancelled', onclick: () => call({ type: 'cancelReservation', code: r.code }) }))));
  $('listings').replaceChildren(...data.listings.map((l) => {
    const status = el('select', {}, el('option', { value: 'active', textContent: 'Yayında' }), el('option', { value: 'suspended', textContent: 'Askıda' }));
    status.value = l.status;
    const weight = el('input', { type: 'number', step: '0.01', placeholder: 'Ağırlık (kg)', value: l.weightKg ?? '' });
    const expertise = el('input', { placeholder: 'Ekspertiz notu', value: l.expertise, maxLength: 300 });
    const market = el('input', { placeholder: 'Piyasa karşılaştırması', value: l.marketComp, maxLength: 300 });
    return el('article', {}, el('strong', { textContent: l.title + (l.stolen ? ' — ÇALINTI SİCİLİNDE' : '') }), status, weight, expertise, market,
      el('button', { textContent: 'Kaydet', onclick: () => call({ type: 'listing', id: l.id, status: status.value, weightKg: weight.value, expertise: expertise.value, marketComp: market.value }) }));
  }));
}
$('flag').onclick = () => call({ type: 'stolen', serial: $('serial').value });
call();
</script></body></html>`;
