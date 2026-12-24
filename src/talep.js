// Cayma, şikâyet, ilan bildirimi ve KVKK başvuruları (/api/talep). Moderatör panelindeki Başvurular bölümünde görünür.
import { readJson } from './util.js';
import { getJson, putJson } from './vault.js';

const KEY = 'requests';
const MAX_OPEN = 1000;
const KEEP_MS = 3 * 366 * 86400_000; // başvuru kayıtları kapandıktan sonra üç yıl saklanır
const TYPES = ['cayma', 'sikayet', 'ilan', 'kvkk'];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const makeCode = () => [...crypto.getRandomValues(new Uint8Array(10))].map((b) => ALPHABET[b & 31]).join('');

export const listRequests = async (env) => (await getJson(env, KEY))?.list || [];
const save = (env, list) => putJson(env, KEY, { list: list.filter((r) => !r.closedAt || Date.parse(r.closedAt) + KEEP_MS > Date.now()) });

export async function handleRequests(request, env) {
  const url = new URL(request.url);
  if (request.method !== 'POST' || url.pathname !== '/api/talep') return new Response('Not found', { status: 404 });
  if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 });
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const text = (key) => String(input?.[key] ?? '').trim();
  const [name, email, ref, message] = ['name', 'email', 'ref', 'message'].map(text);
  if (!TYPES.includes(input?.type)) return json({ error: 'Başvuru türünü seçin.' }, 400);
  if (name.length < 2 || name.length > 60) return json({ error: 'Ad soyad 2–60 karakter olmalı.' }, 400);
  if (!/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(email)) return json({ error: 'E-posta geçersiz.' }, 400);
  if (ref.length > 100) return json({ error: 'Sipariş, rezervasyon veya ilan bilgisi en fazla 100 karakter olabilir.' }, 400);
  if (input.type === 'cayma' && !ref) return json({ error: 'Cayma bildirimi için sipariş numarası veya rezervasyon kodu gerekir.' }, 400);
  if (message.length > 2000 || (input.type !== 'cayma' && message.length < 10)) return json({ error: 'Açıklama 10–2000 karakter olmalı.' }, 400);

  const list = await listRequests(env);
  if (list.filter((r) => !r.closedAt).length >= MAX_OPEN) return json({ error: 'Başvuru şu an alınamıyor. Lütfen e-posta ile iletin.' }, 503);
  const record = { code: makeCode(), type: input.type, name, email, ref, message, createdAt: new Date().toISOString() };
  await save(env, [...list, record]);
  return json({ code: record.code, createdAt: record.createdAt }, 201); // cayma bildiriminin ulaştığı hemen teyit edilir
}

// Moderatör başvuruyu yanıtlayınca kapatır. Hata metni ya da null döner.
export async function closeRequest(env, code) {
  const list = await listRequests(env);
  const found = list.find((r) => r.code === String(code ?? '') && !r.closedAt);
  if (!found) return 'Açık başvuru bulunamadı.';
  found.closedAt = new Date().toISOString();
  await save(env, list);
  return null;
}
