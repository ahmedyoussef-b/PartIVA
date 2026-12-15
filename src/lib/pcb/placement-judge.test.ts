import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './design/types';
import { buildPlacementState } from './placement-state';
import { buildPlacementVerdict } from './placement-judge';
import { synthesizeAdopted } from './place-component';
import {
  computeAllLocalScores,
  estimateRoutability,
  type NetPinMapEntry,
} from './placement-verify';

async function fixture() {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
      'utf8',
    ),
  ) as Design1;
  const state = buildPlacementState(design.netlist, design.placement, {
    originX: 0,
    originY: 0,
    widthMm: 70,
    heightMm: 55,
  });
  return { design, state };
}

const u1 = { ref: 'U1', xMm: 50, yMm: 50, rotationDeg: 0 };

describe('buildPlacementVerdict (Etape D - juge deterministe)', () => {
  it('1. C2.1 a 4 mm de U1.8 -> accepte, rationale FR sur le placement', async () => {
    const { design, state } = await fixture();
    const verdict = buildPlacementVerdict(
      { ref: 'C2', xMm: 60.31, yMm: 46.19, rotationDeg: 0 },
      [u1],
      design,
      state,
    );
    expect(verdict.accepted).toBe(true);
    expect(verdict.rejectCode).toBeNull();
    expect(verdict.rationale).toContain('C2');
    expect(verdict.rationale).toContain('U1');
    expect(verdict.rationale).toContain('HPWL');
    expect(verdict.rationale).toContain('accepté');
  });

  it('2. C2.1 a 6 mm de U1.8 -> rejete design_rule_violated', async () => {
    const { design, state } = await fixture();
    const verdict = buildPlacementVerdict(
      { ref: 'C2', xMm: 62.31, yMm: 46.19, rotationDeg: 0 },
      [u1],
      design,
      state,
    );
    expect(verdict.accepted).toBe(false);
    expect(verdict.rejectCode).toBe('design_rule_violated');
    expect(verdict.rationale).toContain('decoupling_distance');
  });

  it('3. candidat hors cadre -> rejete quality_rejected', async () => {
    const { design, state } = await fixture();
    const verdict = buildPlacementVerdict(
      { ref: 'R1', xMm: 200, yMm: 200, rotationDeg: 0 },
      [],
      design,
      state,
    );
    expect(verdict.accepted).toBe(false);
    expect(verdict.rejectCode).toBe('quality_rejected');
    expect(verdict.rationale).toContain('hors du cadre');
  });

  it('4. rationale FR : jamais de netlist ni de CDC', async () => {
    const { design, state } = await fixture();
    for (const point of [
      { ref: 'C2', xMm: 60.31, yMm: 46.19, rotationDeg: 0 },
      { ref: 'C2', xMm: 62.31, yMm: 46.19, rotationDeg: 0 },
      { ref: 'R1', xMm: 200, yMm: 200, rotationDeg: 0 },
    ]) {
      const { rationale } = buildPlacementVerdict(point, [u1], design, state);
      expect(rationale.toLowerCase()).not.toContain('netlist');
      expect(rationale.toLowerCase()).not.toContain('cdc');
      expect(rationale).not.toMatch(/^[a-z]+ [a-z]+ in /);
    }
  });

  it('5. score = combinaison locale + routabilite + regles (pas le score local seul)', async () => {
    const { design, state } = await fixture();
    const candidate = { ref: 'C2', xMm: 60.31, yMm: 46.19, rotationDeg: 0 };
    const verdict = buildPlacementVerdict(candidate, [u1], design, state);
    const placed = [u1, candidate];
    const adopted = synthesizeAdopted(state, design);
    const nets: NetPinMapEntry[] = design.netlist.nets.map((n) => ({
      ref: n.name,
      connections: n.pins.map((p) => {
        const [component, pinNumber] = String(p).split('.');
        return { component: component ?? '', pin: pinNumber ?? '' };
      }),
    }));
    const local = computeAllLocalScores(placed, adopted, nets).find((s) => s.ref === 'C2')!.score;
    const rout = estimateRoutability(placed, adopted, nets);
    const expected = Math.round(
      (0.5 * local + 0.3 * Math.max(0, 100 - Math.min(100, rout.congestion * 100)) + 0.2 * 100) * 10,
    ) / 10;
    expect(verdict.score).toBe(expected);
  });
});
