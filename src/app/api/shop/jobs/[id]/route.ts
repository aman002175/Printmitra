import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, getSetting, recordCollection, removeCollection, UPLOAD_DIR, type Job } from '@/lib/db';
import { getShopUser } from '@/lib/auth';
import { cleanupExpiredJobs } from '@/lib/billing';
import { stripJob } from '@/lib/jobs';

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makePrintId(db: ReturnType<typeof getDb>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let id = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
    if (!db.prepare('SELECT 1 FROM jobs WHERE print_id = ?').get(id)) return id;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const db = getDb();
  const job = db.prepare('SELECT * FROM jobs WHERE id = ? AND shop_id = ?').get(Number(id), ctx.shop.id) as Job | undefined;
  if (!job) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '');
  const now = new Date();
  const nowIso = now.toISOString();
  const cleanupMinutes = Number(getSetting(ctx.shop.id, 'cleanup_minutes', '30')) || 30;

  if (action === 'print') {
    db.prepare("UPDATE jobs SET status = 'printing', printing_at = ?, updated_at = ?, cleanup_at = ? WHERE id = ?").run(
      nowIso,
      nowIso,
      new Date(now.getTime() + 30 * 60_000).toISOString(),
      job.id
    );
  } else if (action === 'printed') {
    db.prepare("UPDATE jobs SET status = 'printed', printed_at = COALESCE(printed_at, ?), updated_at = ? WHERE id = ?").run(
      nowIso,
      nowIso,
      job.id
    );
  } else if (action === 'done') {
    const paidAt = job.paid_at || nowIso;
    const paidAmount = job.paid_at ? job.paid_amount : job.price_estimate;
    db.prepare(
      "UPDATE jobs SET status = 'done', problem = 0, printed_at = COALESCE(printed_at, ?), updated_at = ?, cleanup_at = ?, paid_amount = ?, paid_at = ? WHERE id = ?"
    ).run(nowIso, nowIso, new Date(now.getTime() + 10 * 60_000).toISOString(), paidAmount, paidAt, job.id);
    recordCollection(db, job, paidAmount, paidAt);
  } else if (action === 'unpaid') {
    removeCollection(db, job.id);
    db.prepare('UPDATE jobs SET paid_amount = 0, paid_at = NULL, updated_at = ? WHERE id = ?').run(nowIso, job.id);
  } else if (action === 'paid') {
    const raw = Number(body?.amount);
    const amount = Number.isFinite(raw) && raw >= 0 ? raw : job.price_estimate;
    db.prepare('UPDATE jobs SET paid_amount = ?, paid_at = ?, updated_at = ? WHERE id = ?').run(amount, nowIso, nowIso, job.id);
    recordCollection(db, job, amount, nowIso);
  } else if (action === 'problem') {
    const note = String(body?.note || '').slice(0, 200);
    db.prepare('UPDATE jobs SET problem = 1, problem_note = ?, cleanup_at = NULL, updated_at = ? WHERE id = ?').run(
      note || 'Marked as problem by shop',
      nowIso,
      job.id
    );
  } else if (action === 'unproblem') {
    db.prepare('UPDATE jobs SET problem = 0, problem_note = NULL, cleanup_at = ?, updated_at = ? WHERE id = ?').run(
      new Date(now.getTime() + cleanupMinutes * 60_000).toISOString(),
      nowIso,
      job.id
    );
  } else if (action === 'delete') {
    try {
      if (job.file_path && fs.existsSync(job.file_path)) fs.unlinkSync(job.file_path);
    } catch {
      // ignore
    }
    db.prepare('DELETE FROM jobs WHERE id = ?').run(job.id);
    cleanupExpiredJobs();
    return NextResponse.json({ ok: true, deleted: true });
  } else if (action === 'reprint') {
    if (!fs.existsSync(job.file_path)) return NextResponse.json({ error: 'The file was already cleaned up.' }, { status: 410 });
    const ext = path.extname(job.file_path);
    const dir = path.join(UPLOAD_DIR, String(ctx.shop.id));
    fs.mkdirSync(dir, { recursive: true });
    const newPath = path.join(dir, `${crypto.randomUUID()}${ext}`);
    fs.copyFileSync(job.file_path, newPath);
    const printId = makePrintId(db);
    const info = db
      .prepare(
        `INSERT INTO jobs (shop_id, print_id, service_key, service_name, file_name, file_path, mime, size, pages, copies, color, sides, note, status, price_estimate, created_at, updated_at, cleanup_at, parent_job_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'printing', ?, ?, ?, ?, ?)`
      )
      .run(
        ctx.shop.id,
        printId,
        job.service_key,
        job.service_name,
        job.file_name,
        newPath,
        job.mime,
        job.size,
        job.pages,
        job.copies,
        job.color,
        job.sides,
        job.note,
        job.price_estimate,
        nowIso,
        nowIso,
        new Date(now.getTime() + 30 * 60_000).toISOString(),
        job.id
      );
    const created = db.prepare('SELECT * FROM jobs WHERE id = ?').get(Number(info.lastInsertRowid)) as Job;
    return NextResponse.json({ ok: true, job: stripJob(created), printId });
  } else {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }

  cleanupExpiredJobs();
  const updated = db.prepare('SELECT * FROM jobs WHERE id = ?').get(job.id) as Job | undefined;
  return NextResponse.json({ ok: true, job: updated ? stripJob(updated) : null });
}
