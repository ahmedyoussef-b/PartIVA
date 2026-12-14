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

describe('validateDesignRules (Axe 2 - regles DESIGN1 verifiees)', () => {
  it('1. C2 a 8 mm de U1 -> rejet design_rule_violated', async () => {
    const design = await design1();
    const verdict = validateDesignRules(
      [
        { ref: 'U1', xMm: 50, yMm: 50 },
        { ref: 'C2', xMm: 58, yMm: 50 },
      ],
      design,
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.violations[0]?.code).toBe('design_rule_violated: C2 > 5 mm de U1');
    expect(verdict.violations[0]?.distanceMm).toBeCloseTo(8, 1);
  });

  it('2. C2 a 2 mm de U1 -> accepte', async () => {
    const design = await design1();
    const verdict = validateDesignRules(
      [
        { ref: 'U1', xMm: 50, yMm: 50 },
        { ref: 'C2', xMm: 52, yMm: 50 },
      ],
      design,
    );
    expect(verdict.ok).toBe(true);
    expect(verdict.violations).toEqual([]);
  });

  it('3. boucle LED trop longue (U1-R3) -> rejet', async () => {
    const design = await design1();
    const verdict = validateDesignRules(
      [
        { ref: 'U1', xMm: 20, yMm: 20 },
        { ref: 'R3', xMm: 60, yMm: 20 },
      ],
      design,
    );
    expect(verdict.ok).toBe(false);
    expect(verdict.violations.some((v) => v.refs.includes('R3'))).toBe(true);
  });

  it('4. regles non automatiques -> warnings non bloquants', async () => {
    const design = await design1();
    const verdict = validateDesignRules([{ ref: 'U1', xMm: 20, yMm: 20 }], design);
    expect(verdict.ok).toBe(true);
    expect(verdict.warnings.length).toBeGreaterThan(0);
    expect(verdict.warnings.some((w) => w.includes('clearances'))).toBe(true);
  });

  it('5. evaluateCandidate ignore les composants non encore fixes', async () => {
    const design = await design1();
    // DESIGN1 place C2 a 21 mm de U1 : ce n'est pas une violation tant que C2
    // n'a pas ete choisi (seuls fixed + candidat sont evalues).
    const result = evaluateCandidate('U1', { xMm: 35, yMm: 27.5, rotationDeg: 0 }, [], design);
    expect(result.accepted).toBe(true);
  });

  it('7. une violation LED deja presente chez R3 ne rejette pas C2 (portee au candidat)', async () => {
    const design = await design1();
    const result = evaluateCandidate(
      'C2',
      { xMm: 52, yMm: 50, rotationDeg: 0 },
      [
        { ref: 'U1', xMm: 50, yMm: 50, rotationDeg: 0 },
        { ref: 'R3', xMm: 68, yMm: 10, rotationDeg: 0 },
      ],
      design,
    );
    expect(result.accepted).toBe(true);
    expect(result.violations).toEqual([]);
  });

  it('6. evaluateCandidate rejette C2 a 8 mm quand U1 est fixed', async () => {
    const design = await design1();
    const result = evaluateCandidate(
      'C2',
      { xMm: 58, yMm: 50, rotationDeg: 0 },
      [{ ref: 'U1', xMm: 50, yMm: 50, rotationDeg: 0 }],
      design,
    );
    expect(result.accepted).toBe(false);
    expect(result.violations[0]?.code).toContain('C2 > 5 mm de U1');
  });
});
