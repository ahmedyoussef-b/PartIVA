import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { runMfgGenerate, type MfgCurrentState, type MfgRagHit } from '@/lib/pcb/mgf';
import { searchRag } from '@/lib/rag/store';
import { resolveMfgBoard, buildMfgPlacement } from '@/lib/pcb/mgf-board';
import { initPlacementState } from '@/lib/pcb/placement-state';
import { getDesign } from '@/lib/pcb/design/design-store';

export const runtime = 'nodejs';
export const maxDuration = 300;

/** Relit un run MGF persiste (restauration apres rafraichissement de la page). */
export async function GET(req: Request) {
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = (searchParams.get('projectId') ?? '').trim();
  const runId = (searchParams.get('runId') ?? '').trim();
  if (!projectId || !runId || !/^[a-zA-Z0-9_-]+$/.test(runId)) {
    return NextResponse.json({ ok: false, error: 'projectId et runId requis' }, { status: 400 });
  }
  const file = path.join(process.cwd(), 'data', 'pcb-flux', projectId, `${runId}.json`);
  if (!existsSync(file)) {
    return NextResponse.json({ ok: false, error: 'Run MGF introuvable' }, { status: 404 });
  }
  try {
    const result = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    return NextResponse.json({ ok: true, result });
  } catch {
    return NextResponse.json({ ok: false, error: 'Run MGF illisible' }, { status: 400 });
  }
}

export async function POST(req: Request) {
  const started = Date.now();
  try {
    await requireAdmin();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    return NextResponse.json({ message }, { status: message === 'Forbidden' ? 403 : 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { projectId?: string };
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    if (!projectId) {
      return NextResponse.json({ ok: false, error: 'projectId requis', stage: 'input' }, { status: 400 });
    }

    const project = await prisma.pcbProject.findUnique({
      where: { id: projectId },
      select: {
        id: true,
        description: true,
        initialDescription: true,
        components: {
          select: {
            reference: true,
            name: true,
            positionX: true,
            positionY: true,
            rotation: true,
            status: true,
          },
        },
      },
    });
    if (!project) {
      return NextResponse.json({ ok: false, error: 'Projet introuvable', stage: 'input' }, { status: 404 });
    }
    const cdcTechnique = (project.description ?? project.initialDescription ?? '').trim();
    if (!cdcTechnique) {
      return NextResponse.json(
        { ok: false, error: 'CDC technique vide : compilez le CDC avant le MGF', stage: 'input' },
        { status: 400 },
      );
    }

    // Regle stricte : composants figes (DESIGN1 si present, sinon composants BDD).
    const design = await getDesign(projectId).catch(() => null);
    const allowedRefs =
      design && design.netlist.components.length > 0
        ? design.netlist.components.map((c) => c.ref)
        : project.components.map((c) => c.reference);

    // Etat complet courant du plateau : fourni aux IA pour optimiser sans tatonnement.
    const pcbNets = await prisma.pcbNet.findMany({
      where: { projectId },
      select: { name: true, pins: true },
    });
    // Board reel du circuit (70 x 55), pas la copie de travail Tauri (292 x 120).
    const board = await resolveMfgBoard(projectId);
    // Etat de placement persistant : cree au premier appel, rafraichi ensuite
    // sans ecraser les statuts fixed/pending ni currentIndex (etape B).
    await initPlacementState(projectId);
    const currentState: MfgCurrentState = {
      board,
      components: project.components.map((c) => ({
        ref: c.reference,
        name: c.name,
        xMm: c.positionX,
        yMm: c.positionY,
        rotationDeg: c.rotation,
        status: c.status,
      })),
      nets: pcbNets.map((n) => ({
        name: n.name,
        pins: Array.isArray(n.pins) ? (n.pins as string[]) : [],
      })),
    };

    const result = await runMfgGenerate({
      projectId,
      cdcTechnique,
      allowedRefs,
      currentState,
      // Mini-axe 2 : le juge de placement recoit les regles DESIGN1 et la
      // reference initiale, sinon il ne peut pas verifier C2 pres de U1.VCC.
      judgeRules: design?.placement?.rules?.length ? design.placement.rules : undefined,
      referencePlacement: design?.placement?.components?.map((c) => ({
        ref: c.ref,
        xMm: c.xMm,
        yMm: c.yMm,
        rotationDeg: c.rotationDeg,
      })),
      deps: {
        searchRag: async (collection, query, limit) => {
          const hits = await searchRag(collection, query, limit);
          return hits.map(
            (h): MfgRagHit => ({
              collection: h.document.collection,
              title: h.document.title,
              section: h.chunk.section,
              content: h.chunk.content,
              score: h.score,
            }),
          );
        },
      },
    });

    // Meilleur emplacement du flux selectionne (deterministe, board reel 70 x 55).
    const selected = result.candidates.find((c) => c.id === result.selectedId);
    if (selected && selected.netlist.components.length > 0) {
      try {
        const components = buildMfgPlacement(selected, board);
        if (components) result.placement = { board, components };
      } catch {
        result.placement = null;
      }
    }

    const dir = path.join(process.cwd(), 'data', 'pcb-flux', projectId);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, `${result.runId}.json`), JSON.stringify(result, null, 2), 'utf8');

    console.info('[MGF][GENERATE]', {
      projectId,
      runId: result.runId,
      candidates: result.candidates.length,
      selectedId: result.selectedId,
      degraded: result.degraded,
    });
    return NextResponse.json({ ok: true, result, durationMs: Date.now() - started });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: e instanceof Error ? e.message : 'Erreur interne MGF', stage: 'internal' },
      { status: 500 },
    );
  }
}
