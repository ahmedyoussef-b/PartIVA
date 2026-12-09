import { describe, expect, it } from 'vitest';
import type { Design1 } from './design/types';
import { diffBoardVsDesign } from './board-design-diff';

function designWith(components: Array<{ ref: string; name: string; value?: string; footprint?: string }>): Design1 {
  return {
    id: 'test-project',
    projectId: 'test-project',
    projectName: 'Test',
    version: 1,
    status: 'draft',
    generatedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    netlist: { components, nets: [], connections: [], notes: [] },
  } as unknown as Design1;
}

function boardWith(components: Array<{ reference: string; value?: string; footprint?: string }>) {
  return { components };
}

describe('diffBoardVsDesign — comparaison composants DESIGN1 ↔ board', () => {
  it('1. board et DESIGN1 identiques → aucun écart', () => {
    const result = diffBoardVsDesign(
      designWith([
        { ref: 'U1', name: 'NE555', value: 'NE555', footprint: 'Package_DIP:DIP-8_W7.62mm' },
      ]),
      boardWith([
        { reference: 'U1', value: 'NE555', footprint: 'Package_DIP:DIP-8_W7.62mm' },
      ]),
    );
    expect(result).toEqual({ missing: [], extra: [], mismatches: [] });
  });

  it('2. ref DESIGN1 absent du board → missing contient la ref', () => {
    const result = diffBoardVsDesign(
      designWith([
        { ref: 'U1', name: 'NE555', footprint: 'DIP-8' },
        { ref: 'R1', name: 'Resistor 1k', footprint: 'R_Axial' },
      ]),
      boardWith([{ reference: 'U1', value: 'NE555', footprint: 'DIP-8' }]),
    );
    expect(result.missing).toEqual(['R1']);
    expect(result.extra).toEqual([]);
  });

  it('3. ref board absente du DESIGN1 → extra contient la ref', () => {
    const result = diffBoardVsDesign(
      designWith([{ ref: 'U1', name: 'NE555', footprint: 'DIP-8' }]),
      boardWith([
        { reference: 'U1', value: 'NE555', footprint: 'DIP-8' },
        { reference: 'X1', value: 'Quartz', footprint: 'HC49' },
      ]),
    );
    expect(result.extra).toEqual(['X1']);
    expect(result.missing).toEqual([]);
  });

  it('4. même ref, value différente → mismatches contient field=value', () => {
    const result = diffBoardVsDesign(
      designWith([{ ref: 'R1', name: 'Resistor 1k', value: '1k', footprint: 'R_Axial' }]),
      boardWith([{ reference: 'R1', value: '2k2', footprint: 'R_Axial' }]),
    );
    expect(result.mismatches).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ref: 'R1', field: 'value', designValue: '1k', boardValue: '2k2' }),
      ]),
    );
  });

  it('5. même ref, name ET footprint différents → 2 entrées mismatches', () => {
    const result = diffBoardVsDesign(
      designWith([{ ref: 'U1', name: 'NE555', footprint: 'DIP-8' }]),
      boardWith([{ reference: 'U1', value: 'LM555', footprint: 'SOIC-8' }]),
    );
    expect(result.mismatches.map((m) => m.field)).toEqual(['footprint', 'name']);
    expect(result.mismatches).toHaveLength(2);
  });

  it('6. casse différente (u1 vs U1) → aucun faux positif', () => {
    const result = diffBoardVsDesign(
      designWith([{ ref: 'u1', name: 'NE555', footprint: 'DIP-8' }]),
      boardWith([{ reference: 'U1', value: 'NE555', footprint: 'DIP-8' }]),
    );
    expect(result).toEqual({ missing: [], extra: [], mismatches: [] });
  });
});
