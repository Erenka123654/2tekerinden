// iyzico Checkout Form ödemesi.
import { readJson } from './util.js';
// API anahtarları yalnızca Worker "secret" olarak tutulur.

// Fiyatlar sunucudadır; tarayıcıdan gelen tutara güvenilmez.
export const CATALOG = {
  '11111111-1111-4111-8111-111111111101': { name: 'Giant TCR Advanced Pro 0 Disc', price: 94500, category: 'Bisiklet', serial: 'SN-2026-TCR01' },
  '11111111-1111-4111-8111-111111111102': { name: 'Cervelo Caledonia Kiralama', price: 1850, category: 'Kiralama', rent: true, serial: 'SN-2026-CRV88', booked: [{ start: '2026-12-12', end: '2026-12-15' }] },
  '11111111-1111-4111-8111-111111111103': { name: '3D Bikefit ve Yaris Bakimi', price: 4200, category: 'Servis', virtual: true },
  '11111111-1111-4111-8111-111111111104': { name: 'Canyon Grizl CF SL 7 Kiralama', price: 1650, category: 'Kiralama', rent: true, serial: 'SN-2026-GRZ14' }
};

const INIT_PATH = '/payment/iyzipos/checkoutform/initialize/auth/ecom';
const DETAIL_PATH = '/payment/iyzipos/checkoutform/auth/ecom/detail';

export async function hmacHex(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(text));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function iyzico(env, path, payload) {
  const body = JSON.stringify(payload);
  const randomKey = `${Date.now()}${crypto.randomUUID().replaceAll('-', '')}`;
  const signature = await hmacHex(env.IYZICO_SECRET_KEY, randomKey + path + body);
  const auth = btoa(`apiKey:${env.IYZICO_API_KEY}&randomKey:${randomKey}&signature:${signature}`);
  const response = await fetch(env.IYZICO_BASE_URL + path, {
    method: 'POST',
    headers: { Authorization: `IYZWSv2 ${auth}`, 'x-iyzi-rnd': randomKey, 'Content-Type': 'application/json' },
    body
  });
  return response.json();
}

// iyzico imzasında fiyatların sondaki sıfırları atılır (10.50 -> 10.5).
const trimPrice = (value) => String(Number(value));

