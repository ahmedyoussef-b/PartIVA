// LOT 4 / E.3-q — rejette une proposition (jamais compilée).
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getProposalState, saveProposalState } from '@/lib/net/proposal-store';

export const runtime = 'nodejs';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { projectId?: string };
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });

  const state = await getProposalState(projectId);
  if (!state) return NextResponse.json({ ok: false, error: 'Aucune proposition générée' }, { status: 404 });
  const proposal = state.proposals.find((p) => p.id === id);
  if (!proposal) return NextResponse.json({ ok: false, error: 'Proposition introuvable' }, { status: 404 });
  if (state.approvedId === id) {
    return NextResponse.json({ ok: false, error: 'Proposition déjà approuvée' }, { status: 409 });
  }
  state.rejectedIds = [...new Set([...state.rejectedIds, id])];
  await saveProposalState(projectId, state);
  return NextResponse.json({ ok: true, rejectedId: id, approvedId: state.approvedId });
}
