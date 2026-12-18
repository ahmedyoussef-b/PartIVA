import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getGerber } from '@/lib/pcb/fab/fab-store';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try { await requireAdmin(); } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await ctx.params;
  const gerber = await getGerber(id);
  if (!gerber) return NextResponse.json({ error: 'GERBER1 introuvable' }, { status: 404 });
  return NextResponse.json({ ok: true, gerber });
}
