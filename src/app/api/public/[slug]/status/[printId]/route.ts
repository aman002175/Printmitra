import { NextResponse } from 'next/server';
import { getDb, type Shop, type Job } from '@/lib/db';
import { cleanupExpiredJobs } from '@/lib/billing';

type StatusJobRow = Pick<
  Job,
  | 'id'
  | 'service_name'
  | 'file_name'
  | 'status'
  | 'problem'
  | 'pages'
  | 'copies'
  | 'color'
  | 'sides'
  | 'price_estimate'
  | 'paid_amount'
  | 'paid_at'
  | 'note'
  | 'created_at'
  | 'updated_at'
  | 'printing_at'
  | 'printed_at'
  | 'cleanup_at'
>;

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string; printId: string }> }) {
  cleanupExpiredJobs();
  const { slug, printId } = await params;
  const db = getDb();
  const shop = db.prepare('SELECT id FROM shops WHERE slug = ?').get(slug) as Pick<Shop, 'id'> | undefined;
  if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
  const jobs = db
    .prepare(
      `SELECT id, service_name, file_name, status, problem, pages, copies, color, sides, price_estimate, paid_amount, paid_at, note, created_at, updated_at, printing_at, printed_at, cleanup_at
       FROM jobs WHERE shop_id = ? AND print_id = ? ORDER BY id`
    )
    .all(shop.id, printId) as StatusJobRow[];
  if (jobs.length === 0) return NextResponse.json({ error: 'Print ID not found or already cleaned up.' }, { status: 404 });
  return NextResponse.json({ printId, jobs });
}
