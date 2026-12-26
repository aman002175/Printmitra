import { NextResponse } from 'next/server';
import { getDb, type Job } from '@/lib/db';
import { getShopUser } from '@/lib/auth';
import { cleanupExpiredJobs } from '@/lib/billing';
import { stripJob } from '@/lib/jobs';

export const dynamic = 'force-dynamic';

export async function GET() {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  cleanupExpiredJobs();
  const db = getDb();
  const jobs = db
    .prepare("SELECT * FROM jobs WHERE shop_id = ? AND status IN ('new','printing','printed') ORDER BY created_at DESC, id DESC")
    .all(ctx.shop.id) as Job[];
  return NextResponse.json({ jobs: jobs.map(stripJob), now: new Date().toISOString(), printer_status: ctx.shop.printer_status });
}
