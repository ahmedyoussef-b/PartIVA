import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getDesign, updateDesign } from '@/lib/pcb/design/design-store';

export const runtime = 'nodejs';

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await ctx.params;
  const design = await getDesign(id);
  if (!design) return NextResponse.json({ error: 'DESIGN1 introuvable' }, { status: 404 });
  return NextResponse.json({ ok: true, design });
}

export async function PATCH(req: Request, ctx: Ctx) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const existing = await getDesign(id);
  if (!existing) return NextResponse.json({ error: 'DESIGN1 introuvable' }, { status: 404 });

  // Allow safe partial updates (notes/rules/placement/components/nets/status)
  const patch: Record<string, unknown> = {};
  if (body.netlist && typeof body.netlist === 'object') patch.netlist = body.netlist;
  if (body.placement && typeof body.placement === 'object') patch.placement = body.placement;
  if (body.drcErc && typeof body.drcErc === 'object') patch.drcErc = body.drcErc;
  if (body.simulations && Array.isArray(body.simulations)) patch.simulations = body.simulations;
  if (body.status === 'draft' || body.status === 'validated' || body.status === 'rejected') patch.status = body.status;

  const updated = await updateDesign(id, patch);
  return NextResponse.json({ ok: true, design: updated });
}
