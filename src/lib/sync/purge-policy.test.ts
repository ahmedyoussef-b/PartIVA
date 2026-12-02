import { afterEach, describe, expect, it } from 'vitest';
import { purgeCutoff, purgeDelayHours } from './purge-policy';

describe('purge différée', () => {
  const original = process.env.SYNC_PURGE_DELAY_HOURS;

  afterEach(() => {
    if (original === undefined) delete process.env.SYNC_PURGE_DELAY_HOURS;
    else process.env.SYNC_PURGE_DELAY_HOURS = original;
  });

  it('utilise 24 h par défaut', () => {
    delete process.env.SYNC_PURGE_DELAY_HOURS;
    expect(purgeDelayHours()).toBe(24);
  });

  it('rejette une valeur invalide et retombe sur 24 h', () => {
    process.env.SYNC_PURGE_DELAY_HOURS = 'pas-un-nombre';
    expect(purgeDelayHours()).toBe(24);
  });

  it('calcule la date limite à partir du délai configuré', () => {
    process.env.SYNC_PURGE_DELAY_HOURS = '6';
    const now = new Date('2026-12-02T12:00:00.000Z');
    expect(purgeCutoff(now).toISOString()).toBe('2026-12-02T06:00:00.000Z');
  });
});
