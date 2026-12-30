// Moderatör konsolu. Cloudflare Access arkasında çalışır ve her istekte Access JWT'sini doğrular.
import { LISTINGS, SELLERS } from './data.js';
import { PAGE } from './page.js';
import { listReservations, cancelReservation } from './rezervasyon.js';
import { listPayments, syncPayments, withPayments } from './odeme.js';
import { listFits, removeFit, fitView } from './bikefit.js';
import { getJson, putJson, encryptAll } from './vault.js';
import { encryptRows, totals } from './db.js';
import { listSubmissions, updateExpertise, reviewSubmission, removeSubmission } from './ilan.js';
import { listSellerApps, reviewSellerApp, publicApp, resetSellerPassword } from './satici.js';
import { addEvent, listEvents, removeEvent, removeJoin } from './etkinlik.js';
import { closeRequest, listRequests } from './talep.js';
import { readJson } from './util.js';

const decode = (part) => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const parse = (part) => JSON.parse(new TextDecoder().decode(decode(part)));
let cache = { url: '', keys: [], until: 0 };

async function accessKeys(url, kid) {
  const fresh = cache.url === url && Date.now() < cache.until && cache.keys.some((k) => k.kid === kid);
  if (!fresh) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Access anahtarları alınamadı');
    cache = { url, keys: (await response.json()).keys, until: Date.now() + 3600_000 };
  }
  return cache.keys;
}

// Başarısızlık nedenini (yalnızca kısa kod, değer değil) döndürür; başarılıysa null.
async function accessProblem(request, env) {
  if (!env.TEAM_DOMAIN) return 'TEAM_DOMAIN secret yok';
  if (!env.POLICY_AUD) return 'POLICY_AUD secret yok';
  try {
    const team = env.TEAM_DOMAIN.replace(/\/+$/, '');
    const token = request.headers.get('Cf-Access-Jwt-Assertion') || '';
    if (!token) return 'Access başlığı gelmedi (Access bu isteğe karışmadı)';
    const [head, body, signature, extra] = token.split('.');
    if (!signature || extra !== undefined) return 'JWT biçimi bozuk';
    const header = parse(head);
    if (header.alg !== 'RS256') return 'JWT algoritması geçersiz';
    const jwk = (await accessKeys(`${team}/cdn-cgi/access/certs`, header.kid)).find((k) => k.kid === header.kid);
    if (!jwk) return 'İmza anahtarı bulunamadı';
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(signature), new TextEncoder().encode(`${head}.${body}`));
    if (!valid) return 'İmza geçersiz';
    const claims = parse(body);
    const now = Date.now() / 1000;
    if (claims.iss !== team) return 'TEAM_DOMAIN uyuşmuyor (iss)';
    if (![claims.aud].flat().includes(env.POLICY_AUD)) return 'POLICY_AUD uyuşmuyor (aud)';
    if (!(typeof claims.exp === 'number' && claims.exp > now && (claims.nbf ?? 0) <= now + 60)) return 'JWT süresi geçmiş';
    return null;
  } catch (error) {
    return `Doğrulama hatası: ${error?.message || 'bilinmiyor'}`;
  }
}

export async function verifyAccess(request, env) {
  const problem = await accessProblem(request, env);
  // Neden yalnızca Worker günlüğüne (wrangler tail) yazılır; ziyaretçiye gösterilmez.
  if (problem) console.log(`[moderator] reddedildi: ${problem}`);
  return problem === null;
}

async function load(env) {
  const saved = (await getJson(env, 'state')) || {};
  return { stolenSerials: saved.stolenSerials || [], approvedSellers: saved.approvedSellers || [], listings: saved.listings || {} };
}

function view(state) {
  return {
    sellers: SELLERS.map((s) => ({ ...s, approved: state.approvedSellers.includes(s.id) })),
    stolenSerials: state.stolenSerials,
    listings: LISTINGS.map((l) => ({ status: 'active', ...l, ...state.listings[l.id], stolen: state.stolenSerials.includes(l.serial) }))
  };
}

