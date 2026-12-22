import { describe, expect, it } from 'vitest';
import { mergeNetsConservative } from './nets-persist';

describe('mergeNetsConservative (du: B/C/B)', () => {
  it('cas 1 - board seul (aucun net manuel) => nets board persistés', () => {
    const boardNets = [
      { name: 'GND', pins: ['U1.1', 'R1.2'], source: 'board' },
      { name: 'VCC', pins: ['U1.3'], source: 'board' },
    ];

    const result = mergeNetsConservative(boardNets, []);

    expect(result.toPersist).toEqual([
      { name: 'GND', pins: ['U1.1', 'R1.2'], source: 'board' },
      { name: 'VCC', pins: ['U1.3'], source: 'board' },
    ]);
    expect(result.conflicts).toEqual([]);
    expect(result.manualPreserved).toBe(0);
    expect(result.boardSeeded).toBe(2);
  });

  it('cas 2 - manuel seul (aucun net board) => nets manuels conservés, rien à seeder', () => {
    const manualNets = [
      { name: 'GND', pins: ['U1.1'], source: 'manual' },
      { name: 'SIG', pins: ['U2.1'], source: 'manual' },
    ];

    const result = mergeNetsConservative([], manualNets);

    expect(result.toPersist).toEqual([]);
    expect(result.conflicts).toEqual([]);
    expect(result.manualPreserved).toBe(2);
    expect(result.boardSeeded).toBe(0);
  });

  it('cas 3 - board + manuel disjoints => union (board seedé, manuel conservé)', () => {
    const boardNets = [
      { name: 'GND', pins: ['U1.1', 'R1.2'], source: 'board' },
    ];
    const manualNets = [
      { name: 'VCC', pins: ['U1.3'], source: 'manual' },
    ];

    const result = mergeNetsConservative(boardNets, manualNets);

    expect(result.toPersist).toEqual([
      { name: 'GND', pins: ['U1.1', 'R1.2'], source: 'board' },
    ]);
    expect(result.conflicts).toEqual([]);
    expect(result.manualPreserved).toBe(1);
    expect(result.boardSeeded).toBe(1);
  });

  it('cas 4 - board + manuel en conflit (même pin, noms différents) => manuel conservé, conflit signalé, board non persisté', () => {
    const boardNets = [
      { name: 'NET_BOARD', pins: ['U1.1', 'R1.1'], source: 'board' },
    ];
    const manualNets = [
      { name: 'NET_MANUAL', pins: ['U1.1'], source: 'manual' },
    ];

    const result = mergeNetsConservative(boardNets, manualNets);

    expect(result.toPersist).toEqual([]);
    expect(result.manualPreserved).toBe(1);
    expect(result.boardSeeded).toBe(0);
    expect(result.conflicts).toEqual([
      { pin: 'U1.1', boardNet: 'NET_BOARD', manualNet: 'NET_MANUAL' },
    ]);
  });
});
