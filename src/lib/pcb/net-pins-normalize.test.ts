import { describe, expect, it } from 'vitest';
import { normalizeNetPins } from './net-pins-normalize';

describe('normalizeNetPins', () => {
  it('mappe un tableau de strings REF.PIN vers RealPin[]', () => {
    expect(normalizeNetPins(['U1.1', 'C2.2', 'J1.GND'])).toEqual([
      { componentId: 'U1', pinName: '1' },
      { componentId: 'C2', pinName: '2' },
      { componentId: 'J1', pinName: 'GND' },
    ]);
  });

  it('retourne [] pour null/undefined', () => {
    expect(normalizeNetPins(null)).toEqual([]);
    expect(normalizeNetPins(undefined)).toEqual([]);
  });

  it('retourne [] pour une shape invalide (pas de throw)', () => {
    expect(normalizeNetPins('U1.1')).toEqual([]);
    expect(normalizeNetPins({ pins: ['U1.1'] })).toEqual([]);
    expect(normalizeNetPins(42)).toEqual([]);
  });

  it('retourne [] pour un tableau vide', () => {
    expect(normalizeNetPins([])).toEqual([]);
  });

  it('accepte les objets {componentId,pinName} déjà normalisés', () => {
    expect(
      normalizeNetPins([
        { componentId: 'U1', pinName: '1' },
        { componentId: 'C1', pinName: '2' },
      ]),
    ).toEqual([
      { componentId: 'U1', pinName: '1' },
      { componentId: 'C1', pinName: '2' },
    ]);
  });
});