// Geçersiz işlemde hata metni döner.
function apply(state, action) {
  if (action.type === 'approveSeller') {
    if (!SELLERS.some((s) => s.id === action.id)) return 'Satıcı bulunamadı.';
    state.approvedSellers = [...new Set([...state.approvedSellers, action.id])];
  } else if (action.type === 'stolen') {
    const serial = String(action.serial ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{4,40}$/.test(serial)) return 'Seri numarası 4–40 karakter (harf, rakam, tire) olmalı.';
    const others = state.stolenSerials.filter((s) => s !== serial);
    state.stolenSerials = action.remove ? others : [...others, serial];
  } else if (action.type === 'listing') {
    if (!LISTINGS.some((l) => l.id === action.id)) return 'İlan bulunamadı.';
    if (!['active', 'suspended'].includes(action.status)) return 'Durum geçersiz.';
    const weightKg = action.weightKg === '' || action.weightKg == null ? null : Number(action.weightKg);
    if (weightKg !== null && !(weightKg > 0 && weightKg < 200)) return 'Ağırlık geçersiz.';
    const text = (value) => String(value ?? '').trim().slice(0, 300);
    state.listings[action.id] = { status: action.status, weightKg, expertise: text(action.expertise), marketComp: text(action.marketComp) };
  } else {
    return 'Bilinmeyen işlem.';
  }
  return null;
}

const headers = { 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' };
const json = (data, status = 200) => Response.json(data, { status, headers });
// Liste başına son 200 kayıt gelir; q verilirse veritabanında aranıp uyan eski kayıtlar da eklenir.
async function fullView(env, state, q = '') {
  const reservations = await withPayments(env, await listReservations(env, q));
  const refs = [...new Set(reservations.map((r) => r.fitRef).filter(Boolean)), q].filter(Boolean);
  return {
    ...view(state), reservations, payments: await listPayments(env, q), fits: (await listFits(env, refs)).map(fitView),
    submissions: await listSubmissions(env, q), sellerApps: (await listSellerApps(env, q)).map(publicApp), totals: await totals(env), events: await listEvents(env), requests: await listRequests(env, q)
  };
}

// /moderator yolu. Her istek Access doğrulamasından geçer.
export async function handleModerator(request, env, nonce = '') {
  if (!(await verifyAccess(request, env))) return new Response('Erişim reddedildi.', { status: 403, headers });
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');
  if (request.method === 'GET' && path === '/moderator') {
    return new Response(PAGE.replaceAll('<script>', `<script nonce="${nonce}">`).replaceAll('<style>', `<style nonce="${nonce}">`), { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
  }
  if (request.method === 'GET' && path === '/moderator/api/state') {
    await encryptAll(env); // DATA_KEY yeni eklendiyse eski düz kayıtlar şifrelenir
    const rekeying = await encryptRows(env);
    return json({ ...(await fullView(env, await load(env), (url.searchParams.get('q') || '').trim().slice(0, 200))), rekeying });
  }
  if (request.method === 'POST' && path === '/moderator/api/action') {
    if (request.headers.get('Origin') !== url.origin) return json({ error: 'İstek reddedildi.' }, 403);
    let action;
    try { action = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
    const state = await load(env);
    // Açık panelin kendiliğinden yenilenmesi: yalnızca ödemeler ve rezervasyonlar döner.
    if (action?.type === 'syncPayments') {
      const q = String(action.q ?? '').trim().slice(0, 200);
      const syncError = await syncPayments(env);
      return json({ syncError, payments: await listPayments(env, q), reservations: await withPayments(env, await listReservations(env, q)) });
    }
    if (action?.type === 'cancelReservation') {
      const failed = await cancelReservation(env, String(action.code ?? ''));
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'addEvent' || action?.type === 'removeEvent') {
      const failed = action.type === 'addEvent' ? await addEvent(env, action) : await removeEvent(env, action.id);
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'removeJoin') {
      const failed = await removeJoin(env, action.id);
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'closeRequest') {
      const failed = await closeRequest(env, String(action.code ?? ''));
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'removeFit') {
      const failed = await removeFit(env, action.ref);
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'approveListing' || action?.type === 'rejectListing') {
      const failed = await reviewSubmission(env, action.id, action.type === 'approveListing' ? 'approve' : 'reject');
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'expertise') {
      const failed = await updateExpertise(env, action.id, action);
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'removeListing') {
      const failed = await removeSubmission(env, action.id);
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    if (action?.type === 'resetSellerPassword') {
      const out = await resetSellerPassword(env, action.id);
      return out.error ? json({ error: out.error }, 400) : json({ ...(await fullView(env, state)), tempPassword: out.password });
    }
    if (action?.type === 'approveSellerApp' || action?.type === 'rejectSellerApp') {
      const failed = await reviewSellerApp(env, action.id, action.type === 'approveSellerApp' ? 'approve' : 'reject');
      return failed ? json({ error: failed }, 400) : json(await fullView(env, state));
    }
    const error = apply(state, action ?? {});
    if (error) return json({ error }, 400);
    await putJson(env, 'state', state);
    return json(await fullView(env, state));
  }
  return new Response('Bulunamadı.', { status: 404, headers });
}
