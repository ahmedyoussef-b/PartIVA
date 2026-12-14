// Source de verite geometrique du MGF : le circuit reel (DESIGN1 / depot
// data/pcb-boards), PAS la copie de travail Tauri (project.kicadFilePath) qui
// contient un cadre d'impression surdimensionne (292 x 120 mm).
// Les coordonnees MGF sont exprimees dans l'espace DESIGN1 (0..width, 0..height),
// donc l'origine est normalisee a (0,0) quelle que soit la source.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { getDesign } from './design/design-store';
import { parseKicadPcb } from './kicad-file-reader';
import { optimizePlacement, type PlacementBoard, type PlacementComponent } from './placement';

export interface MfgBoard {
  originX: number;
  originY: number;
  widthMm: number;
  heightMm: number;
}

/** Ramene l'origine a (0,0) : les positions MGF suivent l'espace DESIGN1. */
export function normalizeMfgBoard(board: MfgBoard): MfgBoard {
  return {
    originX: 0,
    originY: 0,
    widthMm: Math.max(1, board.widthMm),
    heightMm: Math.max(1, board.heightMm),
  };
}

/** Plateau du depot data/pcb-boards/<pid>/<pid>.kicad_pcb (vrai Edge.Cuts). */
async function readRepoBoard(projectId: string): Promise<MfgBoard | null> {
  const safe = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const file = path.join(process.cwd(), 'data', 'pcb-boards', safe, `${safe}.kicad_pcb`);
  try {
    const text = await fs.readFile(file, 'utf8');
    const parsed = parseKicadPcb(text);
    if (!parsed.dimensions.width || !parsed.dimensions.height) return null;
    return normalizeMfgBoard({
      originX: parsed.origin.x,
      originY: parsed.origin.y,
      widthMm: parsed.dimensions.width,
      heightMm: parsed.dimensions.height,
    });
  } catch {
    return null;
  }
}

/**
 * Board reel utilise par toutes les etapes MGF (generate -> adopt ->
 * place-optimize). Priorite : DESIGN1.placement.board, puis le .kicad_pcb du
 * depot, puis (legacy) le plateau fourni en fallback. project.kicadFilePath
 * reste la copie de travail Tauri pour l'E/S du fichier, jamais pour la
 * geometrie MGF.
 */
export async function resolveMfgBoard(
  projectId: string,
  fallback?: MfgBoard | null,
): Promise<MfgBoard> {
  const design = await getDesign(projectId).catch(() => null);
  const designBoard = design?.placement?.board;
  if (designBoard && designBoard.widthMm > 0 && designBoard.heightMm > 0) {
    return normalizeMfgBoard({
      originX: 0,
      originY: 0,
      widthMm: designBoard.widthMm,
      heightMm: designBoard.heightMm,
    });
  }
  const repoBoard = await readRepoBoard(projectId);
  if (repoBoard) return repoBoard;
  return normalizeMfgBoard(
    fallback ?? { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
  );
}

/**
 * Cadre de rendu d'une proposition MGF : le circuit reel, jamais la copie de
 * travail Tauri 292 x 120 (sinon les composants proposes sont hors ecran).
 */
export function proposalBoardFrame(board: MfgBoard | null) {
  if (!board || !(board.widthMm > 0) || !(board.heightMm > 0)) return null;
  return {
    origin: { x: board.originX, y: board.originY },
    originX: board.originX,
    originY: board.originY,
    dimensions: { width: board.widthMm, height: board.heightMm },
    edges: [
      {
        type: 'rect' as const,
        layer: 'Edge.Cuts',
        x1: board.originX,
        y1: board.originY,
        x2: board.originX + board.widthMm,
        y2: board.originY + board.heightMm,
        width: 0.2,
      },
    ],
    tracks: [],
    vias: [],
    zones: [],
  };
}

export interface MfgPlacementSeed {
  ref: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
}

export interface MfgPlacementSelection {
  proposedPlacement?: MfgPlacementSeed[] | null;
  netlist: {
    components: Array<{ ref: string }>;
    nets: Array<{ name: string; pins: string[] }>;
  };
}

/**
 * Construit le placement d'une proposition MGF exactement comme la route
 * /api/pcb/flux/generate : coordonnees IA relatives au plateau normalisees,
 * clamp, puis optimise Placement sur le board reel.
 */
export function buildMfgPlacement(
  selected: MfgPlacementSelection,
  board: MfgBoard,
): MfgPlacementSeed[] | null {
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
    const relative =
      !insideBoard(seed.xMm, seed.yMm) &&
      insideBoard(seed.xMm + board.originX, seed.yMm + board.originY);
    return {
      reference: c.ref,
      xMm: clampX(relative ? seed.xMm + board.originX : seed.xMm),
      yMm: clampY(relative ? seed.yMm + board.originY : seed.yMm),
      rotation: seed.rotationDeg,
    };
  });

  const placed = optimizePlacement(
    inputs,
    selected.netlist.nets.map((n) => ({ name: n.name, pins: n.pins })),
    board as PlacementBoard,
  );
  return placed.map((p) => ({
    ref: p.reference,
    xMm: p.xMm,
    yMm: p.yMm,
    rotationDeg: p.rotation,
  }));
}
