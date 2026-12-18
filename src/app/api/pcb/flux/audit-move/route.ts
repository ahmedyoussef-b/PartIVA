import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { appendMoveAudit } from '@/lib/pcb/adopted-flux';

export const runtime = 'nodejs';

/**
 * C-bis : append d'une entree d'audit de deplacement (`audit-moves-<runId>.json`).
 * Appelee par le canvas apres application (`mgf-auto`) ou rollback (`user-reject`).
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as {
    projectId?: string;
    runId?: string;
    entry?: Record<string, unknown>;
  } | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const runId = typeof body?.runId === 'string' ? body.runId.trim() : '';
  const entry = body?.entry;
  if (!projectId || !runId || !/^[a-zA-Z0-9_-]+$/.test(runId) || !entry || typeof entry !== 'object') {
    return NextResponse.json(
      { ok: false, error: 'projectId, runId (alphanumerique) et entry requis' },
      { status: 400 },
    );
  }

  await appendMoveAudit(projectId, runId, entry);
  return NextResponse.json({ ok: true });
}
