import { NextResponse } from 'next/server';
import { getDb, makeSlug, type Service } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export async function POST(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const name = String(body?.name || '').trim().slice(0, 60);
  const unit = ['page', 'sheet', 'job'].includes(body?.unit) ? body.unit : 'page';
  const priceBw = Math.max(0, Number(body?.price_bw) || 0);
  const priceColor = Math.max(0, Number(body?.price_color) || 0);
  if (!name) return NextResponse.json({ error: 'Service name is required.' }, { status: 400 });

  const db = getDb();
  let key = makeSlug(name).slice(0, 24) || 'custom';
  if (db.prepare('SELECT 1 FROM services WHERE shop_id = ? AND key = ?').get(ctx.shop.id, key)) {
    key = `${key}-${Date.now().toString(36).slice(-4)}`;
  }
  const maxSort = (db.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM services WHERE shop_id = ?').get(ctx.shop.id) as { m: number }).m;
  const info = db
    .prepare(
      `INSERT INTO services (shop_id, key, name, kind, unit, price_bw, price_color, active, sort) VALUES (?, ?, ?, 'custom', ?, ?, ?, 1, ?)`
    )
    .run(ctx.shop.id, key, name, unit, priceBw, priceColor, maxSort + 1);
  const service = db.prepare('SELECT * FROM services WHERE id = ?').get(Number(info.lastInsertRowid)) as Service;
  return NextResponse.json({ ok: true, service });
}

export async function PATCH(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const db = getDb();
  const service = db.prepare('SELECT * FROM services WHERE id = ? AND shop_id = ?').get(Number(body?.id), ctx.shop.id) as Service | undefined;
  if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 });

  const name = body?.name !== undefined ? String(body.name).trim().slice(0, 60) || service.name : service.name;
  const unit = ['page', 'sheet', 'job'].includes(body?.unit) ? body.unit : service.unit;
  const priceBw = body?.price_bw !== undefined ? Math.max(0, Number(body.price_bw) || 0) : service.price_bw;
  const priceColor = body?.price_color !== undefined ? Math.max(0, Number(body.price_color) || 0) : service.price_color;
  const active = body?.active !== undefined ? (body.active ? 1 : 0) : service.active;
  db.prepare('UPDATE services SET name = ?, unit = ?, price_bw = ?, price_color = ?, active = ? WHERE id = ?').run(
    name,
    unit,
    priceBw,
    priceColor,
    active,
    service.id
  );
  const updated = db.prepare('SELECT * FROM services WHERE id = ?').get(service.id) as Service;
  return NextResponse.json({ ok: true, service: updated });
}

export async function DELETE(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = Number(new URL(req.url).searchParams.get('id'));
  const db = getDb();
  const service = db.prepare('SELECT * FROM services WHERE id = ? AND shop_id = ?').get(id, ctx.shop.id) as Service | undefined;
  if (!service) return NextResponse.json({ error: 'Service not found.' }, { status: 404 });
  if (service.kind !== 'custom') {
    return NextResponse.json({ error: 'Default services can be turned off, not deleted.' }, { status: 400 });
  }
  db.prepare('DELETE FROM services WHERE id = ?').run(service.id);
  return NextResponse.json({ ok: true });
}
