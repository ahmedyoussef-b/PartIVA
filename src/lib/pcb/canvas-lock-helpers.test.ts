import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { readPlacementLocked, readProposalParam } from './canvas-lock-helpers';

type LocalStorageMock = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
};

function makeWindowMock(store: Record<string, string> = {}) {
  const localStorage: LocalStorageMock = {
    getItem: (key: string) => (key in store ? store[key] : null),
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
  };
  return { localStorage } as unknown as Window & typeof globalThis;
}

describe('canvas-lock-helpers', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;

  beforeEach(() => {
    (globalThis as { window?: unknown }).window = makeWindowMock();
  });

  afterEach(() => {
    if (originalWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = originalWindow;
    }
  });

  describe('readPlacementLocked', () => {
    it('returns true when pcb-mgf-applied key is present for project', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock({
        'pcb-mgf-applied:proj1': '1',
      });
      expect(readPlacementLocked('proj1')).toBe(true);
    });

    it('returns false when key is absent', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock();
      expect(readPlacementLocked('proj1')).toBe(false);
    });

    it('returns false when projectId is undefined', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock({
        'pcb-mgf-applied:proj1': '1',
      });
      expect(readPlacementLocked(undefined)).toBe(false);
    });

    it('returns false when window is unavailable (SSR)', () => {
      delete (globalThis as { window?: unknown }).window;
      expect(readPlacementLocked('proj1')).toBe(false);
    });
  });

  describe('readProposalParam', () => {
    it('returns stored proposal value for project', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock({
        'pcb-mgf-proposal:proj1': 'abc123',
      });
      expect(readProposalParam('proj1')).toBe('abc123');
    });

    it('returns null when proposal key is absent', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock();
      expect(readProposalParam('proj1')).toBeNull();
    });

    it('returns null when projectId is undefined', () => {
      (globalThis as { window?: unknown }).window = makeWindowMock({
        'pcb-mgf-proposal:proj1': 'abc123',
      });
      expect(readProposalParam(undefined)).toBeNull();
    });

    it('returns null when window is unavailable (SSR)', () => {
      delete (globalThis as { window?: unknown }).window;
      expect(readProposalParam('proj1')).toBeNull();
    });
  });
});
