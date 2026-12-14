import { describe, expect, it } from 'vitest';
import { AUTO_ADJUST_THRESHOLD, evaluateMove, MANUAL_THRESHOLD } from '../move-evaluation';
import type { AdoptedFlux } from '../adopted-flux';

const ADOPTED: AdoptedFlux = {
  projectId: 'p1',
  runId: 'mfg-1',
  components: [
    { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8', xMm: 50, yMm: 40, rotationDeg: 0 },
    { ref: 'R1', name: 'Resistor', footprint: 'Resistor_SMD:R_0603_1608Metric', xMm: 20, yMm: 20, rotationDeg: 0 },
    { ref: 'J1', name: 'Connector', footprint: 'Connector:PinHeader', xMm: 5, yMm: 5, rotationDeg: 0 },
  ],
  board: { originX: 0, originY: 0, widthMm: 100, heightMm: 80 },
  anchors: ['J1'],
  adoptedAt: '2026-12-14T00:00:00.000Z',
};

const COMPONENTS = [
  { ref: 'U1', xMm: 50, yMm: 40, rotationDeg: 0 },
  { ref: 'R1', xMm: 20, yMm: 20, rotationDeg: 0 },
  { ref: 'J1', xMm: 5, yMm: 5, rotationDeg: 0 },
];

const NETS = [
  { name: 'VCC', pins: ['U1.8', 'R1.1'] },
  { name: 'GND', pins: ['U1.1', 'R1.2'] },
  { name: 'OUT', pins: ['U1.3', 'R1.1'] },
];

describe('evaluateMove (Phase C)', () => {
  it('1. position sure -> score eleve et valide', () => {
    const r = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 30, y: 30 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'manual',
    });
    expect(r.score).toBeGreaterThanOrEqual(MANUAL_THRESHOLD);
    expect(r.decision).toBe('validated');
    expect(r.criteria).toHaveLength(5);
  });

  it('2. chevauchement -> critere overlap a 0 et rejet', () => {
    const r = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 50, y: 40 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'manual',
    });
    expect(r.criteria.find((c) => c.id === 'overlap')?.score).toBe(0);
    expect(r.decision).toBe('rejected');
  });

  it('3. anchor deplace -> critere anchors a 0', () => {
    const r = evaluateMove({
      componentRef: 'J1',
      newPosition: { x: 60, y: 60 },
      components: COMPONENTS,
      adopted: ADOPTED,
      mode: 'manual',
    });
    expect(r.criteria.find((c) => c.id === 'anchors')?.score).toBe(0);
  });

  it('4. hors cadre -> clearance penalisee', () => {
    const r = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: -5, y: 20 },
      components: COMPONENTS,
      adopted: ADOPTED,
      mode: 'manual',
    });
    expect(r.criteria.find((c) => c.id === 'clearance')?.score).toBeLessThan(100);
  });

  it('5. seuils manual 70 / auto 80', () => {
    expect(MANUAL_THRESHOLD).toBe(70);
    expect(AUTO_ADJUST_THRESHOLD).toBe(80);
    const manual = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 30, y: 30 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'manual',
    });
    const auto = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 30, y: 30 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'auto-adjust',
    });
    expect(auto.score).toBe(manual.score);
    if (auto.score < AUTO_ADJUST_THRESHOLD) expect(auto.decision).toBe('rejected');
  });

  it('6. rejet manuel -> suggestion eventuelle toujours >= seuil', () => {
    const r = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 50, y: 40 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'manual',
    });
    expect(r.decision).toBe('rejected');
    if (r.suggestion) expect(r.suggestion.score).toBeGreaterThanOrEqual(MANUAL_THRESHOLD);
  });

  it('7. mode auto-adjust ne produit jamais de suggestion', () => {
    const r = evaluateMove({
      componentRef: 'R1',
      newPosition: { x: 50, y: 40 },
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
      mode: 'auto-adjust',
    });
    expect(r.suggestion).toBeUndefined();
  });
});
