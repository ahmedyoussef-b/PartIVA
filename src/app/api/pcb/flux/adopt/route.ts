import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { adoptFluxFromRun, getAdoptedFlux } from '@/lib/pcb/adopted-flux';

export const runtime = 'nodejs';
export const maxDuration = 60;

/** Lit le flux adopté courant (utilisé par le placement depuis la page workflow). */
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
  const adopted = await getAdoptedFlux(projectId);
  if (!adopted) {
    return NextResponse.json({ ok: false, error: 'Aucun flux adopté' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, adopted });
}

/** Adopte un run MGF comme flux de reference (placement initial explicite). */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { projectId?: string; runId?: string };
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  const runId = typeof body.runId === 'string' ? body.runId.trim() : '';
  if (!projectId || !runId || !/^[a-zA-Z0-9_-]+$/.test(runId)) {
    return NextResponse.json(
      { ok: false, error: 'projectId et runId requis (runId alphanumerique)' },
      { status: 400 },
    );
  }

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ ok: false, error: 'Projet introuvable' }, { status: 404 });
  }

  try {
    const adopted = await adoptFluxFromRun(projectId, runId);
    console.info('[MGF][ADOPT]', {
      projectId,
      runId,
      components: adopted.components.length,
      anchors: adopted.anchors.length,
    });
    return NextResponse.json({ ok: true, adopted });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Adoption impossible';
    return NextResponse.json(
      { ok: false, error: message },
      { status: /introuvable/i.test(message) ? 404 : 400 },
    );
  }
}
