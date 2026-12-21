import { beforeEach, describe, expect, it, vi } from 'vitest';

const { authMock, deleteManyMock, createManyMock, existsSyncMock, readFileSyncMock } = vi.hoisted(
  () => ({
    authMock: vi.fn(),
    deleteManyMock: vi.fn(),
    createManyMock: vi.fn(),
    existsSyncMock: vi.fn(),
    readFileSyncMock: vi.fn(),
  }),
);

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: authMock,
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    pcbNet: {
      deleteMany: deleteManyMock,
      createMany: createManyMock,
    },
  },
}));

vi.mock('node:fs', async () => {
  const actual = await vi.importActual<typeof import('node:fs')>('node:fs');
  return {
    ...actual,
    existsSync: existsSyncMock,
    readFileSync: readFileSyncMock,
  };
});

import { POST } from './route';

function makeReq(body: unknown) {
  return new Request('http://localhost/api/pcb/flux/apply-nets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

const NETS_FILE = {
  runId: 'run-1',
  projectId: 'proj1',
  nets: [
    { name: 'VCC', pins: ['U1.1'], status: 'validated', source: 'llm' },
    { name: 'GND', pins: ['U1.2'], status: 'rejected', source: 'llm' },
    { name: 'SIG', pins: ['U1.3'], status: 'pending', source: 'llm' },
  ],
};

describe('POST /api/pcb/flux/apply-nets', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue(undefined);
    existsSyncMock.mockReturnValue(true);
    readFileSyncMock.mockReturnValue(JSON.stringify(NETS_FILE));
    deleteManyMock.mockResolvedValue({ count: 0 });
    createManyMock.mockResolvedValue({ count: 0 });
  });

  it("mode 'all' (défaut) applique tous les nets", async () => {
    const res = await POST(makeReq({ projectId: 'proj1', netsRunId: 'run-1' }));
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({ ok: true, count: 3, mode: 'all' });
    expect(json.appliedNames).toEqual(['VCC', 'GND', 'SIG']);
    expect(deleteManyMock).toHaveBeenCalledWith({ where: { projectId: 'proj1' } });
    expect(createManyMock).toHaveBeenCalledTimes(1);
    const data = createManyMock.mock.calls[0][0].data;
    expect(data).toHaveLength(3);
    expect(data[0]).toMatchObject({ projectId: 'proj1', name: 'VCC', status: 'validated' });
  });

  it("mode 'validated-only' applique seulement les nets validated", async () => {
    const res = await POST(
      makeReq({ projectId: 'proj1', netsRunId: 'run-1', mode: 'validated-only' }),
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toMatchObject({ ok: true, count: 1, mode: 'validated-only' });
    expect(json.appliedNames).toEqual(['VCC']);
    const data = createManyMock.mock.calls[0][0].data;
    expect(data).toHaveLength(1);
    expect(data[0].name).toBe('VCC');
  });

  it("mode 'validated-only' sans net validé => 400", async () => {
    readFileSyncMock.mockReturnValue(
      JSON.stringify({
        ...NETS_FILE,
        nets: [{ name: 'GND', pins: ['U1.2'], status: 'rejected' }],
      }),
    );

    const res = await POST(
      makeReq({ projectId: 'proj1', netsRunId: 'run-1', mode: 'validated-only' }),
    );
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.ok).toBe(false);
    expect(json.error).toBe('Aucun net validé à appliquer');
    expect(deleteManyMock).not.toHaveBeenCalled();
    expect(createManyMock).not.toHaveBeenCalled();
  });

  it('mode invalide => 400', async () => {
    const res = await POST(makeReq({ projectId: 'proj1', netsRunId: 'run-1', mode: 'partial' }));
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.ok).toBe(false);
    expect(String(json.error)).toContain('mode invalide');
    expect(deleteManyMock).not.toHaveBeenCalled();
  });
});