async function validSignature(env, data, parts) {
  if (typeof data.signature !== 'string') return false;
  const expected = await hmacHex(env.IYZICO_SECRET_KEY, parts.join(':'));
  if (expected.length !== data.signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ data.signature.charCodeAt(i);
  return diff === 0;
}

function readBuyer(input) {
  const rules = {
    name: /^.{2,50}$/, surname: /^.{2,50}$/, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    gsmNumber: /^\+905\d{9}$/, identityNumber: /^\d{11}$/, city: /^.{2,50}$/, address: /^.{10,200}$/
  };
  const buyer = {};
  for (const [key, rule] of Object.entries(rules)) {
    const value = String(input?.[key] ?? '').trim();
    if (!rule.test(value)) return { invalid: key };
    buyer[key] = value;
  }
  return { buyer };
}

// Moderatör Worker'ının yazdığı kayıtlar (salt okunur).
async function readModeration(env) {
  const saved = (await env.MODERATION?.get('state', 'json')) || {};
  return { stolenSerials: saved.stolenSerials || [], listings: saved.listings || {} };
}

const json = (data, status) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

async function checkout(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }

  const item = Object.hasOwn(CATALOG, input?.listingId) ? CATALOG[input.listingId] : null;
  if (!item) return json({ error: 'İlan bulunamadı.' }, 404);
  const moderation = await readModeration(env);
  if (moderation.listings[input.listingId]?.status === 'suspended' || moderation.stolenSerials.includes(item.serial)) {
    return json({ error: 'Bu ilan askıya alınmış.' }, 409);
  }
  const days = item.rent ? Number(input.days) : 1;
  if (!Number.isInteger(days) || days < 1 || days > 365) return json({ error: 'Gün sayısı 1–365 olmalı.' }, 400);
  const { buyer, invalid } = readBuyer(input.buyer);
  if (invalid) return json({ error: `Alan hatalı: ${invalid}` }, 400);

  const price = String(item.price * days);
  const orderId = crypto.randomUUID();
  const address = { contactName: `${buyer.name} ${buyer.surname}`, city: buyer.city, country: 'Turkey', address: buyer.address };

  const result = await iyzico(env, INIT_PATH, {
    locale: 'tr',
    conversationId: orderId,
    price,
    paidPrice: price,
    currency: 'TRY',
    basketId: `${input.listingId}_${days}`,
    paymentGroup: 'PRODUCT',
    callbackUrl: `${new URL(request.url).origin}/api/callback`,
    buyer: {
      id: orderId,
      name: buyer.name,
      surname: buyer.surname,
      email: buyer.email,
      gsmNumber: buyer.gsmNumber,
      identityNumber: buyer.identityNumber,
      registrationAddress: buyer.address,
      city: buyer.city,
      country: 'Turkey',
      ip: request.headers.get('CF-Connecting-IP') || '127.0.0.1'
    },
    shippingAddress: address,
    billingAddress: address,
    basketItems: [{ id: input.listingId, name: item.name, category1: item.category, itemType: item.virtual ? 'VIRTUAL' : 'PHYSICAL', price }]
  });

  if (result.status !== 'success') return json({ error: result.errorMessage || 'iyzico isteği reddetti.' }, 502);
  if (!(await validSignature(env, result, [result.conversationId, result.token]))) {
    return json({ error: 'iyzico yanıt imzası doğrulanamadı.' }, 502);
  }
  return json({ paymentPageUrl: result.paymentPageUrl }, 200);
}

async function verifyPayment(env, token) {
  const r = await iyzico(env, DETAIL_PATH, { locale: 'tr', conversationId: crypto.randomUUID(), token });
  if (r.status !== 'success' || r.paymentStatus !== 'SUCCESS' || r.token !== token) return false;
  const signed = await validSignature(env, r, [
    r.paymentStatus, r.paymentId, r.currency, r.basketId, r.conversationId, trimPrice(r.paidPrice), trimPrice(r.price), r.token
  ]);
  if (!signed) return false;
  const [listingId, days] = String(r.basketId).split('_');
  const item = Object.hasOwn(CATALOG, listingId) ? CATALOG[listingId] : null;
  return Boolean(item) && r.currency === 'TRY' && Number(r.price) === item.price * Number(days) && r.fraudStatus === 1;
}

async function callback(request, env) {
  let paid = false;
  try {
    const token = (await request.formData()).get('token');
    if (typeof token === 'string' && token) paid = await verifyPayment(env, token);
  } catch (error) {
    console.error('Ödeme doğrulama hatası:', error.message);
  }
  const target = new URL('/', request.url);
  target.searchParams.set('odeme', paid ? 'basarili' : 'basarisiz');
  return Response.redirect(target.toString(), 303);
}

// /api/* istekleri. Site ve API aynı adreste olduğu için CORS gerekmez.
export async function handlePayment(request, env) {
  const { pathname, origin } = new URL(request.url);
  if (pathname === '/api/callback' && request.method === 'POST') return callback(request, env);
  if (pathname === '/api/moderation' && request.method === 'GET') return json(await readModeration(env), 200);
  if (pathname !== '/api/checkout') return new Response('Not found', { status: 404 });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (request.headers.get('Origin') !== origin) return new Response('Forbidden', { status: 403 });
  if (!env.IYZICO_API_KEY || !env.IYZICO_SECRET_KEY) return json({ error: 'iyzico anahtarları tanımlı değil.' }, 500);
  try {
    return await checkout(request, env);
  } catch (error) {
    console.error('Ödeme başlatma hatası:', error.message);
    return json({ error: 'Ödeme başlatılamadı.' }, 502);
  }
}
