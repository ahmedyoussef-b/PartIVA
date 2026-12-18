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

export interface PlacementIteration0 {
  at: string;
  source: 'design1';
  components: Array<{ ref: string; x: number; y: number; rotation: number }>;
}

export interface PlacementState {
  board: { widthMm: number; heightMm: number; originX: number; originY: number };
  components: PlacementStateComponent[];
  order: string[];
  currentIndex: number;
  /** Axe 8: snapshot initial (positions DESIGN1) persisté une seule fois. */
  iteration0?: PlacementIteration0;
  /** Axe 6: nombre de hits RAG utilisés lors du dernier placement (pattern CDC). */
  ragHitsCount?: number;
  /** Axe 7: validation explicite emplacement (bouton Valider emplacement). */
  validated?: boolean;
  validatedAt?: string;
  validationVerdict?: {
    assembly: { globalOk: boolean; results: unknown[] } | null;
    quality: { globalOk: boolean; results: unknown[] } | null;
  };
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

/**
 * Rôle électrique (E.1 / décision (dp)) :
 * 0 = IC / cœur, 1 = découplage, 2 = timing, 3 = charge, 4 = connecteur.
 * L'ordre de déclaration DESIGN1 sert de départage (décision (dk)).
 */
function electricalRank(
  ref: string,
  footprint: string,
  nets: Set<string>,
  decouplingRefs: Set<string>,
): number {
  const r = ref.trim().toUpperCase();
  const fp = footprint.toLowerCase();
  if (/^U/.test(r) || fp.includes('package_')) return 0;
  if (/^(J|P|CN)/.test(r) || fp.includes('connector')) return 4;
  if (decouplingRefs.has(r)) return 1;
  const isCapacitor = /^C/.test(r) || /capacitor|c_disc/i.test(fp);
  if (isCapacitor && [...nets].some((n) => /vcc|vdd|5v|3v3|power/i.test(n))) return 1;
  if ([...nets].some((n) => /trig|thres|disch|timing/i.test(n))) return 2;
  if ([...nets].some((n) => /out|led/i.test(n))) return 3;
  return 2;
}

/**
 * Ordre ÉLECTRIQUE (dp) : cœur → découplage → timing → charge → connecteur.
 * U1 → C2 → R1 → R2 → C1 → R3 → D1 → J1 sur le projet de référence.
 */
export function computeOrderFromNetlist(
  netlist: Design1['netlist'],
  rules: string[] = [],
): string[] {
  const components = Array.isArray(netlist?.components) ? netlist.components : [];
  const decouplingRefs = new Set<string>();
  for (const rule of rules.filter((r) => /coupl/i.test(r))) {
    for (const match of rule.matchAll(/([A-Z]+\d+)/gi)) {
      const ref = match[1]!.toUpperCase();
      if (/^C/.test(ref)) decouplingRefs.add(ref);
    }
  }
  const footprints = new Map(
    components.map((c) => [String(c.ref ?? '').toUpperCase(), c.footprint ?? '']),
  );
  const netsByRef = new Map<string, Set<string>>();
  for (const net of Array.isArray(netlist?.nets) ? netlist.nets : []) {
    for (const pin of Array.isArray(net?.pins) ? net.pins : []) {
      const [ref] = String(pin).split('.');
      if (!ref) continue;
      const key = ref.toUpperCase();
      if (!netsByRef.has(key)) netsByRef.set(key, new Set());
      netsByRef.get(key)!.add(net.name ?? '');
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
    const ra = electricalRank(a, footprints.get(ka) ?? '', netsByRef.get(ka) ?? new Set(), decouplingRefs);
    const rb = electricalRank(b, footprints.get(kb) ?? '', netsByRef.get(kb) ?? new Set(), decouplingRefs);
    if (ra !== rb) return ra - rb;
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
    order: computeOrderFromNetlist(netlist, placement?.rules ?? []),
    currentIndex: 0,
    iteration0: {
      at: new Date().toISOString(),
      source: 'design1',
      components: components.map((c) => ({ ref: c.ref, x: c.x, y: c.y, rotation: c.rotation })),
    },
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
  return {
    ...fresh,
    components,
    currentIndex,
    // Axe 8: préserver le snapshot initial existant; sinon prendre celui du fresh.
    iteration0: existing.iteration0 ?? fresh.iteration0,
    // Axe 6: préserver le dernier ragHitsCount connu.
    ragHitsCount: existing.ragHitsCount ?? fresh.ragHitsCount,
    // Axe 7: préserver la validation explicite.
    validated: existing.validated ?? fresh.validated,
    validatedAt: existing.validatedAt ?? fresh.validatedAt,
    validationVerdict: existing.validationVerdict ?? fresh.validationVerdict,
  };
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
