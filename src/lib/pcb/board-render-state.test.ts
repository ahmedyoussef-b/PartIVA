import { describe, expect, it } from 'vitest';
import type { PlacementState } from './placement-state';
import {
  applyPlacementState,
  chooseRenderFrame,
  shouldUsePlacementState,
  type RenderComponentLike,
} from './board-render-state';

const bdd: RenderComponentLike[] = [
  { reference: 'U1', x: 20, y: 20, rotation: 0 },
  { reference: 'R1', x: 6, y: 6, rotation: 0 },
  { reference: 'J1', x: 6, y: 24, rotation: 0 },
];

const state: PlacementState = {
  board: { widthMm: 70, heightMm: 55, originX: 0, originY: 0 },
  order: ['U1', 'J1', 'R1'],
  currentIndex: 2,
  components: [
    { ref: 'U1', x: 50, y: 50, rotation: 90, status: 'fixed', score: 100, rationale: 'ok' },
    { ref: 'J1', x: 20, y: 50, rotation: 0, status: 'fixed', score: 87, rationale: 'ok' },
    { ref: 'R1', x: 6, y: 6, rotation: 0, status: 'pending', score: null, rationale: null },
  ],
};

describe('board-render-state (correctif canvas)', () => {
  it('1. les positions fixed remplacent celles de la BDD', () => {
    const out = applyPlacementState(bdd, state);
    expect(out.find((c) => c.reference === 'U1')).toMatchObject({ x: 50, y: 50, rotation: 90 });
    expect(out.find((c) => c.reference === 'J1')).toMatchObject({ x: 20, y: 50 });
  });

  it('2. un composant pending garde sa position initiale DESIGN1', () => {
    const out = applyPlacementState(bdd, state);
    expect(out.find((c) => c.reference === 'R1')).toMatchObject({ x: 6, y: 6, rotation: 0 });
  });

  it('3. priorite : proposition explicite > etat de placement', () => {
    expect(shouldUsePlacementState(0)).toBe(true);
    expect(shouldUsePlacementState(8)).toBe(false);
    expect(applyPlacementState(bdd, null)).toEqual(bdd);
  });

  it('4. cadre 70x55 depuis l etat ; proposition 292x120 prioritaire', () => {
    const fromState = chooseRenderFrame(null, state.board);
    expect(fromState?.origin).toEqual({ x: 0, y: 0 });
    expect(fromState?.dimensions).toEqual({ width: 70, height: 55 });
    const proposalBoard = { originX: 59.69, originY: 81.28, widthMm: 292.1, heightMm: 120.65 };
    const fromProposal = chooseRenderFrame(proposalBoard, state.board);
    expect(fromProposal?.dimensions).toEqual({ width: 292.1, height: 120.65 });
  });
});
