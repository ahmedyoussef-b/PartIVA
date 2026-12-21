import { describe, expect, it } from 'vitest';
import { canApplyNets } from './nets-apply-gating';

describe('canApplyNets', () => {
  it('ready quand tous les nets sont validés', () => {
    const r = canApplyNets([{ status: 'validated' }, { status: 'validated' }]);
    expect(r).toEqual({
      ready: true,
      validatedCount: 2,
      pendingCount: 0,
      rejectedCount: 0,
    });
  });

  it('ready en mode validated-only quand mélange validated+rejected (aucun pending)', () => {
    const r = canApplyNets([{ status: 'validated' }, { status: 'rejected' }]);
    expect(r.ready).toBe(true);
    expect(r.validatedCount).toBe(1);
    expect(r.rejectedCount).toBe(1);
    expect(r.pendingCount).toBe(0);
    expect(r.reason).toBeUndefined();
  });

  it('bloque si un net est pending', () => {
    const r = canApplyNets([{ status: 'validated' }, { status: 'pending' }]);
    expect(r.ready).toBe(false);
    expect(r.pendingCount).toBe(1);
    expect(r.reason).toBe("Validez ou rejetez chaque net avant d'appliquer.");
  });

  it('bloque si aucun net validé (tous rejetés)', () => {
    const r = canApplyNets([{ status: 'rejected' }, { status: 'rejected' }]);
    expect(r.ready).toBe(false);
    expect(r.validatedCount).toBe(0);
    expect(r.rejectedCount).toBe(2);
    expect(r.reason).toBe('Aucun net validé à appliquer.');
  });

  it('bloque si liste vide', () => {
    const r = canApplyNets([]);
    expect(r.ready).toBe(false);
    expect(r.reason).toBe('Aucun net');
  });
});
