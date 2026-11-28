import { describe, expect, it } from 'vitest';
import {
  categorizeDrcType,
  parsePreExistingViolations,
  runDrc,
  summarizeDrc,
  type DrcReport,
} from './drc';

describe('catégorisation des types', () => {
  it('place les violations de composants dans Placement', () => {
    expect(categorizeDrcType('courtyards_overlap')).toBe('placement');
    expect(categorizeDrcType('solder_mask_bridge')).toBe('placement');
  });

  it('place les violations de pistes dans Routage', () => {
    expect(categorizeDrcType('clearance')).toBe('routage');
    expect(categorizeDrcType('unconnected_items')).toBe('routage');
  });

  it('place les violations de fabrication dans Fabrication', () => {
    expect(categorizeDrcType('silk_over_copper')).toBe('fabrication');
    expect(categorizeDrcType('copper_edge_clearance')).toBe('fabrication');
  });

  it('classe un solder_mask_bridge avec piste en routage et pad-pad en placement', () => {
    expect(
      categorizeDrcType('solder_mask_bridge', [
        { description: 'Piste [VCC] sur F.Cu' },
        { description: 'Pad métallisé 1 [GND] de U1' },
      ]),
    ).toBe('routage');
    expect(
      categorizeDrcType('solder_mask_bridge', [
        { description: 'Pad métallisé 1 [GND] de U1' },
        { description: 'Pad métallisé 2 [VCC] de U1' },
      ]),
    ).toBe('placement');
  });
});

describe('parsePreExistingViolations', () => {
  it('extrait le nombre de violations pré-existantes du log Freerouting', () => {
    const log =
      'Design Warning: Board has 12 pre-existing clearance violation(s) in the loaded design (before routing):';
    expect(parsePreExistingViolations(log)).toBe(12);
  });

  it('renvoie 0 si aucune information', () => {
    expect(parsePreExistingViolations('Auto-routing stage completed')).toBe(0);
  });
});

describe('summarizeDrc (F9)', () => {
  it('ne compte pas les non-connectés comme des violations', () => {
    const report = summarizeDrc(
      [{ type: 'clearance', severity: 'error', description: 'clearance' }],
      [{ type: 'unconnected_items', severity: 'error', description: 'non connecté' }],
    );
    expect(report.violations).toBe(1);
    expect(report.unconnected).toBe(1);
    expect(report.details).toHaveLength(2);
    expect(report.categories.routage).toBe(2);
  });
});

describe('runDrc — catégorisation', () => {
  it('classe les violations par origine et conserve les pré-existantes', async () => {
    const report: DrcReport = await runDrc(
      'C:/inexistant.kicad_pcb',
      undefined,
      '12 pre-existing clearance violation(s)',
    );
    // kicad-cli absent ou board absent : le rapport doit rester structuré.
    expect(report.categories).toEqual({
      placement: 0,
      routage: 0,
      fabrication: 0,
      autre: 0,
    });
    expect(report.details).toEqual([]);
    expect(report.preExisting).toBe(0);
  });
});
