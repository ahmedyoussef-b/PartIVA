import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./kicad-footprints', () => ({
  getFootprintSize: vi.fn(),
}));

import { getFootprintSize } from './kicad-footprints';
import { resolveFootprintSize } from './footprint-size-resolver';

describe('resolveFootprintSize', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('retourne dimensions réelles quand getFootprintSize est disponible', () => {
    vi.mocked(getFootprintSize).mockReturnValue({ widthMm: 6, heightMm: 6 });
    const r = resolveFootprintSize('Lib:SomePart');
    expect(getFootprintSize).toHaveBeenCalledWith('Lib', 'SomePart', undefined);
    expect(r).toEqual({ widthMm: 6, heightMm: 6, source: 'real' });
  });

  it('fallback heuristique quand getFootprintSize retourne null', () => {
    vi.mocked(getFootprintSize).mockReturnValue(null);
    const r = resolveFootprintSize('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm');
    expect(r).toEqual({ widthMm: 5.2, heightMm: 5.2, source: 'heuristic' });
  });

  it('retourne default 2x2 pour undefined (heuristique)', () => {
    vi.mocked(getFootprintSize).mockReturnValue(null);
    const r = resolveFootprintSize(undefined);
    expect(getFootprintSize).not.toHaveBeenCalled();
    expect(r).toEqual({ widthMm: 2, heightMm: 2, source: 'heuristic' });
  });

  it('useReal false => heuristique directe sans appel getFootprintSize', () => {
    const r = resolveFootprintSize('Package_DIP:DIP-8_W7.62mm', { useReal: false });
    expect(getFootprintSize).not.toHaveBeenCalled();
    expect(r).toEqual({ widthMm: 10, heightMm: 5, source: 'heuristic' });
  });

  it('footprint sans ":" => fallback heuristique', () => {
    const r = resolveFootprintSize('DIP-8');
    expect(getFootprintSize).not.toHaveBeenCalled();
    expect(r).toEqual({ widthMm: 10, heightMm: 5, source: 'heuristic' });
  });
});
