import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  getAdoptedFluxMock: vi.fn(),
  getFeedbackMock: vi.fn(),
  findPlacementCacheMock: vi.fn(),
  appendProposalMock: vi.fn(),
  appendPlacementCacheMock: vi.fn(),
  computePlacementInputHashMock: vi.fn(),
  searchRagMock: vi.fn(),
  ensureBoardFreshMock: vi.fn(),
  verifyPlacementMock: vi.fn(),
  computeAllLocalScoresMock: vi.fn(),
  estimateRoutabilityMock: vi.fn(),
  optimizePlacementMock: vi.fn(),
  prismaMock: { pcbProject: { findUnique: vi.fn() }, pcbNet: { findMany: vi.fn() } },
}));

vi.mock('@/lib/auth-admin', () => ({
  requireAdmin: (...a: unknown[]) => mocks.requireAdminMock(...a),
}));
vi.mock('@/lib/prisma', () => ({ prisma: mocks.prismaMock }));
vi.mock('@/lib/pcb/adopted-flux', () => ({
  appendPlacementCache: (...a: unknown[]) => mocks.appendPlacementCacheMock(...a),
  appendProposal: (...a: unknown[]) => mocks.appendProposalMock(...a),
  computePlacementInputHash: (...a: unknown[]) => mocks.computePlacementInputHashMock(...a),
  findPlacementCache: (...a: unknown[]) => mocks.findPlacementCacheMock(...a),
  getAdoptedFlux: (...a: unknown[]) => mocks.getAdoptedFluxMock(...a),
  getFeedback: (...a: unknown[]) => mocks.getFeedbackMock(...a),
}));
vi.mock('@/lib/rag/store', () => ({ searchRag: (...a: unknown[]) => mocks.searchRagMock(...a) }));
vi.mock('@/lib/pcb/board-lock', () => ({
  ensureBoardFresh: (...a: unknown[]) => mocks.ensureBoardFreshMock(...a),
}));
vi.mock('@/lib/pcb/placement-verify', () => ({
  verifyPlacement: (...a: unknown[]) => mocks.verifyPlacementMock(...a),
  computeAllLocalScores: (...a: unknown[]) => mocks.computeAllLocalScoresMock(...a),
  estimateRoutability: (...a: unknown[]) => mocks.estimateRoutabilityMock(...a),
}));
vi.mock('@/lib/pcb/placement', () => ({
  optimizePlacement: (...a: unknown[]) => mocks.optimizePlacementMock(...a),
}));
vi.mock('@/lib/ai/groq-client', () => ({ callLlmWithRotation: vi.fn() }));
vi.mock('@/lib/pcb/mgf-prompts', () => ({
  buildComponentPlacementPrompt: vi.fn(() => 'p'),
  buildConstrainedPlacementPrompt: vi.fn(() => 'p'),
  buildCrossReviewPrompt: vi.fn(() => 'p'),
  buildGlobalRefinementPrompt: vi.fn(() => 'p'),
  buildTargetedCorrectionPrompt: vi.fn(() => 'p'),
}));
vi.mock('@/lib/pcb/mgf-schemas', () => ({
  parseComponentPlacement: vi.fn(),
  parseCrossReview: vi.fn(),
  parsePlacementProposal: vi.fn(),
}));
vi.mock('@/lib/pcb/mgf', () => ({ MGF_PLACEMENT_RULES: [] }));

import { resolveMgfConsensusMode } from '@/lib/pcb/mgf-consensus';
import { POST } from './route';

function req(body: unknown) {
  return new Request('http://localhost/api/pcb/flux/place-optimize', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

const adopted = {
  projectId: 'p1',
  runId: 'run-1',
  board: { widthMm: 100, heightMm: 80 },
  anchors: ['U1'],
  components: [
    {
      ref: 'U1',
      footprint: 'DIP-8',
      xMm: 10,
      yMm: 10,
      rotationDeg: 0,
      widthMm: 5,
      heightMm: 5,
      pads: [],
    },
  ],
  nets: [],
};

describe('POST /api/pcb/flux/place-optimize', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requireAdminMock.mockResolvedValue({ role: 'ADMIN' });
    mocks.getAdoptedFluxMock.mockResolvedValue(adopted);
    mocks.getFeedbackMock.mockResolvedValue([]);
    mocks.findPlacementCacheMock.mockResolvedValue(null);
    mocks.searchRagMock.mockResolvedValue([]);
    mocks.prismaMock.pcbProject.findUnique.mockResolvedValue({ kicadFilePath: null });
    mocks.prismaMock.pcbNet.findMany.mockResolvedValue([]);
    mocks.ensureBoardFreshMock.mockReturnValue({ ok: true });
    mocks.computePlacementInputHashMock.mockReturnValue('hash-1');
    mocks.verifyPlacementMock.mockReturnValue({ ok: true, errors: [] });
    mocks.computeAllLocalScoresMock.mockReturnValue([]);
    mocks.estimateRoutabilityMock.mockReturnValue({ congestion: 0.1, warnings: [] });
    mocks.optimizePlacementMock.mockReturnValue([
      { reference: 'U1', xMm: 10, yMm: 10, rotation: 0 },
    ]);
    mocks.appendProposalMock.mockResolvedValue({
      runId: 'new-run',
      iteration: 1,
      score: 140,
      components: adopted.components,
      proposal: { runId: 'new-run', components: adopted.components },
    });
    mocks.appendPlacementCacheMock.mockResolvedValue(undefined);
  });

  it('400 si projectId manquant / body invalide', async () => {
    const res1 = await POST(req({}));
    expect(res1.status).toBe(400);
    const res2 = await POST(
      new Request('http://localhost/api/pcb/flux/place-optimize', { method: 'POST', body: '{bad' }),
    );
    expect(res2.status).toBe(400);
  });

  it('409 si aucun flux adopté', async () => {
    mocks.getAdoptedFluxMock.mockResolvedValue(null);
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(409);
  });

  it('200 cache hit (pas de persistance proposal)', async () => {
    mocks.findPlacementCacheMock.mockResolvedValue({
      proposal: { runId: 'cached', components: adopted.components },
    });
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(200);
    const body = (await res.json()) as { cached?: boolean };
    expect(body.cached).toBe(true);
    expect(mocks.appendProposalMock).not.toHaveBeenCalled();
  });

  it('200 chemin nominal (tous anchors) -> persiste proposal + cache', async () => {
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(200);
    expect(mocks.appendProposalMock).toHaveBeenCalledTimes(1);
    expect(mocks.appendPlacementCacheMock).toHaveBeenCalledTimes(1);
  });

  it('422 si validation finale échoue', async () => {
    mocks.verifyPlacementMock.mockReturnValue({ ok: false, errors: ['overlap'] });
    const res = await POST(req({ projectId: 'p1' }));
    expect(res.status).toBe(422);
  });
});
describe('resolveMgfConsensusMode', () => {
  it("defaut (env absent/undefined) => 'single'", () => {
    expect(resolveMgfConsensusMode(undefined)).toBe('single');
    expect(resolveMgfConsensusMode('')).toBe('single');
  });

  it('accepte off/single/full (case-insensitive)', () => {
    expect(resolveMgfConsensusMode('off')).toBe('off');
    expect(resolveMgfConsensusMode('single')).toBe('single');
    expect(resolveMgfConsensusMode('full')).toBe('full');
    expect(resolveMgfConsensusMode('FULL')).toBe('full');
    expect(resolveMgfConsensusMode('Off')).toBe('off');
  });

  it('valeur inconnue => single (fallback sur)', () => {
    expect(resolveMgfConsensusMode('weird')).toBe('single');
  });
});
