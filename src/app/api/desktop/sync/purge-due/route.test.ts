import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const purgeDueMock = vi.fn();
const cutoff = new Date('2026-12-01T00:00:00.000Z');

vi.mock('@/lib/sync/transit', () => ({ purgeDue: (...a: unknown[]) => purgeDueMock(...a) }));
vi.mock('@/lib/sync/purge-policy', () => ({ purgeCutoff: () => cutoff }));

import { POST } from './route';

describe('POST /api/desktop/sync/purge-due', () => {
  const saved = process.env.CRON_SECRET;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'test-secret';
    purgeDueMock.mockResolvedValue({ requests: 2, pcb_projects: 1 });
  });

  afterEach(() => {
    if (saved === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = saved;
  });

  it('refuse sans secret configuré', async () => {
    delete process.env.CRON_SECRET;
    const res = await POST(new Request('http://localhost/api/desktop/sync/purge-due'));
    expect(res.status).toBe(503);
    expect(purgeDueMock).not.toHaveBeenCalled();
  });

  it('refuse un mauvais secret', async () => {
    const res = await POST(
      new Request('http://localhost/api/desktop/sync/purge-due', {
        headers: { 'x-cron-secret': 'wrong' },
      }),
    );
    expect(res.status).toBe(401);
    expect(purgeDueMock).not.toHaveBeenCalled();
  });

  it('purge les lignes échues avec le bon secret', async () => {
    const res = await POST(
      new Request('http://localhost/api/desktop/sync/purge-due', {
        headers: { 'x-cron-secret': 'test-secret' },
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      cutoff: cutoff.toISOString(),
      deleted: { requests: 2, pcb_projects: 1 },
    });
    expect(purgeDueMock).toHaveBeenCalledTimes(1);
  });
});
