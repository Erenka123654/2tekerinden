// Sürüş etkinlikleri: moderatör panelden ekler ve siler, sitede yaklaşanlar görünür. Ziyaretçi ad ve telefonla katılır;
// bu bilgileri yalnızca moderatör görür (DATA_KEY varsa şifreli). Dışarıya yalnızca katılımcı sayısı verilir.
import { database, hash, insertIf, remove, sealRow, select } from './db.js';
import { readJson, today, validDate } from './util.js';

const MAX_EVENTS = 200;
const MAX_JOINS = 1000; // kontenjanı yazılmamış etkinlikte de üst sınır
const KEEP_DAYS = 30; // katılım kayıtları etkinlikten bu kadar gün sonra silinir
const COLUMNS = 'id, title, club, date, time, place, pace, capacity, link';
const JOINED = '(SELECT COUNT(*) FROM joins j WHERE j.event_id = events.id) AS joined';

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

// Site: bugünden başlayarak tarih sırasıyla. Günü geçen etkinlik kendiliğinden kalkar.
export async function upcomingEvents(env) {
  const db = await database(env);
  return (await db.prepare(`SELECT ${COLUMNS}, ${JOINED} FROM events WHERE date >= ? ORDER BY date, time`).bind(today()).all()).results;
}
// Panel: geçmiş etkinlikler de görünür, en ileri tarihli önce.
export async function listEvents(env) {
  const db = await database(env);
  const events = (await db.prepare(`SELECT ${COLUMNS}, ${JOINED} FROM events ORDER BY date DESC, time DESC`).all()).results;
  const people = await select(env, 'joins', '1 ORDER BY seq DESC LIMIT 1000');
  return events.map((event) => ({ ...event, people: people.filter((p) => p.eventId === event.id).reverse().map(({ id, name, phone }) => ({ id, name, phone })) }));
}

