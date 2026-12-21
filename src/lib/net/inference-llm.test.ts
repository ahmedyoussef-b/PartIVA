import { describe, expect, it, vi, beforeEach } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from '@/lib/pcb/design/types';
import { buildElectricalGraph } from './graph';
import { integrateProject } from './integration';

const { mockCallLlmWithRotation, mockSearchRag, mockAcquireLlmGuard } = vi.hoisted(() => ({
  mockCallLlmWithRotation: vi.fn(),
  mockSearchRag: vi.fn().mockResolvedValue([]),
  mockAcquireLlmGuard: vi.fn(() => ({ ok: true, release: vi.fn() })),
}));

vi.mock('@/lib/ai/groq-client', () => ({
  callLlmWithRotation: mockCallLlmWithRotation,
}));

vi.mock('@/lib/rag/store', () => ({
  searchRag: mockSearchRag,
}));

vi.mock('@/lib/utils/llm-guard', () => ({
  acquireLlmGuard: mockAcquireLlmGuard,
  hashKey: () => 'testhash',
}));

import { inferConnections } from './inference';

async function fixture() {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
      'utf8',
    ),
  ) as Design1;
  const graph = buildElectricalGraph({
    projectId: design.projectId,
    components: design.netlist.components.map((c) => ({
      ref: c.ref,
      name: c.name,
      footprint: c.footprint,
      value: c.value,
    })),
    nets: design.netlist.nets.map((n) => ({ name: n.name, pins: n.pins ?? [], type: n.type })),
    rules: design.placement.rules,
  });
  const normalized = integrateProject({
    projectId: design.projectId,
    graph,
    design,
    projectContext: null,
  }).normalized;
  return { design, graph, normalized };
}

describe('inferConnections LLM parsing (D-NET-INFERENCE-LLM-NON-PROUVE)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchRag.mockResolvedValue([]);
    mockAcquireLlmGuard.mockReturnValue({ ok: true, release: vi.fn() });
  });

  it('1. JSON valide avec net nouveau => source=llm, parse ok, candidat LLM ajoute', async () => {
    mockCallLlmWithRotation.mockResolvedValue({
      content: JSON.stringify({ nets: [{ name: 'NEW_NET', pins: ['U1.8', 'C2.1'] }] }),
      provider: 'groq',
      model: 'test-model',
    });
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({ projectId: design.projectId, graph, normalized, design, useLlm: true });

    expect(r.source).toBe('llm');
    expect(r.llmAttempted).toBe(true);
    expect(r.llmProvider).toBe('groq');
    expect(r.llmModel).toBe('test-model');
    expect(r.llmParseOk).toBe(true);
    expect(r.llmRawNetCount).toBe(1);
    expect(r.llmSkippedExistingCount).toBe(0);
    expect(r.llmParseError).toBeNull();
    const llmCandidates = r.candidates.filter((c) => c.evidence.some((e) => e.source === 'llm'));
    expect(llmCandidates.length).toBe(1);
    expect(llmCandidates[0]?.net).toBe('NEW_NET');
  });

  it('2. JSON valide avec net deja existant => source=llm, parse ok, pas de doublon', async () => {
    mockCallLlmWithRotation.mockResolvedValue({
      content: JSON.stringify({ nets: [{ name: 'VCC_5V', pins: ['U1.8'] }] }),
      provider: 'gemini',
      model: 'gemini-test',
    });
    const { design, graph, normalized } = await fixture();
    const baseCount = graph.nets.length;
    const r = await inferConnections({ projectId: design.projectId, graph, normalized, design, useLlm: true });

    expect(r.source).toBe('llm');
    expect(r.llmParseOk).toBe(true);
    expect(r.llmRawNetCount).toBe(1);
    expect(r.llmSkippedExistingCount).toBe(1);
    expect(r.llmParseError).toBeNull();
    expect(r.candidates.length).toBe(baseCount); // no new candidate added
    expect(r.candidates.filter((c) => c.evidence.some((e) => e.source === 'llm')).length).toBe(0);
  });

  it('3. JSON valide vide => source=llm, parse ok, zero net', async () => {
    mockCallLlmWithRotation.mockResolvedValue({
      content: JSON.stringify({ nets: [] }),
      provider: 'cloudflare',
      model: 'cf-test',
    });
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({ projectId: design.projectId, graph, normalized, design, useLlm: true });

    expect(r.source).toBe('llm');
    expect(r.llmParseOk).toBe(true);
    expect(r.llmRawNetCount).toBe(0);
    expect(r.llmSkippedExistingCount).toBe(0);
    expect(r.llmParseError).toBeNull();
  });

  it('4. JSON invalide => fallback graph, parse ko, erreur capturee', async () => {
    mockCallLlmWithRotation.mockResolvedValue({
      content: 'not json',
      provider: 'groq',
      model: 'bad-model',
    });
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({ projectId: design.projectId, graph, normalized, design, useLlm: true });

    expect(r.source).toBe('graph');
    expect(r.llmAttempted).toBe(true);
    expect(r.llmProvider).toBe('groq');
    expect(r.llmModel).toBe('bad-model');
    expect(r.llmParseOk).toBe(false);
    expect(r.llmParseError).toBeTruthy();
    expect(r.candidates.length).toBeGreaterThanOrEqual(7);
  });

  it('5. provider throw => fallback graph, parse ko, erreur capturee', async () => {
    mockCallLlmWithRotation.mockRejectedValue(new Error('provider unavailable'));
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({ projectId: design.projectId, graph, normalized, design, useLlm: true });

    expect(r.source).toBe('graph');
    expect(r.llmAttempted).toBe(true);
    expect(r.llmParseOk).toBe(false);
    expect(r.llmParseError).toContain('provider unavailable');
    expect(r.candidates.length).toBeGreaterThanOrEqual(7);
  });
});
