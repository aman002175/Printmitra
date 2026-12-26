import fs from 'node:fs';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getShopUser } from '@/lib/auth';
import { getDb, type Job } from '@/lib/db';
import { stripJob } from '@/lib/jobs';
import PrintView from '@/components/PrintView';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Print job · Print Mitra' };

export default async function PrintPage({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await getShopUser();
  if (!ctx) redirect('/login');
  const { id } = await params;
  const job = getDb().prepare('SELECT * FROM jobs WHERE id = ? AND shop_id = ?').get(Number(id), ctx.shop.id) as Job | undefined;
  if (!job) redirect('/shop');

  if (!fs.existsSync(job.file_path)) {
    return (
      <div className="wrap">
        <div className="empty" style={{ margin: '80px auto', maxWidth: 520 }}>
          <div className="big">This file was cleaned up.</div>
          <p>Re-print the job from Recently done if you still need it.</p>
          <Link className="btn btn-sm" href="/shop">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  return <PrintView job={stripJob(job)} />;
}
