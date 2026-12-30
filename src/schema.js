// D1 tabloları. Worker ilk istekte kendisi kurar (src/db.js); elle komut çalıştırmak gerekmez.
// Kişisel veriler yalnızca `data` sütunundadır (DATA_KEY varsa şifreli). Aramada kullanılan e-posta, rezervasyon kodu ve
// Bike Fit anahtarı özet (SHA-256) olarak durur. `public`, `search` ve `serial` yalnızca yayındaki ilanda doludur.
const TABLES = ['listings', 'sellers', 'reservations', 'fits', 'payments', 'joins', 'requests'];

// Kayıt sayısını tetikleyiciler tutar; üst sınır denetimi için tüm tabloyu saymak gerekmez.
const counted = (t) => [
  `INSERT OR IGNORE INTO counts (name, n) VALUES ('${t}', 0)`,
  `CREATE TRIGGER IF NOT EXISTS ${t}_added AFTER INSERT ON ${t} BEGIN UPDATE counts SET n = n + 1 WHERE name = '${t}'; END`,
  `CREATE TRIGGER IF NOT EXISTS ${t}_removed AFTER DELETE ON ${t} BEGIN UPDATE counts SET n = n - 1 WHERE name = '${t}'; END`
];

export const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) WITHOUT ROWID',
  'CREATE TABLE IF NOT EXISTS counts (name TEXT PRIMARY KEY, n INTEGER NOT NULL) WITHOUT ROWID',
  // IP başına istek sınırı ve hatalı giriş sayacı
  'CREATE TABLE IF NOT EXISTS limits (key TEXT PRIMARY KEY, n INTEGER NOT NULL, expires_at INTEGER NOT NULL) WITHOUT ROWID',

  `CREATE TABLE IF NOT EXISTS listings (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL, type TEXT, city TEXT, serial TEXT,
    email_hash TEXT, public TEXT, search TEXT, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS listings_status ON listings (status, type)',
  'CREATE INDEX IF NOT EXISTS listings_email ON listings (email_hash, status)',

  `CREATE TABLE IF NOT EXISTS sellers (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL, email_hash TEXT, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS sellers_email ON sellers (email_hash, status)',
  'CREATE INDEX IF NOT EXISTS sellers_status ON sellers (status)',

  `CREATE TABLE IF NOT EXISTS reservations (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL, listing_id TEXT, start_date TEXT, end_date TEXT,
    email_hash TEXT, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS reservations_dates ON reservations (listing_id, status, end_date)',
  'CREATE INDEX IF NOT EXISTS reservations_email ON reservations (email_hash, status, end_date)',

  `CREATE TABLE IF NOT EXISTS fits (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, ref TEXT NOT NULL UNIQUE, updated_at TEXT NOT NULL, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS fits_updated ON fits (updated_at)',

  ...['listings', 'sellers', 'reservations', 'fits'].flatMap(counted)
];

// Ödemeler sonradan eklendi; önceki sürümün kurduğu veritabanında da oluşturulur. id: PayTR sipariş numarası.
// Rezervasyonla ilan, tarih ve e-posta özeti üzerinden eşleşir.
export const PAYMENT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS payments (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL, test INTEGER NOT NULL, listing_id TEXT, start_date TEXT, end_date TEXT,
    email_hash TEXT, created_at TEXT NOT NULL, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS payments_email ON payments (email_hash, listing_id)',
  'CREATE INDEX IF NOT EXISTS payments_status ON payments (status, created_at)',
  ...counted('payments')
];
// PayTR'den sorgulama için sonradan eklenen sütunlar. checked_at: son sorgu; refund: 'partial' ya da 'full'.
export const PAYMENT_CHECK_SCHEMA = ['ALTER TABLE payments ADD COLUMN checked_at TEXT', 'ALTER TABLE payments ADD COLUMN refund TEXT'];
// Dolu gün denetimi ilan ve tarihe göre arar.
export const PAYMENT_DATES_SCHEMA = ['CREATE INDEX IF NOT EXISTS payments_dates ON payments (listing_id, status, end_date)'];

// Arama metni eskiden Türkçe harfleriyle duruyordu; önceki kayıtlar satirlar.js'teki fold() biçimine çevrilir.
const FOLDED = [['char(775)', "''"], ["'ı'", "'i'"], ["'ş'", "'s'"], ["'ç'", "'c'"], ["'ğ'", "'g'"], ["'ü'", "'u'"], ["'ö'", "'o'"], ["'é'", "'e'"], ["'è'", "'e'"], ["'â'", "'a'"], ["'î'", "'i'"], ["'û'", "'u'"]];
export const SEARCH_FOLD_SCHEMA = [`UPDATE listings SET search = ${FOLDED.reduce((sql, [from, to]) => `replace(${sql}, ${from}, ${to})`, 'search')} WHERE search IS NOT NULL`];

// Moderatörün eklediği sürüş etkinlikleri (src/etkinlik.js). Herkese açık bilgidir, şifrelenmez.
export const EVENT_SCHEMA = [`CREATE TABLE IF NOT EXISTS events (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, title TEXT NOT NULL, club TEXT NOT NULL, date TEXT NOT NULL, time TEXT NOT NULL,
    place TEXT NOT NULL, pace TEXT NOT NULL, capacity INTEGER, link TEXT)`];

// Etkinlik katılımları. id: katılımcının tarayıcısında duran iptal kodunun özeti. Ad ve telefon `data` içindedir.
export const JOIN_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS joins (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, event_id TEXT NOT NULL, phone_hash TEXT NOT NULL, key_id TEXT NOT NULL, data TEXT NOT NULL,
    UNIQUE (event_id, phone_hash))`
];

// Başvurular (src/talep.js). status: 'pending' (açık) ya da 'closed'.
// reservations.test: test ödemesiyle oluşan rezervasyon; test ödemesi gibi yalnızca test modunda yer tutar.
export const REQUEST_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS requests (
    seq INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE, status TEXT NOT NULL, email_hash TEXT NOT NULL, closed_at TEXT, key_id TEXT NOT NULL, data TEXT NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS requests_status ON requests (status)'
];
export const RESERVATION_TEST_SCHEMA = ['ALTER TABLE reservations ADD COLUMN test INTEGER NOT NULL DEFAULT 0'];

export { TABLES };
