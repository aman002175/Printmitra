import { getDb, getGlobalSettings, type Shop } from './db';

const DAY = 86400_000;

export type EffectiveStatus = 'active' | 'trial' | 'grace' | 'overdue' | 'blocked';

export function effectiveStatus(shop: Pick<Shop, 'plan_status' | 'plan_start' | 'plan_end' | 'grace_until'>, now = new Date()): EffectiveStatus {
  if (shop.plan_status === 'blocked') return 'blocked';
  const t = now.getTime();
  const end = new Date(shop.plan_end).getTime();
  if (t <= end) return shop.plan_status === 'trial' ? 'trial' : 'active';
  if (shop.grace_until) {
    const graceEnd = new Date(shop.grace_until).getTime();
    if (t <= graceEnd) return 'grace';
  }
  const g = getGlobalSettings();
  if (t <= end + Number(g.grace_days || 3) * DAY) return 'grace';
  if (t <= end + Number(g.block_days || 7) * DAY) return 'overdue';
  return 'blocked';
}

export function statusLabel(status: EffectiveStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'trial':
      return 'Trial';
    case 'grace':
      return 'Grace period';
    case 'overdue':
      return 'Overdue';
    default:
      return 'Blocked';
  }
}

export function isBlocked(shop: Shop): boolean {
  return effectiveStatus(shop) === 'blocked';
}

/** Days left (negative = past due) until plan_end. */
export function daysLeft(planEnd: string, now = new Date()): number {
  return Math.ceil((new Date(planEnd).getTime() - now.getTime()) / DAY);
}

/** Auto-block shops that are past plan_end + block_days. Returns count of newly blocked shops. */
export function autoBlockOverdue(): number {
  const db = getDb();
  const shops = db.prepare("SELECT * FROM shops WHERE plan_status != 'blocked'").all() as Shop[];
  const stmt = db.prepare("UPDATE shops SET plan_status = 'blocked' WHERE id = ?");
  let n = 0;
  for (const s of shops) {
    if (effectiveStatus(s) === 'blocked') {
      stmt.run(s.id);
      n++;
    }
  }
  return n;
}

export function cleanupExpiredJobs(): number {
  const db = getDb();
  const now = new Date().toISOString();
  const rows = db
    .prepare("SELECT * FROM jobs WHERE cleanup_at IS NOT NULL AND cleanup_at < ? AND problem = 0 AND status != 'deleted'")
    .all(now) as Array<{ id: number; file_path: string }>;
  for (const r of rows) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const fs = require('node:fs') as typeof import('node:fs');
      if (r.file_path && fs.existsSync(r.file_path)) fs.unlinkSync(r.file_path);
    } catch {
      // ignore
    }
    db.prepare('DELETE FROM jobs WHERE id = ?').run(r.id);
  }
  return rows.length;
}

export function estimatePrice(
  service: { unit: string; price_bw: number; price_color: number },
  opts: { pages: number; copies: number; color: 'bw' | 'color' }
): number {
  const unitPrice = opts.color === 'color' ? service.price_color : service.price_bw;
  const pages = Math.max(1, Math.floor(opts.pages || 1));
  const copies = Math.max(1, Math.floor(opts.copies || 1));
  let total = 0;
  if (service.unit === 'page') total = unitPrice * pages * copies;
  else if (service.unit === 'sheet') total = unitPrice * copies;
  else total = unitPrice * copies;
  return Math.round(total * 100) / 100;
}
