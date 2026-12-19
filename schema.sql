-- 2 Tekerinden: Bike Fit ve Yedek Parça Uyumluluğu için Cloudflare D1 şeması.
-- DURUM: Şu an ilanlar KV'de (src/ilan.js) tutuluyor; bu dosya D1'e geçişte kullanılacak hedef şemadır,
-- Worker'a bağlı DEĞİLDİR. Doğrulama kuralları assets/js/uyum.js içindedir; D1'e geçince aynı kurallar
-- CHECK kısıtlarıyla veritabanında da zorlanır.
-- Uygulama: npx wrangler d1 execute <VERITABANI_ADI> --file=schema.sql

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS listings (
  id            TEXT PRIMARY KEY,
  type          TEXT NOT NULL CHECK (type IN ('sale','rent','service','part')),
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  title         TEXT NOT NULL CHECK (length(title) BETWEEN 5 AND 100),
  seller_email  TEXT NOT NULL,
  city          TEXT NOT NULL,
  price_try     INTEGER NOT NULL CHECK (price_try BETWEEN 1 AND 10000000),
  serial        TEXT,
  note          TEXT NOT NULL DEFAULT '',
  weight_kg     REAL CHECK (weight_kg IS NULL OR (weight_kg > 0 AND weight_kg < 200)),
  expert_note   TEXT NOT NULL DEFAULT '',
  created_at    TEXT NOT NULL,
  reviewed_at   TEXT
);
CREATE INDEX IF NOT EXISTS idx_listings_public ON listings (status, type, city);

-- Bisiklet geometrisi (yalnızca sale/rent). Üretici değerlerini satıcı girer; geo_verified yalnızca
-- moderatör ölçümünden sonra 1 olur. Stack ve reach birlikte dolu olmalıdır.
CREATE TABLE IF NOT EXISTS listing_geometry (
  listing_id      TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  frame_size      TEXT CHECK (frame_size IS NULL OR length(frame_size) <= 12),
  stack_mm        REAL CHECK (stack_mm IS NULL OR stack_mm BETWEEN 450 AND 700),
  reach_mm        REAL CHECK (reach_mm IS NULL OR reach_mm BETWEEN 330 AND 500),
  top_tube_mm     REAL CHECK (top_tube_mm IS NULL OR top_tube_mm BETWEEN 480 AND 680),
  seat_angle_deg  REAL CHECK (seat_angle_deg IS NULL OR seat_angle_deg BETWEEN 68 AND 78),
  standover_mm    REAL CHECK (standover_mm IS NULL OR standover_mm BETWEEN 650 AND 950),
  handlebar_mm    REAL CHECK (handlebar_mm IS NULL OR handlebar_mm BETWEEN 360 AND 480),
  stem_mm         REAL CHECK (stem_mm IS NULL OR stem_mm BETWEEN 60 AND 140),
  crank_mm        REAL CHECK (crank_mm IS NULL OR crank_mm IN (165,167.5,170,172.5,175)),
  geo_verified    INTEGER NOT NULL DEFAULT 0 CHECK (geo_verified IN (0,1)),
  CHECK ((stack_mm IS NULL) = (reach_mm IS NULL)),
  CHECK (geo_verified = 0 OR stack_mm IS NOT NULL)
);

-- Kadro / bisiklet standartları: bu bisiklete hangi parçalar takılır.
CREATE TABLE IF NOT EXISTS listing_bike_spec (
  listing_id         TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  bb                 TEXT CHECK (bb IN ('bsa','t47','bb86_92','pf30','bb30')),
  crank_spindle      TEXT CHECK (crank_spindle IN ('shimano_24','dub_28_99','spindle_30')),
  brake              TEXT CHECK (brake IN ('flat_mount','post_mount','rim')),
  max_rotor_mm       INTEGER CHECK (max_rotor_mm IN (140,160,180)),
  axle_front         TEXT CHECK (axle_front IN ('thru_12x100','qr_100')),
  axle_rear          TEXT CHECK (axle_rear IN ('thru_12x142','qr_130')),
  freehub            TEXT CHECK (freehub IN ('hg','ms','xdr')),
  speeds             INTEGER CHECK (speeds IN (10,11,12)),
  tire_clearance_mm  INTEGER CHECK (tire_clearance_mm BETWEEN 23 AND 70),
  di2_ready          INTEGER NOT NULL DEFAULT 0 CHECK (di2_ready IN (0,1)),
  etap_ready         INTEGER NOT NULL DEFAULT 0 CHECK (etap_ready IN (0,1)),
  direct_mount       INTEGER CHECK (direct_mount IN (0,1))
);

-- Yedek parça ilanı (type = 'part'). Orijinallik beyanı zorunludur.
CREATE TABLE IF NOT EXISTS listing_part_spec (
  listing_id    TEXT PRIMARY KEY REFERENCES listings(id) ON DELETE CASCADE,
  kind          TEXT NOT NULL CHECK (kind IN ('bb','crank','brake','rotor','cassette','wheel','tire','groupset')),
  authenticity  TEXT NOT NULL CHECK (authenticity IN ('original','aftermarket')),
  shell         TEXT CHECK (shell IN ('bsa','t47','bb86_92','pf30','bb30')),
  spindle       TEXT CHECK (spindle IN ('shimano_24','dub_28_99','spindle_30')),
  mount         TEXT CHECK (mount IN ('flat_mount','post_mount','rim')),
  rotor_mm      INTEGER CHECK (rotor_mm IN (140,160,180)),
  freehub       TEXT CHECK (freehub IN ('hg','ms','xdr')),
  speeds        INTEGER CHECK (speeds IN (10,11,12)),
  position      TEXT CHECK (position IN ('front','rear','set')),
  brake_type    TEXT CHECK (brake_type IN ('disc','rim')),
  axle_front    TEXT CHECK (axle_front IN ('thru_12x100','qr_100')),
  axle_rear     TEXT CHECK (axle_rear IN ('thru_12x142','qr_130')),
  width_mm      INTEGER CHECK (width_mm BETWEEN 23 AND 70),
  electronic    TEXT CHECK (electronic IN ('mechanical','di2','etap')),
  direct_mount  INTEGER CHECK (direct_mount IN (0,1)),
  crank_mm      REAL CHECK (crank_mm IS NULL OR crank_mm IN (165,167.5,170,172.5,175))
);
CREATE INDEX IF NOT EXISTS idx_part_kind ON listing_part_spec (kind, authenticity);

-- Sürücü profili (boy, iç bacak, stil) bilerek burada YOK: şu an yalnızca tarayıcıda (localStorage)
-- tutulur. Site kullanıcıları için giriş eklenirse ayrı bir rider_profiles tablosu açılır.
