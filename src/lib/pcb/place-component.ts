// Etape C - helpers purs du placement d'un seul composant a la fois.
import type { AdoptedFlux } from './adopted-flux';
import type { Design1 } from './design/types';
import type { PlacementState, PlacementStateComponent } from './placement-state';
import { pinOffset, rotateOffset } from './pin-offsets';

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
      return {
        ref: c.ref,
        name: initial?.name ?? c.ref,
        footprint: initial?.name,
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
  opts: { reoptimize?: boolean } = {},
): Omit<ComponentPoint, 'ref'> {
  const b = state.board;
  const clampX = (v: number) =>
    Math.min(Math.max(v, b.originX + 3), b.originX + b.widthMm - 3);
  const clampY = (v: number) =>
    Math.min(Math.max(v, b.originY + 3), b.originY + b.heightMm - 3);
  const u1 = componentByRef(state, 'U1');
  const fixed = placedSoFar(state, ref);
  const collides = (x: number, y: number) =>
    fixed.some((p) => Math.abs(p.xMm - x) < 2.5 && Math.abs(p.yMm - y) < 2.5);

  // Decouplage E.1 : C2.1 doit etre pres de U1.8 (offsets statiques).
  // Le repli ne doit jamais s'eloigner pour eviter un overlap.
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
    const options = [
      base,
      { x: base.x, y: base.y + 1 },
      { x: base.x, y: base.y - 1 },
      { x: base.x + 1, y: base.y },
      { x: base.x - 1, y: base.y },
      { x: base.x + 2, y: base.y + 2 },
    ].map((p) => ({ xMm: clampX(p.x), yMm: clampY(p.y) }));
    const chosen =
      options.find((o) => !collides(o.xMm, o.yMm)) ??
      [...options].sort(
        (a, b) =>
          Math.hypot(a.xMm - u1.x, a.yMm - u1.y) - Math.hypot(b.xMm - u1.x, b.yMm - u1.y),
      )[0]!;
    return { xMm: round2(chosen.xMm), yMm: round2(chosen.yMm), rotationDeg: 0 };
  }

  const current = componentByRef(state, ref);
  let base: { xMm: number; yMm: number; rotationDeg: number };
  if (opts.reoptimize && current?.status === 'fixed') {
    // Re-optimisation : rester autour de la position courante. Un IC déjà
    // poussé dans un coin est ramené au centre du plateau (jamais (8,8)).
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
  const options = [
    base,
    { ...base, yMm: base.yMm + 3 },
    { ...base, yMm: base.yMm - 3 },
    { ...base, xMm: base.xMm + 3 },
    { ...base, xMm: base.xMm - 3 },
  ].map((p) => ({
    xMm: clampX(p.xMm),
    yMm: clampY(p.yMm),
    rotationDeg: p.rotationDeg,
  }));
  const chosen =
    options.find((o) => !collides(o.xMm, o.yMm)) ??
    options.find((o) => o.xMm === clampX(base.xMm) && o.yMm === clampY(base.yMm)) ??
    options[0]!;
  return { xMm: round2(chosen.xMm), yMm: round2(chosen.yMm), rotationDeg: chosen.rotationDeg };
}
