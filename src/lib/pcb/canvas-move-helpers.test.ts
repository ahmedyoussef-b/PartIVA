import { describe, expect, it } from 'vitest';
import {
  buildMoveReportDetail,
  computeDraggedPosition,
  resolveMoveMode,
  shouldRollbackOnDecision,
} from './canvas-move-helpers';

describe('buildMoveReportDetail', () => {
  it('retourne les champs attendus (mode manual, suggestion présente)', () => {
    const detail = buildMoveReportDetail({
      ref: 'U1',
      from: { x: 1, y: 2 },
      to: { x: 3, y: 4 },
      score: 80,
      criteria: [{ id: 'clearance' }],
      decision: 'needs_review',
      suggestion: { x: 5, y: 6 },
      ai: { verdict: 'ok' },
      mode: 'manual',
    });

    expect(detail).toEqual({
      ref: 'U1',
      from: { x: 1, y: 2 },
      to: { x: 3, y: 4 },
      score: 80,
      criteria: [{ id: 'clearance' }],
      decision: 'needs_review',
      suggestion: { x: 5, y: 6 },
      ai: { verdict: 'ok' },
      mode: 'manual',
    });
  });

  it('préserve mode auto-adjust et accepte from null', () => {
    const detail = buildMoveReportDetail({
      ref: 'R1',
      from: null,
      to: { x: 10, y: 20 },
      score: null,
      criteria: [],
      decision: 'validated',
      suggestion: undefined,
      ai: null,
      mode: 'auto-adjust',
    });

    expect(detail.mode).toBe('auto-adjust');
    expect(detail.from).toBeNull();
    expect(detail.decision).toBe('validated');
    expect('suggestion' in detail).toBe(false);
  });

  it('transmet decision tel quel', () => {
    const detail = buildMoveReportDetail({
      ref: 'C1',
      from: { x: 0, y: 0 },
      to: { x: 1, y: 1 },
      score: 12,
      criteria: [],
      decision: 'rejected',
      suggestion: { x: 2, y: 2 },
      ai: null,
      mode: 'manual',
    });
    expect(detail.decision).toBe('rejected');
  });
});

describe('resolveMoveMode', () => {
  it("normalise les modes", () => {
    expect(resolveMoveMode('auto-adjust')).toBe('auto-adjust');
    expect(resolveMoveMode('manual')).toBe('manual');
    expect(resolveMoveMode(undefined)).toBe('manual');
    expect(resolveMoveMode('anything')).toBe('manual');
  });
});

describe('computeDraggedPosition', () => {
  it('additionne la position souris et l offset', () => {
    expect(computeDraggedPosition({ x: 10, y: 20 }, { x: 1, y: -2 })).toEqual({ x: 11, y: 18 });
  });

  it('supporte les offsets négatifs', () => {
    expect(computeDraggedPosition({ x: 5, y: 5 }, { x: -10, y: -3 })).toEqual({ x: -5, y: 2 });
  });
});

describe('shouldRollbackOnDecision', () => {
  it('ne rollback pas si validated', () => {
    expect(shouldRollbackOnDecision('validated')).toBe(false);
  });

  it('rollback pour les autres décisions', () => {
    expect(shouldRollbackOnDecision('needs_review')).toBe(true);
    expect(shouldRollbackOnDecision('rejected')).toBe(true);
    expect(shouldRollbackOnDecision('anything')).toBe(true);
  });
});
