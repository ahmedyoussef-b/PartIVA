import { beforeEach, describe, expect, it, vi } from 'vitest';

const { readPlacementGraphMock, compileNetlistMock, persistCompiledMock, getProposalStateMock, saveProposalStateMock } = vi.hoisted(() => ({
  readPlacementGraphMock: vi.fn(),
  compileNetlistMock: vi.fn(),
  persistCompiledMock: vi.fn(),
  getProposalStateMock: vi.fn(),
  saveProposalStateMock: vi.fn(),
}));

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: vi.fn(async () => ({ id: 'admin-1' })),
}));

vi.mock('@/lib/net/proposal-store', () => ({
  getProposalState: getProposalStateMock,
  saveProposalState: saveProposalStateMock,
}));

vi.mock('@/lib/net/graph-store', () => ({
  readPlacementGraph: readPlacementGraphMock,
}));

vi.mock('@/lib/net/compiler', () => ({
  compileNetlist: compileNetlistMock,
  persistCompiled: persistCompiledMock,
}));

import { POST } from './route';

const baseState = {
  projectId: 'p1',
  generatedAt: '2026-12-21T00:00:00.000Z',
  proposals: [{ id: 'p1', name: 'proposal-1', nets: [] }],
  verifications: [{ proposalId: 'p1', readyToCompile: true }],
  approvedId: null,
  rejectedIds: [],
};

const graph = {
  projectId: 'p1',
  generatedAt: '2026-12-21T00:00:00.000Z',
  components: [],
  pins: [],
  nets: [],
  constraints: [],
  unknowns: [],
};

describe('POST /api/pcb/flux/proposals/[id]/approve', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getProposalStateMock.mockResolvedValue(structuredClone(baseState));
    saveProposalStateMock.mockResolvedValue(undefined);
    compileNetlistMock.mockReturnValue({ gate: { ok: true, errors: [], warnings: [] } });
    persistCompiledMock.mockResolvedValue('run-1.json');
  });

  it('retourne 404 explicite quand readPlacementGraph retourne null', async () => {
    readPlacementGraphMock.mockResolvedValue(null);

    const req = new Request('http://localhost/api/pcb/flux/proposals/p1/approve', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'p1' }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: 'p1' }) });
    const json = await res.json() as { ok: boolean; error: string };

    expect(res.status).toBe(404);
    expect(json.ok).toBe(false);
    expect(json.error).toContain('placement-graph.json');
    expect(compileNetlistMock).not.toHaveBeenCalled();
    expect(persistCompiledMock).not.toHaveBeenCalled();
  });

  it('compile et persiste quand le graphe est présent', async () => {
    readPlacementGraphMock.mockResolvedValue(graph);

    const req = new Request('http://localhost/api/pcb/flux/proposals/p1/approve', {
      method: 'POST',
      body: JSON.stringify({ projectId: 'p1' }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: 'p1' }) });
    const json = await res.json() as { ok: boolean; file: string };

    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    expect(json.file).toBe('run-1.json');
    expect(readPlacementGraphMock).toHaveBeenCalledWith('p1');
    expect(compileNetlistMock).toHaveBeenCalledTimes(1);
    expect(persistCompiledMock).toHaveBeenCalledTimes(1);
    expect(saveProposalStateMock).toHaveBeenCalledTimes(1);
  });
});
