// Yasal sayfalar: künye alanlarını doldurur, sözleşme örneğini ve başvuru formunu çalıştırır.
import { ISLETME, bilgi, eksikBilgiler } from './isletme.js';
import { onBilgilendirme, mesafeliSozlesme } from './sozlesme.js';

const $ = (id) => document.getElementById(id);
// data-bos: alan boşken cümleye uyan karşılık
document.querySelectorAll('[data-isletme]').forEach((el) => {
  const key = el.dataset.isletme;
  el.textContent = ISLETME[key] || el.dataset.bos || bilgi(key);
});
// İletişim sayfasında yalnızca dolu satırlar görünür.
document.querySelectorAll('.kunye dd').forEach((dd) => {
  const bos = [...dd.querySelectorAll('[data-isletme]')].every((el) => !ISLETME[el.dataset.isletme]);
  dd.hidden = bos;
  dd.previousElementSibling.hidden = bos;
});
document.querySelectorAll('.kunye').forEach((dl) => { dl.previousElementSibling.hidden = ![...dl.querySelectorAll('dd')].some((dd) => !dd.hidden); });
// Künye tamamlanana kadar not görünür; tamamlanınca kendiliğinden kalkar.
const eksik = eksikBilgiler().length > 0;
document.querySelectorAll('[data-eksikken]').forEach((el) => { el.hidden = !eksik; });

const tur = $('ornekTur');
if (tur) {
  const ORNEK = {
    sale: { name: 'Örnek bisiklet', serial: 'ÖRNEK-0001', price: 10000, total: 10000, days: 1 },
    rent: { name: 'Örnek bisiklet kiralama', price: 1000, total: 3000, days: 3, start: '2027-06-01', end: '2027-06-04' },
    service: { name: 'Örnek bakım hizmeti', price: 1500, total: 1500, days: 1 }
  };
  const goster = () => {
    const satis = { kind: tur.value, ...ORNEK[tur.value] };
    $('ornekOnBilgi').textContent = onBilgilendirme(satis);
    $('ornekSozlesme').textContent = mesafeliSozlesme(satis);
  };
  tur.addEventListener('change', goster);
  goster();
}

$('talepForm')?.addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.target;
  const button = form.querySelector('button');
  const result = $('talepSonuc');
  const show = (kind, text) => { result.hidden = false; result.className = `result-banner ${kind}`; result.textContent = text; };
  button.disabled = true;
  try {
    const response = await fetch('/api/talep', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    const data = await response.json();
    if (!response.ok) show('res-stolen', data.error || 'Başvuru gönderilemedi.');
    else {
      form.reset();
      show('res-clean', `Başvurunuz ${new Date(data.createdAt).toLocaleString('tr-TR')} tarihinde bize ulaştı. Başvuru kodunuz: ${data.code}. Bu kodu saklayın.`);
    }
  } catch {
    show('res-stolen', 'Sunucuya ulaşılamadı.');
  }
  button.disabled = false;
});
