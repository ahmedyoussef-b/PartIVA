import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./kicad-footprints', () => ({
  getFootprintSize: vi.fn(),
}));

import { getFootprintSize } from './kicad-footprints';
import { scoreMove } from './move-evaluation';
import type { AdoptedFlux } from './adopted-flux';

const adopted: AdoptedFlux = {
  projectId: 'p1',
  runId: 'r1',
  anchors: [],
  adoptedAt: '2026-01-01T00:00:00.000Z',
  board: { originX: 0, originY: 0, widthMm: 100, heightMm: 100 },
  components: [
    { ref: 'U1', name: 'U1', footprint: 'Package_DIP:DIP-8_W7.62mm', xMm: 20, yMm: 20, rotationDeg: 0 },
    { ref: 'R1', name: 'R1', footprint: 'Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal', xMm: 60, yMm: 60, rotationDeg: 0 },
  ],
};

const components = [
  { ref: 'U1', xMm: 20, yMm: 20, rotationDeg: 0 },
  { ref: 'R1', xMm: 60, yMm: 60, rotationDeg: 0 },
];

describe('scoreMove (D-MGF-MOVE-EMPREINTE-BBOX)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getFootprintSize).mockReturnValue(null); // fallback heuristique déterministe
  });

  it('détecte un chevauchement quand le composant déplacé recouvre un autre', () => {
    const r = scoreMove({
      componentRef: 'R1',
      newPosition: { x: 20, y: 20 }, // sur U1
      components,
      adopted,
      mode: 'manual',
    });
    const overlap = r.criteria.find((c) => c.id === 'overlap');
    expect(overlap?.score).toBe(0);
    expect(overlap?.explanation).toContain('Chevauchement');
  });

  it('pas de chevauchement quand le composant est éloigné', () => {
    const r = scoreMove({
      componentRef: 'R1',
      newPosition: { x: 70, y: 70 },
      components,
      adopted,
      mode: 'manual',
    });
    const overlap = r.criteria.find((c) => c.id === 'overlap');
    expect(overlap?.score).toBe(100);
    expect(overlap?.explanation).toContain('aucun');
  });
});
