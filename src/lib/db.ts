import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const DATA_DIR = process.env.PM_DATA_DIR || path.join(process.cwd(), 'data');
export const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');

export type Shop = {
  id: number;
  slug: string;
  name: string;
  owner_name: string;
  phone: string;
  email: string;
  plan_status: 'trial' | 'active' | 'blocked';
  plan_start: string;
  plan_end: string;
  grace_until: string | null;
  qr_token: string;
  printer_status: 'ok' | 'busy' | 'off';
  printer_note: string | null;
  created_at: string;
};

export type User = {
  id: number;
  shop_id: number | null;
  role: 'admin' | 'owner' | 'staff';
  email: string;
  name: string;
  password_hash: string;
  created_at: string;
};

export type Service = {
  id: number;
  shop_id: number;
  key: string;
  name: string;
  kind: string;
  unit: 'page' | 'sheet' | 'job';
  price_bw: number;
  price_color: number;
  active: number;
  sort: number;
};

export type Job = {
  id: number;
  shop_id: number;
  print_id: string;
  service_key: string | null;
  service_name: string;
  file_name: string;
  file_path: string;
  mime: string;
  size: number;
  pages: number;
  copies: number;
  color: 'bw' | 'color';
  sides: 'one' | 'both';
  note: string | null;
  status: 'new' | 'printing' | 'printed' | 'done' | 'deleted';
  problem: number;
  problem_note: string | null;
  price_estimate: number;
  paid_amount: number;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
  printing_at: string | null;
  printed_at: string | null;
  cleanup_at: string | null;
  parent_job_id: number | null;
};

export type Collection = {
  id: number;
  shop_id: number;
  job_id: number;
  print_id: string;
  service_name: string;
  file_name: string;
  amount: number;
  paid_at: string;
  created_at: string;
};

export type Payment = {
  id: number;
  shop_id: number;
  sub_id: number | null;
  amount: number;
  method: string;
  upi_txn_id: string | null;
  note: string | null;
  status: 'pending' | 'verified' | 'declined';
  created_at: string;
  verified_at: string | null;
};

export type Subscription = {
  id: number;
  shop_id: number;
  plan: string;
  amount: number;
  status: string;
  period_start: string;
  period_end: string;
  paid_at: string | null;
  created_at: string;
};

const globalForDb = globalThis as unknown as { __pmDb?: Database.Database };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const check = crypto.scryptSync(password, salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(check, 'hex'), Buffer.from(hash, 'hex'));
}

export function randomToken(bytes = 5): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base || 'shop';
}

export function uniqueSlug(db: Database.Database, name: string): string {
  const base = makeSlug(name);
  let slug = base;
  let i = 2;
  while (db.prepare('SELECT 1 FROM shops WHERE slug = ?').get(slug)) {
    slug = `${base}-${i++}`;
  }
  return slug;
}

export const DEFAULT_SERVICES: Array<{
  key: string;
  name: string;
  kind: string;
  unit: 'page' | 'sheet' | 'job';
  price_bw: number;
  price_color: number;
}> = [
  { key: 'xerox', name: 'Document xerox', kind: 'xerox', unit: 'page', price_bw: 1, price_color: 5 },
  { key: 'passport', name: 'Passport photo sheet', kind: 'passport', unit: 'sheet', price_bw: 20, price_color: 20 },
  { key: 'aadhaar', name: 'Aadhaar card print', kind: 'aadhaar', unit: 'job', price_bw: 10, price_color: 10 },
  { key: 'idcard', name: 'ID card print', kind: 'idcard', unit: 'job', price_bw: 10, price_color: 10 },
  { key: 'lamination', name: 'Lamination / binding (note only)', kind: 'lamination', unit: 'job', price_bw: 20, price_color: 20 },
  { key: 'custom', name: 'Custom print', kind: 'custom', unit: 'page', price_bw: 2, price_color: 8 },
];

export const DEFAULT_GLOBAL_SETTINGS: Record<string, string> = {
  subscription_price: '199',
  admin_upi_id: 'aman@upi',
  admin_upi_name: 'Aman Bishnoi',
  feature_autocrop: '1',
  feature_reports: '1',
  feature_estimates: '1',
  grace_days: '3',
  block_days: '7',
  trial_days: '7',
};

export const DEFAULT_SHOP_SETTINGS: Record<string, string> = {
  default_copies: '1',
  default_color: 'bw',
  default_sides: 'one',
  cleanup_minutes: '30',
  open_time: '09:00',
  close_time: '21:00',
  show_estimate: '1',
};

function addDays(base: Date, days: number): string {
  return new Date(base.getTime() + days * 86400_000).toISOString();
}

