// Sürüş etkinlikleri: moderatör panelden ekler ve siler, sitede yaklaşanlar görünür. Kişisel veri içermez.
import { database, remove } from './db.js';
import { today, validDate } from './util.js';

const MAX_EVENTS = 200;
const COLUMNS = 'id, title, club, date, time, place, pace, capacity, link';

// Site: bugünden başlayarak tarih sırasıyla. Günü geçen etkinlik kendiliğinden kalkar.
export async function upcomingEvents(env) {
  const db = await database(env);
  return (await db.prepare(`SELECT ${COLUMNS} FROM events WHERE date >= ? ORDER BY date, time`).bind(today()).all()).results;
}
// Panel: geçmiş etkinlikler de görünür, en ileri tarihli önce.
export async function listEvents(env) {
  const db = await database(env);
  return (await db.prepare(`SELECT ${COLUMNS} FROM events ORDER BY date DESC, time DESC`).all()).results;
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
    if (link.length > 300 || !URL.canParse(link) || new URL(link).protocol !== 'https:') return { error: 'Katılım bağlantısı https:// ile başlayan geçerli bir adres olmalı.' };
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
export const removeEvent = async (env, id) => ((await remove(env, 'events', 'id = ?', [String(id ?? '')])) ? null : 'Etkinlik bulunamadı.');

export async function handleEvents(request, env) {
  if (request.method !== 'GET' || new URL(request.url).pathname !== '/api/etkinlik') return new Response('Not found', { status: 404 });
  return Response.json({ events: await upcomingEvents(env) }, { headers: { 'Cache-Control': 'no-store' } });
}
