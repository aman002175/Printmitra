import { NextResponse } from 'next/server';
import { getDb, getGlobalSettings, type Payment, type Shop } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export async function POST(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const txnRef = String(body?.upi_txn_id || '').trim().slice(0, 80);
  const note = String(body?.note || '').trim().slice(0, 200);
  if (!txnRef) return NextResponse.json({ error: 'Enter the UPI transaction reference (UTR) from your payment app.' }, { status: 400 });

  const db = getDb();
  const globals = getGlobalSettings();
  const pending = db.prepare("SELECT id FROM payments WHERE shop_id = ? AND status = 'pending'").get(ctx.shop.id);
  if (pending) {
    return NextResponse.json({ error: 'You already have a payment waiting for verification.' }, { status: 409 });
  }

  const now = new Date();
  const amount = Number(globals.subscription_price);
  // immediate +4 days validity while the owner verifies the UPI payment
  const graceUntil = new Date(Math.max(now.getTime(), new Date(ctx.shop.plan_end).getTime()) + 4 * 86400_000);
  const subInfo = db
    .prepare(
      `INSERT INTO subscriptions (shop_id, plan, amount, status, period_start, period_end, created_at)
       VALUES (?, 'Monthly', ?, 'pending', ?, ?, ?)`
    )
    .run(ctx.shop.id, amount, now.toISOString(), graceUntil.toISOString(), now.toISOString());
  const payInfo = db
    .prepare(
      `INSERT INTO payments (shop_id, sub_id, amount, method, upi_txn_id, note, status, created_at)
       VALUES (?, ?, ?, 'upi', ?, ?, 'pending', ?)`
    )
    .run(ctx.shop.id, Number(subInfo.lastInsertRowid), amount, txnRef, note || null, now.toISOString());
  db.prepare('UPDATE shops SET grace_until = ? WHERE id = ?').run(graceUntil.toISOString(), ctx.shop.id);

  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(payInfo.lastInsertRowid)) as Payment;
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(ctx.shop.id) as Shop;
  return NextResponse.json({ ok: true, payment, shop, graceUntil: graceUntil.toISOString() });
}
