import { NextResponse } from 'next/server';
import { getDb, randomToken, type Shop } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export async function POST() {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const token = randomToken(4);
  getDb().prepare('UPDATE shops SET qr_token = ? WHERE id = ?').run(token, ctx.shop.id);
  const shop = getDb().prepare('SELECT * FROM shops WHERE id = ?').get(ctx.shop.id) as Shop;
  return NextResponse.json({ ok: true, shop });
}
