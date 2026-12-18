import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from '../design/types';
import { buildPlacementState } from '../placement-state';
import { revalidateDependents } from '../place-cascade';

const PROJECT_ID = 'cmxcgfelq00002ofc4sty18if';

async function design1(): Promise<Design1> {
  const raw = await fs.readFile(
    path.join(process.cwd(), 'data', 'pcb-designs', `${PROJECT_ID}.json`),
    'utf8',
  );
  return JSON.parse(raw) as Design1;
}

describe('revalidateDependents - rationale refresh', () => {
  it('rafraichit la rationale stale quand le gap est conforme (<= seuil)', async () => {
    const design = await design1();
    const state = buildPlacementState(design.netlist, design.placement, { widthMm: 70, heightMm: 55, originX: 0, originY: 0 });

    // U1 moved/fixed at a position where deps (placed near it) are within threshold.
    // Positions taken from MGF-VALIDATION-HTTP after.json context (pin-to-pin ~3.606mm).
    const byRef = new Map(state.components.map((c) => [c.ref, c]));
    const set = (ref: string, patch: Partial<(typeof state.components)[number]>) => {
      const c = byRef.get(ref);
      if (!c) throw new Error(`missing ${ref}`);
      Object.assign(c, patch);
    };

    set('U1', { x: 35, y: 30.5, rotation: 0, status: 'fixed', rationale: 'moved' });
    set('R1', { x: 37, y: 26.23, rotation: 0, status: 'fixed', rationale: 'cascade_revalidated : R1 replace apres deplacement de U1 (distance pins 36.0 mm > 10 mm).' });
    set('R2', { x: 40.81, y: 30.04, rotation: 90, status: 'fixed', rationale: 'cascade_revalidated : R2 replace apres deplacement de U1 (distance pins 38.8 mm > 10 mm).' });
    set('C1', { x: 43.31, y: 28.77, rotation: 0, status: 'fixed', rationale: 'cascade_revalidated : C1 replace apres deplacement de U1 (distance pins 36.5 mm > 10 mm).' });
    set('C2', { x: 43.31, y: 23.69, rotation: 0, status: 'fixed', rationale: 'cascade_revalidated : C2 replace apres deplacement de U1 (distance pins 34.1 mm > 5 mm).' });

    const result = revalidateDependents(state, 'U1', design);

    const get = (ref: string) => result.state.components.find((c) => c.ref === ref);
    const r1 = get('R1')!;
    const r2 = get('R2')!;
    const c1 = get('C1')!;
    const c2 = get('C2')!;

    expect(r1.rationale).toContain('conforme');
    expect(r1.rationale).toContain('<= 10 mm');
    expect(r1.rationale).not.toContain('36.0 mm >');

    expect(r2.rationale).toContain('conforme');
    expect(r2.rationale).toContain('<= 10 mm');
    expect(c1.rationale).toContain('conforme');
    expect(c1.rationale).toContain('<= 10 mm');
    expect(c2.rationale).toContain('conforme');
    expect(c2.rationale).toContain('<= 5 mm');

    // current gap should be ~3.6mm, not stale 36.x
    for (const c of [r1, r2, c1, c2]) {
      const m = c.rationale?.match(/distance pins ([0-9.]+) mm/);
      expect(m).not.toBeNull();
      const gap = Number(m![1]);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(5);
    }

    // positions unchanged (no reposition)
    expect(r1.x).toBe(37);
    expect(r1.y).toBe(26.23);
    expect(c2.x).toBe(43.31);
  });
});
