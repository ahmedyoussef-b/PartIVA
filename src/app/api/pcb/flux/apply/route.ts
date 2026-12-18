import { NextResponse } from 'next/server';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';

export const runtime = 'nodejs';

interface StoredRun {
  selectedId?: string | null;
  candidates?: Array<{
    id: string;
    netlist?: {
      components?: Array<{ ref: string; name: string; value?: string; footprint?: string }>;
    };
  }>;
  placement?: {
    components?: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  };
}

/** Valide le meilleur emplacement MGF : persiste les composantes comme validees. */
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
    return NextResponse.json({ ok: false, error: 'projectId et runId requis' }, { status: 400 });
  }

  const file = path.join(process.cwd(), 'data', 'pcb-flux', projectId, `${runId}.json`);
  if (!existsSync(file)) {
    return NextResponse.json({ ok: false, error: 'Run MGF introuvable' }, { status: 404 });
  }

  let run: StoredRun;
  try {
    run = JSON.parse(readFileSync(file, 'utf8')) as StoredRun;
  } catch {
    return NextResponse.json({ ok: false, error: 'Run MGF illisible' }, { status: 400 });
  }

  const placed = run.placement?.components ?? [];
  if (placed.length === 0) {
    return NextResponse.json({ ok: false, error: 'Aucune proposition d emplacement' }, { status: 400 });
  }

  const selected = (run.candidates ?? []).find((c) => c.id === run.selectedId);
  const metaByRef = new Map(
    (selected?.netlist?.components ?? []).map((c) => [c.ref, c]),
  );

  const applied: string[] = [];
  for (const c of placed) {
    const meta = metaByRef.get(c.ref);
    const existing = await prisma.pcbComponent.findFirst({
      where: { projectId, reference: c.ref },
      select: { id: true },
    });
    if (existing) {
      await prisma.pcbComponent.update({
        where: { id: existing.id },
        data: {
          positionX: c.xMm,
          positionY: c.yMm,
          rotation: c.rotationDeg,
          status: 'validated',
        },
      });
    } else {
      await prisma.pcbComponent.create({
        data: {
          projectId,
          reference: c.ref,
          name: meta?.value || meta?.name || c.ref,
          footprint: meta?.footprint ?? null,
          positionX: c.xMm,
          positionY: c.yMm,
          rotation: c.rotationDeg,
          status: 'validated',
        },
      });
    }
    applied.push(c.ref);
  }

  console.info('[MGF][APPLY]', { projectId, runId, applied: applied.length });
  return NextResponse.json({ ok: true, runId, applied });
}
