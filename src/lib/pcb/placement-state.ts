// Etape A - fondation du flux de placement composant par composant.
// Modele persistant fixed/pending + ordre deterministe par centralite.
// Aucune modification des routes generate / place-optimize a cette etape.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { getDesign } from './design/design-store';
import { resolveMfgBoard, type MfgBoard } from './mgf-board';

export type PlacementStatus = 'fixed' | 'pending';

export interface PlacementStateComponent {
  ref: string;
  x: number;
  y: number;
  rotation: number;
  status: PlacementStatus;
  score: number | null;
  rationale: string | null;
}

export interface PlacementState {
  board: { widthMm: number; heightMm: number; originX: number; originY: number };
  components: PlacementStateComponent[];
  order: string[];
  currentIndex: number;
}

function safeId(projectId: string): string {
  return projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function placementStatePath(projectId: string): string {
  return path.join(
    process.cwd(),
    'data',
    'pcb-flux',
    safeId(projectId),
    'placement-state.json',
  );
}

/** 0 = IC, 1 = connecteur, 2 = passif. */
function typeRank(ref: string, footprint?: string): number {
  const r = ref.trim().toUpperCase();
  const fp = (footprint ?? '').toLowerCase();
  if (/^U/.test(r) || fp.includes('package_') || /ic|micro|mcu|timer/.test(fp)) return 0;
  if (/^(J|P|CN)/.test(r) || fp.includes('connector') || fp.includes('usb')) return 1;
  return 2;
}

/**
 * Ordre determine par centralite : nombre de paires (ref, pin) DISTINCTES
 * dans les nets, decroissant. Departage : IC > connecteur > passif, puis ordre
 * de declaration dans DESIGN1 (stable et reproductible).
 */
export function computeOrderFromNetlist(netlist: Design1['netlist']): string[] {
  const components = Array.isArray(netlist?.components) ? netlist.components : [];
  const footprints = new Map(
    components.map((c) => [String(c.ref ?? '').toUpperCase(), c.footprint ?? '']),
  );
  const pinsByRef = new Map<string, Set<string>>();
  for (const net of Array.isArray(netlist?.nets) ? netlist.nets : []) {
    for (const pin of Array.isArray(net?.pins) ? net.pins : []) {
      const [ref, num] = String(pin).split('.');
      if (!ref || num === undefined || num === '') continue;
      const key = ref.toUpperCase();
      if (!pinsByRef.has(key)) pinsByRef.set(key, new Set());
      pinsByRef.get(key)!.add(num);
    }
  }
  const declaration = new Map<string, number>();
  components.forEach((c, i) => {
    const key = String(c.ref ?? '').toUpperCase();
    if (!declaration.has(key)) declaration.set(key, i);
  });
  const refs = components.map((c) => String(c.ref ?? '')).filter(Boolean);
  return [...refs].sort((a, b) => {
    const ka = a.toUpperCase();
    const kb = b.toUpperCase();
    const ca = pinsByRef.get(ka)?.size ?? 0;
    const cb = pinsByRef.get(kb)?.size ?? 0;
    if (cb !== ca) return cb - ca;
    const ta = typeRank(a, footprints.get(ka));
    const tb = typeRank(b, footprints.get(kb));
    if (ta !== tb) return ta - tb;
    return (declaration.get(ka) ?? 0) - (declaration.get(kb) ?? 0);
  });
}

/** Etat initial : tout le monde en pending aux positions DESIGN1. */
export function buildPlacementState(
  netlist: Design1['netlist'],
  placement: Design1['placement'],
  board: MfgBoard,
): PlacementState {
  const components: PlacementStateComponent[] = placement?.components?.map((c) => ({
    ref: c.ref,
    x: c.xMm,
    y: c.yMm,
    rotation: c.rotationDeg,
    status: 'pending',
    score: null,
    rationale: null,
  })) ?? [];
  return {
    board: {
      widthMm: board.widthMm,
      heightMm: board.heightMm,
      originX: board.originX,
      originY: board.originY,
    },
    components,
    order: computeOrderFromNetlist(netlist),
    currentIndex: 0,
  };
}

/** Persistance : cree le fichier au premier appel, ecrase aux suivants. */
export async function setPlacementState(
  projectId: string,
  state: PlacementState,
): Promise<PlacementState> {
  const file = placementStatePath(projectId);
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(state, null, 2), 'utf8');
  return state;
}

/** Relecture : null si le fichier n'existe pas ou est illisible. */
export async function getPlacementState(projectId: string): Promise<PlacementState | null> {
  try {
    const raw = await fs.readFile(placementStatePath(projectId), 'utf8');
    const parsed = JSON.parse(raw) as PlacementState;
    if (!Array.isArray(parsed.components) || !Array.isArray(parsed.order)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Rafraichit board/order depuis DESIGN1 sans toucher a la progression :
 * statuts fixed/pending, positions, scores, rationales et currentIndex sont
 * preservés. C'est ce qui evite de perdre le placement a chaque generation.
 */
export function refreshPlacementState(
  existing: PlacementState,
  fresh: PlacementState,
): PlacementState {
  const byRef = new Map(
    existing.components.map((c) => [String(c.ref ?? '').toUpperCase(), c]),
  );
  const components = fresh.components.map((c) => {
    const previous = byRef.get(c.ref.toUpperCase());
    return previous
      ? {
          ...c,
          x: previous.x,
          y: previous.y,
          rotation: previous.rotation,
          status: previous.status,
          score: previous.score,
          rationale: previous.rationale,
        }
      : c;
  });
  const currentIndex = Math.max(
    0,
    Math.min(existing.currentIndex ?? 0, components.length),
  );
  return { ...fresh, components, currentIndex };
}

/** Initialise depuis DESIGN1 + board reel, puis persiste (idempotent). */
export async function initPlacementState(projectId: string): Promise<PlacementState | null> {
  const design = await getDesign(projectId).catch(() => null);
  if (!design || !design.netlist || !design.placement) return null;
  const board = await resolveMfgBoard(projectId);
  const fresh = buildPlacementState(design.netlist, design.placement, board);
  const existing = await getPlacementState(projectId);
  if (!existing) return setPlacementState(projectId, fresh);
  const next = refreshPlacementState(existing, fresh);
  if (JSON.stringify(next) === JSON.stringify(existing)) return existing;
  return setPlacementState(projectId, next);
}
