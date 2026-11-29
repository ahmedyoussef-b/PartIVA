import { describe, expect, it } from 'vitest';
import { computeViewFrame, toScene, type BoardFrame } from './view3d-frame';

const board: BoardFrame = { widthMm: 100, heightMm: 80, originX: 100, originY: 100 };

describe('toScene', () => {
  it('centre le plateau même avec une origine KiCad non nulle', () => {
    expect(toScene(150, 140, board)).toEqual([0, 0, 0]);
    expect(toScene(100, 100, board)).toEqual([-10, 0, -8]);
    expect(toScene(200, 180, board)).toEqual([10, 0, 8]);
  });

  it('ne décale pas les composants hors plateau', () => {
    const [x, , z] = toScene(150, 140, board);
    expect(Math.abs(x)).toBeLessThan(0.001);
    expect(Math.abs(z)).toBeLessThan(0.001);
  });
});

describe('computeViewFrame', () => {
  it('vise le centre et place la caméra à distance du plus grand côté', () => {
    const frame = computeViewFrame(board, [
      { x: 150, y: 140 },
      { x: 180, y: 120 },
    ]);
    expect(frame.center).toEqual([0, 0, 0]);
    expect(frame.target).toEqual([0, 0, 0]);
    expect(frame.radius).toBeGreaterThan(0);
    expect(frame.camera[1]).toBeGreaterThan(0);
    expect(frame.camera[0]).toBeGreaterThan(0);
    expect(frame.camera[2]).toBeGreaterThan(0);
  });

  it('recentre aussi sur un composant hors du plateau', () => {
    const frame = computeViewFrame(board, [{ x: 260, y: 140 }]);
    expect(frame.center[0]).toBeGreaterThan(0);
    expect(frame.camera[0]).toBeGreaterThan(frame.center[0]);
  });

  it('élève la cible en vue éclatée', () => {
    expect(computeViewFrame(board, [], true).target[1]).toBe(1);
  });
});
