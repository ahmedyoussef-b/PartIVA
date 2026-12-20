import { describe, expect, it } from 'vitest';
import { normalizePinAlias, normalizePinAliases } from './pin-mapping';

describe('pin-mapping (D1 LED alias sourcé)', () => {
  it('mappe D1.K -> D1.1 et D1.A -> D1.2 (convention KiCad LED_THT: pad1 rect=cathode, pad2 circle=anode)', () => {
    expect(normalizePinAlias('D1.K')).toEqual({
      pin: 'D1.1',
      mapped: true,
      source:
        'KiCad LED_THT convention (LED_D5.0mm.kicad_mod): pad 1 rect=cathode(K), pad 2 circle=anode(A)',
    });
    expect(normalizePinAlias('D1.A')).toEqual({
      pin: 'D1.2',
      mapped: true,
      source:
        'KiCad LED_THT convention (LED_D5.0mm.kicad_mod): pad 1 rect=cathode(K), pad 2 circle=anode(A)',
    });
  });

  it('ne mappe pas les pins numériques ou refs non LED', () => {
    expect(normalizePinAlias('D1.1')).toEqual({ pin: 'D1.1', mapped: false, source: null });
    expect(normalizePinAlias('U1.3')).toEqual({ pin: 'U1.3', mapped: false, source: null });
    expect(normalizePinAlias('R3.2')).toEqual({ pin: 'R3.2', mapped: false, source: null });
  });

  it('normalizePinAliases normalise une liste et déduplique', () => {
    const r = normalizePinAliases(['R3.2', 'D1.A', 'D1.K', 'D1.A']);
    expect(r.pins).toEqual(['R3.2', 'D1.2', 'D1.1']);
    expect(r.mappings.map((m) => `${m.from}->${m.to}`)).toEqual(['D1.A->D1.2', 'D1.K->D1.1']);
  });
});
