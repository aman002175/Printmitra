import fs from 'node:fs';
import path from 'node:path';
import { getDb, type Job } from '@/lib/db';
import { getAdminUser, getShopUser } from '@/lib/auth';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const job = getDb().prepare('SELECT * FROM jobs WHERE id = ?').get(Number(id)) as Job | undefined;
  if (!job) return new Response('Not found', { status: 404 });

  const admin = await getAdminUser();
  let allowed = !!admin;
  if (!allowed) {
    const shopUser = await getShopUser();
    allowed = !!shopUser && shopUser.shop.id === job.shop_id;
  }
  if (!allowed) return new Response('Not authorized', { status: 401 });
  if (!fs.existsSync(job.file_path)) return new Response('File was cleaned up', { status: 404 });

  const data = fs.readFileSync(job.file_path);
  const inline = job.mime === 'application/pdf' || job.mime.startsWith('image/');
  const safeName = (job.file_name || 'file').replace(/["\r\n]/g, '');
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': inline ? job.mime : 'application/octet-stream',
      'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(safeName)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
