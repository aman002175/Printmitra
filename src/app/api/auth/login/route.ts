import { NextResponse } from 'next/server';
import { getDb, verifyPassword, type User } from '@/lib/db';
import { createSession, SESSION_COOKIE } from '@/lib/auth';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const email = String(body?.email || '').trim().toLowerCase();
  const password = String(body?.password || '');
  if (!email || !password) return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });

  const user = getDb().prepare('SELECT * FROM users WHERE email = ?').get(email) as User | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return NextResponse.json({ error: 'Wrong email or password.' }, { status: 401 });
  }
  const { token, expiresAt } = createSession(user.id);
  const res = NextResponse.json({
    ok: true,
    role: user.role,
    redirect: user.role === 'admin' ? '/administrator-access' : '/shop',
  });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
