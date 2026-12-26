import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export async function POST(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const text = String(body?.body || '').trim().slice(0, 1000);
  if (!text) return NextResponse.json({ error: 'Write a message first.' }, { status: 400 });
  const info = getDb().prepare('INSERT INTO messages (shop_id, body, created_at) VALUES (?, ?, ?)').run(ctx.shop.id, text, new Date().toISOString());
  return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) });
}
