import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { getProposals } from '@/lib/pcb/adopted-flux';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Index des propositions de placement persistees (compteur #n/10 du workflow). */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = (searchParams.get('projectId') ?? '').trim();
  if (!projectId) {
    return NextResponse.json({ ok: false, error: 'projectId requis' }, { status: 400 });
  }

  const full = searchParams.get('full') === '1';
  const proposals = await getProposals(projectId);
  return NextResponse.json({
    ok: true,
    count: proposals.length,
    proposals: full
      ? proposals
      : proposals.map((p) => ({
          iteration: p.iteration,
          runId: p.runId,
          score: p.score,
          createdAt: p.createdAt,
        })),
  });
}
