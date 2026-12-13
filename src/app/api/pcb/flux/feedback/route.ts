import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { appendFeedback } from '@/lib/pcb/adopted-flux';

export const runtime = 'nodejs';

interface FeedbackBody {
  projectId?: string;
  rejectedRunId?: string;
  appliedRunId?: string;
  rejectedComponents?: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  appliedComponents?: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  reason?: string;
}

/** Enregistre une paire de feedback (proposition rejetee -> appliquee). */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as FeedbackBody | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const rejectedRunId = typeof body?.rejectedRunId === 'string' ? body.rejectedRunId.trim() : '';
  const appliedRunId = typeof body?.appliedRunId === 'string' ? body.appliedRunId.trim() : '';
  if (!projectId || !rejectedRunId || !appliedRunId) {
    return NextResponse.json(
      { ok: false, error: 'projectId, rejectedRunId, appliedRunId requis' },
      { status: 400 },
    );
  }

  try {
    const feedback = await appendFeedback(projectId, {
      rejectedRunId,
      appliedRunId,
      rejectedComponents: Array.isArray(body?.rejectedComponents) ? body.rejectedComponents : [],
      appliedComponents: Array.isArray(body?.appliedComponents) ? body.appliedComponents : [],
      reason: typeof body?.reason === 'string' ? body.reason : undefined,
    });
    console.info('[MGF][FEEDBACK]', { projectId, rejectedRunId, appliedRunId });
    return NextResponse.json({ ok: true, feedback });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Feedback impossible' },
      { status: 400 },
    );
  }
}
