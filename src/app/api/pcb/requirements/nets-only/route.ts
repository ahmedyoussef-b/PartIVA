import { NextResponse } from 'next/server';
import { hasLlmProvider } from '@/lib/ai/groq-client';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { generateNetsForComponents, NetsGenerationError } from '@/lib/pcb/nets-generation';

export const runtime = 'nodejs';
// Generation LLM + validation + assignation KiCad : marge necessaire sur Vercel.
export const maxDuration = 60;

/**
 * P2.3 - appelant mince du helper `generateNetsForComponents`
 * (source PcbComponent, persistance PcbNet + assignation board conservees).
 */
export async function POST(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
  if (!projectId) {
    return NextResponse.json({ error: 'projectId requis' }, { status: 400 });
  }

  const project = await prisma.pcbProject.findUnique({
    where: { id: projectId },
    select: { id: true, sourcingCache: true, description: true, kicadFilePath: true },
  });
  if (!project) {
    return NextResponse.json({ error: 'Projet introuvable' }, { status: 404 });
  }

  const components = await prisma.pcbComponent.findMany({
    where: { projectId },
    select: { reference: true, name: true, footprint: true },
    orderBy: { reference: 'asc' },
  });
  if (components.length === 0) {
    return NextResponse.json({ error: 'Aucun composant trouvé pour ce projet' }, { status: 400 });
  }
  if (!hasLlmProvider()) {
    return NextResponse.json({ error: 'Aucun fournisseur LLM configuré' }, { status: 503 });
  }

  try {
    const result = await generateNetsForComponents(components, {
      source: 'pcb-component',
      persistPcbNet: true,
      projectId,
      assignBoard: true,
      projectDescription: project.description ?? '',
      sourcingCache: project.sourcingCache,
      kicadFilePath: project.kicadFilePath,
    });

    if (result.cached) {
      return NextResponse.json({
        ok: true,
        nets: result.nets,
        cached: true,
        warnings: result.warnings,
        powerFixCount: result.powerFixCount,
        netlistReport: result.netlistReport,
        boardAssigned: result.boardAssigned,
      });
    }

    return NextResponse.json({
      ok: true,
      nets: result.nets,
      count: result.nets.length,
      heuristicCount: result.heuristicCount,
      powerFixCount: result.powerFixCount,
      warnings: result.warnings,
      droppedPins: result.droppedPins,
      netlistReport: result.netlistReport,
      cached: false,
      boardAssigned: result.boardAssigned,
      boardPads: result.boardPads ?? 0,
      boardError: result.boardError,
    });
  } catch (error) {
    if (error instanceof NetsGenerationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('[NETS-ONLY] Erreur', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Erreur serveur' },
      { status: 500 },
    );
  }
}
