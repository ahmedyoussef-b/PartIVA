import { describe, expect, it } from 'vitest';
import type { PlacementState } from './placement-state';
import { nextPendingRef, placementProgress } from './placement-ui';

const ORDER = ['U1', 'C2', 'R1', 'R2', 'C1', 'R3', 'D1', 'J1'];

function state(fixedRefs: string[], currentIndex = 0): PlacementState {
  return {
    board: { widthMm: 70, heightMm: 55, originX: 0, originY: 0 },
    order: ORDER,
    currentIndex,
    components: ORDER.map((ref) => ({
      ref,
      x: 0,
      y: 0,
      rotation: 0,
      status: fixedRefs.includes(ref) ? ('fixed' as const) : ('pending' as const),
      score: null,
      rationale: null,
    })),
  };
}

describe('placement-ui (correctif compteur/pending)', () => {
  it('1. U1+C2 fixed avec index 0 -> nextRef R1, compteur 2/8', () => {
    const s = state(['U1', 'C2'], 0);
    expect(nextPendingRef(s)).toBe('R1');
    expect(placementProgress(s).label).toBe('2/8');
  });

  it('2. aucun fixed -> nextRef U1, compteur 0/8', () => {
    const s = state([], 0);
    expect(nextPendingRef(s)).toBe('U1');
    expect(placementProgress(s).label).toBe('0/8');
  });

  it('3. 8 fixed -> aucun nextRef, compteur 8/8', () => {
    const s = state(ORDER, 0);
    expect(nextPendingRef(s)).toBeNull();
    expect(placementProgress(s).label).toBe('8/8');
  });

  it('4. re-optimisation U1 seul (index 0) -> nextRef C2, compteur 1/8', () => {
    const s = state(['U1'], 0);
    expect(nextPendingRef(s)).toBe('C2');
    expect(placementProgress(s).label).toBe('1/8');
  });

  it('5. état absent -> nextRef null, compteur 0/0', () => {
    expect(nextPendingRef(null)).toBeNull();
    expect(placementProgress(null).label).toBe('0/0');
  });
});
