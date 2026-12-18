import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { validateDesign } from '@/lib/pcb/design/design-validation';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: Ctx) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  try {
    const { id } = await ctx.params;
    const result = await validateDesign(id);
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Erreur validation design' }, { status: 500 });
  }
}
