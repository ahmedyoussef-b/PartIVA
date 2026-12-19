import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

vi.mock('@/lib/auth-admin', () => ({ requireAdmin: vi.fn() }));
vi.mock('@/lib/ai/groq-client', () => ({ callLlmWithRotation: vi.fn() }));
vi.mock('@/lib/rag/store', () => ({ searchRag: vi.fn().mockResolvedValue([]) }));
vi.mock('@/lib/pcb/placement-state', () => ({
  initPlacementState: vi.fn((s: unknown) => s),
  getPlacementState: vi.fn(),
  setPlacementState: vi.fn(async () => undefined),
}));
vi.mock('@/lib/pcb/design/design-store', () => ({ getDesign: vi.fn() }));
vi.mock('@/lib/pcb/design-rules', () => ({
  buildDesignRules: vi.fn(() => []),
}));
vi.mock('@/lib/pcb/place-component', () => ({
  fallbackPosition: vi.fn(() => ({ xMm: 12, yMm: 8, rotationDeg: 0 })),
  placedSoFar: vi.fn(() => []),
  synthesizeAdopted: vi.fn((_state: unknown, design: { placement: { components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }> } }) => ({
    components: design.placement.components.map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg })),
  })),
  targetsForRequest: vi.fn((_state: unknown, body: { ref?: string }) => (body.ref ? [body.ref] : [])),
  markFixed: vi.fn((state: Record<string, unknown>, ref: string, point: Record<string, unknown>, score: number, rationale: string) => ({
    ...state,
    components: [{ ref, ...point, status: 'fixed', score, rationale }],
  })),
}));
vi.mock('@/lib/pcb/placement-verify', () => ({
  PLACEMENT_CLEARANCE_MM: 0.25, verifyPlacement: vi.fn(() => ({ ok: true })) }));
vi.mock('@/lib/pcb/mgf-prompts', () => ({ buildComponentPlacementPrompt: vi.fn(() => 'prompt') }));
vi.mock('@/lib/pcb/mgf-schemas', () => ({ parseComponentPlacement: vi.fn(() => ({ ref: 'U2', xMm: 1, yMm: 2, rotationDeg: 0, rationale: 'x' })) }));
vi.mock('@/lib/pcb/placement-judge', () => ({ buildPlacementVerdict: vi.fn(() => ({ accepted: false, score: 40, rationale: 'bad' })) }));
vi.mock('@/lib/pcb/place-cascade', () => ({ revalidateDependents: vi.fn(() => null) }));
vi.mock('@/lib/pcb/assembly-rules', () => ({ evaluateAssemblyRules: vi.fn(() => null) }));
vi.mock('@/lib/pcb/quality-rules', () => ({ evaluateQualityRules: vi.fn(() => null) }));
vi.mock('@/lib/pcb/mgf', () => ({ MGF_PLACEMENT_RULES: [] }));

import { requireAdmin } from '@/lib/auth-admin';
import { callLlmWithRotation } from '@/lib/ai/groq-client';
import { getPlacementState } from '@/lib/pcb/placement-state';
import { getDesign } from '@/lib/pcb/design/design-store';
import { POST } from './route';

function req(body: unknown) {
  return new NextRequest('http://localhost/api/pcb/flux/place-component', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

const design = {
  placement: { components: [{ ref: 'U1', name: 'NE555', xMm: 20, yMm: 20, rotationDeg: 0 }] },
  netlist: { nets: [] },
};
const state = { projectId: 'p1', components: [], updatedAt: new Date().toISOString() };

describe('POST /api/pcb/flux/place-component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAdmin).mockResolvedValue({ role: 'ADMIN' } as never);
    vi.mocked(getDesign).mockResolvedValue(design as never);
    vi.mocked(getPlacementState).mockResolvedValue(state as never);
  });

  it('retourne fallbackReason=llm_unavailable quand LLM indisponible', async () => {
    vi.mocked(callLlmWithRotation).mockRejectedValue(new Error('provider unavailable'));

    const res = await POST(req({ projectId: 'p1', ref: 'U1' }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.placed[0].source).toBe('fallback');
    expect(data.placed[0].fallbackReason).toBe('llm_unavailable');
    expect(data.placed[0].rationale).toContain('LLM indisponible');
  });

  it('retourne fallbackReason=llm_rejected quand LLM appelé mais réponse inutilisable', async () => {
    vi.mocked(callLlmWithRotation).mockResolvedValue({ content: '{"ref":"U2","xMm":1,"yMm":2,"rotationDeg":0,"rationale":"x"}' } as never);

    const res = await POST(req({ projectId: 'p1', ref: 'U1' }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.placed[0].source).toBe('fallback');
    expect(data.placed[0].fallbackReason).toBe('llm_rejected');
    expect(data.placed[0].rationale).toContain('LLM appelé');
  });

  it('validate:true marque tous les composants fixed et retourne verdict E.2/E.3', async () => {
    const { evaluateAssemblyRules } = await import('@/lib/pcb/assembly-rules');
    const { evaluateQualityRules } = await import('@/lib/pcb/quality-rules');
    const { setPlacementState } = await import('@/lib/pcb/placement-state');
    vi.mocked(getPlacementState).mockResolvedValue({
      ...state,
      components: [
        { ref: 'U1', x: 10, y: 10, rotation: 0, status: 'pending', score: null, rationale: null },
        { ref: 'R1', x: 20, y: 20, rotation: 0, status: 'fixed', score: 70, rationale: 'ok' },
      ],
    } as never);
    vi.mocked(evaluateAssemblyRules).mockReturnValue({ globalOk: true, results: [{ code: 'E.2', ok: true }] } as never);
    vi.mocked(evaluateQualityRules).mockReturnValue({ globalOk: false, results: [{ code: 'E.3', ok: false }] } as never);

    const res = await POST(req({ projectId: 'p1', validate: true }));
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.validated).toBe(true);
    expect(data.done).toBe(true);
    expect(data.state.validated).toBe(true);
    expect(typeof data.state.validatedAt).toBe('string');
    expect(data.state.components.every((c: { status: string }) => c.status === 'fixed')).toBe(true);
    expect(data.verdict.assembly.globalOk).toBe(true);
    expect(data.verdict.quality.globalOk).toBe(false);
    expect(data.state.validationVerdict.assembly.globalOk).toBe(true);
    expect(data.state.validationVerdict.quality.globalOk).toBe(false);
    expect(setPlacementState).toHaveBeenCalled();
    // pas de placement LLM déclenché
    expect(callLlmWithRotation).not.toHaveBeenCalled();
  });
});
