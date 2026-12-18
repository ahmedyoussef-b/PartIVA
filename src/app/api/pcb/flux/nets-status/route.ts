import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { updateNetStatus, type NetStatus } from '@/lib/pcb/adopted-flux';

export const runtime = 'nodejs';

interface NetsStatusBody {
  projectId?: string;
  netsRunId?: string;
  netName?: string;
  status?: NetStatus;
}

/** Phase B - persiste le statut de validation d'un net (pending/validated/rejected). */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => null)) as NetsStatusBody | null;
  const projectId = typeof body?.projectId === 'string' ? body.projectId.trim() : '';
  const netsRunId = typeof body?.netsRunId === 'string' ? body.netsRunId.trim() : '';
  const netName = typeof body?.netName === 'string' ? body.netName.trim() : '';
  const status = body?.status;
  if (
    !projectId ||
    !netsRunId ||
    !netName ||
    (status !== 'pending' && status !== 'validated' && status !== 'rejected')
  ) {
    return NextResponse.json(
      { ok: false, error: 'projectId, netsRunId, netName et status (pending|validated|rejected) requis' },
      { status: 400 },
    );
  }
  if (!/^[a-zA-Z0-9_-]+$/.test(netsRunId)) {
    return NextResponse.json({ ok: false, error: 'netsRunId invalide' }, { status: 400 });
  }

  const net = await updateNetStatus(projectId, netsRunId, netName, status);
  if (!net) {
    return NextResponse.json(
      { ok: false, error: 'Generation de nets ou net introuvable' },
      { status: 404 },
    );
  }
  return NextResponse.json({ ok: true, net });
}
