// Correctif canvas : le rendu doit lire placement-state.json (positions
// choisies par l'utilisateur) avant la BDD. Priorite : proposition explicite
// > etat de placement > BDD/DESIGN1.

import type { PlacementState } from './placement-state';
import { proposalBoardFrame, type MfgBoard } from './mgf-board';

export interface RenderComponentLike {
  reference: string;
  x: number;
  y: number;
  rotation: number;
  [key: string]: unknown;
}

export interface RenderFrame {
  origin: { x: number; y: number };
  originX: number;
  originY: number;
  dimensions: { width: number; height: number };
  edges: unknown[];
  tracks: unknown[];
  vias: unknown[];
  zones: unknown[];
}

/** Une proposition MGF explicite (runId) prime sur l'etat de placement. */
export function shouldUsePlacementState(proposalComponentsCount: number): boolean {
  return proposalComponentsCount === 0;
}

/** Ecrase les positions BDD par celles de l'etat (pending = position initiale). */
export function applyPlacementState<T extends RenderComponentLike>(
  components: T[],
  state: PlacementState | null,
): T[] {
  if (!state) return components;
  const byRef = new Map(state.components.map((c) => [c.ref.toUpperCase(), c]));
  return components.map((c) => {
    const placed = byRef.get(c.reference.toUpperCase());
    return placed
      ? { ...c, x: placed.x, y: placed.y, rotation: placed.rotation }
      : c;
  });
}

/** Cadre du rendu : proposition > etat de placement > plateau BDD (non cadre). */
export function chooseRenderFrame(
  proposalBoard: MfgBoard | null,
  stateBoard: MfgBoard | null,
): RenderFrame | null {
  return proposalBoardFrame(proposalBoard ?? stateBoard);
}
