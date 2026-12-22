// Etape C - helpers purs du placement d'un seul composant a la fois.
import type { AdoptedFlux } from './adopted-flux';
import type { Design1 } from './design/types';
import type { PlacementState, PlacementStateComponent } from './placement-state';
import { pinOffset, rotateOffset } from './pin-offsets';
import { boxesOverlap, PLACEMENT_CLEARANCE_MM } from './placement-verify';
import { resolveFootprintSize } from './footprint-size-resolver';

export interface ComponentPoint {
  ref: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
}

const upper = (ref: string) => ref.trim().toUpperCase();
const round2 = (v: number) => Math.round(v * 100) / 100;

export function componentByRef(
  state: PlacementState,
  ref: string,
): PlacementStateComponent | undefined {
  return state.components.find((c) => upper(c.ref) === upper(ref));
}

/** Prochain composant pending dans l'ordre determine (null si tout est fixe). */
export function getNextPending(state: PlacementState): string | null {
  for (const ref of state.order) {
    const c = componentByRef(state, ref);
    if (c && c.status === 'pending') return c.ref;
  }
  return null;
}

export function targetsForRequest(
  state: PlacementState,
  opts: { ref?: string | null; all?: boolean },
): string[] {
  if (opts.ref) return [opts.ref];
  if (opts.all) {
    return state.order
      .map((ref) => componentByRef(state, ref))
      .filter((c): c is PlacementStateComponent => !!c && c.status === 'pending')
      .map((c) => c.ref);
  }
  const next = getNextPending(state);
  return next ? [next] : [];
}

/** Fixe un composant et fait avancer currentIndex (sauf re-optimisation). */
export function markFixed(
  state: PlacementState,
  ref: string,
  point: Omit<ComponentPoint, 'ref'>,
  score: number,
  rationale: string,
  advance: boolean,
): PlacementState {
  return {
    ...state,
    components: state.components.map((c) =>
      upper(c.ref) === upper(ref)
        ? {
            ...c,
            x: round2(point.xMm),
            y: round2(point.yMm),
            rotation: point.rotationDeg,
            status: 'fixed' as const,
            score,
            rationale,
          }
        : c,
    ),
    currentIndex: advance
      ? Math.min(state.order.length, state.currentIndex + 1)
      : state.currentIndex,
  };
}

/** Repasse un composant en pending sans toucher aux autres ni a currentIndex. */
export function markPending(state: PlacementState, ref: string): PlacementState {
  return {
    ...state,
    components: state.components.map((c) =>
      upper(c.ref) === upper(ref)
        ? { ...c, status: 'pending' as const, score: null, rationale: null }
        : c,
    ),
  };
}

/** Composants deja fixes, fournis comme contraintes au prompt du composant courant. */
export function placedSoFar(state: PlacementState, excludeRef?: string): ComponentPoint[] {
  return state.components
    .filter((c) => c.status === 'fixed' && upper(c.ref) !== upper(excludeRef ?? ''))
    .map((c) => ({
      ref: c.ref,
      xMm: c.x,
      yMm: c.y,
      rotationDeg: c.rotation,
    }));
}

/** Adaptateur pour buildComponentPlacementPrompt / verifyPlacement. */
export function synthesizeAdopted(state: PlacementState, design: Design1): AdoptedFlux {
  return {
    projectId: design.projectId,
    runId: 'placement-state',
    components: state.components.map((c) => {
      const initial = design.placement.components.find((p) => upper(p.ref) === upper(c.ref));
      const net = design.netlist.components.find((n) => upper(n.ref) === upper(c.ref));
      return {
        ref: c.ref,
        name: initial?.name ?? net?.name ?? c.ref,
        footprint: net?.footprint ?? initial?.name,
        xMm: c.x,
        yMm: c.y,
        rotationDeg: c.rotation,
      };
    }),
    board: state.board,
    // La progression fixed/pending remplace les anchors automatiques : sinon
    // U1/J1 seraient figes et "Re-optimiser U1" ne pourrait jamais bouger.
    anchors: [],
    adoptedAt: new Date().toISOString(),
  };
}

