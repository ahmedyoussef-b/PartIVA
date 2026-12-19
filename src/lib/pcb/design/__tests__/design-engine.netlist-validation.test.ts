import { describe, expect, it } from 'vitest';
import { assertDesignNetlistValid, validateLlmNetlist } from '../design-engine';

type Netlist = Parameters<typeof validateLlmNetlist>[0];

const nl = (x: unknown) => x as Netlist;

describe('validateLlmNetlist / D-DESIGN-LLM-FLAKY', () => {
  it('rejette un netlist vide (0 composants / 0 nets)', () => {
    const r = validateLlmNetlist(nl({ components: [], nets: [], connections: [], notes: [] }));
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('too_few_components');
  });

  it('rejette un netlist avec composants mais 0 nets', () => {
    const r = validateLlmNetlist(nl({
      components: [{ ref: 'U1', name: 'U1' }, { ref: 'R1', name: 'R1' }, { ref: 'C1', name: 'C1' }],
      nets: [],
      connections: [],
      notes: [],
    }));
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('too_few_nets');
  });

  it('rejette sans alimentation/masse', () => {
    const r = validateLlmNetlist(nl({
      components: [{ ref: 'U1', name: 'U1' }, { ref: 'R1', name: 'R1' }, { ref: 'C1', name: 'C1' }],
      nets: [{ name: 'SIG1', type: 'signal', pins: ['U1.1', 'R1.1'] }, { name: 'SIG2', type: 'signal', pins: ['R1.2', 'C1.1'] }],
      connections: [],
      notes: [],
    }));
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('missing_power_or_gnd');
  });

  it('accepte un netlist minimal valide (power+gnd+refs connus)', () => {
    const r = validateLlmNetlist(nl({
      components: [{ ref: 'U1', name: 'U1' }, { ref: 'R1', name: 'R1' }, { ref: 'C1', name: 'C1' }],
      nets: [
        { name: 'VCC', type: 'power', pins: ['U1.1', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.2', 'C1.2'] },
      ],
      connections: [],
      notes: [],
    }));
    expect(r.ok).toBe(true);
  });
});

describe('assertDesignNetlistValid / D-DESIGN-LLM-FLAKY', () => {
  it('jette une erreur explicite pour netlist 0 nets (ne pas persister DESIGN1 invalide)', () => {
    expect(() => assertDesignNetlistValid(nl({
      components: [{ ref: 'U1', name: 'U1' }, { ref: 'R1', name: 'R1' }, { ref: 'C1', name: 'C1' }],
      nets: [],
      connections: [],
      notes: [],
    }))).toThrowError(/DESIGN1_INVALID_NETLIST:too_few_nets/);
  });

  it('ne jette pas pour netlist minimal valide', () => {
    expect(() => assertDesignNetlistValid(nl({
      components: [{ ref: 'U1', name: 'U1' }, { ref: 'R1', name: 'R1' }, { ref: 'C1', name: 'C1' }],
      nets: [
        { name: 'VCC', type: 'power', pins: ['U1.1', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.2', 'C1.2'] },
      ],
      connections: [],
      notes: [],
    }))).not.toThrow();
  });
});