export function addServiceDefaults(db: Database.Database, shopId: number) {
  const ins = db.prepare(
    `INSERT INTO services (shop_id, key, name, kind, unit, price_bw, price_color, active, sort)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
  );
  DEFAULT_SERVICES.forEach((s, i) => {
    ins.run(shopId, s.key, s.name, s.kind, s.unit, s.price_bw, s.price_color, i);
  });
}

export function createShop(
  db: Database.Database,
  input: { name: string; owner_name: string; phone: string; email: string; password: string; slug?: string }
): Shop {
  const now = new Date();
  const trialDays = Number(DEFAULT_GLOBAL_SETTINGS.trial_days);
  let slug = input.slug ? makeSlug(input.slug) : uniqueSlug(db, input.name);
  if (input.slug && db.prepare('SELECT 1 FROM shops WHERE slug = ?').get(slug)) {
    slug = uniqueSlug(db, slug);
  }
  const price = Number(DEFAULT_GLOBAL_SETTINGS.subscription_price);
  const info = db
    .prepare(
      `INSERT INTO shops (slug, name, owner_name, phone, email, plan_status, plan_start, plan_end, qr_token, created_at)
       VALUES (?, ?, ?, ?, ?, 'trial', ?, ?, ?, ?)`
    )
    .run(slug, input.name, input.owner_name, input.phone, input.email, now.toISOString(), addDays(now, trialDays), randomToken(4), now.toISOString());
  const shopId = Number(info.lastInsertRowid);
  addServiceDefaults(db, shopId);
  db.prepare(
    `INSERT INTO subscriptions (shop_id, plan, amount, status, period_start, period_end, created_at)
     VALUES (?, 'Trial', 0, 'trial', ?, ?, ?)`
  ).run(shopId, now.toISOString(), addDays(now, trialDays), now.toISOString());
  db.prepare(
    `INSERT INTO users (shop_id, role, email, name, password_hash, created_at) VALUES (?, 'owner', ?, ?, ?, ?)`
  ).run(shopId, input.email.toLowerCase(), input.owner_name, hashPassword(input.password), now.toISOString());
  return db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Shop;
}

function initDb(db: Database.Database) {
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS shops (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      email TEXT NOT NULL,
      plan_status TEXT NOT NULL DEFAULT 'trial',
      plan_start TEXT NOT NULL,
      plan_end TEXT NOT NULL,
      grace_until TEXT,
      qr_token TEXT NOT NULL,
      printer_status TEXT NOT NULL DEFAULT 'ok',
      printer_note TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER,
      role TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS services (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      name TEXT NOT NULL,
      kind TEXT NOT NULL DEFAULT 'custom',
      unit TEXT NOT NULL DEFAULT 'page',
      price_bw REAL NOT NULL DEFAULT 0,
      price_color REAL NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      sort INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      print_id TEXT NOT NULL,
      service_key TEXT,
      service_name TEXT NOT NULL,
      file_name TEXT NOT NULL,
      file_path TEXT NOT NULL,
      mime TEXT NOT NULL,
      size INTEGER NOT NULL DEFAULT 0,
      pages INTEGER NOT NULL DEFAULT 1,
      copies INTEGER NOT NULL DEFAULT 1,
      color TEXT NOT NULL DEFAULT 'bw',
      sides TEXT NOT NULL DEFAULT 'one',
      note TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      problem INTEGER NOT NULL DEFAULT 0,
      problem_note TEXT,
      price_estimate REAL NOT NULL DEFAULT 0,
      paid_amount REAL NOT NULL DEFAULT 0,
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      printing_at TEXT,
      printed_at TEXT,
      cleanup_at TEXT,
      parent_job_id INTEGER
    );
    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      plan TEXT NOT NULL,
      amount REAL NOT NULL,
      status TEXT NOT NULL,
      period_start TEXT NOT NULL,
      period_end TEXT NOT NULL,
      paid_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      sub_id INTEGER,
      amount REAL NOT NULL,
      method TEXT NOT NULL DEFAULT 'upi',
      upi_txn_id TEXT,
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      verified_at TEXT
    );
    CREATE TABLE IF NOT EXISTS settings (
      shop_id INTEGER NOT NULL,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      PRIMARY KEY (shop_id, key)
    );
    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS collections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      shop_id INTEGER NOT NULL,
      job_id INTEGER NOT NULL,
      print_id TEXT NOT NULL,
      service_name TEXT NOT NULL,
      file_name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      paid_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_shop ON jobs (shop_id, status);
    CREATE INDEX IF NOT EXISTS idx_jobs_print ON jobs (print_id);
    CREATE INDEX IF NOT EXISTS idx_payments_shop ON payments (shop_id);
    CREATE INDEX IF NOT EXISTS idx_collections_shop ON collections (shop_id, paid_at);
    CREATE UNIQUE INDEX IF NOT EXISTS idx_collections_job ON collections (job_id);
  `);

  // light migrations for databases created before payment tracking
  const jobCols = (db.prepare('PRAGMA table_info(jobs)').all() as Array<{ name: string }>).map((c) => c.name);
  if (!jobCols.includes('paid_amount')) db.exec('ALTER TABLE jobs ADD COLUMN paid_amount REAL NOT NULL DEFAULT 0');
  if (!jobCols.includes('paid_at')) db.exec('ALTER TABLE jobs ADD COLUMN paid_at TEXT');
  if (!jobCols.includes('printed_at')) db.exec('ALTER TABLE jobs ADD COLUMN printed_at TEXT');

  // global settings
  const insSetting = db.prepare('INSERT OR IGNORE INTO settings (shop_id, key, value) VALUES (0, ?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_GLOBAL_SETTINGS)) insSetting.run(k, v);

  // seed admin
  const admin = db.prepare("SELECT id FROM users WHERE role = 'admin'").get();
  if (!admin) {
    db.prepare(
      `INSERT INTO users (shop_id, role, email, name, password_hash, created_at) VALUES (NULL, 'admin', ?, ?, ?, ?)`
    ).run('admin@printmitra.in', 'Aman Bishnoi', hashPassword('admin123'), new Date().toISOString());
  }

  // seed demo shop
  const shopCount = (db.prepare('SELECT COUNT(*) AS c FROM shops').get() as { c: number }).c;
  if (shopCount === 0) {
    const shop = createShop(db, {
      name: 'Sharma Digital & Cyber Cafe',
      owner_name: 'Ramesh Sharma',
      phone: '9876543210',
      email: 'shop@demo.in',
      password: 'demo123',
      slug: 'sharma-digital',
    });
    const now = new Date();
    // demo shop is on a paid plan, started 12 days ago, renews in 18 days
    db.prepare(
      `UPDATE shops SET plan_status = 'active', plan_start = ?, plan_end = ? WHERE id = ?`
    ).run(addDays(now, -12), addDays(now, 18), shop.id);
    db.prepare(
      `INSERT INTO payments (shop_id, sub_id, amount, method, upi_txn_id, note, status, created_at, verified_at)
       VALUES (?, 1, 199, 'upi', 'UPI-DEMO-0001', 'Demo seed payment', 'verified', ?, ?)`
    ).run(shop.id, addDays(now, -12), addDays(now, -12));
    db.prepare(
      `UPDATE subscriptions SET status = 'paid', amount = 199, plan = 'Monthly', period_end = ?, paid_at = ? WHERE id = 1`
    ).run(addDays(now, 18), addDays(now, -12));
  }
}

export function getDb(): Database.Database {
  if (globalForDb.__pmDb) return globalForDb.__pmDb;
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const db = new Database(path.join(DATA_DIR, 'printmitra.db'));
  initDb(db);
  globalForDb.__pmDb = db;
  return db;
}

export function getSetting(shopId: number, key: string, fallback = ''): string {
  const row = getDb().prepare('SELECT value FROM settings WHERE shop_id = ? AND key = ?').get(shopId, key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function setSetting(shopId: number, key: string, value: string) {
  getDb()
    .prepare(
      `INSERT INTO settings (shop_id, key, value) VALUES (?, ?, ?)
       ON CONFLICT(shop_id, key) DO UPDATE SET value = excluded.value`
    )
    .run(shopId, key, value);
}

export function getGlobalSettings(): Record<string, string> {
  const rows = getDb().prepare('SELECT key, value FROM settings WHERE shop_id = 0').all() as Array<{
    key: string;
    value: string;
  }>;
  const out = { ...DEFAULT_GLOBAL_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function getShopSettings(shopId: number): Record<string, string> {
  const rows = getDb().prepare('SELECT key, value FROM settings WHERE shop_id = ?').all(shopId) as Array<{
    key: string;
    value: string;
  }>;
  const out = { ...DEFAULT_SHOP_SETTINGS };
  for (const r of rows) out[r.key] = r.value;
  return out;
}

export function recordCollection(
  db: Database.Database,
  job: Pick<Job, 'id' | 'shop_id' | 'print_id' | 'service_name' | 'file_name'>,
  amount: number,
  paidAt: string
) {
  const existing = db.prepare('SELECT id FROM collections WHERE job_id = ?').get(job.id) as { id: number } | undefined;
  const safeAmount = Math.max(0, Math.round((Number(amount) || 0) * 100) / 100);
  if (existing) {
    db.prepare('UPDATE collections SET amount = ?, paid_at = ?, print_id = ?, service_name = ?, file_name = ? WHERE id = ?').run(
      safeAmount,
      paidAt,
      job.print_id,
      job.service_name,
      job.file_name,
      existing.id
    );
  } else {
    db.prepare(
      `INSERT INTO collections (shop_id, job_id, print_id, service_name, file_name, amount, paid_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(job.shop_id, job.id, job.print_id, job.service_name, job.file_name, safeAmount, paidAt, paidAt);
  }
}

export function removeCollection(db: Database.Database, jobId: number) {
  db.prepare('DELETE FROM collections WHERE job_id = ?').run(jobId);
}

export function deleteJobFile(filePath: string) {
  try {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch {
    // ignore
  }
}
