import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { requireAdmin } from '@/lib/auth-admin';
import { getDesign, storeDesign } from '@/lib/pcb/design/design-store';
import { getGerber, storeGerber } from '@/lib/pcb/fab/fab-store';
import type { Design1 } from '@/lib/pcb/design/types';
import type { Gerber1 } from '@/lib/pcb/fab/types';

export const runtime = 'nodejs';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await requireAdmin();
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unauthorized';
    return NextResponse.json({ error: msg }, { status: msg === 'Forbidden' ? 403 : 401 });
  }

  try {
    const project = await prisma.pcbProject.findUnique({
      where: { id },
      include: {
        requirements: { orderBy: { createdAt: 'asc' } },
        components: { orderBy: { createdAt: 'asc' } },
        nets: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!project) return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });

    let cdc: unknown = null;
    try {
      cdc = await (prisma as unknown as { cDCDocument: { findUnique: (args: { where: { projectId: string } }) => Promise<unknown> } }).cDCDocument.findUnique({ where: { projectId: id } });
    } catch {
      cdc = null;
    }

    const design = await getDesign(id);
    const gerber = await getGerber(id);

    return NextResponse.json({
      ok: true,
      project: {
        id: project.id,
        name: project.name,
        description: project.description,
        initialDescription: project.initialDescription,
        status: project.status,
        kicadFilePath: project.kicadFilePath,
      },
      spec1: {
        requirements: project.requirements,
        nets: project.nets,
        components: project.components,
      },
      cdc2: cdc,
      design1: design,
      gerber1: gerber,
      sync: { mode: 'web-cdc-only', desktopRequiredFor: ['design', 'routing', 'gerber_export'] },
    });
  } catch (e) {
    console.error('[PCB:SYNC] GET error', e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  try {
    await requireAdmin();
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Unauthorized';
    return NextResponse.json({ error: msg }, { status: msg === 'Forbidden' ? 403 : 401 });
  }

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return NextResponse.json({ error: 'Body JSON invalide' }, { status: 400 }); }

  try {
    const project = await prisma.pcbProject.findUnique({ where: { id }, select: { id: true } });
    if (!project) return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });

    let savedDesign: Design1 | null = null;
    let savedGerber: Gerber1 | null = null;

    if (body?.design1 && typeof body.design1 === 'object') {
      const d = body.design1 as Design1;
      if (d.projectId && d.projectId !== id) return NextResponse.json({ error: 'design1.projectId invalide' }, { status: 400 });
      savedDesign = await storeDesign({ ...d, id, projectId: id, version: 1 });
    }
    if (body?.gerber1 && typeof body.gerber1 === 'object') {
      const g = body.gerber1 as Gerber1;
      if (g.projectId && g.projectId !== id) return NextResponse.json({ error: 'gerber1.projectId invalide' }, { status: 400 });
      savedGerber = await storeGerber({ ...g, id, projectId: id, version: 1 });
    }

    return NextResponse.json({ ok: true, saved: { design1: !!savedDesign, gerber1: !!savedGerber } });
  } catch (e) {
    console.error('[PCB:SYNC] POST error', e);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}
