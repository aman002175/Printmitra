import { NextResponse } from 'next/server';
import { getDb, type Collection, type Job } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export const dynamic = 'force-dynamic';

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function csvCell(v: string | number): string {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const url = new URL(req.url);
  const monthParam = url.searchParams.get('month') || '';
  const now = new Date();
  const month = /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const db = getDb();
  const jobs = db
    .prepare("SELECT * FROM jobs WHERE shop_id = ? AND status != 'deleted' AND substr(created_at, 1, 7) = ?")
    .all(ctx.shop.id, month) as Job[];
  const collections = db
    .prepare('SELECT * FROM collections WHERE shop_id = ? ORDER BY paid_at DESC, id DESC')
    .all(ctx.shop.id) as Collection[];

  if (url.searchParams.get('format') === 'csv') {
    const rows = collections
      .filter((c) => ymd(new Date(c.paid_at)).slice(0, 7) === month)
      .sort((a, b) => a.paid_at.localeCompare(b.paid_at));
    const lines = ['Date,Time,Print ID,Service,File,Amount'];
    for (const c of rows) {
      const d = new Date(c.paid_at);
      const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      lines.push([ymd(d), time, c.print_id, c.service_name, c.file_name, c.amount].map(csvCell).join(','));
    }
    return new NextResponse(`${lines.join('\n')}\n`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="print-mitra-collection-${month}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  }

  const byService = new Map<string, { name: string; count: number; pages: number; revenue: number }>();
  const byHour = new Array<number>(24).fill(0);
  const byDay = new Map<string, { jobs: number; revenue: number }>();
  let revenue = 0;
  let pages = 0;
  for (const j of jobs) {
    const svc = byService.get(j.service_name) || { name: j.service_name, count: 0, pages: 0, revenue: 0 };
    svc.count += 1;
    svc.pages += j.pages * j.copies;
    svc.revenue += j.price_estimate;
    byService.set(j.service_name, svc);
    const d = new Date(j.created_at);
    byHour[d.getHours()] += 1;
    const dayKey = j.created_at.slice(0, 10);
    const day = byDay.get(dayKey) || { jobs: 0, revenue: 0 };
    day.jobs += 1;
    day.revenue += j.price_estimate;
    byDay.set(dayKey, day);
    revenue += j.price_estimate;
    pages += j.pages * j.copies;
  }
  let peakHour = -1;
  let peakCount = 0;
  byHour.forEach((c, h) => {
    if (c > peakCount) {
      peakCount = c;
      peakHour = h;
    }
  });

  // collection: money marked as received from customers
  const todayKey = ymd(now);
  const dayMap = new Map<string, { amount: number; count: number }>();
  let todayAmount = 0;
  let todayCount = 0;
  let collectionMonth = 0;
  for (const c of collections) {
    const key = ymd(new Date(c.paid_at));
    const day = dayMap.get(key) || { amount: 0, count: 0 };
    day.amount += c.amount;
    day.count += 1;
    dayMap.set(key, day);
    if (key === todayKey) {
      todayAmount += c.amount;
      todayCount += 1;
    }
    if (key.slice(0, 7) === month) collectionMonth += c.amount;
  }
  const last7: Array<{ date: string; amount: number; count: number }> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = ymd(d);
    const v = dayMap.get(key) || { amount: 0, count: 0 };
    last7.push({ date: key, amount: Math.round(v.amount * 100) / 100, count: v.count });
  }

  return NextResponse.json({
    month,
    totalJobs: jobs.length,
    totalPages: pages,
    revenue: Math.round(revenue * 100) / 100,
    peakHour: peakCount > 0 ? peakHour : null,
    peakCount,
    byService: Array.from(byService.values()).sort((a, b) => b.count - a.count),
    byHour,
    byDay: Array.from(byDay.entries())
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date)),
    today: { amount: Math.round(todayAmount * 100) / 100, count: todayCount },
    last7,
    collectionMonth: Math.round(collectionMonth * 100) / 100,
  });
}
