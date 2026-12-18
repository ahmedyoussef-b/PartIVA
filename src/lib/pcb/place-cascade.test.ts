import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { buildPlacementState } from './placement-state';
import { markFixed } from './place-component';
import { pinDistanceBetween } from './design-rules';
import { revalidateDependents } from './place-cascade';

async function fixture() {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
      'utf8',
    ),
  ) as Design1;
  const state = buildPlacementState(design.netlist, design.placement, {
    originX: 0, originY: 0, widthMm: 70, heightMm: 55,
  });
  return { design, state };
}

const gap = (a: { ref: string; xMm?: number; yMm?: number; rotationDeg?: number; x?: number; y?: number; rotation?: number }, pinA: string, b: typeof a, pinB: string, design: Design1) =>
  pinDistanceBetween(
    {
      ref: a.ref,
      xMm: a.xMm ?? a.x ?? 0,
      yMm: a.yMm ?? a.y ?? 0,
      rotationDeg: a.rotationDeg ?? a.rotation ?? 0,
    },
    pinA,
    {
      ref: b.ref,
      xMm: b.xMm ?? b.x ?? 0,
      yMm: b.yMm ?? b.y ?? 0,
      rotationDeg: b.rotationDeg ?? b.rotation ?? 0,
    },
    pinB,
    design,
  );

describe('place-cascade (correction 2)', () => {
  it('1. apres deplacement de U1, R2 est replace a <= 10 mm de U1.7', async () => {
    const { design, state } = await fixture();
    let s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 100, 'U1', true);
    s = markFixed(s, 'R1', { xMm: 4, yMm: 8, rotationDeg: 0 }, 90, 'R1', true);
    s = markFixed(s, 'R2', { xMm: 4, yMm: 13, rotationDeg: 90 }, 90, 'R2', true);
    const before = gap(s.components.find((c) => c.ref === 'R2')!, '1', s.components.find((c) => c.ref === 'U1')!, '7', design);
    expect(before!).toBeGreaterThan(10);

    const result = revalidateDependents(s, 'U1', design);
    const after = gap(result.state.components.find((c) => c.ref === 'R2')!, '1', result.state.components.find((c) => c.ref === 'U1')!, '7', design);
    expect(after!).toBeLessThanOrEqual(10);
    expect(result.changed.some((c) => c.ref === 'R2')).toBe(true);
  });

  it('2. rationales des dependants recalculees', async () => {
    const { design, state } = await fixture();
    let s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 100, 'U1', true);
    s = markFixed(s, 'C2', { xMm: 13.31, yMm: 4.19, rotationDeg: 0 }, 70, 'ancienne rationale', true);
    const result = revalidateDependents(s, 'U1', design);
    const c2 = result.state.components.find((c) => c.ref === 'C2')!;
    expect(c2.rationale).toContain('cascade_revalidated');
  });

  it('3. compose non reference : aucune cascade', async () => {
    const { design, state } = await fixture();
    const result = revalidateDependents(state, 'R3', design);
    expect(result.changed).toEqual([]);
    expect(result.state).toBe(state);
  });

  it('4. dependant non fixed : ignore', async () => {
    const { design, state } = await fixture();
    const s = markFixed(state, 'U1', { xMm: 50, yMm: 50, rotationDeg: 0 }, 100, 'U1', true);
    const result = revalidateDependents(s, 'U1', design);
    expect(result.changed).toEqual([]);
  });
});