function readInput(input) {
  const text = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
  const event = { title: text(input?.title), club: text(input?.club), date: text(input?.date), time: text(input?.time), place: text(input?.place), pace: text(input?.pace), capacity: null, link: null };
  if (event.title.length < 5 || event.title.length > 100) return { error: 'Başlık 5–100 karakter olmalı.' };
  if (event.club.length < 2 || event.club.length > 60) return { error: 'Grup / kulüp adı 2–60 karakter olmalı.' };
  if (!validDate(event.date)) return { error: 'Tarih geçersiz.' };
  if (event.date < today()) return { error: 'Etkinlik tarihi geçmişte olamaz.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(event.time)) return { error: 'Saat geçersiz.' };
  if (event.place.length < 2 || event.place.length > 100) return { error: 'Buluşma yeri 2–100 karakter olmalı.' };
  if (event.pace.length > 60) return { error: 'Tempo en fazla 60 karakter olabilir.' };
  if (text(input?.capacity)) {
    event.capacity = Number(input.capacity);
    if (!Number.isInteger(event.capacity) || event.capacity < 1 || event.capacity > 10_000) return { error: 'Kontenjan 1–10.000 arasında tam sayı olmalı.' };
  }
  const link = text(input?.link);
  if (link) {
    // Yalnızca https: "javascript:" gibi adresler sitede bağlantı olamaz.
    if (link.length > 300 || !URL.canParse(link) || new URL(link).protocol !== 'https:') return { error: 'Bilgi bağlantısı https:// ile başlayan geçerli bir adres olmalı.' };
    event.link = new URL(link).href;
  }
  return { event };
}

// Moderatör işlemleri. Hata metni ya da null döner.
export async function addEvent(env, input) {
  const { event, error } = readInput(input);
  if (error) return error;
  const db = await database(env);
  const { results } = await db.prepare(`INSERT INTO events (${COLUMNS}) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM events) < ${MAX_EVENTS} RETURNING id`)
    .bind(crypto.randomUUID(), event.title, event.club, event.date, event.time, event.place, event.pace, event.capacity, event.link).all();
  return results.length ? null : `En fazla ${MAX_EVENTS} etkinlik tutulabilir; geçmiş etkinlikleri silin.`;
}
export async function removeEvent(env, id) {
  const db = await database(env);
  const [, gone] = await db.batch([
    db.prepare('DELETE FROM joins WHERE event_id = ?').bind(String(id ?? '')),
    db.prepare('DELETE FROM events WHERE id = ? RETURNING seq').bind(String(id ?? ''))
  ]);
  return gone.results.length ? null : 'Etkinlik bulunamadı.';
}
export const removeJoin = async (env, id) => ((await remove(env, 'joins', 'id = ?', [String(id ?? '')])) ? null : 'Katılımcı bulunamadı.');
export const purgeJoins = (env) => remove(env, 'joins', 'event_id IN (SELECT id FROM events WHERE date < ?)', [new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString().slice(0, 10)]);

// ---- Katılım ----
async function join(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  const eventId = String(input?.eventId ?? '');
  const name = String(input?.name ?? '').trim().replace(/\s+/g, ' ');
  // 0555..., 90555... ve +90555... aynı kişidir
  const phone = String(input?.phone ?? '').replace(/[\s()-]/g, '').replace(/^(?:\+?90|0)?(5\d{9})$/, '+90$1');
  if (!/^.{2,60}$/.test(name)) return json({ error: 'Ad soyad 2–60 karakter olmalı.' }, 400);
  if (!/^\+?\d{10,14}$/.test(phone)) return json({ error: 'Telefon geçersiz.' }, 400);

  const code = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const id = await hash(code);
  // Telefon az sayıda olasılık içerir; özeti gizli anahtarla karıştırılır ki denenerek bulunamasın.
  const phoneHash = await hash(`${env.DATA_KEY || ''}|${eventId}|${phone}`);
  const row = { id, event_id: eventId, phone_hash: phoneHash, ...(await sealRow(env, 'joins', id, { id, eventId, name, phone, createdAt: new Date().toISOString() })) };
  // Kontenjan ve tekrar denetimi eklemenin içindedir; son yeri aynı anda iki kişi alamaz.
  const open = `EXISTS (SELECT 1 FROM events e WHERE e.id = ? AND e.date >= ? AND (SELECT COUNT(*) FROM joins j WHERE j.event_id = e.id) < MIN(COALESCE(e.capacity, ${MAX_JOINS}), ${MAX_JOINS}))`;
  const twice = 'EXISTS (SELECT 1 FROM joins WHERE event_id = ? AND phone_hash = ?)';
  if (await insertIf(env, 'joins', row, `${open} AND NOT ${twice}`, [eventId, today(), eventId, phoneHash])) return json({ code }, 201);
  const db = await database(env);
  const why = await db.prepare(`SELECT EXISTS (SELECT 1 FROM events WHERE id = ? AND date >= ?) AS found, ${twice} AS twice`).bind(eventId, today(), eventId, phoneHash).first();
  if (!why.found) return json({ error: 'Etkinlik bulunamadı ya da tarihi geçti.' }, 404);
  return json({ error: why.twice ? 'Bu telefon numarası bu etkinliğe zaten kayıtlı.' : 'Kontenjan doldu.' }, 409);
}

async function leave(request, env) {
  let input;
  try { input = await readJson(request); } catch { return json({ error: 'Geçersiz istek.' }, 400); }
  if (typeof input?.code !== 'string' || !/^[0-9a-f]{32}$/.test(input.code)) return json({ error: 'Geçersiz istek.' }, 400);
  await remove(env, 'joins', 'id = ?', [await hash(input.code)]); // moderatör zaten sildiyse de sonuç aynı
  return json({ ok: true });
}

export async function handleEvents(request, env) {
  const { pathname, origin } = new URL(request.url);
  if (request.method === 'GET' && pathname === '/api/etkinlik') return json({ events: await upcomingEvents(env) });
  if (request.method === 'POST' && ['/api/etkinlik/katil', '/api/etkinlik/ayril'].includes(pathname)) {
    if (request.headers.get('Origin') !== origin) return new Response('Forbidden', { status: 403 });
    return pathname.endsWith('/katil') ? join(request, env) : leave(request, env);
  }
  return new Response('Not found', { status: 404 });
}
