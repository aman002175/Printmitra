import { NextResponse } from 'next/server';
import fs from 'node:fs';
import { getDb, type Job, type Shop } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const shopId = Number(id);
  const db = getDb();
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(shopId) as Shop | undefined;
  if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '');
  const now = new Date();

  if (action === 'block') {
    db.prepare("UPDATE shops SET plan_status = 'blocked' WHERE id = ?").run(shop.id);
  } else if (action === 'unblock') {
    const end = new Date(shop.plan_end).getTime();
    if (end < now.getTime()) {
      db.prepare("UPDATE shops SET plan_status = 'active', plan_start = ?, plan_end = ?, grace_until = NULL WHERE id = ?").run(
        now.toISOString(),
        new Date(now.getTime() + 30 * 86400_000).toISOString(),
        shop.id
      );
    } else {
      db.prepare("UPDATE shops SET plan_status = 'active', grace_until = NULL WHERE id = ?").run(shop.id);
    }
  } else if (action === 'delete') {
    const jobs = db.prepare('SELECT file_path FROM jobs WHERE shop_id = ?').all(shop.id) as Array<Pick<Job, 'file_path'>>;
    for (const j of jobs) {
      try {
        if (j.file_path && fs.existsSync(j.file_path)) fs.unlinkSync(j.file_path);
      } catch {
        // ignore
      }
    }
    db.prepare('DELETE FROM jobs WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM services WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM payments WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM subscriptions WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM settings WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM messages WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE shop_id = ?)').run(shop.id);
    db.prepare('DELETE FROM users WHERE shop_id = ?').run(shop.id);
    db.prepare('DELETE FROM shops WHERE id = ?').run(shop.id);
    return NextResponse.json({ ok: true, deleted: true });
  } else if (action === 'update') {
    const name = body?.name !== undefined ? String(body.name).trim().slice(0, 80) || shop.name : shop.name;
    const owner = body?.owner_name !== undefined ? String(body.owner_name).trim().slice(0, 80) || shop.owner_name : shop.owner_name;
    const phone = body?.phone !== undefined ? String(body.phone).replace(/\D/g, '').slice(0, 15) : shop.phone;
    const email = body?.email !== undefined ? String(body.email).trim().toLowerCase() : shop.email;
    let planStart = shop.plan_start;
    let planEnd = shop.plan_end;
    if (typeof body.plan_start === 'string' && !Number.isNaN(new Date(body.plan_start).getTime())) planStart = new Date(body.plan_start).toISOString();
    if (typeof body.plan_end === 'string' && !Number.isNaN(new Date(body.plan_end).getTime())) planEnd = new Date(body.plan_end).toISOString();
    const planStatus = ['trial', 'active', 'blocked'].includes(body?.plan_status) ? body.plan_status : shop.plan_status;
    const graceUntil = body?.clear_grace ? null : shop.grace_until;
    db.prepare(
      'UPDATE shops SET name = ?, owner_name = ?, phone = ?, email = ?, plan_start = ?, plan_end = ?, plan_status = ?, grace_until = ? WHERE id = ?'
    ).run(name, owner, phone, email, planStart, planEnd, planStatus, graceUntil, shop.id);
    if (email !== shop.email) {
      try {
        db.prepare('UPDATE users SET email = ? WHERE shop_id = ? AND role = ?').run(email, shop.id, 'owner');
      } catch {
        return NextResponse.json({ error: 'That email is already used by another account.' }, { status: 409 });
      }
    }
  } else if (action === 'extend') {
    const base = Math.max(now.getTime(), new Date(shop.plan_end).getTime());
    const newEnd = new Date(base + 30 * 86400_000);
    const price = Number((db.prepare("SELECT value FROM settings WHERE shop_id = 0 AND key = 'subscription_price'").get() as { value: string } | undefined)?.value || 199);
    db.prepare("UPDATE shops SET plan_status = 'active', plan_start = ?, plan_end = ?, grace_until = NULL WHERE id = ?").run(
      now.toISOString(),
      newEnd.toISOString(),
      shop.id
    );
    db.prepare(
      "INSERT INTO subscriptions (shop_id, plan, amount, status, period_start, period_end, paid_at, created_at) VALUES (?, 'Monthly', ?, 'paid', ?, ?, ?, ?)"
    ).run(shop.id, price, now.toISOString(), newEnd.toISOString(), now.toISOString(), now.toISOString());
  } else {
    return NextResponse.json({ error: 'Unknown action.' }, { status: 400 });
  }

  const updated = db.prepare('SELECT * FROM shops WHERE id = ?').get(shop.id) as Shop;
  return NextResponse.json({ ok: true, shop: updated });
}
