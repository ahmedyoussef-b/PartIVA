import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { adoptFluxFromRun, getAdoptedFlux } from '@/lib/pcb/adopted-flux';
import { resolveKicadFootprint } from '@/lib/pcb/kicad-footprints';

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
  // resolve=1 : empreintes resolues (Lib:Nom) via le resolveur de l'ancien layout.
  if (searchParams.get('resolve') === '1') {
    const root =
      process.env.PARTIVA_KICAD_FOOTPRINTS_ROOT?.trim() ||
      'C:/Program Files/KiCad/10.0/share/kicad/footprints';
    const components = adopted.components.map((c) => {
      const fp = String(c.footprint ?? '').trim();
      const [lib, name] = fp.includes(':') ? fp.split(':', 2) : ['', fp];
      const resolved = resolveKicadFootprint(lib ?? '', name ?? '', c.ref, root);
      return {
        ...c,
        libName: resolved.libName,
        footprintName: resolved.footprintName,
        footprint: `${resolved.libName}:${resolved.footprintName}`,
      };
    });
    return NextResponse.json({ ok: true, adopted: { ...adopted, components } });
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
