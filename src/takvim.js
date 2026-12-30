// Kiralık bisikletin dolu günleri. Bir günü üç şey doldurur: onaylı rezervasyon, iade edilmemiş ödeme ve başkasının
// açık ödeme ekranı. Rezervasyon ve ödeme ayrı akışlardır; ikisi de aynı koşula bakar.
import { CATALOG, testMode } from './odeme.js';
import { database } from './db.js';
import { today } from './util.js';

const HOLD_MS = 40 * 60_000; // PayTR ekranı 30 dakikada kapanır; bitirilmeyen ödeme günleri bundan uzun tutmaz

export const FULL = 'Seçilen tarih aralığı dolu.';
const seeds = (listingId) => (Object.hasOwn(CATALOG, listingId) && CATALOG[listingId].booked) || [];
export const seedTaken = (listingId, { start, end }) => seeds(listingId).some((b) => start < b.end && end > b.start);

const holdSince = () => new Date(Date.now() - HOLD_MS).toISOString();
const KEPT = "status IN ('paid', 'mismatch') AND refund IS NOT 'full'";
// Test ödemesi yalnızca test modunda yer tutar; gerçek satışa geçince eski denemeler günleri kapatmaz.
const COUNTS = '(test = 0 OR ? = 1)';

// SQL koşulu; INSERT'in içinde kullanıldığı için aynı anda gelen iki istek aynı günü alamaz.
// Müşterinin kendi kaydı engel değildir: rezervasyonunun günlerini ödeyebilir, ödediği günleri rezerve edebilir ve
// yarıda bıraktığı ödemeyi yeniden deneyebilir. Kendi rezervasyonu ya da ödemesi, ilan ve e-postayla birlikte günler de aynıysa sayılır.
export function takenBy(env, step, { listingId, start, end, emailHash }) {
  const own = 'AND NOT (email_hash IS ? AND start_date = ? AND end_date = ?)';
  const mine = [emailHash, start, end];
  const paying = step === 'payment';
  return {
    sql: `(EXISTS (SELECT 1 FROM reservations WHERE listing_id = ? AND status = 'confirmed' AND end_date > ? AND start_date < ? AND ${COUNTS} ${paying ? own : ''})
      OR EXISTS (SELECT 1 FROM payments WHERE listing_id = ? AND ${KEPT} AND end_date > ? AND start_date < ? AND ${COUNTS} ${paying ? '' : own})
      OR EXISTS (SELECT 1 FROM payments WHERE listing_id = ? AND status = 'pending' AND created_at > ? AND end_date > ? AND start_date < ? AND ${COUNTS} AND email_hash IS NOT ?))`,
    params: [
      listingId, start, end, Number(testMode(env)), ...(paying ? mine : []),
      listingId, start, end, Number(testMode(env)), ...(paying ? [] : mine),
      listingId, holdSince(), start, end, Number(testMode(env)), emailHash
    ]
  };
}

// Takvimde gösterilen dolu aralıklar. Kime ait oldukları dönmez.
export async function busyRanges(env, listingId) {
  const db = await database(env);
  const { results } = await db.prepare(`SELECT start_date AS start, end_date AS end FROM reservations WHERE listing_id = ? AND status = 'confirmed' AND end_date >= ? AND ${COUNTS}
    UNION SELECT start_date, end_date FROM payments WHERE listing_id = ? AND end_date >= ? AND ${COUNTS} AND ((${KEPT}) OR (status = 'pending' AND created_at > ?))`)
    .bind(listingId, today(), Number(testMode(env)), listingId, today(), Number(testMode(env)), holdSince()).all();
  return [...seeds(listingId).filter((b) => b.end >= today()), ...results.map(({ start, end }) => ({ start, end }))].sort((a, b) => a.start.localeCompare(b.start));
}

// Günleri başka bir rezervasyon ya da ödemeyle çakışan ödemeler. Normalde oluşmaz; PayTR sonucu çok geç bildirirse
// para alınmış ama günler başkasına verilmiş olabilir. Moderatör görüp iade eder.
export async function clashingPayments(env) {
  const db = await database(env);
  const { results } = await db.prepare(`SELECT p.id FROM payments p WHERE p.status IN ('paid', 'mismatch') AND p.refund IS NOT 'full' AND p.end_date >= ? AND (
    EXISTS (SELECT 1 FROM reservations r WHERE r.listing_id = p.listing_id AND r.status = 'confirmed' AND r.test <= p.test AND r.end_date > p.start_date AND r.start_date < p.end_date
      AND NOT (r.email_hash IS p.email_hash AND r.start_date = p.start_date AND r.end_date = p.end_date))
    OR EXISTS (SELECT 1 FROM payments q WHERE q.listing_id = p.listing_id AND q.id != p.id AND q.test = p.test AND q.status IN ('paid', 'mismatch') AND q.refund IS NOT 'full'
      AND q.end_date > p.start_date AND q.start_date < p.end_date))`).bind(today()).all();
  return new Set(results.map((r) => r.id));
}
