import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSessionMock = vi.fn();
const markSyncedMock = vi.fn();

vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: (...a: unknown[]) => getSessionMock(...a) } },
}));
vi.mock('@/lib/sync/transit', () => ({ markSynced: (...a: unknown[]) => markSyncedMock(...a) }));

import { POST } from './route';

function request(body: unknown) {
  return new Request('http://localhost/api/desktop/sync/complete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/desktop/sync/complete', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getSessionMock.mockResolvedValue({ user: { id: 'u1', role: 'ADMIN' } });
    markSyncedMock.mockResolvedValue(2);
  });

  it('exige une session', async () => {
    getSessionMock.mockResolvedValue(null);
    const res = await POST(request({ tables: [] }));
    expect(res.status).toBe(401);
    expect(markSyncedMock).not.toHaveBeenCalled();
  });

  it('refuse un body invalide', async () => {
    const res = await POST(request({}));
    expect(res.status).toBe(400);
  });

  it('refuse une table hors whitelist', async () => {
    const res = await POST(request({ tables: [{ name: 'parts', ids: ['x'] }] }));
    expect(res.status).toBe(400);
    expect(markSyncedMock).not.toHaveBeenCalled();
  });

  it('marque uniquement les tables autorisées', async () => {
    const res = await POST(
      request({
        tables: [
          { name: 'request', ids: ['r1', 'r2'] },
          { name: 'pcb_projects', ids: ['p1'] },
        ],
      }),
    );
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      ok: true,
      marked: { request: 2, pcb_projects: 2 },
    });
    expect(markSyncedMock).toHaveBeenCalledTimes(2);
    expect(markSyncedMock.mock.calls[0][0]).toBe('request');
  });
});
