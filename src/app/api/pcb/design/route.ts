import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { generateDesign } from '@/lib/pcb/design/design-engine';
import { getDesign } from '@/lib/pcb/design/design-store';
import { initPlacementState } from '@/lib/pcb/placement-state';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { projectId?: string };
    const projectId = String(body.projectId || '').trim();
    if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
    const design = await generateDesign(projectId);

    // Persister les composants en DB pour que le wizard state (componentsCount) progresse.
    try {
      const placementByRef = new Map(
        (design.placement?.components ?? []).map((c) => [String(c.ref).trim().toUpperCase(), c]),
      );
      for (const c of design.netlist?.components ?? []) {
        const ref = String(c.ref ?? '').trim();
        const name = String(c.value || c.name || ref).trim();
        if (!ref || !name) continue;
        const p = placementByRef.get(ref.toUpperCase());
        const existing = await prisma.pcbComponent.findFirst({
          where: { projectId, reference: ref },
          select: { id: true },
        });
        const data = {
          reference: ref,
          name,
          footprint: c.footprint ?? null,
          positionX: p?.xMm ?? null,
          positionY: p?.yMm ?? null,
          rotation: p?.rotationDeg ?? 0,
        };
        if (existing) {
          await prisma.pcbComponent.update({ where: { id: existing.id }, data });
        } else {
          await prisma.pcbComponent.create({
            data: { projectId, ...data, status: 'proposed' },
          });
        }
      }
      console.info('[PCB:DESIGN] PcbComponent persistés', {
        projectId,
        count: (design.netlist?.components ?? []).length,
      });
    } catch (e) {
      console.warn('[PCB:DESIGN] Persistance PcbComponent échouée', e);
    }

    // B: initialiser la proposition de placement (8 pending) pour le workflow MGF.
    try {
      await initPlacementState(projectId);
    } catch (e) {
      console.warn('[PCB:DESIGN] initPlacementState échoué', e);
    }

    // A2 — Propager le board DESIGN1 vers le projet, uniquement si le projet
    // n'a pas déjà un board référencé (préserver un upload manuel).
    if (design.kicadPcbPath && design.kicadPcbPath.trim()) {
      try {
        const current = await prisma.pcbProject.findUnique({
          where: { id: projectId },
          select: { kicadFilePath: true },
        });
        if (!current?.kicadFilePath?.trim()) {
          await prisma.pcbProject.update({
            where: { id: projectId },
            data: { kicadFilePath: design.kicadPcbPath },
          });
          console.info('[PCB:DESIGN] kicadFilePath propagé depuis DESIGN1', {
            projectId,
            kicadFilePath: design.kicadPcbPath,
          });
        }
      } catch (e) {
        console.warn('[PCB:DESIGN] Propagation kicadFilePath échouée', e);
      }
    }

    return NextResponse.json({ ok: true, design });
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Erreur génération design';
    if (message.startsWith('DESIGN1_INVALID_NETLIST:')) {
      const reason = message.slice('DESIGN1_INVALID_NETLIST:'.length) || 'invalid';
      return NextResponse.json(
        { error: message, code: 'DESIGN1_INVALID_NETLIST', reason },
        { status: 422 },
      );
    }
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }
  const { searchParams } = new URL(req.url);
  const projectId = String(searchParams.get('projectId') || '').trim();
  if (!projectId) return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  const design = await getDesign(projectId);
  if (!design) return NextResponse.json({ error: 'DESIGN1 introuvable' }, { status: 404 });
  return NextResponse.json({ ok: true, design });
}
