import { beforeEach, describe, expect, it, vi } from 'vitest';

const findUnique = vi.fn();
const create = vi.fn();
const findMany = vi.fn();
const deleteMany = vi.fn();

vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbProject: { findUnique: (...a: unknown[]) => findUnique(...a) },
    pcbCheckpoint: {
      create: (...a: unknown[]) => create(...a),
      findMany: (...a: unknown[]) => findMany(...a),
      deleteMany: (...a: unknown[]) => deleteMany(...a),
    },
  },
}));

import {
  AUTO_RESET_PREFIX,
  AUTO_RESET_RETENTION,
  createCheckpoint,
  purgeAutoCheckpoints,
} from './checkpoint';

describe('createCheckpoint', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('(a) sans tx : utilise le client prisma global (comportement existant)', async () => {
    findUnique.mockResolvedValue({ id: 'p1', requirements: [], components: [], nets: [] });
    create.mockResolvedValue({ id: 'cp1' });

    const result = await createCheckpoint('p1', 'manuel-1');

    expect(findUnique).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ id: 'cp1' });
  });

  it('(b) avec tx : utilise le client transactionnel, pas le client global', async () => {
    const tx = {
      pcbProject: {
        findUnique: vi.fn().mockResolvedValue({ id: 'p1', requirements: [], components: [], nets: [] }),
      },
      pcbCheckpoint: { create: vi.fn().mockResolvedValue({ id: 'cp2' }) },
    };

    const result = await createCheckpoint('p1', 'auto-reset-x', tx as never);

    expect(tx.pcbProject.findUnique).toHaveBeenCalledTimes(1);
    expect(tx.pcbCheckpoint.create).toHaveBeenCalledTimes(1);
    expect(findUnique).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(result).toEqual({ id: 'cp2' });
  });
});

describe('purgeAutoCheckpoints', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('(c) 12 snapshots auto → supprime les 2 plus anciens, garde les 10 plus récents', async () => {
    // findMany est trié desc : cp0 = plus récent, cp11 = plus ancien.
    const autos = Array.from({ length: 12 }, (_, i) => ({ id: `cp${i}` }));
    findMany.mockResolvedValue(autos);
    deleteMany.mockResolvedValue({ count: 2 });

    const removed = await purgeAutoCheckpoints('p1');

    expect(removed).toBe(2);
    expect(deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['cp10', 'cp11'] } } });
    expect(AUTO_RESET_RETENTION).toBe(10);
  });

  it('(d) filtre strictement auto-reset-* : les snapshots manuels ne sont jamais visés', async () => {
    findMany.mockResolvedValue([{ id: 'auto0' }]);
    deleteMany.mockResolvedValue({ count: 0 });

    await purgeAutoCheckpoints('p1');

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { projectId: 'p1', label: { startsWith: AUTO_RESET_PREFIX } },
      }),
    );
    expect(AUTO_RESET_PREFIX).toBe('auto-reset-');
    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('(e) 5 snapshots auto → ne supprime rien', async () => {
    findMany.mockResolvedValue(Array.from({ length: 5 }, (_, i) => ({ id: `cp${i}` })));

    const removed = await purgeAutoCheckpoints('p1');

    expect(removed).toBe(0);
    expect(deleteMany).not.toHaveBeenCalled();
  });
});
