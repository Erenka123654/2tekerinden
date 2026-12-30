// Bir kaydın veritabanı satırına çevrilmesi. Hem yeni kayıtlar hem KV'den aktarım bunu kullanır.
import { hash, sealRow } from './db.js';
import { fold } from '../assets/js/uyum.js';

// Vitrine giden alanlar. E-posta ve telefon asla dahil edilmez.
const publicItem = (s) => ({
  id: s.id, type: s.type, title: s.title, brand: s.title.split(' ')[0], city: s.city, price: s.price,
  unit: s.type === 'rent' ? '₺ / gün' : '₺', seller: s.seller, serial: s.serial, expertise: s.note,
  weightKg: s.weightKg ?? null, expertNote: s.expertNote || '', geo: s.geo || null, geoVerified: Boolean(s.geoVerified), bike: s.bike || null, part: s.part || null
});

// Yayındaki ilanın açık sütunları; yayında olmayanda boştur.
export function publicColumns(s) {
  if (s.status !== 'approved') return { serial: null, public: null, search: null };
  const item = publicItem(s);
  return { serial: s.serial || null, public: JSON.stringify(item), search: fold([item.title, item.city, item.expertise, item.seller, item.serial].join(' ')) };
}

export const rowOf = {
  async listings(env, { status, ...record }) {
    return { id: record.id, status, type: record.type, city: record.city, email_hash: await hash(record.email), ...publicColumns({ ...record, status }), ...(await sealRow(env, 'listings', record.id, record)) };
  },
  async sellers(env, { status, ...record }) {
    return { id: record.id, status, email_hash: await hash(record.email), ...(await sealRow(env, 'sellers', record.id, record)) };
  },
  async reservations(env, { status, ...record }) {
    const id = await hash(record.code);
    return { id, status, listing_id: record.listingId, start_date: record.start, end_date: record.end, email_hash: await hash(record.email), ...(record.test ? { test: 1 } : {}), ...(await sealRow(env, 'reservations', id, record)) };
  },
  // KV'den gelen eski siparişlerde e-posta ve tarih yoktur; bunlar rezervasyonla eşleşmez.
  async payments(env, { status, ...record }) {
    return { id: record.id, status, test: record.test ? 1 : 0, listing_id: record.listingId, start_date: record.start || null, end_date: record.end || null, email_hash: record.email ? await hash(record.email) : null, created_at: record.createdAt, ...(await sealRow(env, 'payments', record.id, record)) };
  },
  // Gizli anahtar (id) kayıtta tutulmaz, yalnızca özeti satırı bulmaya yarar.
  async fits(env, { id: secret, ...record }) {
    const id = await hash(secret);
    return { id, ref: record.ref, updated_at: record.updatedAt, ...(await sealRow(env, 'fits', id, record)) };
  }
};
