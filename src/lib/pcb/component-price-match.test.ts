import { describe, expect, it } from 'vitest';
import { resolveCatalogId, type CatalogEntry } from './component-price-match';

const ENTRIES: CatalogEntry[] = [
  { id: 'cat-ne555', name: 'NE555' },
  { id: 'cat-r1k', name: 'Resistor 1k' },
  { id: 'cat-led', name: 'LED rouge 5mm' },
  { id: 'cat-led2', name: 'LED verte 5mm' },
];

describe('resolveCatalogId', () => {
  it('1. catalogId explicite prioritaire', () => {
    expect(resolveCatalogId({ reference: 'U1', name: 'inconnu', catalogId: 'cat-x' }, ENTRIES)).toBe(
      'cat-x',
    );
  });

  it('2. appariement exact par nom normalise', () => {
    expect(resolveCatalogId({ reference: 'U1', name: 'ne-555', catalogId: null }, ENTRIES)).toBe(
      'cat-ne555',
    );
    expect(
      resolveCatalogId({ reference: 'R1', name: 'RESISTOR 1K', catalogId: null }, ENTRIES),
    ).toBe('cat-r1k');
  });

  it('3. appariement souple unique par inclusion', () => {
    expect(
      resolveCatalogId({ reference: 'D1', name: 'LED rouge', catalogId: null }, ENTRIES),
    ).toBe('cat-led');
  });

  it('4. ambiguite -> null (aucun prix plutot qu un prix faux)', () => {
    expect(resolveCatalogId({ reference: 'D1', name: 'LED', catalogId: null }, ENTRIES)).toBeNull();
  });

  it('5. nom vide ou inconnu -> null', () => {
    expect(resolveCatalogId({ reference: 'X1', name: '', catalogId: null }, ENTRIES)).toBeNull();
    expect(
      resolveCatalogId({ reference: 'X2', name: 'composant totalement inconnu', catalogId: null }, ENTRIES),
    ).toBeNull();
  });
});
