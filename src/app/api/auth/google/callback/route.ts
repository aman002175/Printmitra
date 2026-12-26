import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createShop, getDb, randomToken, type User } from '@/lib/db';
import { createSession, SESSION_COOKIE } from '@/lib/auth';

type GoogleClaims = { email?: string; email_verified?: boolean; name?: string };

function decodeJwtPayload(token: string): GoogleClaims | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    return JSON.parse(json) as GoogleClaims;
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const fail = () => NextResponse.redirect(new URL('/login?mode=signup&google=error', url.origin));
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL('/login?mode=signup&google=unconfigured', url.origin));
  }

  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const store = await cookies();
  const savedState = store.get('pm_google_state')?.value;
  if (!code || !state || !savedState || state !== savedState) return fail();

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI || `${process.env.NEXT_PUBLIC_APP_URL || url.origin}/api/auth/google/callback`;

  let claims: GoogleClaims | null = null;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
      cache: 'no-store',
    });
    if (!tokenRes.ok) return fail();
    const tokenData = (await tokenRes.json()) as { id_token?: string };
    if (!tokenData.id_token) return fail();
    claims = decodeJwtPayload(tokenData.id_token);
  } catch {
    return fail();
  }

  const email = claims?.email?.trim().toLowerCase();
  if (!email || claims?.email_verified === false) return fail();
  const name = (claims?.name || email.split('@')[0]).trim().slice(0, 80);
  const db = getDb();

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as User | undefined;
  let isNewShop = false;
  if (!user) {
    isNewShop = true;
    const shop = createShop(db, {
      name: `${name}'s Print Shop`.slice(0, 80),
      owner_name: name,
      phone: '',
      email,
      password: randomToken(24),
    });
    user = db.prepare('SELECT * FROM users WHERE shop_id = ? AND role = ?').get(shop.id, 'owner') as User | undefined;
  }
  if (!user || user.role === 'admin' || !user.shop_id) return fail();

  const { token, expiresAt } = createSession(user.id);
  const res = NextResponse.redirect(new URL(isNewShop ? '/shop?setup=1' : '/shop', url.origin));
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
    secure: process.env.NODE_ENV === 'production',
  });
  res.cookies.set('pm_google_state', '', { path: '/', maxAge: 0 });
  return res;
}
