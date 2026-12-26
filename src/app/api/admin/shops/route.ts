import { NextResponse } from 'next/server';
import { createShop, getDb } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';

export async function POST(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const name = String(body?.shopName || '').trim();
  const owner = String(body?.ownerName || '').trim();
  const phone = String(body?.phone || '').replace(/\D/g, '');
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || 'shop1234');
  const plan = body?.plan === 'active' ? 'active' : 'trial';
  if (!name || !owner || !phone || !email) return NextResponse.json({ error: 'Shop name, owner, phone and email are required.' }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  const db = getDb();
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    return NextResponse.json({ error: 'A user with this email already exists.' }, { status: 409 });
  }
  const shop = createShop(db, { name, owner_name: owner, phone, email, password });
  if (plan === 'active') {
    const now = new Date();
    db.prepare("UPDATE shops SET plan_status = 'active', plan_start = ?, plan_end = ? WHERE id = ?").run(
      now.toISOString(),
      new Date(now.getTime() + 30 * 86400_000).toISOString(),
      shop.id
    );
    db.prepare("UPDATE subscriptions SET status = 'paid', plan = 'Monthly', amount = 199, period_start = ?, period_end = ?, paid_at = ? WHERE shop_id = ?").run(
      now.toISOString(),
      new Date(now.getTime() + 30 * 86400_000).toISOString(),
      now.toISOString(),
      shop.id
    );
  }
  return NextResponse.json({ ok: true, shopId: shop.id });
}
