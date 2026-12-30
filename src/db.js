// Kayıtlar (ilan, satıcı, rezervasyon, Bike Fit, ödeme) Cloudflare D1'de, her kayıt ayrı satırda durur.
// Sınır ve çakışma denetimleri INSERT'in içindedir; aynı anda gelen iki istek birbirini ezemez.
import { SCHEMA, PAYMENT_SCHEMA, PAYMENT_CHECK_SCHEMA, PAYMENT_DATES_SCHEMA, SEARCH_FOLD_SCHEMA, EVENT_SCHEMA, JOIN_SCHEMA, REQUEST_SCHEMA, RESERVATION_TEST_SCHEMA, TABLES } from './schema.js';
import { rowOf } from './satirlar.js';
import { getJson, putJson, seal, unseal, keyId } from './vault.js';

const BACKUP_TTL = 30 * 86400; // eski KV listeleri aktarımdan sonra 30 gün yedek kalır, sonra kendiliğinden silinir
const REKEY_BATCH = 200;

export async function hash(text) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(text))));
  return [...digest.subarray(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// ---- Kurulum ve KV'den aktarım ----
const ready = new WeakMap(); // veritabanı -> denetlenmiş anahtarlar

export async function database(env) {
  const db = env.DB;
  if (!db) throw new Error('D1 bağlantısı (DB) tanımlı değil.');
  const keys = `${env.DATA_KEY || ''}|${env.DATA_KEY_PREV || ''}`;
  if (ready.get(db) === keys) return db;
  const { results } = await db.prepare("SELECT key FROM meta WHERE key IN ('kv_import', 'orders_import', 'payment_checks', 'payment_dates', 'search_fold', 'events', 'joins', 'requests', 'reservation_test')").all().catch((error) => {
    if (/no such table/i.test(error?.message)) return { results: [] };
    throw error;
  });
  const done = results.map((r) => r.key);
  if (!done.includes('kv_import')) {
    await db.batch(SCHEMA.map((sql) => db.prepare(sql)));
    await importFromKv(env, db);
  }
  if (!done.includes('orders_import')) {
    await db.batch(PAYMENT_SCHEMA.map((sql) => db.prepare(sql)));
    await importOrders(env, db);
  }
  if (!done.includes('payment_checks')) {
    await db.batch([...PAYMENT_CHECK_SCHEMA, "INSERT INTO meta (key, value) VALUES ('payment_checks', '1')"].map((sql) => db.prepare(sql))).catch((error) => {
      if (!/duplicate column/i.test(error?.message)) throw error; // aynı anda gelen başka istek ekledi
    });
  }
  if (!done.includes('payment_dates')) {
    await db.batch([...PAYMENT_DATES_SCHEMA, "INSERT OR IGNORE INTO meta (key, value) VALUES ('payment_dates', '1')"].map((sql) => db.prepare(sql)));
  }
  if (!done.includes('search_fold')) {
    await db.batch([...SEARCH_FOLD_SCHEMA, "INSERT OR IGNORE INTO meta (key, value) VALUES ('search_fold', '1')"].map((sql) => db.prepare(sql)));
  }
  if (!done.includes('events')) {
    await db.batch([...EVENT_SCHEMA, "INSERT OR IGNORE INTO meta (key, value) VALUES ('events', '1')"].map((sql) => db.prepare(sql)));
  }
  if (!done.includes('joins')) {
    await db.batch([...JOIN_SCHEMA, "INSERT OR IGNORE INTO meta (key, value) VALUES ('joins', '1')"].map((sql) => db.prepare(sql)));
  }
  if (!done.includes('requests')) {
    await db.batch([...REQUEST_SCHEMA, "INSERT OR IGNORE INTO meta (key, value) VALUES ('requests', '1')"].map((sql) => db.prepare(sql)));
  }
  if (!done.includes('reservation_test')) {
    await db.batch([...RESERVATION_TEST_SCHEMA, "INSERT INTO meta (key, value) VALUES ('reservation_test', '1')"].map((sql) => db.prepare(sql))).catch((error) => {
      if (!/duplicate column/i.test(error?.message)) throw error; // aynı anda gelen başka istek ekledi
    });
  }
  await checkKey(env, db);
  ready.set(db, keys);
  return db;
}

// Yanlış ya da eksik anahtarla hiçbir satır okunmaz ve yazılmaz; yoksa bir kısmı bir anahtarla, bir kısmı ötekiyle şifrelenirdi.
async function checkKey(env, db) {
  const current = await keyId(env.DATA_KEY);
  if (current) {
    await seal(env, 'deneme', null); // biçimi bozuk anahtar burada hata verir
    await db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('key_id', ?)").bind(current).run();
  }
  const known = (await db.prepare("SELECT value FROM meta WHERE key = 'key_id'").first())?.value;
  if (known && known !== current && known !== (await keyId(env.DATA_KEY_PREV))) throw new Error('DATA_KEY eksik ya da yanlış.');
}

// Eski kayıtlar tek işlemde (transaction) aktarılır: ya hepsi ya hiçbiri. KV okunamaz ya da çözülemezse hata verir ve
// aktarım yapılmamış sayılır. İki istek aynı anda denerse ikincisi hiçbir şey yazmaz.
const LEGACY = { listings: 'submissions', sellers: 'sellerApps', reservations: 'reservations', fits: 'fits' };

async function importFromKv(env, db) {
  const statements = [];
  const totals = {};
  const lists = {};
  for (const [table, key] of Object.entries(LEGACY)) {
    lists[key] = await getJson(env, key);
    const list = lists[key]?.list || [];
    totals[table] = list.length;
    for (const record of list) statements.push(insertInto(db, table, await rowOf[table](env, record), "NOT EXISTS (SELECT 1 FROM meta WHERE key = 'kv_import')"));
  }
  statements.push(db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('kv_import', ?)").bind(JSON.stringify({ at: new Date().toISOString(), ...totals })));
  await db.batch(statements);
  console.log('[d1] KV kayıtları aktarıldı:', JSON.stringify(totals));
  for (const [key, value] of Object.entries(lists)) {
    if (value) await putJson(env, key, value, { expirationTtl: BACKUP_TTL }).catch((error) => console.error('[d1] yedek süresi ayarlanamadı:', key, error?.message));
  }
}

// Eski siparişler (`order:<no>`) de aynı kurallarla, eskiden yeniye aktarılır.
async function importOrders(env, db) {
  const keys = [];
  for (let cursor; ;) {
    const page = await env.MODERATION.list({ prefix: 'order:', cursor });
    keys.push(...page.keys.map((k) => k.name));
    if (page.list_complete) break;
    cursor = page.cursor;
  }
  const orders = (await Promise.all(keys.map(async (key) => [key, await getJson(env, key)]))).filter(([, order]) => order)
    .sort(([, a], [, b]) => a.createdAt.localeCompare(b.createdAt));
  const statements = [];
  for (const [key, order] of orders) {
    statements.push(insertInto(db, 'payments', await rowOf.payments(env, { ...order, id: key.slice('order:'.length) }), "NOT EXISTS (SELECT 1 FROM meta WHERE key = 'orders_import')"));
  }
  statements.push(db.prepare("INSERT OR IGNORE INTO meta (key, value) VALUES ('orders_import', ?)").bind(JSON.stringify({ at: new Date().toISOString(), payments: orders.length })));
  await db.batch(statements);
  console.log('[d1] KV siparişleri aktarıldı:', orders.length);
  for (const [key, order] of orders) {
    await putJson(env, key, order, { expirationTtl: BACKUP_TTL }).catch((error) => console.error('[d1] yedek süresi ayarlanamadı:', key, error?.message));
  }
}

// ---- Satır işlemleri ----
function insertInto(db, table, row, condition, params = []) {
  const names = Object.keys(row);
  return db.prepare(`INSERT INTO ${table} (${names.join(', ')}) SELECT ${names.map(() => '?').join(', ')} WHERE ${condition} RETURNING seq`)
    .bind(...Object.values(row), ...params);
}
// Koşul sağlanırsa satırı ekler ve true döner. Koşul ile ekleme tek sorgudur.
export async function insertIf(env, table, row, condition, params) {
  const db = await database(env);
  return (await insertInto(db, table, row, condition, params).all()).results.length > 0;
}
export const underCap = (table, max) => `(SELECT n FROM counts WHERE name = '${table}') < ${max}`;

export const sealRow = async (env, table, id, record) => ({ key_id: await keyId(env.DATA_KEY), data: await seal(env, `${table}:${id}`, record) });
async function openRow(env, table, row) {
  const record = await unseal(env, `${table}:${row.id}`, row.data);
  return row.status === undefined ? record : { ...record, status: row.status };
}

// `where` koşuluna uyan kayıtlar (çözülmüş). Koşul koddan gelir; kullanıcı girdisi yalnızca params ile verilir.
export async function select(env, table, where, params = []) {
  const db = await database(env);
  const { results } = await db.prepare(`SELECT * FROM ${table} WHERE ${where}`).bind(...params).all();
  return Promise.all(results.map((row) => openRow(env, table, row)));
}
export const getById = async (env, table, id) => (await select(env, table, 'id = ?', [String(id)]))[0] || null;

// Kaydı okur, edit(kayıt) ile değiştirir ve arada başkası değiştirmediyse yazar; değiştirdiyse yeniden dener.
// edit: { error } ya da { record, columns } döner. columns: durum gibi ayrı sütunlar. Sonuç: hata metni ya da null.
export async function change(env, table, id, missing, edit) {
  const db = await database(env);
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const row = await db.prepare(`SELECT * FROM ${table} WHERE id = ?`).bind(String(id)).first();
    if (!row) return missing;
    const { error, record, columns = {} } = await edit(await openRow(env, table, row));
    if (error) return error;
    const { status, ...rest } = record;
    const next = { ...(status === undefined ? {} : { status }), ...columns, ...(await sealRow(env, table, row.id, rest)) };
    const names = Object.keys(next);
    const { results } = await db.prepare(`UPDATE ${table} SET ${names.map((n) => `${n} = ?`).join(', ')} WHERE id = ? AND data = ?${row.status === undefined ? '' : ' AND status = ?'} RETURNING seq`)
      .bind(...Object.values(next), row.id, row.data, ...(row.status === undefined ? [] : [row.status])).all();
    if (results.length) return null;
  }
  throw new Error(`${table}: kayıt sürekli değişiyor`);
}

export async function remove(env, table, where, params) {
  const db = await database(env);
  return (await db.prepare(`DELETE FROM ${table} WHERE ${where} RETURNING seq`).bind(...params).all()).results.length > 0;
}

// Moderatör paneli: bekleyenlerin tümü + son 200 kayıt + aramaya uyanlar; en yeni önce.
export async function panelRows(env, table, { pending = false, order = 'seq', match, params = [] } = {}) {
  const parts = [`seq IN (SELECT seq FROM ${table} ORDER BY ${order} DESC LIMIT 200)`];
  if (pending) parts.push(`seq IN (SELECT seq FROM ${table} WHERE status = 'pending' LIMIT 200)`);
  if (match) parts.push(`seq IN (SELECT seq FROM ${table} WHERE ${match} LIMIT 200)`);
  return select(env, table, `${parts.join(' OR ')} ORDER BY ${order} DESC`, params);
}
export async function totals(env) {
  const db = await database(env);
  return Object.fromEntries((await db.prepare('SELECT name, n FROM counts').all()).results.map((r) => [r.name, r.n]));
}

// ---- Şifreleme anahtarı değişimi ----
// Geçerli anahtarla şifrelenmemiş satırları yeniden yazar. Kalan satır varsa true döner (panel yeniden açılınca sürer).
export async function encryptRows(env) {
  if (!env.DATA_KEY) return false;
  const db = await database(env);
  const current = await keyId(env.DATA_KEY);
  if (!env.DATA_KEY_PREV && (await db.prepare("SELECT value FROM meta WHERE key = 'rows_key'").first())?.value === current) return false;
  let remaining = false;
  for (const table of TABLES) {
    const { results } = await db.prepare(`SELECT id, data FROM ${table} WHERE key_id != ? LIMIT ${REKEY_BATCH}`).bind(current).all();
    if (!results.length) continue;
    await db.batch(await Promise.all(results.map(async (row) => {
      const next = await sealRow(env, table, row.id, await unseal(env, `${table}:${row.id}`, row.data));
      return db.prepare(`UPDATE ${table} SET key_id = ?, data = ? WHERE id = ? AND data = ?`).bind(next.key_id, next.data, row.id, row.data);
    })));
    if (results.length === REKEY_BATCH) remaining = true;
  }
  if (remaining) return true;
  await db.batch(['key_id', 'rows_key'].map((name) => db.prepare('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value').bind(name, current)));
  return false;
}
