import { NextResponse } from 'next/server';
import { getDb, getShopSettings, setSetting, type Shop } from '@/lib/db';
import { getShopUser } from '@/lib/auth';

export async function PUT(req: Request) {
  const ctx = await getShopUser();
  if (!ctx) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const db = getDb();

  if (body.name !== undefined || body.owner_name !== undefined || body.phone !== undefined) {
    const name = String(body.name ?? '').trim().slice(0, 80);
    const ownerName = String(body.owner_name ?? '').trim().slice(0, 80);
    const phone = String(body.phone ?? '').replace(/\D/g, '');
    if (name.length < 2) return NextResponse.json({ error: 'Enter your shop name.' }, { status: 400 });
    if (ownerName.length < 2) return NextResponse.json({ error: 'Enter the owner name.' }, { status: 400 });
    if (!/^\d{10}$/.test(phone)) return NextResponse.json({ error: 'Enter a 10-digit mobile number.' }, { status: 400 });
    db.prepare('UPDATE shops SET name = ?, owner_name = ?, phone = ? WHERE id = ?').run(name, ownerName, phone, ctx.shop.id);
    db.prepare("UPDATE users SET name = ? WHERE shop_id = ? AND role = 'owner'").run(ownerName, ctx.shop.id);
  }

  if (typeof body.default_copies === 'number') {
    setSetting(ctx.shop.id, 'default_copies', String(Math.min(20, Math.max(1, Math.floor(body.default_copies) || 1))));
  }
  if (body.default_color === 'bw' || body.default_color === 'color') setSetting(ctx.shop.id, 'default_color', body.default_color);
  if (body.default_sides === 'one' || body.default_sides === 'both') setSetting(ctx.shop.id, 'default_sides', body.default_sides);
  if (body.cleanup_minutes !== undefined) {
    const v = Math.min(240, Math.max(5, Math.floor(Number(body.cleanup_minutes) || 30)));
    setSetting(ctx.shop.id, 'cleanup_minutes', String(v));
  }
  const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (typeof body.open_time === 'string' && timeRe.test(body.open_time)) setSetting(ctx.shop.id, 'open_time', body.open_time);
  if (typeof body.close_time === 'string' && timeRe.test(body.close_time)) setSetting(ctx.shop.id, 'close_time', body.close_time);
  if (body.show_estimate !== undefined) setSetting(ctx.shop.id, 'show_estimate', body.show_estimate ? '1' : '0');
  if (['ok', 'busy', 'off'].includes(body.printer_status)) {
    db.prepare('UPDATE shops SET printer_status = ?, printer_note = ? WHERE id = ?').run(
      body.printer_status,
      String(body.printer_note || '').slice(0, 120) || null,
      ctx.shop.id
    );
  }
  const shop = db.prepare('SELECT * FROM shops WHERE id = ?').get(ctx.shop.id) as Shop;
  return NextResponse.json({ ok: true, settings: getShopSettings(ctx.shop.id), shop });
}
