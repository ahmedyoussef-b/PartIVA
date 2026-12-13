import { describe, expect, it } from 'vitest';
import { estimateFootprintSize, verifyPlacement, type PlacementCandidate } from '../placement-verify';
import type { AdoptedFlux } from '../adopted-flux';

const ADOPTED: AdoptedFlux = {
  projectId: 'p1',
  runId: 'mfg-1',
  components: [
    { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8', xMm: 10, yMm: 10, rotationDeg: 0 },
    { ref: 'R1', name: 'Resistor', footprint: 'Resistor_SMD:R_0603_1608Metric', xMm: 30, yMm: 30, rotationDeg: 0 },
    { ref: 'R2', name: 'Capacitor', footprint: 'Capacitor_SMD:C_0603_1608Metric', xMm: 50, yMm: 50, rotationDeg: 0 },
  ],
  board: { originX: 0, originY: 0, widthMm: 100, heightMm: 80 },
  anchors: ['U1'],
  adoptedAt: '2026-12-13T00:00:00.000Z',
};

const VALID: PlacementCandidate[] = [
  { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 },
  { ref: 'R1', xMm: 30, yMm: 30, rotationDeg: 0 },
  { ref: 'R2', xMm: 50, yMm: 50, rotationDeg: 0 },
];

describe('verifyPlacement', () => {
  it('1. placement valide -> ok:true, errors:[]', () => {
    const r = verifyPlacement(VALID, ADOPTED);
    expect(r.ok).toBe(true);
    expect(r.errors).toEqual([]);
  });

  it('2. composant manquant', () => {
    const r = verifyPlacement(VALID.filter((p) => p.ref !== 'R1'), ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Composant manquant : R1');
  });

  it('3. composant en trop', () => {
    const r = verifyPlacement([...VALID, { ref: 'R99', xMm: 80, yMm: 70, rotationDeg: 0 }], ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Composant inconnu : R99');
  });

  it('4. doublon', () => {
    const r = verifyPlacement([...VALID, { ref: 'R1', xMm: 70, yMm: 70, rotationDeg: 0 }], ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Composant en double : R1');
  });

  it('5. hors-cadre', () => {
    const proposed = VALID.map((p) => (p.ref === 'R1' ? { ...p, xMm: 150, yMm: 25 } : p));
    const r = verifyPlacement(proposed, ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Hors-cadre : R1 (x=150, y=25)');
  });

  it('6. chevauchement', () => {
    const proposed = VALID.map((p) => (p.ref === 'R2' ? { ...p, xMm: 30, yMm: 30 } : p));
    const r = verifyPlacement(proposed, ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Chevauchement : R1 et R2');
  });

  it('7. anchor deplace', () => {
    const proposed = VALID.map((p) => (p.ref === 'U1' ? { ...p, xMm: 11 } : p));
    const r = verifyPlacement(proposed, ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors).toContain('Anchor déplacé : U1');
  });

  it('8. anchor deplace de 0.005mm -> tolere (0.01)', () => {
    const proposed = VALID.map((p) => (p.ref === 'U1' ? { ...p, xMm: 10.005 } : p));
    const r = verifyPlacement(proposed, ADOPTED);
    expect(r.ok).toBe(true);
  });

  it('9. placement vide -> ok:false (composants manquants)', () => {
    const r = verifyPlacement([], ADOPTED);
    expect(r.ok).toBe(false);
    expect(r.errors.length).toBeGreaterThan(0);
  });
});

describe('estimateFootprintSize', () => {
  it('10. DIP-8 -> 10x5', () => {
    expect(estimateFootprintSize('Package_DIP:DIP-8')).toEqual({ widthMm: 10, heightMm: 5 });
  });

  it('11. undefined -> 2x2', () => {
    expect(estimateFootprintSize(undefined)).toEqual({ widthMm: 2, heightMm: 2 });
  });

  it('12. R_0603 -> 1.6x0.8', () => {
    expect(estimateFootprintSize('Resistor_SMD:R_0603_1608Metric')).toEqual({
      widthMm: 1.6,
      heightMm: 0.8,
    });
  });
});