/** Position deterministe de repli quand aucun LLM n'est disponible. */
export function fallbackPosition(
  state: PlacementState,
  ref: string,
  opts: {
    reoptimize?: boolean;
    footprintsByRef?: Record<string, string | undefined>;
    clearanceMm?: number;
  } = {},
): Omit<ComponentPoint, 'ref'> | null {
  const b = state.board;
  const clearanceMm = opts.clearanceMm ?? PLACEMENT_CLEARANCE_MM;
  const clampX = (v: number) =>
    Math.min(Math.max(v, b.originX + 3), b.originX + b.widthMm - 3);
  const clampY = (v: number) =>
    Math.min(Math.max(v, b.originY + 3), b.originY + b.heightMm - 3);
  const u1 = componentByRef(state, 'U1');
  const fixed = placedSoFar(state, ref);
  const footprintOf = (r: string) =>
    opts.footprintsByRef?.[r] ??
    opts.footprintsByRef?.[r.trim().toUpperCase()] ??
    opts.footprintsByRef?.[r.trim().toLowerCase()];
  const sizeOf = (r: string) => resolveFootprintSize(footprintOf(r));
  const refSize = sizeOf(ref);

  const collides = (xMm: number, yMm: number) =>
    fixed.some((p) => {
      const s = sizeOf(p.ref);
      return boxesOverlap(
        { xMm, yMm, ...refSize },
        { xMm: p.xMm, yMm: p.yMm, ...s },
        clearanceMm,
      );
    });

  const findFreeNear = (baseX: number, baseY: number, rotationDeg: number): Omit<ComponentPoint, 'ref'> | null => {
    const seen = new Set<string>();
    let tried = 0;
    for (let radius = 0; radius <= 10; radius += 1) {
      const ring = radius === 0 ? [0] : [-radius, 0, radius];
      for (const dy of ring) {
        for (const dx of ring) {
          if (radius !== 0 && Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
          const xMm = round2(clampX(baseX + dx));
          const yMm = round2(clampY(baseY + dy));
          const key = `${xMm}|${yMm}|${rotationDeg}`;
          if (seen.has(key)) continue;
          seen.add(key);
          tried += 1;
          if (tried > 400) return null;
          if (!collides(xMm, yMm)) return { xMm, yMm, rotationDeg };
        }
      }
    }
    return null;
  };

  // Decouplage E.1 : C doit etre pres de U1.8 (offsets statiques).
  if (upper(ref).startsWith('C') && u1?.status === 'fixed') {
    const u1Pin = rotateOffset(
      pinOffset('Package_DIP:DIP-8_W7.62mm', '8') ?? { dx: 0, dy: 0 },
      u1.rotation,
    );
    const capPin = pinOffset('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', '1') ?? { dx: 0, dy: 0 };
    const base = {
      x: u1.x + u1Pin.dx - capPin.dx,
      y: u1.y + u1Pin.dy - capPin.dy,
    };
    return findFreeNear(base.x, base.y, 0);
  }

  const current = componentByRef(state, ref);
  let base: { xMm: number; yMm: number; rotationDeg: number };
  if (opts.reoptimize && current?.status === 'fixed') {
    const nearCorner =
      current.x < b.originX + 15 || current.y < b.originY + 15;
    base = /^U/i.test(ref.trim()) && nearCorner
      ? {
          xMm: b.originX + b.widthMm / 2,
          yMm: b.originY + b.heightMm / 2,
          rotationDeg: current.rotation,
        }
      : { xMm: current.x, yMm: current.y, rotationDeg: current.rotation };
  } else if (upper(ref).startsWith('J')) {
    const i = state.order.indexOf(ref);
    base = {
      xMm: b.originX + 3,
      yMm: b.originY + 3 + (i % 4) * 12,
      rotationDeg: 0,
    };
  } else {
    const i = Math.max(0, state.order.indexOf(ref));
    base = {
      xMm: b.originX + 8 + (i % 4) * 15,
      yMm: b.originY + 8 + Math.floor(i / 4) * 14,
      rotationDeg: 0,
    };
  }
  return findFreeNear(base.xMm, base.yMm, base.rotationDeg);
}
