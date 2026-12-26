import { NextResponse } from 'next/server';
import { getDb, type Payment, type Shop } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const db = getDb();
  const payment = db.prepare('SELECT * FROM payments WHERE id = ?').get(Number(id)) as Payment | undefined;
  if (!payment) return NextResponse.json({ error: 'Payment not found.' }, { status: 404 });
  if (payment.status !== 'pending') return NextResponse.json({ error: 'This payment was already reviewed.' }, { status: 409 });

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '');
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(payment.shop_id) as Shop | undefined;
  if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
  const now = new Date();
  const nowIso = now.toISOString();

  if (action === 'accept') {
    const periodEnd = new Date(now.getTime() + 30 * 86400_000).toISOString();
    const tx = db.transaction(() => {
      db.prepare("UPDATE payments SET status = 'verified', verified_at = ? WHERE id = ?").run(nowIso, payment.id);
      if (payment.sub_id) {
        db.prepare("UPDATE subscriptions SET status = 'paid', plan = 'Monthly', amount = ?, period_start = ?, period_end = ?, paid_at = ? WHERE id = ?").run(
          payment.amount,
          nowIso,
          periodEnd,
          nowIso,
          payment.sub_id
        );
      } else {
        db.prepare(
          "INSERT INTO subscriptions (shop_id, plan, amount, status, period_start, period_end, paid_at, created_at) VALUES (?, 'Monthly', ?, 'paid', ?, ?, ?, ?)"
        ).run(shop.id, payment.amount, nowIso, periodEnd, nowIso, nowIso);
      }
      db.prepare("UPDATE shops SET plan_status = 'active', plan_start = ?, plan_end = ?, grace_until = NULL WHERE id = ?").run(nowIso, periodEnd, shop.id);
    });
    tx();
    return NextResponse.json({ ok: true, periodEnd });
  }

  if (action === 'decline') {
    const tx = db.transaction(() => {
      db.prepare("UPDATE payments SET status = 'declined', verified_at = ? WHERE id = ?").run(nowIso, payment.id);
      if (payment.sub_id) {
        db.prepare("UPDATE subscriptions SET status = 'overdue' WHERE id = ?").run(payment.sub_id);
      }
      db.prepare('UPDATE shops SET grace_until = NULL WHERE id = ?').run(shop.id);
    });
    tx();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
}
