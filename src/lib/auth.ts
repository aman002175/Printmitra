import { cookies } from 'next/headers';
import { getDb, randomToken, type Shop, type User } from './db';

export const SESSION_COOKIE = 'pm_session';
const SESSION_DAYS = 30;

export type SessionUser = Pick<User, 'id' | 'shop_id' | 'role' | 'email' | 'name'>;

export function createSession(userId: number): { token: string; expiresAt: Date } {
  const db = getDb();
  const token = randomToken(24);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt.toISOString());
  return { token, expiresAt };
}

export function destroySession(token: string) {
  getDb().prepare('DELETE FROM sessions WHERE token = ?').run(token);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.shop_id, u.role, u.email, u.name, s.expires_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?`
    )
    .get(token) as (SessionUser & { expires_at: string }) | undefined;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    destroySession(token);
    return null;
  }
  return { id: row.id, shop_id: row.shop_id, role: row.role, email: row.email, name: row.name };
}

export async function getShopUser(): Promise<{ user: SessionUser; shop: Shop } | null> {
  const user = await getSessionUser();
  if (!user || !user.shop_id || (user.role !== 'owner' && user.role !== 'staff')) return null;
  const shop = getDb().prepare('SELECT * FROM shops WHERE id = ?').get(user.shop_id) as Shop | undefined;
  if (!shop) return null;
  return { user, shop };
}

export async function getAdminUser(): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user || user.role !== 'admin') return null;
  return user;
}
