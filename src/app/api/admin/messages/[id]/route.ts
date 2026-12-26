import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { getAdminUser } from '@/lib/auth';

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminUser();
  if (!admin) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const read = body?.read === false ? 0 : 1;
  getDb().prepare('UPDATE messages SET read = ? WHERE id = ?').run(read, Number(id));
  return NextResponse.json({ ok: true });
}
