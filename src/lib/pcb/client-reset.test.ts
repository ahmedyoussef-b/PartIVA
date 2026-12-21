import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetPcbClientState } from './client-reset';

type StorageMock = {
  store: Map<string, string>;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
  clear: () => void;
};

function makeStorageMock(seed: Record<string, string> = {}): StorageMock {
  const store = new Map<string, string>(Object.entries(seed));
  return {
    store,
    getItem: (key) => (store.has(key) ? store.get(key)! : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
    removeItem: (key) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe('resetPcbClientState', () => {
  const projectId = 'proj_123';
  let storage: StorageMock;
  let dispatchEvent: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    storage = makeStorageMock({
      [`pcb-workflow-generated:${projectId}`]: '1',
      [`pcb-mgf-proposal:${projectId}`]: 'run-1',
      [`pcb-mgf-applied:${projectId}`]: 'run-1',
      [`pcb-initial-proposal:${projectId}`]: 'accepted',
      'foo': 'bar',
      [`pcb-mgf-applied:other`]: 'keep-me',
    });
    dispatchEvent = vi.fn();
    vi.stubGlobal('window', {
      localStorage: storage,
      dispatchEvent,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('supprime les 4 clés localStorage du projet', () => {
    resetPcbClientState(projectId);

    expect(storage.store.has(`pcb-workflow-generated:${projectId}`)).toBe(false);
    expect(storage.store.has(`pcb-mgf-proposal:${projectId}`)).toBe(false);
    expect(storage.store.has(`pcb-mgf-applied:${projectId}`)).toBe(false);
    expect(storage.store.has(`pcb-initial-proposal:${projectId}`)).toBe(false);
  });

  it('dispatch les 3 événements de reset', () => {
    resetPcbClientState(projectId);

    expect(dispatchEvent).toHaveBeenCalledTimes(3);
    const names = dispatchEvent.mock.calls.map((call) => (call[0] as Event).type);
    expect(names).toEqual(['pcb:mgf-reset', 'pcb:sourcing-reset', 'pcb:board-refresh']);
  });

  it('ne lève pas si les clés sont absentes', () => {
    storage = makeStorageMock();
    vi.stubGlobal('window', { localStorage: storage, dispatchEvent });

    expect(() => resetPcbClientState(projectId)).not.toThrow();
    expect(dispatchEvent).toHaveBeenCalledTimes(3);
  });

  it("ne touche pas d'autres clés localStorage", () => {
    resetPcbClientState(projectId);

    expect(storage.store.get('foo')).toBe('bar');
    expect(storage.store.get('pcb-mgf-applied:other')).toBe('keep-me');
  });
});
