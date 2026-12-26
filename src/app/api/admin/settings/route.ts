import { NextResponse } from 'next/server';
import { getGlobalSettings, setSetting } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';

export async function PUT(req: Request) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => ({}));

  if (body.subscription_price !== undefined) {
    const v = Number(body.subscription_price);
    if (!Number.isFinite(v) || v < 0 || v > 100000) return NextResponse.json({ error: 'Enter a valid price.' }, { status: 400 });
    setSetting(0, 'subscription_price', String(Math.round(v * 100) / 100));
  }
  if (typeof body.admin_upi_id === 'string' && body.admin_upi_id.trim()) {
    setSetting(0, 'admin_upi_id', body.admin_upi_id.trim().slice(0, 80));
  }
  if (typeof body.admin_upi_name === 'string' && body.admin_upi_name.trim()) {
    setSetting(0, 'admin_upi_name', body.admin_upi_name.trim().slice(0, 80));
  }
  for (const key of ['feature_autocrop', 'feature_reports', 'feature_estimates']) {
    if (body[key] !== undefined) setSetting(0, key, body[key] ? '1' : '0');
  }
  for (const key of ['grace_days', 'block_days', 'trial_days']) {
    if (body[key] !== undefined) {
      const v = Math.floor(Number(body[key]));
      if (Number.isFinite(v) && v >= 0 && v <= 90) setSetting(0, key, String(v));
    }
  }
  return NextResponse.json({ ok: true, globals: getGlobalSettings() });
}
