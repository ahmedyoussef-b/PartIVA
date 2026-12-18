import { describe, expect, it } from 'vitest';
import { validateLlmNetlist } from '@/lib/pcb/design/design-engine';

describe('E.3-u-bis / validateLlmNetlist (appel direct)', () => {
  it('cas valide: netlist minimale cohérente -> ok', () => {
    const result = validateLlmNetlist({
      components: [
        { ref: 'U1', name: 'NE555', value: 'NE555', footprint: 'DIP-8', role: 'timer' },
        { ref: 'R1', name: 'R', value: '1k', footprint: '0805', role: 'res' },
        { ref: 'C1', name: 'C', value: '100nF', footprint: '0805', role: 'decoupling' },
      ],
      nets: [
        { name: 'VCC_5V', type: 'power', pins: ['U1.8', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'C1.2'] },
      ],
      notes: [],
    });
    expect(result).toEqual({ ok: true });
  });

  it('cas invalide: net power absent + ref inconnue -> erreur', () => {
    const missingPower = validateLlmNetlist({
      components: [
        { ref: 'U1', name: 'NE555', value: 'NE555', footprint: 'DIP-8', role: 'timer' },
        { ref: 'R1', name: 'R', value: '1k', footprint: '0805', role: 'res' },
        { ref: 'C1', name: 'C', value: '100nF', footprint: '0805', role: 'decoupling' },
      ],
      nets: [
        { name: 'SIG', type: 'signal', pins: ['U1.3', 'R1.2'] },
        { name: 'SIG2', type: 'signal', pins: ['U1.2', 'C1.1'] },
      ],
      notes: [],
    });
    expect(missingPower.ok).toBe(false);
    expect(missingPower.reason).toBe('missing_power_or_gnd');

    const unknownRef = validateLlmNetlist({
      components: [
        { ref: 'U1', name: 'NE555', value: 'NE555', footprint: 'DIP-8', role: 'timer' },
        { ref: 'R1', name: 'R', value: '1k', footprint: '0805', role: 'res' },
        { ref: 'C1', name: 'C', value: '100nF', footprint: '0805', role: 'decoupling' },
      ],
      nets: [
        { name: 'VCC_5V', type: 'power', pins: ['U1.8', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'X9.2'] },
      ],
      notes: [],
    });
    expect(unknownRef).toEqual({ ok: false, reason: 'unknown_pin_refs' });
  });
});
