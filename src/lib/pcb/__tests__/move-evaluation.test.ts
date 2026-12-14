import { describe, expect, it } from 'vitest';
import {
  AUTO_ADJUST_THRESHOLD,
  evaluateMove,
  findBestAutoAdjustCandidate,
  generateCandidates,
  isAutoAdjustEnabled,
  isSpatialBlock,
  MANUAL_THRESHOLD,
} from '../move-evaluation';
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

describe('helpers Phase C (correction auto)', () => {
  it('8. isSpatialBlock distingue spatial et logique', () => {
    expect(isSpatialBlock(['Clearance bord : 0.5 mm'])).toBe(true);
    expect(isSpatialBlock(['Chevauchement avec R2'])).toBe(true);
    expect(isSpatialBlock(['Routabilité locale : congestion 90 %'])).toBe(true);
    expect(isSpatialBlock(['Anchor déplacé : U1'])).toBe(true);
    expect(isSpatialBlock(['Parsing échoué: JSON invalide'])).toBe(false);
    expect(isSpatialBlock(['Régression détectée : court-circuit U1.1/U1.2'])).toBe(false);
    expect(isSpatialBlock([])).toBe(false);
  });

  it('9. generateCandidates respecte rayon, grille et plafond', () => {
    const board = { originX: 0, originY: 0, widthMm: 100, heightMm: 80 };
    const candidates = generateCandidates(
      { x: 50, y: 40 },
      board,
      { radiusMm: 3, stepMm: 0.25, maxCandidates: 200 },
    );
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.length).toBeLessThanOrEqual(200);
    for (const c of candidates) {
      expect(Math.hypot(c.x - 50, c.y - 40)).toBeLessThanOrEqual(3 + 1e-9);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThanOrEqual(100);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThanOrEqual(80);
    }
  });

  it('10. generateCandidates borne au plateau (centre sur le bord)', () => {
    const board = { originX: 0, originY: 0, widthMm: 100, heightMm: 80 };
    const candidates = generateCandidates({ x: 1, y: 1 }, board);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((c) => c.x >= 0 && c.y >= 0)).toBe(true);
  });

  it('11. findBestAutoAdjustCandidate ne retient qu un candidat valide >= 80', () => {
    const result = findBestAutoAdjustCandidate({
      componentRef: 'R1',
      components: COMPONENTS,
      adopted: ADOPTED,
      nets: NETS,
    });
    if (result) {
      expect(result.score).toBeGreaterThanOrEqual(AUTO_ADJUST_THRESHOLD);
      expect(Math.hypot(result.position.x - 20, result.position.y - 20)).toBeLessThanOrEqual(3 + 1e-9);
    }
  });

  it('12. isAutoAdjustEnabled : flag OFF par defaut, ON seulement si "true"', () => {
    expect(isAutoAdjustEnabled({} as NodeJS.ProcessEnv)).toBe(false);
    expect(isAutoAdjustEnabled({ PARTIVA_MGF_AUTO_ADJUST: 'true' } as NodeJS.ProcessEnv)).toBe(true);
    expect(isAutoAdjustEnabled({ PARTIVA_MGF_AUTO_ADJUST: '1' } as NodeJS.ProcessEnv)).toBe(false);
  });
});
