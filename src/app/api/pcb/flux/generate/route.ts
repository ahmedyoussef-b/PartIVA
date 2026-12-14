import { NextResponse } from 'next/server';
import { promises as fs } from 'node:fs';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { requireAdmin } from '@/lib/auth-admin';
import { prisma } from '@/lib/prisma';
import { runMfgGenerate, type MfgCurrentState, type MfgRagHit } from '@/lib/pcb/mgf';
import { searchRag } from '@/lib/rag/store';
import { optimizePlacement, tightenBoard, type PlacementComponent } from '@/lib/pcb/placement';
import { parseKicadPcb } from '@/lib/pcb/kicad-file-reader';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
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
        kicadFilePath: true,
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
    let boardInfo: { originX: number; originY: number; widthMm: number; heightMm: number } | undefined;
    const boardPath = process.env.PARTIVA_KICAD_BOARD?.trim() || project.kicadFilePath;
    if (boardPath) {
      const normalized = normalizeBoardPath(boardPath);
      const abs = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
      if (existsSync(abs)) {
        try {
          const parsed = parseKicadPcb(readFileSync(abs, 'utf8'));
          boardInfo = {
            originX: parsed.origin?.x ?? 0,
            originY: parsed.origin?.y ?? 0,
            widthMm: parsed.dimensions.width || 70,
            heightMm: parsed.dimensions.height || 55,
          };
        } catch {
          boardInfo = undefined;
        }
      }
    }
    const currentState: MfgCurrentState = {
      board: boardInfo,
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

    // Meilleur emplacement du flux selectionne (deterministe, bornes du plateau).
    const selected = result.candidates.find((c) => c.id === result.selectedId);
    if (selected && boardInfo) {
      try {
        const board = boardInfo;
        const seedByRef = new Map(
          (selected.proposedPlacement ?? []).map((p) => [p.ref.toUpperCase(), p]),
        );
        const insideBoard = (x: number, y: number) =>
          x >= board.originX &&
          x <= board.originX + board.widthMm &&
          y >= board.originY &&
          y <= board.originY + board.heightMm;
        const clampX = (v: number) =>
          Math.min(Math.max(v, board.originX + 2), board.originX + board.widthMm - 2);
        const clampY = (v: number) =>
          Math.min(Math.max(v, board.originY + 2), board.originY + board.heightMm - 2);
        const inputs: PlacementComponent[] = selected.netlist.components.map((c, i) => {
          const seed = seedByRef.get(c.ref.toUpperCase());
          if (!seed) {
            return {
              reference: c.ref,
              xMm: board.originX + 10 + (i % 5) * 10,
              yMm: board.originY + 10 + Math.floor(i / 5) * 10,
              rotation: 0,
            };
          }
          // Coordonnees IA possiblement relatives au plateau : normalisation avant clamp.
          const relative =
            !insideBoard(seed.xMm, seed.yMm) &&
            insideBoard(seed.xMm + board.originX, seed.yMm + board.originY);
          const x = relative ? seed.xMm + board.originX : seed.xMm;
          const y = relative ? seed.yMm + board.originY : seed.yMm;
          return {
            reference: c.ref,
            xMm: clampX(x),
            yMm: clampY(y),
            rotation: seed.rotationDeg,
          };
        });
        const placed = optimizePlacement(
          inputs,
          selected.netlist.nets.map((n) => ({ name: n.name, pins: n.pins })),
          // Zone bornee autour du placement initial valide (pas des propositions IA).
          tightenBoard(
            currentState.components
              .filter((c) => c.xMm !== null && c.yMm !== null)
              .map((c) => ({ reference: c.ref, xMm: c.xMm ?? 0, yMm: c.yMm ?? 0, rotation: 0 })),
            board,
          ),
        );
        result.placement = {
          board,
          components: placed.map((p) => ({
            ref: p.reference,
            xMm: p.xMm,
            yMm: p.yMm,
            rotationDeg: p.rotation,
          })),
        };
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
