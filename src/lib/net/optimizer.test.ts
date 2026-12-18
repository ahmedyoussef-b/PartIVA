import { describe, expect, it } from 'vitest';
import { optimizeNetlist } from './optimizer';

describe('E.3-s / optimizeNetlist (heuristique locale)', () => {
  it('avant/après mesurable: déduplique et fusionne même nom sans créer de conflit', () => {
    const input = [
      { name: 'GND', pins: ['U1.1', 'C1.2', 'U1.1'] },
      { name: 'gnd', pins: ['C2.2'] },
      { name: 'VCC', pins: ['U1.8', 'C1.1'] },
      { name: '', pins: ['U1.2'] },
      { name: 'SIG', pins: [] },
    ];
    const { nets, report } = optimizeNetlist(input);
    expect(report.before).toEqual({ netCount: 5, pinCount: 7, duplicatePins: 1, emptyNets: 2 });
    expect(report.after.netCount).toBe(2);
    expect(report.after.emptyNets).toBe(0);
    expect(report.after.duplicatePins).toBe(0);
    expect(report.changed).toBe(true);
    expect(nets.find((n) => n.name === 'GND')?.pins).toEqual(['C1.2', 'C2.2', 'U1.1']);
    expect(report.actions.join(' ')).toContain('merge:GND');
    expect(report.method).toBe('heuristic-local');
  });

  it('ne fusionne pas des nets de noms différents (contrainte dure)', () => {
    const input = [
      { name: 'VCC', pins: ['U1.8'] },
      { name: 'GND', pins: ['U1.1'] },
    ];
    const { nets, report } = optimizeNetlist(input);
    expect(report.changed).toBe(false);
    expect(nets).toHaveLength(2);
  });
});
