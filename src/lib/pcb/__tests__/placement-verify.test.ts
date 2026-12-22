import { describe, expect, it, vi } from 'vitest';

vi.mock('../kicad-footprints', () => ({
  getFootprintSize: vi.fn(() => null),
}));
import {
  computeAllLocalScores,
  computeLocalScore,
  estimateFootprintSize,
  estimateRoutability,
  verifyPlacement,
  type PlacementCandidate,
} from '../placement-verify';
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

describe('computeLocalScore', () => {
  const ADOPTED_LOCAL: AdoptedFlux = {
    ...ADOPTED,
    components: [
      { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8', xMm: 10, yMm: 10, rotationDeg: 0 },
      { ref: 'R1', name: 'Resistor', footprint: 'Resistor_SMD:R_0603_1608Metric', xMm: 30, yMm: 30, rotationDeg: 0 },
      { ref: 'C1', name: 'Capacitor', footprint: 'Capacitor_SMD:C_0603_1608Metric', xMm: 50, yMm: 50, rotationDeg: 0 },
    ],
    anchors: ['U1'],
  };
  const NETS = [
    { ref: 'N1', connections: [{ component: 'U1', pin: '8' }, { component: 'R1', pin: '1' }] },
  ];
  const U1 = { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 };

  it('13. composant proche de son net (3.5mm) -> score > 80', () => {
    const r1 = { ref: 'R1', xMm: 10, yMm: 13.5, rotationDeg: 0 };
    const result = computeLocalScore(r1, [U1, r1], ADOPTED_LOCAL, NETS);
    expect(result.score).toBeGreaterThan(80);
    expect(result.reasons.join(' ')).toContain('proche de U1');
  });

  it('14. composant loin (15mm) -> penalite de distance (formule imposee : 100-10=90)', () => {
    const r1 = { ref: 'R1', xMm: 25, yMm: 10, rotationDeg: 0 };
    const result = computeLocalScore(r1, [U1, r1], ADOPTED_LOCAL, NETS);
    // -1/mm au-dela de 5mm, max -30 -> 15mm => -10
    expect(result.score).toBe(90);
    expect(result.reasons.join(' ')).toContain('eloigne de U1');
  });

  it('15. composant en chevauchement -> penalite -50 (formule imposee : 50)', () => {
    const r1 = { ref: 'R1', xMm: 10, yMm: 10, rotationDeg: 0 };
    const result = computeLocalScore(r1, [U1, r1], ADOPTED_LOCAL, NETS);
    // Formule imposee : base 100 - 50 = 50 (l'ordre annoncait < 30, incoherent avec -50)
    expect(result.score).toBe(50);
    expect(result.reasons.join(' ')).toContain('chevauchement avec U1');
  });

  it('16. condensateur a 3mm de son IC -> bonus decouplage, score > 90', () => {
    const local: AdoptedFlux = {
      ...ADOPTED_LOCAL,
      components: [
        { ref: 'U1', name: 'IC', footprint: 'Package_SO:SOIC-8_3.9x4.9mm_P1.27mm', xMm: 10, yMm: 10, rotationDeg: 0 },
        { ref: 'C1', name: 'Cap', footprint: 'Capacitor_SMD:C_0603_1608Metric', xMm: 10, yMm: 13, rotationDeg: 0 },
      ],
      anchors: [],
    };
    const u1 = { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 };
    const c1 = { ref: 'C1', xMm: 10, yMm: 13, rotationDeg: 0 };
    const result = computeLocalScore(c1, [u1, c1], local, [{ ref: 'N1', connections: [{ component: 'U1', pin: '1' }, { component: 'C1', pin: '1' }] }]);
    expect(result.score).toBeGreaterThan(90);
    expect(result.reasons.join(' ')).toContain('decouplage de U1');
  });

  it('17. composant hors-cadre -> score 0', () => {
    const r1 = { ref: 'R1', xMm: 150, yMm: 25, rotationDeg: 0 };
    const result = computeLocalScore(r1, [U1, r1], ADOPTED_LOCAL, NETS);
    expect(result.score).toBe(0);
    expect(result.reasons).toEqual(['hors-cadre']);
  });

  it('18. computeAllLocalScores retourne un score par composant', () => {
    const proposed = [
      U1,
      { ref: 'R1', xMm: 10, yMm: 13.5, rotationDeg: 0 },
      { ref: 'C1', xMm: 10, yMm: 13, rotationDeg: 0 },
    ];
    const all = computeAllLocalScores(proposed, ADOPTED_LOCAL, NETS);
    expect(all.map((s) => s.ref)).toEqual(['U1', 'R1', 'C1']);
    expect(all.every((s) => s.score >= 0 && s.score <= 100)).toBe(true);
  });
});

describe('estimateRoutability', () => {
  it('19. placement espace -> congestion < 0.5', () => {
    const placed = [
      { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 },
      { ref: 'R1', xMm: 90, yMm: 70, rotationDeg: 0 },
    ];
    const nets = [
      { ref: 'N1', connections: [{ component: 'U1', pin: '8' }, { component: 'R1', pin: '1' }] },
    ];
    const r = estimateRoutability(placed, ADOPTED, nets);
    expect(r.congestion).toBeLessThan(0.5);
    expect(r.totalWirelengthMm).toBe(140);
  });

  it('20. placement serre -> congestion > 0.8', () => {
    const placed = [
      { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 },
      { ref: 'R1', xMm: 12, yMm: 12, rotationDeg: 0 },
      { ref: 'R2', xMm: 13, yMm: 13, rotationDeg: 0 },
      { ref: 'R3', xMm: 14, yMm: 14, rotationDeg: 0 },
      { ref: 'R4', xMm: 15, yMm: 15, rotationDeg: 0 },
      { ref: 'R5', xMm: 16, yMm: 16, rotationDeg: 0 },
      { ref: 'R6', xMm: 17, yMm: 17, rotationDeg: 0 },
    ];
    const nets = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].map((ref, i) => ({
      ref: `N${i + 1}`,
      connections: [
        { component: 'U1', pin: '1' },
        { component: ref, pin: '1' },
      ],
    }));
    const r = estimateRoutability(placed, ADOPTED, nets);
    expect(r.congestion).toBeGreaterThan(0.8);
    expect(r.warnings.join(' ')).toContain('Congestion elevee');
  });

  it('21. net avec composant sans position -> warning, pas de crash', () => {
    const placed = [{ ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 }];
    const nets = [
      { ref: 'N1', connections: [{ component: 'U1', pin: '1' }, { component: 'X9', pin: '2' }] },
    ];
    const r = estimateRoutability(placed, ADOPTED, nets);
    expect(r.warnings.join(' ')).toContain('Net N1 ignore (composant X9 sans position)');
  });

  it('22. board vide (pas de nets) -> congestion 0', () => {
    const r = estimateRoutability([], ADOPTED, []);
    expect(r.congestion).toBe(0);
    expect(r.totalWirelengthMm).toBe(0);
  });

  it('23. seuil densite 0.7: 0.75 => warning, 0.65 => ok', () => {
    // board 100x80, grid 10 => cellule 10x8mm. capacity 10mm, threshold 0.7.
    const placed = [
      { ref: 'U1', xMm: 1, yMm: 1, rotationDeg: 0 },
      { ref: 'R1', xMm: 8.5, yMm: 1, rotationDeg: 0 },
      { ref: 'R2', xMm: 7.5, yMm: 1, rotationDeg: 0 },
    ];
    // densité 7.5mm / 10mm = 0.75 (> 0.7) => warning
    const warn = estimateRoutability(placed, ADOPTED, [
      { ref: 'N1', connections: [{ component: 'U1', pin: '1' }, { component: 'R1', pin: '1' }] },
    ]);
    expect(warn.maxDensity).toBeCloseTo(7.5, 1);
    expect(warn.warnings.join(' ')).toContain('Congestion elevee');

    // densité 6.5mm / 10mm = 0.65 (<= 0.7) => pas de warning
    const ok = estimateRoutability(placed, ADOPTED, [
      { ref: 'N2', connections: [{ component: 'U1', pin: '1' }, { component: 'R2', pin: '1' }] },
    ]);
    expect(ok.maxDensity).toBeCloseTo(6.5, 1);
    expect(ok.warnings).toEqual([]);
  });
});

describe('estimateFootprintSize - THT connus', () => {
  it('T2: THT connus du projet', () => {
    expect(estimateFootprintSize('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm')).toEqual({ widthMm: 5.2, heightMm: 5.2 });
    expect(estimateFootprintSize('Resistor_THT:R_Axial_DIN0207_L6.3mm_D2.5mm_P10.16mm_Horizontal')).toEqual({ widthMm: 11.8, heightMm: 2.7 });
    expect(estimateFootprintSize('Connector_PinHeader_2.54mm:PinHeader_1x02_P2.54mm_Vertical')).toEqual({ widthMm: 2.54, heightMm: 5.08 });
  });
});
