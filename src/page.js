// Moderatör arayüzü. Veriler textContent ile yazılır (HTML enjeksiyonu yok).
// Not: Bu dosya bir şablon dizesidir; içine ters tırnak, dolar-süslü parantez ve ters eğik çizgi yazmayın.
export const PAGE = `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="robots" content="noindex,nofollow">
<title>2 Tekerinden · Moderatör</title>
<style>
:root{--bg:#f4f6f5;--surface:#fff;--surface-2:#f8faf9;--ink:#1f2a27;--muted:#65746f;--line:#e3e9e6;--brand:#3f7a64;--brand-ink:#fff;--brand-soft:#e5f1ec;--warn:#9a6414;--warn-soft:#fdf3df;--danger:#b4423b;--danger-soft:#fbe9e7;--ok:#2f7a53;--ok-soft:#e2f4ea;--info:#2f6c94;--info-soft:#e4f0f8;--shadow:0 1px 2px rgba(20,35,30,.06),0 4px 14px rgba(20,35,30,.05);--r:12px}
@media (prefers-color-scheme:dark){:root{--bg:#121816;--surface:#1a2320;--surface-2:#202b27;--ink:#e6efeb;--muted:#9aaba5;--line:#2c3935;--brand:#5aa58a;--brand-ink:#0d1512;--brand-soft:#1f3029;--warn:#e3b25c;--warn-soft:#33291a;--danger:#e47d75;--danger-soft:#3a2220;--ok:#6fcd9a;--ok-soft:#1d3327;--info:#7bb7dd;--info-soft:#1c2e3b;--shadow:none}}
*{box-sizing:border-box;min-width:0}
html,body{margin:0}
body{font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--ink);-webkit-font-smoothing:antialiased}
button,input,select,textarea{font:inherit;color:inherit}
h1,h2,h3,p{margin:0}
.app{display:grid;grid-template-columns:240px 1fr;min-height:100vh}
.side{position:sticky;top:0;height:100vh;background:var(--surface);border-right:1px solid var(--line);padding:18px 14px;display:flex;flex-direction:column;gap:18px}
.brand{display:flex;align-items:center;gap:10px;padding:0 6px}
.logo{width:36px;height:36px;border-radius:10px;background:var(--brand);color:var(--brand-ink);display:grid;place-items:center;font-weight:800}
.brand b{display:block;font-size:15px;line-height:1.2}
.brand span{font-size:12px;color:var(--muted)}
.nav{display:grid;gap:4px}
.nav button{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-radius:10px;padding:10px 12px;color:var(--muted);font-weight:600;cursor:pointer}
.nav button:hover{background:var(--surface-2);color:var(--ink)}
.nav button[aria-current=page]{background:var(--brand-soft);color:var(--brand)}
.nav .count{margin-left:auto;background:var(--danger);color:#fff;border-radius:999px;font-size:11px;padding:1px 8px;font-weight:700}
.nav .count[hidden]{display:none}
.side-foot{margin-top:auto;display:grid;gap:8px;font-size:12px;color:var(--muted);padding:0 6px}
svg.i{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.main{padding:22px 28px 60px;max-width:1180px;width:100%}
.head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}
.head h1{font-size:22px;letter-spacing:-.01em}
.head p{color:var(--muted);margin-top:2px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:8px 14px;font-weight:600;cursor:pointer;text-decoration:none;color:var(--ink)}
.btn:hover{background:var(--surface-2)}
.btn:focus-visible,.nav button:focus-visible,.chip:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid var(--brand);outline-offset:2px}
.btn.primary{background:var(--brand);border-color:var(--brand);color:var(--brand-ink)}
.btn.primary:hover{filter:brightness(1.06)}
.btn.danger{color:var(--danger);border-color:transparent;background:var(--danger-soft)}
.btn.sm{padding:5px 10px;font-size:13px;border-radius:8px}
.btn[disabled]{opacity:.55;cursor:not-allowed}
.kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}
.kpi{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:16px;box-shadow:var(--shadow);text-align:left;cursor:pointer;display:grid;gap:4px}
.kpi:hover{border-color:var(--brand)}
.kpi span{color:var(--muted);font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em}
.kpi b{font-size:30px;line-height:1.1;letter-spacing:-.02em}
.kpi small{color:var(--muted)}
.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--shadow);margin-bottom:16px;overflow:hidden}
.card>h2{font-size:15px;padding:14px 16px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:8px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.toolbar{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:14px}
.chips{display:flex;gap:6px;flex-wrap:wrap}
.chip{border:1px solid var(--line);background:var(--surface);border-radius:999px;padding:5px 12px;cursor:pointer;font-weight:600;color:var(--muted)}
.chip[aria-pressed=true]{background:var(--brand);border-color:var(--brand);color:var(--brand-ink)}
.field,.search{border:1px solid var(--line);background:var(--surface);border-radius:10px;padding:8px 12px;width:100%}
.search{max-width:320px;margin-left:auto}
textarea.field{resize:vertical;min-height:70px}
.row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px 16px;padding:14px 16px;border-top:1px solid var(--line);align-items:center}
.card>.row:first-of-type,.card>h2+.row{border-top:0}
.row .t{font-weight:700}
.row .m{color:var(--muted);font-size:13px;display:flex;flex-wrap:wrap;gap:2px 12px;margin-top:2px}
.row .m a{color:var(--info);text-decoration:none}
.row .m a:hover{text-decoration:underline}
.row .n{font-size:13px;margin-top:4px;color:var(--ink)}
.fit{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px 16px;margin:8px 0 0}
.fit dt{color:var(--muted);font-size:12px}
.fit dd{margin:0;font-size:13px;font-weight:600}
.fitbox{margin-top:8px}
.fitbox summary{cursor:pointer;font-size:13px;font-weight:600;color:var(--brand)}
.acts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.badge{display:inline-flex;align-items:center;gap:5px;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;margin-left:6px;vertical-align:middle}
.b-warn{background:var(--warn-soft);color:var(--warn)}.b-ok{background:var(--ok-soft);color:var(--ok)}.b-bad{background:var(--danger-soft);color:var(--danger)}.b-info{background:var(--info-soft);color:var(--info)}.b-mute{background:var(--surface-2);color:var(--muted);border:1px solid var(--line)}
.empty{padding:34px 16px;text-align:center;color:var(--muted)}
.empty b{display:block;color:var(--ink);margin-bottom:2px}
.form{display:grid;gap:12px;padding:16px}
.form label{display:grid;gap:5px;font-weight:600;font-size:13px}
.inline{display:flex;gap:8px;padding:16px;flex-wrap:wrap}
.inline .field{flex:1 1 220px;width:auto}
.tag{display:inline-flex;align-items:center;gap:6px;background:var(--danger-soft);color:var(--danger);border-radius:8px;padding:4px 6px 4px 10px;font-weight:700;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px}
.tag button{border:0;background:none;color:inherit;cursor:pointer;font-size:16px;line-height:1;padding:0 4px}
.tags{display:flex;gap:8px;flex-wrap:wrap;padding:0 16px 16px}
dialog{border:1px solid var(--line);border-radius:14px;background:var(--surface);color:var(--ink);padding:0;width:min(480px,calc(100vw - 24px));box-shadow:0 20px 60px rgba(0,0,0,.3)}
dialog::backdrop{background:rgba(10,18,15,.5)}
dialog h3{padding:16px 16px 0;font-size:16px}
dialog .body{padding:10px 16px;color:var(--muted)}
dialog .form{padding:0}
.tags.first{padding-top:16px}
.temp{margin-top:10px;font-size:20px;font-weight:700;letter-spacing:1px;user-select:all;color:var(--ink)}
dialog .foot{display:flex;gap:8px;justify-content:flex-end;padding:12px 16px;border-top:1px solid var(--line);background:var(--surface-2);border-radius:0 0 14px 14px}
#toasts{position:fixed;right:16px;bottom:16px;display:grid;gap:8px;z-index:50}
.toast{background:var(--ink);color:var(--bg);padding:10px 14px;border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:340px}
.toast.err{background:var(--danger);color:#fff}
.banner{background:var(--danger-soft);color:var(--danger);border-radius:10px;padding:12px 14px;margin-bottom:14px;display:flex;gap:10px;align-items:center;justify-content:space-between}
.skel{height:64px;margin:12px 16px;border-radius:10px;background:linear-gradient(90deg,var(--surface-2),var(--line),var(--surface-2));background-size:200% 100%;animation:sk 1.2s infinite}
@keyframes sk{to{background-position:-200% 0}}
.topm{display:none}
@media (max-width:900px){
.app{grid-template-columns:1fr}
.side{position:static;height:auto;flex-direction:column;align-items:stretch;padding:10px 12px;gap:8px;border-right:0;border-bottom:1px solid var(--line)}
.side-foot{display:none}
.nav{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
.nav::-webkit-scrollbar{display:none}
.nav button{width:auto;flex:none;white-space:nowrap;padding:8px 12px}
.main{padding:16px 14px 60px}
.kpis{grid-template-columns:repeat(2,1fr)}
.grid2{grid-template-columns:1fr}
.row{grid-template-columns:1fr}
.acts{justify-content:flex-start}
.search{max-width:none;margin-left:0}
}
@media (prefers-reduced-motion:reduce){.skel{animation:none}}
</style></head><body>
<div class="app">
<aside class="side">
<div class="brand"><div class="logo" aria-hidden="true">2T</div><div><b>2 Tekerinden</b><span>Moderatör paneli</span></div></div>
<nav class="nav" id="nav" aria-label="Bölümler"></nav>
<div class="side-foot"><span id="stamp">Henüz yüklenmedi</span><a class="btn sm" href="/" target="_blank" rel="noopener">Siteyi aç</a></div>
</aside>
<main class="main">
<div class="head"><div><h1 id="title">Genel Bakış</h1><p id="sub"></p></div><button class="btn" id="refresh" type="button"><svg class="i" viewBox="0 0 24 24"><path d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/></svg>Yenile</button></div>
<div id="banner"></div>
<div id="view" aria-live="polite"></div>
</main>
</div>
<dialog id="dlg"><h3 id="dlgTitle"></h3><div class="body" id="dlgBody"></div><div class="foot" id="dlgFoot"></div></dialog>
<div id="toasts" role="status" aria-live="polite"></div>
<script>
const $ = (id) => document.getElementById(id);
const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  overview: 'M3 3h7v7H3zM14 3h7v7h-7zM14 14h7v7h-7zM3 14h7v7H3z',
  subs: 'M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  res: 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18',
  pay: 'M2 5h20v14H2zM2 10h20M6 15h4',
  list: 'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01',
  events: 'M5.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM18.5 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM15 6a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM12 17.5V14l-3-3 4-3 2 3h2',
  req: 'M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z',
  stolen: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM12 8v4M12 16h.01',
  sellers: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'
};
function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('class', 'i'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path'); path.setAttribute('d', ICONS[name]); svg.append(path);
  return svg;
}
function el(tag, props, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === 'class') node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'text') node.textContent = v;
    else if (v !== undefined && v !== null && v !== false) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return node;
}
const TYPE = { sale: 'Satılık', rent: 'Kiralık', service: 'Servis', part: 'Yedek Parça' };
const SUB_STATUS = { pending: ['Onay bekliyor', 'b-warn'], approved: ['Onaylandı', 'b-ok'], rejected: ['Reddedildi', 'b-bad'] };
const PAY_STATUS = { paid: ['Ödendi', 'b-ok'], pending: ['Ödeme bekleniyor', 'b-warn'], failed: ['Ödeme başarısız', 'b-bad'], mismatch: ['Eksik tutar', 'b-bad'] };
const money = (n) => Number(n || 0).toLocaleString('tr-TR') + ' ₺';
const when = (iso) => { const d = new Date(iso); return iso && !Number.isNaN(d.getTime()) ? d.toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }) : ''; };
const day = (s) => { const d = new Date(s + 'T00:00:00'); return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }); };
const todayStr = () => new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);
const badge = (text, cls) => el('span', { class: 'badge ' + cls, text });
const safeMail = (v) => /^[^ @]+@[^ @]+$/.test(v || '') ? el('a', { href: 'mailto:' + v, text: v }) : el('span', { text: v || '' });
const safeTel = (v) => /^[+]?[0-9]{10,14}$/.test(v || '') ? el('a', { href: 'tel:' + v, text: v }) : el('span', { text: v || '' });

let data = null;
let view = 'overview';
const filters = { subs: 'pending', res: 'confirmed', pay: 'all', sel: 'pending', req: 'open', q: '' };

const VIEWS = {
  overview: ['Genel Bakış', 'Bekleyen işler ve platformun anlık durumu.'],
  subs: ['İlan Başvuruları', 'Kullanıcıların gönderdiği ilanları inceleyip onaylayın veya reddedin.'],
  res: ['Rezervasyonlar', 'Kiralama rezervasyonları ve müşterilerin kaydettiği Bike Fit ölçüleri.'],
  pay: ['Ödemeler', 'Ödemeler ve iadeler kendiliğinden güncellenir. Ödenmeyen denemeler 30 gün sonra silinir.'],
  req: ['Başvurular', 'Cayma, şikâyet, ilan bildirimi ve KVKK başvuruları. KVKK başvurularını 30 gün içinde yanıtlayın; cayma bedelini 14 gün içinde iade edin.'],
  list: ['Yayındaki İlanlar', 'İlan durumunu, ağırlığı, ekspertiz notunu ve piyasa karşılaştırmasını düzenleyin.'],
  events: ['Etkinlikler', 'Sürüş gruplarını ve etkinlikleri ekleyin veya silin. Günü geçen etkinlik siteden kendiliğinden kalkar.'],
  stolen: ['Çalıntı Sicili', 'Çalıntı bildirilen kadro seri numaraları; bu numaralı ilanlar yayınlanamaz.'],
  sellers: ['Satıcılar', 'Satıcı başvurularını inceleyin; onaylanan satıcıların ilanları Onaylı Satıcı rozeti alır.']
};

function counts() {
  const subs = data ? data.submissions : [];
  const res = data ? data.reservations : [];
  return {
    pending: subs.filter((s) => s.status === 'pending').length,
    activeRes: res.filter((r) => r.status !== 'cancelled').length,
    upcoming: res.filter((r) => r.status !== 'cancelled' && r.end >= todayStr()).length,
    live: data ? data.listings.filter((l) => l.status === 'active' && !l.stolen).length : 0,
    total: data ? data.listings.length : 0,
    stolen: data ? data.stolenSerials.length : 0,
    unapproved: data ? (data.sellerApps || []).filter((s) => s.status === 'pending').length : 0
  };
}

function go(next) { view = next; filters.q = ''; location.hash = next; draw(); window.scrollTo(0, 0); }

function drawNav() {
  const c = counts();
  const badgeFor = { subs: c.pending, sellers: c.unapproved, req: data ? data.requests.filter((r) => !r.closedAt).length : 0, res: data ? data.reservations.filter((r) => r.refundDue).length : 0 };
  $('nav').replaceChildren(...Object.keys(VIEWS).map((key) => el('button', { type: 'button', 'aria-current': key === view ? 'page' : null, onclick: () => go(key) },
    icon(key), VIEWS[key][0], el('span', { class: 'count', hidden: !badgeFor[key], text: String(badgeFor[key] || '') }))));
}

function toast(text, isError) {
  const node = el('div', { class: 'toast' + (isError ? ' err' : ''), text });
  $('toasts').append(node);
  setTimeout(() => node.remove(), isError ? 6000 : 3500);
}

function confirmBox(title, text, okLabel, onOk, danger) {
  const dlg = $('dlg');
  $('dlgTitle').textContent = title;
  $('dlgBody').textContent = text;
  const cancel = el('button', { class: 'btn', type: 'button', text: 'Vazgeç', onclick: () => dlg.close() });
  const ok = el('button', { class: 'btn ' + (danger ? 'danger' : 'primary'), type: 'button', text: okLabel, onclick: () => { dlg.close(); onOk(); } });
  $('dlgFoot').replaceChildren(cancel, ok);
  dlg.showModal();
}

async function call(body, okText) {
  try {
    const res = await fetch(body ? '/moderator/api/action' : '/moderator/api/state', body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    let out = {};
    try { out = await res.json(); } catch { /* boş yanıt */ }
    if (!res.ok) throw new Error(out.error || (res.status === 403 ? 'Oturum süresi doldu, sayfayı yenileyin.' : 'İşlem tamamlanamadı.'));
    data = out;
    if (out.rekeying) toast('Kayıtların şifrelenmesi sürüyor. Bitene kadar sayfayı birkaç kez yenileyin.');
    $('banner').replaceChildren();
    $('stamp').textContent = 'Son güncelleme: ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    if (body) toast((okText || 'Kaydedildi.') + ' Sitede görünmesi yaklaşık 1 dakika sürebilir.');
    draw();
    return true;
  } catch (error) {
    const message = error.message || 'Bağlantı hatası.';
    if (body) toast(message, true);
    else $('banner').replaceChildren(el('div', { class: 'banner' }, el('span', { text: 'Veriler yüklenemedi: ' + message }), el('button', { class: 'btn sm', type: 'button', text: 'Tekrar dene', onclick: () => load() })));
    return false;
  }
}

async function load() {
  $('refresh').disabled = true;
  const ok = await call();
  $('refresh').disabled = false;
  if (ok) sync();
}

// Sayfa açık ve görünürken ödemeler 30 saniyede bir yenilenir. Yazı yazılan kutu ve açık pencere bozulmaz.
const SYNC_MS = 30000;
let syncError = null;
let syncing = false;
async function sync() {
  if (syncing || !data || document.hidden) return;
  syncing = true;
  const base = data;
  const q = filters.q;
  try {
    const res = await fetch('/moderator/api/action', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'syncPayments', q }) });
    const out = res.ok ? await res.json() : null;
    if (!out || data !== base || filters.q !== q) return; // bu sırada başka işlem yapıldı, sonraki turda yenilenir
    $('stamp').textContent = 'Son güncelleme: ' + new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    const before = JSON.stringify([syncError, data.payments, data.reservations]);
    if (JSON.stringify([out.syncError, out.payments, out.reservations]) === before) return;
    const known = data.payments.filter((p) => p.status === 'paid').map((p) => p.id);
    out.payments.filter((p) => p.status === 'paid' && !known.includes(p.id) && !q).forEach((p) => toast('Ödeme geldi: ' + (p.name || p.title) + ', ' + money(p.amount) + (p.test ? ' (test)' : '')));
    syncError = out.syncError;
    data = Object.assign({}, data, { payments: out.payments, reservations: out.reservations });
    if (document.activeElement && document.activeElement.type === 'search') { drawNav(); drawBody(); } else draw();
  } catch { /* bağlantı yoksa sonraki turda yeniden denenir */ } finally { syncing = false; }
}
setInterval(sync, SYNC_MS);
document.addEventListener('visibilitychange', sync);

const empty = (title, text) => el('div', { class: 'empty' }, el('b', { text: title }), text);
// Türkçe harf ve aksan farkını yok sayar (uyum.js fold ile aynı; bu dosyada ters eğik çizgi kullanılamaz).
const MARKS = new RegExp('[' + String.fromCharCode(768) + '-' + String.fromCharCode(879) + ']', 'g');
const fold = (text) => String(text).toLowerCase().normalize('NFD').replace(MARKS, '').replaceAll('ı', 'i');
const matches = (q, ...parts) => !q.trim() || fold(parts.join(' ')).includes(fold(q.trim()));

function chipsRow(group, options) {
  return el('div', { class: 'chips', role: 'group' }, options.map(([value, label]) => el('button', { class: 'chip', type: 'button', 'aria-pressed': filters[group] === value ? 'true' : 'false', text: label, onclick: () => { filters[group] = value; draw(); } })));
}
function searchBox(placeholder) {
  const input = el('input', { class: 'search', type: 'search', placeholder, 'aria-label': placeholder, value: filters.q });
  const total = data && data.totals ? data.totals[LISTS[view][0]] || 0 : 0;
  const partial = total > LIST_LIMIT;
  let timer;
  input.addEventListener('input', () => {
    filters.q = input.value; drawBody();
    clearTimeout(timer);
    if (partial && input.value.trim().length > 2) timer = setTimeout(() => searchServer(input.value.trim()), 500);
  });
  return partial ? el('div', {}, input, el('small', { text: 'Toplam ' + total + ' kaydın son ' + LIST_LIMIT + ' tanesi listede. Eski kayıt için ' + LISTS[view][1] + ' arayın.' })) : input;
}

// Listede olmayan eski kayıtları veritabanında arar ve bulunanları listeye ekler.
const LIST_LIMIT = 200;
const LISTS = {
  subs: ['listings', 'tam e-posta ya da yayındaki ilanın başlığını'],
  res: ['reservations', 'tam rezervasyon kodu ya da e-posta'],
  pay: ['payments', 'tam sipariş no ya da e-posta'],
  sellers: ['sellers', 'tam e-posta'],
  req: ['requests', 'tam başvuru kodu ya da e-posta']
};
async function searchServer(q) {
  try {
    const res = await fetch('/moderator/api/state?q=' + encodeURIComponent(q));
    if (!res.ok || filters.q.trim() !== q) return;
    data = await res.json();
    drawBody();
  } catch { /* yerel sonuçlar ekranda kalır */ }
}

function subRow(s, compact) {
  const [label, cls] = SUB_STATUS[s.status] || [s.status, 'b-mute'];
  const actions = el('div', { class: 'acts' },
    (s.type === 'sale' || s.type === 'rent') ? el('button', { class: 'btn sm', type: 'button', text: 'Ekspertiz', onclick: () => editExpertise(s) }) : null,
    s.status !== 'approved' ? el('button', { class: 'btn sm primary', type: 'button', text: 'Onayla', onclick: () => call({ type: 'approveListing', id: s.id }, 'İlan onaylandı.') }) : null,
    s.status === 'pending' ? el('button', { class: 'btn sm danger', type: 'button', text: 'Reddet', onclick: () => confirmBox('İlanı reddet', '"' + s.title + '" başvurusu reddedilecek. Devam edilsin mi?', 'Reddet', () => call({ type: 'rejectListing', id: s.id }, 'İlan reddedildi.'), true) }) : null,
    el('button', { class: 'btn sm danger', type: 'button', text: s.status === 'approved' ? 'Yayından kaldır' : 'Sil', onclick: () => confirmBox(s.status === 'approved' ? 'İlanı yayından kaldır' : 'İlanı sil', '"' + s.title + '" ilanı kalıcı olarak silinecek ve geri alınamaz. Devam edilsin mi?', s.status === 'approved' ? 'Kaldır' : 'Sil', () => call({ type: 'removeListing', id: s.id }, 'İlan kaldırıldı.'), true) }));
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, s.title, badge(label, cls), badge(TYPE[s.type] || s.type, 'b-info')),
    el('div', { class: 'm' }, el('span', { text: s.city + ' · ' + money(s.price) + (s.type === 'rent' ? ' / gün' : '') }), s.serial ? el('span', { text: 'Seri: ' + s.serial }) : null, s.createdAt ? el('span', { text: when(s.createdAt) }) : null),
    compact ? null : el('div', { class: 'n', text: s.note }),
    compact ? null : el('div', { class: 'm' }, el('span', { text: s.seller }), safeMail(s.email), safeTel(s.phone))), actions);
}

const fitList = (f) => el('dl', { class: 'fit' }, f.rows.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }))));
function fitRow(f) {
  const linked = data.reservations.filter((r) => r.fitRef === f.ref);
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't', text: f.name }),
    el('div', { class: 'm' }, el('span', { text: 'Güncelleme: ' + when(f.updatedAt) }), el('span', { text: linked.length ? 'Rezervasyon: ' + linked.map((r) => r.code).join(', ') : 'Rezervasyonu yok' })),
    fitList(f)),
    el('div', { class: 'acts' }, el('button', { class: 'btn sm danger', type: 'button', text: 'Sil', onclick: () => confirmBox('Bike Fit kaydını sil', f.name + ' adlı kişinin ölçüleri kalıcı olarak silinecek ve geri alınamaz.', 'Sil', () => call({ type: 'removeFit', ref: f.ref }, 'Bike Fit kaydı silindi.'), true) })));
}

const payGroup = (p) => p.refund === 'full' ? 'refund' : p.status === 'paid' ? 'paid' : 'unpaid';
const payBadge = (p) => { const [label, cls] = p.refund === 'full' ? ['İade edildi', 'b-info'] : p.refund === 'partial' ? ['Kısmen iade edildi', 'b-info'] : PAY_STATUS[p.status] || [p.status, 'b-mute']; return badge(label + (p.test ? ' (test)' : ''), cls); };
const clashBadge = (p) => p.clash ? badge('Tarih çakışıyor, iade gerekebilir', 'b-bad') : null;
function payRow(p) {
  const codes = data.reservations.filter((r) => r.payment && r.payment.id === p.id).map((r) => r.code);
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, p.name || 'Müşteri bilgisi kayıtlı değil', payBadge(p), clashBadge(p)),
    el('div', { class: 'm' }, el('span', { text: p.title }), p.start ? el('span', { text: day(p.start) + ' → ' + day(p.end) }) : null, el('span', { text: money(p.amount) }),
      p.total !== undefined && p.total !== p.amount ? el('span', { text: 'Tahsil edilen: ' + money(p.total) }) : null, p.refunded ? el('span', { text: 'İade: ' + money(p.refunded) }) : null, el('span', { text: when(p.createdAt) })),
    p.email ? el('div', { class: 'm' }, safeMail(p.email), safeTel(p.phone)) : null,
    el('div', { class: 'm' }, codes.length ? el('span', { text: 'Rezervasyon: ' + codes.join(', ') }) : null, el('span', { text: 'Sipariş no: ' + p.id }), p.agreedAt ? el('span', { text: 'Sözleşme onayı: ' + when(p.agreedAt) + ' (sürüm ' + p.agreementVersion + ')' }) : null)));
}

function resRow(r, compact) {
  const fit = compact || !r.fitRef ? null : (data.fits || []).find((f) => f.ref === r.fitRef);
  const cancelled = r.status === 'cancelled';
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, r.title, badge(cancelled ? 'İptal' : 'Onaylı', cancelled ? 'b-mute' : 'b-ok'), r.payment ? payBadge(r.payment) : badge('Ödeme yok', 'b-mute'), r.refundDue ? badge('İade bekliyor', 'b-bad') : null),
    el('div', { class: 'm' }, el('span', { text: day(r.start) + ' → ' + day(r.end) }), el('span', { text: money(r.total) }), el('span', { text: 'Kod: ' + r.code })),
    compact ? null : el('div', { class: 'm' }, el('span', { text: r.name }), safeMail(r.email), safeTel(r.phone)),
    fit ? el('details', { class: 'fitbox' }, el('summary', { text: 'Bike Fit ölçüleri (' + fit.name + ')' }), fitList(fit)) : null),
    el('div', { class: 'acts' }, cancelled ? null : el('button', { class: 'btn sm danger', type: 'button', text: 'İptal et', onclick: () => confirmBox('Rezervasyonu iptal et', r.code + ' kodlu rezervasyon iptal edilecek ve tarihler tekrar müsait olacak.', 'İptal et', () => call({ type: 'cancelReservation', code: r.code }, 'Rezervasyon iptal edildi.'), true) })));
}

function drawOverview(root) {
  const c = counts();
  const kpi = (label, value, note, target) => el('button', { class: 'kpi', type: 'button', onclick: () => go(target) }, el('span', { text: label }), el('b', { text: String(value) }), el('small', { text: note }));
  root.append(el('div', { class: 'kpis' },
    kpi('Bekleyen başvuru', c.pending, 'onay bekleyen ilan', 'subs'),
    kpi('Aktif rezervasyon', c.upcoming, 'yaklaşan veya devam eden', 'res'),
    kpi('Yayındaki ilan', c.live, c.total + ' ilandan', 'list'),
    kpi('Çalıntı kayıt', c.stolen, 'seri numarası', 'stolen')));
  const pending = data.submissions.filter((s) => s.status === 'pending').slice(0, 4);
  const upcoming = data.reservations.filter((r) => r.status !== 'cancelled' && r.end >= todayStr()).slice(0, 4);
  root.append(el('div', { class: 'grid2' },
    el('section', { class: 'card' }, el('h2', {}, 'Onay bekleyen ilanlar', el('button', { class: 'btn sm', type: 'button', text: 'Tümü', onclick: () => go('subs') })), pending.length ? pending.map((s) => subRow(s, true)) : empty('Bekleyen başvuru yok', 'Yeni ilanlar geldiğinde burada görünür.')),
    el('section', { class: 'card' }, el('h2', {}, 'Yaklaşan rezervasyonlar', el('button', { class: 'btn sm', type: 'button', text: 'Tümü', onclick: () => go('res') })), upcoming.length ? upcoming.map((r) => resRow(r, true)) : empty('Rezervasyon yok', 'Aktif bir rezervasyon bulunmuyor.'))));
}

function drawSubs(root) {
  const all = data.submissions;
  const n = (st) => all.filter((s) => s.status === st).length;
  root.append(el('div', { class: 'toolbar' }, chipsRow('subs', [['pending', 'Bekleyen (' + n('pending') + ')'], ['approved', 'Onaylanan (' + n('approved') + ')'], ['rejected', 'Reddedilen (' + n('rejected') + ')'], ['all', 'Tümü (' + all.length + ')']]), searchBox('Başlık, satıcı veya e-posta ara')));
  const body = el('section', { class: 'card', id: 'body' }); root.append(body); fillSubs(body);
}
function fillSubs(body) {
  const rows = data.submissions.filter((s) => (filters.subs === 'all' || s.status === filters.subs) && matches(filters.q, s.title, s.seller, s.email, s.serial));
  body.replaceChildren(...(rows.length ? rows.map((s) => subRow(s)) : [empty('Kayıt bulunamadı', 'Filtreyi değiştirmeyi deneyin.')]));
}

function drawRes(root) {
  const all = data.reservations;
  root.append(el('div', { class: 'toolbar' }, chipsRow('res', [['confirmed', 'Aktif (' + counts().activeRes + ')'], ['cancelled', 'İptal (' + (all.length - counts().activeRes) + ')'], ['all', 'Tümü (' + all.length + ')']]), searchBox('Kod, ad veya ilan ara')));
  const body = el('section', { class: 'card', id: 'body' }); root.append(body, el('section', { class: 'card', id: 'fits' })); fillRes(body);
}
function fillRes(body) {
  const rows = data.reservations.filter((r) => (filters.res === 'all' || (filters.res === 'cancelled') === (r.status === 'cancelled')) && matches(filters.q, r.code, r.name, r.email, r.title));
  body.replaceChildren(...(rows.length ? rows.map((r) => resRow(r)) : [empty('Rezervasyon bulunamadı', 'Filtreyi değiştirmeyi deneyin.')]));
  const fits = (data.fits || []).filter((f) => matches(filters.q, f.name, ...data.reservations.filter((r) => r.fitRef === f.ref).map((r) => r.code)));
  $('fits').replaceChildren(el('h2', { text: 'Bike Fit kayıtları (' + fits.length + ')' }), ...(fits.length ? fits.map(fitRow) : [empty('Bike Fit kaydı yok', 'Müşteriler ölçülerini onay vererek kaydettiğinde burada görünür.')]));
}

function drawPay(root) {
  const all = data.payments;
  const n = (group) => all.filter((p) => payGroup(p) === group).length;
  if (syncError) root.append(el('div', { class: 'banner' }, el('span', { text: 'PayTR sorgulanamadı, aşağıdaki sonuçlar eski olabilir: ' + syncError })));
  root.append(el('div', { class: 'toolbar' }, chipsRow('pay', [['all', 'Tümü (' + all.length + ')'], ['paid', 'Ödeyen (' + n('paid') + ')'], ['unpaid', 'Ödemeyen (' + n('unpaid') + ')'], ['refund', 'İade edilen (' + n('refund') + ')']]), searchBox('Ad, e-posta, ilan veya sipariş no ara')));
  const body = el('section', { class: 'card', id: 'body' }); root.append(body); fillPay(body);
}
function fillPay(body) {
  const rows = data.payments.filter((p) => (filters.pay === 'all' || payGroup(p) === filters.pay) && matches(filters.q, p.name, p.email, p.phone, p.title, p.id));
  body.replaceChildren(...(rows.length ? rows.map(payRow) : [empty('Ödeme bulunamadı', 'Müşteri ödeme ekranını açtığında burada görünür.')]));
}

function editExpertise(s) {
  const geo = s.geo || {};
  const num = (value, placeholder, step) => el('input', { class: 'field', type: 'number', step: step || '1', min: '0', placeholder, value: value ?? '' });
  const weight = num(s.weightKg, 'Gerçek ağırlık (kg), örn. 7.18', '0.01');
  const bar = num(geo.handlebarMm, 'Gidon genişliği (mm)');
  const stem = num(geo.stemMm, 'Gidon boğazı (mm)');
  const crank = el('select', { class: 'field' }, el('option', { value: '', text: 'Krank boyu (ölçülmedi)' }), ...[165, 167.5, 170, 172.5, 175].map((c) => el('option', { value: String(c), text: c + ' mm' })));
  crank.value = geo.crankMm ? String(geo.crankMm) : '';
  const note = el('textarea', { class: 'field', maxlength: '300', placeholder: 'Ekspertiz / bike fit notu' }); note.value = s.expertNote || '';
  const verified = el('input', { type: 'checkbox' }); verified.checked = Boolean(s.geoVerified);
  const dlg = $('dlg');
  $('dlgTitle').textContent = 'Ekspertiz: ' + s.title;
  $('dlgBody').replaceChildren(el('div', { class: 'form' },
    el('label', {}, 'Gerçek ağırlık (kg)', weight), el('label', {}, 'Gidon genişliği (mm)', bar), el('label', {}, 'Gidon boğazı (mm)', stem), el('label', {}, 'Krank boyu', crank), el('label', {}, 'Ekspertiz / bike fit notu', note),
    el('label', {}, el('span', {}, verified, ' Geometri (stack/reach) ölçüldü ve doğrulandı'))));
  $('dlgFoot').replaceChildren(
    el('button', { class: 'btn', type: 'button', text: 'Vazgeç', onclick: () => dlg.close() }),
    el('button', { class: 'btn primary', type: 'button', text: 'Kaydet', onclick: async () => { if (await call({ type: 'expertise', id: s.id, weightKg: weight.value, handlebarMm: bar.value, stemMm: stem.value, crankMm: crank.value, expertNote: note.value, geoVerified: verified.checked }, 'Ekspertiz kaydedildi.')) dlg.close(); } }));
  dlg.showModal();
}

function editListing(l) {
  const status = el('select', { class: 'field', id: 'f-status' }, el('option', { value: 'active', text: 'Yayında' }), el('option', { value: 'suspended', text: 'Askıda' }));
  status.value = l.status;
  const weight = el('input', { class: 'field', type: 'number', step: '0.01', min: '0', placeholder: 'Örn. 7.18', value: l.weightKg ?? '' });
  const expertise = el('textarea', { class: 'field', maxlength: '300' }); expertise.value = l.expertise || '';
  const market = el('textarea', { class: 'field', maxlength: '300' }); market.value = l.marketComp || '';
  const dlg = $('dlg');
  $('dlgTitle').textContent = l.title;
  $('dlgBody').replaceChildren(el('div', { class: 'form' },
    el('label', {}, 'Durum', status), el('label', {}, 'Ağırlık (kg)', weight), el('label', {}, 'Ekspertiz notu', expertise), el('label', {}, 'Piyasa karşılaştırması', market)));
  $('dlgFoot').replaceChildren(
    el('button', { class: 'btn', type: 'button', text: 'Vazgeç', onclick: () => dlg.close() }),
    el('button', { class: 'btn primary', type: 'button', text: 'Kaydet', onclick: async () => { if (await call({ type: 'listing', id: l.id, status: status.value, weightKg: weight.value, expertise: expertise.value, marketComp: market.value }, 'İlan güncellendi.')) dlg.close(); } }));
  dlg.showModal();
}

function drawList(root) {
  const card = el('section', { class: 'card' });
  card.append(...data.listings.map((l) => el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, l.title, badge(l.stolen ? 'Çalıntı sicilinde' : l.status === 'active' ? 'Yayında' : 'Askıda', l.stolen ? 'b-bad' : l.status === 'active' ? 'b-ok' : 'b-warn')),
    el('div', { class: 'm' }, l.weightKg ? el('span', { text: l.weightKg + ' kg' }) : null, l.serial ? el('span', { text: 'Seri: ' + l.serial }) : null),
    el('div', { class: 'n', text: l.expertise || 'Ekspertiz notu yok.' }),
    el('div', { class: 'm', text: l.marketComp || '' })),
    el('div', { class: 'acts' }, el('button', { class: 'btn sm', type: 'button', text: 'Düzenle', onclick: () => editListing(l) })))));
  root.append(card);
}

function addEventBox() {
  const field = (props) => el('input', { class: 'field', ...props });
  const title = field({ required: true, minlength: '5', maxlength: '100', placeholder: 'Örn. Urla – Karaburun Sahil Sürüşü (82 km)' });
  const club = field({ required: true, minlength: '2', maxlength: '60', placeholder: 'Örn. İzmir Sabah Pelotonu' });
  const date = field({ type: 'date', required: true, min: todayStr() });
  const time = field({ type: 'time', required: true });
  const place = field({ required: true, minlength: '2', maxlength: '100', placeholder: 'Örn. Göztepe İskele' });
  const pace = field({ maxlength: '60', placeholder: 'Örn. 22–25 km/s · Sosyal tempo' });
  const capacity = field({ type: 'number', min: '1', max: '10000', step: '1', placeholder: 'Boşsa sınırsız' });
  const link = field({ type: 'url', maxlength: '300', pattern: 'https://.+', title: 'https:// ile başlamalı', placeholder: 'https:// (WhatsApp, Strava, form...)' });
  const dlg = $('dlg');
  const save = el('button', { class: 'btn primary', type: 'submit', form: 'eventForm', text: 'Ekle' });
  const form = el('form', { class: 'form', id: 'eventForm', onsubmit: async (e) => {
    e.preventDefault();
    save.disabled = true;
    const ok = await call({ type: 'addEvent', title: title.value, club: club.value, date: date.value, time: time.value, place: place.value, pace: pace.value, capacity: capacity.value, link: link.value }, 'Etkinlik eklendi.');
    save.disabled = false;
    if (ok) dlg.close();
  } },
    el('label', {}, 'Başlık', title), el('label', {}, 'Grup / kulüp', club),
    el('div', { class: 'grid2' }, el('label', {}, 'Tarih', date), el('label', {}, 'Saat', time)),
    el('label', {}, 'Buluşma yeri', place), el('label', {}, 'Tempo (isteğe bağlı)', pace), el('label', {}, 'Kontenjan (isteğe bağlı)', capacity), el('label', {}, 'Bilgi bağlantısı (isteğe bağlı)', link));
  $('dlgTitle').textContent = 'Etkinlik ekle';
  $('dlgBody').replaceChildren(form);
  $('dlgFoot').replaceChildren(el('button', { class: 'btn', type: 'button', text: 'Vazgeç', onclick: () => dlg.close() }), save);
  dlg.showModal();
}

function eventRow(ev) {
  const past = ev.date < todayStr();
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, ev.title, badge(past ? 'Geçti' : 'Sitede', past ? 'b-mute' : 'b-ok')),
    el('div', { class: 'm' }, el('span', { text: ev.club }), el('span', { text: day(ev.date) + ' ' + ev.time }), el('span', { text: ev.place }), ev.pace ? el('span', { text: ev.pace }) : null, el('span', { text: 'Katılan: ' + ev.joined + (ev.capacity ? ' / ' + ev.capacity : '') })),
    ev.link ? el('div', { class: 'm' }, el('a', { href: ev.link, target: '_blank', rel: 'noopener noreferrer', text: ev.link })) : null,
    ev.people.length ? el('details', { class: 'fitbox' }, el('summary', { text: 'Katılımcılar (' + ev.joined + ')' }), ev.people.map((p) => el('div', { class: 'm' }, el('span', { text: p.name }), safeTel(p.phone),
      el('button', { class: 'btn sm danger', type: 'button', text: 'Çıkar', 'aria-label': p.name + ' katılımını sil', onclick: () => confirmBox('Katılımcıyı çıkar', p.name + ' etkinlikten çıkarılacak ve bilgileri silinecek.', 'Çıkar', () => call({ type: 'removeJoin', id: p.id }, 'Katılımcı çıkarıldı.'), true) })))) : null),
    el('div', { class: 'acts' }, el('button', { class: 'btn sm danger', type: 'button', text: 'Sil', onclick: () => confirmBox('Etkinliği sil', '"' + ev.title + '" etkinliği ve katılımcı listesi silinecek, geri alınamaz.', 'Sil', () => call({ type: 'removeEvent', id: ev.id }, 'Etkinlik silindi.'), true) })));
}

function drawEvents(root) {
  root.append(el('div', { class: 'toolbar' }, el('button', { class: 'btn primary', type: 'button', text: '+ Etkinlik ekle', onclick: addEventBox })),
    el('section', { class: 'card' }, data.events.length ? data.events.map(eventRow) : empty('Etkinlik yok', 'Eklediğiniz etkinlikler sitedeki Sürüş Grupları sekmesinde görünür.')));
}

function drawStolen(root) {
  const serial = el('input', { class: 'field', placeholder: 'Seri numarası (örn. SN-2026-STOLEN)', maxlength: '40', 'aria-label': 'Seri numarası' });
  const add = () => { if (serial.value.trim()) call({ type: 'stolen', serial: serial.value }, 'Seri numarası çalıntı olarak işaretlendi.'); };
  serial.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  root.append(el('section', { class: 'card' }, el('h2', { text: 'Yeni kayıt ekle' }), el('div', { class: 'inline' }, serial, el('button', { class: 'btn primary', type: 'button', text: 'Çalıntı olarak işaretle', onclick: add }))),
    el('section', { class: 'card' }, el('h2', { text: 'Kayıtlı seri numaraları (' + data.stolenSerials.length + ')' }),
      data.stolenSerials.length ? el('div', { class: 'tags first' }, data.stolenSerials.map((s) => el('span', { class: 'tag' }, s, el('button', { type: 'button', title: 'Kaydı kaldır', 'aria-label': s + ' kaydını kaldır', text: '×', onclick: () => confirmBox('İşareti kaldır', s + ' seri numarası çalıntı sicilinden çıkarılacak.', 'Kaldır', () => call({ type: 'stolen', serial: s, remove: true }, 'Kayıt kaldırıldı.'), true) })))) : empty('Kayıt yok', 'Çalıntı bildirilen seri numaraları burada listelenir.')));
}

async function resetPassword(a) {
  if (!(await call({ type: 'resetSellerPassword', id: a.id }, 'Şifre sıfırlandı.'))) return;
  const temp = data.tempPassword;
  delete data.tempPassword;
  const dlg = $('dlg');
  $('dlgTitle').textContent = 'Geçici şifre';
  $('dlgBody').replaceChildren(el('p', { text: a.name + ' için geçici şifre aşağıdadır. Bu şifre yalnızca şimdi gösterilir; saklanmaz. Satıcıya telefonla veya güvenli bir kanaldan iletin.' }), el('p', { class: 'temp', text: temp }));
  $('dlgFoot').replaceChildren(el('button', { class: 'btn primary', type: 'button', text: 'Tamam', onclick: () => dlg.close() }));
  dlg.showModal();
}

function sellerRow(a) {
  const [label, cls] = SUB_STATUS[a.status] || [a.status, 'b-mute'];
  return el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, a.name, badge(label, cls), a.shop ? badge(a.shop, 'b-info') : null),
    el('div', { class: 'm' }, el('span', { text: a.city }), a.createdAt ? el('span', { text: when(a.createdAt) }) : null),
    a.kind && a.kind !== 'bireysel' ? el('div', { class: 'n', text: (a.kind === 'tacir' ? 'Tacir' : 'Esnaf') + ': ' + a.legalName + ' · VKN ' + a.taxNo + (a.mersis ? ' · MERSİS ' + a.mersis : '') + (a.kep ? ' · KEP ' + a.kep : '') + ' · ' + a.address }) : null,
    el('div', { class: 'n', text: a.about }),
    el('div', { class: 'm' }, safeMail(a.email), safeTel(a.phone))),
    el('div', { class: 'acts' },
      a.status !== 'approved' ? el('button', { class: 'btn sm primary', type: 'button', text: 'Onayla', onclick: () => call({ type: 'approveSellerApp', id: a.id }, 'Satıcı onaylandı.') }) : null,
      a.status === 'pending' ? el('button', { class: 'btn sm danger', type: 'button', text: 'Reddet', onclick: () => confirmBox('Başvuruyu reddet', a.name + ' adlı satıcı başvurusu reddedilecek.', 'Reddet', () => call({ type: 'rejectSellerApp', id: a.id }, 'Başvuru reddedildi.'), true) }) : null,
      a.status === 'approved' ? el('button', { class: 'btn sm', type: 'button', text: 'Şifreyi sıfırla', onclick: () => confirmBox('Şifreyi sıfırla', a.name + ' için geçici şifre üretilecek. Eski şifresi ve açık oturumları geçersiz olur; giriş yapınca yeni şifre belirlemek zorunda kalır.', 'Sıfırla', resetPassword.bind(null, a), true) }) : null,
      a.status === 'approved' ? el('button', { class: 'btn sm danger', type: 'button', text: 'Onayı kaldır', onclick: () => confirmBox('Onayı kaldır', a.name + ' adlı satıcının Onaylı Satıcı rozeti ilanlarından kalkacak.', 'Onayı kaldır', () => call({ type: 'rejectSellerApp', id: a.id }, 'Satıcı onayı kaldırıldı.'), true) }) : null));
}

function drawSellers(root) {
  const all = data.sellerApps || [];
  const n = (st) => all.filter((s) => s.status === st).length;
  root.append(el('div', { class: 'toolbar' }, chipsRow('sel', [['pending', 'Bekleyen (' + n('pending') + ')'], ['approved', 'Onaylı (' + n('approved') + ')'], ['rejected', 'Reddedilen (' + n('rejected') + ')'], ['all', 'Tümü (' + all.length + ')']]), searchBox('Ad, mağaza veya e-posta ara')));
  const body = el('section', { class: 'card', id: 'body' }); root.append(body); fillSellers(body);
}
function fillSellers(body) {
  const rows = (data.sellerApps || []).filter((a) => (filters.sel === 'all' || a.status === filters.sel) && matches(filters.q, a.name, a.shop, a.email, a.city));
  body.replaceChildren(...(rows.length ? rows.map(sellerRow) : [empty('Başvuru bulunamadı', 'Sitede "Satıcı Ol" ile yapılan başvurular burada görünür.')]));
}

const REQ_TYPE = { cayma: ['Cayma / iade', 'b-warn'], sikayet: ['Şikâyet', 'b-bad'], ilan: ['İlan bildirimi', 'b-bad'], kvkk: ['KVKK', 'b-info'] };
function drawReq(root) {
  const all = data.requests || [];
  const open = all.filter((r) => !r.closedAt).length;
  root.append(el('div', { class: 'toolbar' }, chipsRow('req', [['open', 'Açık (' + open + ')'], ['closed', 'Kapanan (' + (all.length - open) + ')'], ['all', 'Tümü (' + all.length + ')']]), searchBox('Kod, ad veya e-posta ara')));
  const body = el('section', { class: 'card', id: 'body' }); root.append(body); fillReq(body);
}
function fillReq(body) {
  const rows = (data.requests || []).filter((r) => (filters.req === 'all' || (filters.req === 'closed') === Boolean(r.closedAt)) && matches(filters.q, r.code, r.name, r.email, r.ref));
  body.replaceChildren(...(rows.length ? rows.map((r) => el('div', { class: 'row' }, el('div', {},
    el('div', { class: 't' }, r.name, badge(...REQ_TYPE[r.type]), r.closedAt ? badge('Kapandı', 'b-mute') : null),
    el('div', { class: 'm' }, el('span', { text: 'Kod: ' + r.code }), el('span', { text: when(r.createdAt) }), r.ref ? el('span', { text: 'Konu: ' + r.ref }) : null, safeMail(r.email)),
    el('div', { class: 'n', text: r.message })),
    el('div', { class: 'acts' }, r.closedAt ? null : el('button', { class: 'btn sm primary', type: 'button', text: 'Yanıtlandı, kapat', onclick: () => call({ type: 'closeRequest', code: r.code }, 'Başvuru kapatıldı.') })))) : [empty('Başvuru yok', 'İletişim sayfasından gelen başvurular burada görünür.')]));
}

function drawBody() {
  const body = $('body');
  if (!body) return;
  if (view === 'subs') fillSubs(body); else if (view === 'res') fillRes(body); else if (view === 'pay') fillPay(body); else if (view === 'sellers') fillSellers(body); else if (view === 'req') fillReq(body);
}

function draw() {
  drawNav();
  $('title').textContent = VIEWS[view][0];
  $('sub').textContent = VIEWS[view][1];
  document.title = VIEWS[view][0] + ' · 2 Tekerinden Moderatör';
  const root = $('view');
  root.replaceChildren();
  if (!data) { root.append(el('section', { class: 'card' }, el('div', { class: 'skel' }), el('div', { class: 'skel' }), el('div', { class: 'skel' }))); return; }
  ({ overview: drawOverview, subs: drawSubs, res: drawRes, pay: drawPay, list: drawList, events: drawEvents, stolen: drawStolen, sellers: drawSellers, req: drawReq })[view](root);
}

$('refresh').addEventListener('click', load);
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (VIEWS[h] && h !== view) { view = h; filters.q = ''; draw(); } });
if (VIEWS[location.hash.slice(1)]) view = location.hash.slice(1);
draw();
load();
</script></body></html>`;
