import { NextResponse } from 'next/server';
import { createShop, getDb } from '@/lib/db';
import { createSession, SESSION_COOKIE } from '@/lib/auth';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const name = String(body?.shopName || '').trim();
  const owner = String(body?.ownerName || '').trim();
  const phone = String(body?.phone || '').replace(/\D/g, '');
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');

  if (!name || !owner || !phone || !email || !password) {
    return NextResponse.json({ error: 'Please fill in all fields.' }, { status: 400 });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Enter a valid email.' }, { status: 400 });
  if (!/^[6-9]\d{9}$/.test(phone)) return NextResponse.json({ error: 'Enter a valid 10-digit mobile number.' }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  const db = getDb();
  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
    return NextResponse.json({ error: 'This email is already registered. Please log in.' }, { status: 409 });
  }

  const shop = createShop(db, { name, owner_name: owner, phone, email, password });
  const user = db.prepare('SELECT id FROM users WHERE shop_id = ? AND role = ?').get(shop.id, 'owner') as { id: number };
  const { token, expiresAt } = createSession(user.id);
  const res = NextResponse.json({ ok: true, redirect: '/shop', shop: { slug: shop.slug } });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
