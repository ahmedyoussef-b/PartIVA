import { describe, expect, it, vi, beforeEach } from 'vitest';

const { requireAdminMock, runPipelineMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  runPipelineMock: vi.fn(),
}));

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: requireAdminMock,
}));

vi.mock('@/lib/rag/pont-pipeline', () => ({
  runPipeline: runPipelineMock,
}));

import { POST } from './route';

function req(body: unknown) {
  return new Request('http://localhost/api/rag/pont', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('POST /api/rag/pont', () => {
  beforeEach(() => {
    requireAdminMock.mockReset();
    runPipelineMock.mockReset();
  });

  it('returns 401 when not authenticated', async () => {
    requireAdminMock.mockRejectedValueOnce(new Error('Unauthorized'));
    const res = await POST(req({ projectId: 'p1', dryRun: true }));
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'Unauthorized' });
    expect(runPipelineMock).not.toHaveBeenCalled();
  });

  it('returns 403 when forbidden', async () => {
    requireAdminMock.mockRejectedValueOnce(new Error('Forbidden'));
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ message: 'Forbidden' });
  });

  it('returns 400 on invalid body (missing projectId)', async () => {
    requireAdminMock.mockResolvedValueOnce({ id: 'admin' });
    const res = await POST(req({ dryRun: true }));
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(json.error).toBe('invalid_body');
    expect(runPipelineMock).not.toHaveBeenCalled();
  });

  it('returns 409 when enableDb is true', async () => {
    requireAdminMock.mockResolvedValueOnce({ id: 'admin' });
    const res = await POST(req({ projectId: 'p1', enableDb: true }));
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({
      ok: false,
      error: 'enable_db_refused',
      reason: 'endpoint web ne persiste pas ; utiliser CLI local --enableDb',
    });
    expect(runPipelineMock).not.toHaveBeenCalled();
  });

  it('returns 200 dryRun summary on success', async () => {
    requireAdminMock.mockResolvedValueOnce({ id: 'admin' });
    runPipelineMock.mockResolvedValueOnce({
      ok: true,
      runId: 'pont-123',
      collectedAt: '2026-12-19T00:00:00.000Z',
      options: { roots: ['rag_data'], dryRun: true, noNetwork: true },
      collected: [{ id: 's1' }],
      normalized: [{ id: 'n1' }],
      enrichedSummary: { rules: 1, references: 2, components: 3, needsReview: 4 },
      routedSummary: { rag: 1, prismaRules: 1, prismaRefs: 2, prismaComponents: 3 },
      indexReports: [{ target: 'rag', ok: true }],
      warnings: ['w1'],
    });

    const res = await POST(req({ projectId: 'p1', dryRun: true, limit: 5, roots: ['rag_data'] }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      runId: 'pont-123',
      collected: [{ id: 's1' }],
      normalized: [{ id: 'n1' }],
      enrichedSummary: { rules: 1, references: 2, components: 3, needsReview: 4 },
      routedSummary: { rag: 1, prismaRules: 1, prismaRefs: 2, prismaComponents: 3 },
      indexReports: [{ target: 'rag', ok: true }],
      warnings: ['w1'],
      noNetwork: true,
    });

    expect(runPipelineMock).toHaveBeenCalledWith({
      roots: ['rag_data'],
      limit: 5,
      dryRun: true,
      enableDb: false,
      outputDir: undefined,
    });
  });

  it('returns 500 when pipeline throws', async () => {
    requireAdminMock.mockResolvedValueOnce({ id: 'admin' });
    runPipelineMock.mockRejectedValueOnce(new Error('boom'));
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ ok: false, error: 'pipeline_failed', message: 'boom' });
  });
});
