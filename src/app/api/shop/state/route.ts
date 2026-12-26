import { NextResponse } from 'next/server';
import { getDb, getGlobalSettings, getShopSettings, type Job, type Payment, type Service, type Subscription } from '@/lib/db';
import { getShopUser } from '@/lib/auth';
import { cleanupExpiredJobs, daysLeft, effectiveStatus } from '@/lib/billing';
import { stripJob } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  cleanupExpiredJobs();
  const db = getDb();
  const { shop } = ctx;

  const services = db.prepare('SELECT * FROM services WHERE shop_id = ? ORDER BY sort, id').all(shop.id) as Service[];
  const activeJobs = db
    .prepare("SELECT * FROM jobs WHERE shop_id = ? AND status IN ('new','printing','printed') ORDER BY created_at DESC, id DESC")
    .all(shop.id) as Job[];
  const recentDone = db
    .prepare("SELECT * FROM jobs WHERE shop_id = ? AND status = 'done' ORDER BY updated_at DESC, id DESC LIMIT 15")
    .all(shop.id) as Job[];
  const subscription = db.prepare('SELECT * FROM subscriptions WHERE shop_id = ? ORDER BY id DESC LIMIT 1').get(shop.id) as Subscription | undefined;
  const payments = db.prepare('SELECT * FROM payments WHERE shop_id = ? ORDER BY id DESC LIMIT 30').all(shop.id) as Payment[];
  const messages = db.prepare('SELECT * FROM messages WHERE shop_id = ? ORDER BY id DESC LIMIT 20').all(shop.id) as Array<{
    id: number;
    body: string;
    created_at: string;
    read: number;
  }>;
  const globals = getGlobalSettings();
  const settings = getShopSettings(shop.id);
  const status = effectiveStatus(shop);

  return NextResponse.json({
    shop,
    status,
    daysLeft: daysLeft(shop.plan_end),
    settings,
    services,
    jobs: activeJobs.map(stripJob),
    doneJobs: recentDone.map(stripJob),
    subscription: subscription || null,
    payments,
    messages,
    globals: {
      subscription_price: Number(globals.subscription_price),
      admin_upi_id: globals.admin_upi_id,
      admin_upi_name: globals.admin_upi_name,
      feature_autocrop: globals.feature_autocrop === '1',
      feature_reports: globals.feature_reports === '1',
      feature_estimates: globals.feature_estimates === '1',
      grace_days: Number(globals.grace_days),
      block_days: Number(globals.block_days),
    },
    now: new Date().toISOString(),
  });
}

