import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDb, UPLOAD_DIR, getSetting, type Shop, type Service, type Job } from '@/lib/db';
import { cleanupExpiredJobs, estimatePrice, isBlocked } from '@/lib/billing';

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const MAX_FILES = 6;
const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makePrintId(db: ReturnType<typeof getDb>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let id = '';
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
    const exists = db.prepare('SELECT 1 FROM jobs WHERE print_id = ?').get(id);
    if (!exists) return id;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function countPdfPages(buf: Buffer): number {
  try {
    const text = buf.toString('latin1');
    const matches = text.match(/\/Type\s*\/Page\b(?!s)/g);
    if (matches && matches.length > 0) return matches.length;
  } catch {
    // ignore
  }
  return 1;
}

function safeExt(name: string): string {
  const ext = path.extname(name).toLowerCase().replace(/[^a-z0-9.]/g, '');
  if (ext.length > 1 && ext.length <= 8) return ext;
  return '';
}

export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  cleanupExpiredJobs();
  const { slug } = await params;
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE slug = ?').get(slug) as Shop | undefined;
  if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
  if (isBlocked(shop)) {
    return NextResponse.json({ error: 'This shop is not accepting new print jobs right now.' }, { status: 403 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 400 });
  }

  const serviceKey = String(form.get('service_key') || '');
  const service = db
    .prepare('SELECT * FROM services WHERE shop_id = ? AND key = ? AND active = 1')
    .get(shop.id, serviceKey) as Service | undefined;
  if (!service) return NextResponse.json({ error: 'Please choose a valid job type.' }, { status: 400 });

  const files = form.getAll('files').filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length === 0) return NextResponse.json({ error: 'Please choose at least one file.' }, { status: 400 });
  if (files.length > MAX_FILES) return NextResponse.json({ error: `You can send up to ${MAX_FILES} files at a time.` }, { status: 400 });

  const copies = Math.min(50, Math.max(1, parseInt(String(form.get('copies') || '1'), 10) || 1));
  const color = form.get('color') === 'color' ? 'color' : 'bw';
  const sides = form.get('sides') === 'both' ? 'both' : 'one';
  const note = String(form.get('note') || '').slice(0, 300);
  const cleanupPref = parseInt(String(form.get('cleanup_minutes') || ''), 10);
  const shopCleanup = Number(getSetting(shop.id, 'cleanup_minutes', '30')) || 30;
  const cleanupMinutes = [15, 30, 60, 120].includes(cleanupPref) ? cleanupPref : shopCleanup;
  const pagesOverride = parseInt(String(form.get('pages') || ''), 10);

  const dir = path.join(UPLOAD_DIR, String(shop.id));
  fs.mkdirSync(dir, { recursive: true });

  const now = new Date();
  const nowIso = now.toISOString();
  const cleanupAt = new Date(now.getTime() + cleanupMinutes * 60_000).toISOString();
  const printId = makePrintId(db);

  const created: Array<Record<string, unknown>> = [];
  const writtenFiles: string[] = [];

  try {
    for (const file of files) {
      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json({ error: `${file.name} is larger than 25 MB.` }, { status: 413 });
      }
      const buf = Buffer.from(await file.arrayBuffer());
      const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
      const mime = isPdf ? 'application/pdf' : file.type || 'application/octet-stream';
      let pages = 1;
      if (isPdf) pages = countPdfPages(buf);
      else if (pagesOverride && pagesOverride > 0 && pagesOverride <= 200) pages = pagesOverride;
      pages = Math.max(1, pages);

      const storedName = `${crypto.randomUUID()}${safeExt(file.name)}`;
      const filePath = path.join(dir, storedName);
      fs.writeFileSync(filePath, buf);
      writtenFiles.push(filePath);

      const estimate = estimatePrice(service, { pages, copies, color });
      const info = db
        .prepare(
          `INSERT INTO jobs (shop_id, print_id, service_key, service_name, file_name, file_path, mime, size, pages, copies, color, sides, note, status, price_estimate, created_at, updated_at, cleanup_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`
        )
        .run(shop.id, printId, service.key, service.name, file.name.slice(0, 160), filePath, mime, buf.length, pages, copies, color, sides, note || null, estimate, nowIso, nowIso, cleanupAt);
      created.push({ id: Number(info.lastInsertRowid), fileName: file.name, pages, copies, color, sides, estimate });
    }
  } catch (err) {
    for (const p of writtenFiles) {
      try {
        fs.unlinkSync(p);
      } catch {
        // ignore
      }
    }
    console.error('upload error', err);
    return NextResponse.json({ error: 'Could not save files. Please try again.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true, printId, cleanupAt, cleanupMinutes, jobs: created });
}
