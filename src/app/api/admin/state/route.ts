import { NextResponse } from 'next/server';
import { getDb, getGlobalSettings, type Job, type Payment, type Shop } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';
import { autoBlockOverdue, cleanupExpiredJobs, effectiveStatus, statusLabel } from '@/lib/billing';

export const dynamic = 'force-dynamic';

export async function GET() {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  cleanupExpiredJobs();
  autoBlockOverdue();
  const db = getDb();
  const globals = getGlobalSettings();
  const price = Number(globals.subscription_price);
  const now = new Date();
  const nowIso = now.toISOString();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

  const shops = db.prepare('SELECT * FROM shops ORDER BY created_at DESC, id DESC').all() as Shop[];
  const jobCounts = db
    .prepare("SELECT shop_id, COUNT(*) AS total, SUM(CASE WHEN substr(created_at, 1, 10) = ? THEN 1 ELSE 0 END) AS today, MAX(created_at) AS last_job FROM jobs WHERE status != 'deleted' GROUP BY shop_id")
    .all(nowIso.slice(0, 10)) as Array<{ shop_id: number; total: number; today: number; last_job: string | null }>;
  const storage = db.prepare('SELECT shop_id, COALESCE(SUM(size), 0) AS bytes, COUNT(*) AS files FROM jobs GROUP BY shop_id').all() as Array<{
    shop_id: number;
    bytes: number;
    files: number;
  }>;
  const statsByShop = new Map(jobCounts.map((r) => [r.shop_id, r]));
  const storageByShop = new Map(storage.map((r) => [r.shop_id, r]));

  const shopRows = shops.map((s) => {
    const st = effectiveStatus(s, now);
    const jc = statsByShop.get(s.id);
    const stg = storageByShop.get(s.id);
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      owner_name: s.owner_name,
      phone: s.phone,
      email: s.email,
      plan_status: s.plan_status,
      effective_status: st,
      status_label: statusLabel(st),
      plan_start: s.plan_start,
      plan_end: s.plan_end,
      grace_until: s.grace_until,
      printer_status: s.printer_status,
      created_at: s.created_at,
      jobs_total: jc?.total || 0,
      jobs_today: jc?.today || 0,
      last_job_at: jc?.last_job || null,
      storage_bytes: stg?.bytes || 0,
      files: stg?.files || 0,
    };
  });

  const payments = db
    .prepare(
      `SELECT p.*, s.name AS shop_name FROM payments p JOIN shops s ON s.id = p.shop_id ORDER BY CASE p.status WHEN 'pending' THEN 0 ELSE 1 END, p.id DESC LIMIT 100`
    )
    .all() as Array<Payment & { shop_name: string }>;

  const messages = db
    .prepare('SELECT m.*, s.name AS shop_name FROM messages m JOIN shops s ON s.id = m.shop_id ORDER BY m.id DESC LIMIT 50')
    .all() as Array<{ id: number; shop_id: number; body: string; created_at: string; read: number; shop_name: string }>;

  const recentJobs = db
    .prepare(
      `SELECT j.id, j.print_id, j.service_name, j.file_name, j.status, j.created_at, j.price_estimate, s.name AS shop_name
       FROM jobs j JOIN shops s ON s.id = j.shop_id ORDER BY j.id DESC LIMIT 8`
    )
    .all() as Array<Pick<Job, 'id' | 'print_id' | 'service_name' | 'file_name' | 'status' | 'created_at' | 'price_estimate'> & { shop_name: string }>;

  const activeCount = shopRows.filter((s) => s.effective_status === 'active').length;
  const trialCount = shopRows.filter((s) => s.effective_status === 'trial').length;
  const graceCount = shopRows.filter((s) => s.effective_status === 'grace').length;
  const overdueCount = shopRows.filter((s) => s.effective_status === 'overdue').length;
  const blockedCount = shopRows.filter((s) => s.effective_status === 'blocked').length;

  const todaysPayments = db
    .prepare("SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count FROM payments WHERE status = 'verified' AND substr(verified_at, 1, 10) = ?")
    .get(nowIso.slice(0, 10)) as { total: number; count: number };
  const pendingPayments = payments.filter((p) => p.status === 'pending');
  const renewals = shopRows
    .filter((s) => s.effective_status !== 'blocked' && new Date(s.plan_end).getTime() <= now.getTime() + 7 * 86400_000)
    .sort((a, b) => a.plan_end.localeCompare(b.plan_end));

  const storageTotal = storage.reduce((a, r) => a + r.bytes, 0);
  const filesTotal = storage.reduce((a, r) => a + r.files, 0);

  return NextResponse.json({
    globals: {
      ...globals,
      subscription_price: price,
      feature_autocrop: globals.feature_autocrop === '1',
      feature_reports: globals.feature_reports === '1',
      feature_estimates: globals.feature_estimates === '1',
    },
    overview: {
      totalShops: shopRows.length,
      activeCount,
      trialCount,
      graceCount,
      overdueCount,
      blockedCount,
      mrr: activeCount * price,
      todayTotal: todaysPayments.total,
      todayCount: todaysPayments.count,
      pendingCount: pendingPayments.length,
      pendingTotal: pendingPayments.reduce((a, p) => a + p.amount, 0),
      storageTotal,
      filesTotal,
      jobsToday: jobCounts.reduce((a, r) => a + r.today, 0),
    },
    shops: shopRows,
    payments,
    messages,
    recentJobs,
    renewals: renewals.map((r) => ({ id: r.id, name: r.name, plan_end: r.plan_end, effective_status: r.effective_status })),
    recentShops: shopRows.slice(0, 5).map((s) => ({ id: s.id, name: s.name, owner_name: s.owner_name, created_at: s.created_at, effective_status: s.effective_status })),
    todayStart,
    now: nowIso,
  });
}
