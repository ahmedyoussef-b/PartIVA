import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { evaluateCandidate, validateDesignRules } from './design-rules';

async function design1(): Promise<Design1> {
  return JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
      'utf8',
    ),
  ) as Design1;
}

const U1 = { ref: 'U1', xMm: 50, yMm: 50, rotationDeg: 0 };
// U1.8 = (53.81, 46.19) ; C2.1 = centre + (-2.5, 0).
const C2_FAR = { ref: 'C2', xMm: 62.31, yMm: 46.19, rotationDeg: 0 }; // écart pins 6 mm
const C2_NEAR = { ref: 'C2', xMm: 60.31, yMm: 46.19, rotationDeg: 0 }; // écart pins 4 mm
// U1.7 = (53.81, 48.73) ; R1.2 = centre + (3.81, 0).
const R1_FAR = { ref: 'R1', xMm: 62, yMm: 48.73, rotationDeg: 0 }; // écart pins 12 mm
const R1_NEAR = { ref: 'R1', xMm: 58, yMm: 48.73, rotationDeg: 0 }; // écart pins 8 mm

describe('validateDesignRules (E.1 - distances broche-a-broche)', () => {
  it('1. C2.1 a 6 mm de U1.8 -> rejet decoupling_distance', async () => {
    const design = await design1();
    const verdict = validateDesignRules([U1, C2_FAR], design);
    expect(verdict.ok).toBe(false);
    expect(verdict.violations[0]?.code).toBe('design_rule_violated: decoupling_distance');
    expect(verdict.violations[0]?.distanceMm).toBeCloseTo(6, 1);
  });

  it('2. C2.1 a 4 mm de U1.8 -> accepte', async () => {
    const design = await design1();
    const verdict = validateDesignRules([U1, C2_NEAR], design);
    expect(verdict.ok).toBe(true);
    expect(verdict.violations).toEqual([]);
  });

  it('3. R1.2 a 12 mm de U1.7 -> rejet timing_distance', async () => {
    const design = await design1();
    const verdict = validateDesignRules([U1, R1_FAR], design);
    expect(verdict.ok).toBe(false);
    expect(verdict.violations[0]?.code).toBe('design_rule_violated: timing_distance');
    expect(verdict.violations[0]?.distanceMm).toBeCloseTo(12, 1);
  });

  it('4. R1.2 a 8 mm de U1.7 -> accepte', async () => {
    const design = await design1();
    expect(validateDesignRules([U1, R1_NEAR], design).ok).toBe(true);
  });

  it('5. boucle LED trop longue (U1-R3) -> rejet', async () => {
    const design = await design1();
    const verdict = validateDesignRules(
      [{ ref: 'U1', xMm: 20, yMm: 20 }, { ref: 'R3', xMm: 60, yMm: 20 }],
      design,
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.violations.some((v) => v.refs.includes('R3'))).toBe(true);
  });

  it('6. regles non automatiques -> warnings non bloquants', async () => {
    const design = await design1();
    const verdict = validateDesignRules([{ ref: 'U1', xMm: 20, yMm: 20 }], design);
    expect(verdict.ok).toBe(true);
    expect(verdict.warnings.length).toBeGreaterThan(0);
  });

  it('7. evaluateCandidate ignore les composants non encore fixes', async () => {
    const design = await design1();
    expect(evaluateCandidate('U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, [], design).accepted).toBe(true);
  });

  it('8. une violation LED preexistante chez R3 ne rejette pas C2 (focusRef)', async () => {
    const design = await design1();
    const result = evaluateCandidate(
      'C2',
      { xMm: C2_NEAR.xMm, yMm: C2_NEAR.yMm, rotationDeg: 0 },
      [U1, { ref: 'R3', xMm: 68, yMm: 10, rotationDeg: 0 }],
      design,
    );
    expect(result.accepted).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it('9. evaluateCandidate rejette C2 a 6 mm de U1.8 quand U1 est fixed', async () => {
    const design = await design1();
    const result = evaluateCandidate(
      'C2',
      { xMm: C2_FAR.xMm, yMm: C2_FAR.yMm, rotationDeg: 0 },
      [U1],
      design,
    );
    expect(result.accepted).toBe(false);
    expect(result.violations[0]?.code).toContain('decoupling_distance');
  });
});
