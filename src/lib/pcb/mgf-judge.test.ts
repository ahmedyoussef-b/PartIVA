import { describe, expect, it } from 'vitest';
import {
  buildMfgJudgePrompt,
  runMfgGenerate,
  type MfgDeps,
  type MfgNetlistCandidate,
  type MfgRagHit,
} from './mgf';

const HITS: MfgRagHit[] = [
  { collection: 'rag_spec', title: 'IPC-2221', section: 'clearance', content: 'clearance 0.2 mm', score: 1.2 },
];

const DESIGN1_RULES = ['C2 (decouplage) au plus pres de U1.VCC (<= 5 mm).', 'Boucle LED courte.'];

function candidate(id: string, provider: string, xMm: number, yMm: number): MfgNetlistCandidate {
  return {
    id,
    provider,
    model: `${provider}-model`,
    netlist: {
      components: [
        { ref: 'U1', name: 'NE555' },
        { ref: 'C2', name: 'Cap' },
        { ref: 'R1', name: 'Resistor' },
      ],
      nets: [
        { name: 'VCC', type: 'power', pins: ['U1.8', 'C2.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'R1.2'] },
      ],
      connections: [],
      notes: [],
    },
    proposedPlacement: [
      { ref: 'U1', xMm, yMm, rotationDeg: 0 },
      { ref: 'C2', xMm: xMm + 3, yMm, rotationDeg: 0 },
      { ref: 'R1', xMm: xMm + 10, yMm: yMm + 5, rotationDeg: 0 },
    ],
    valid: true,
    validationErrors: [],
    score: 114,
  };
}

function fanoutResponse(xMm: number, yMm: number): string {
  return JSON.stringify({
    components: [
      { ref: 'U1', name: 'NE555' },
      { ref: 'C2', name: 'Cap' },
      { ref: 'R1', name: 'Resistor' },
    ],
    nets: [
      { name: 'VCC', type: 'power', pins: ['U1.8', 'C2.1'] },
      { name: 'GND', type: 'ground', pins: ['U1.1', 'R1.2'] },
    ],
    placement: [
      { ref: 'U1', xMm, yMm, rotationDeg: 0 },
      { ref: 'C2', xMm: xMm + 3, yMm, rotationDeg: 0 },
      { ref: 'R1', xMm: xMm + 10, yMm: yMm + 5, rotationDeg: 0 },
    ],
    notes: [],
  });
}

function deps(opts: {
  judge?: string | Error;
  rules?: string[];
  referencePlacement?: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  board?: { originX: number; originY: number; widthMm: number; heightMm: number };
  capture?: string[];
}): MfgDeps {
  return {
    availableProviders: ['groq', 'cerebras'],
    judgeProvider: 'judge',
    callLlm: async (provider, messages) => {
      if (provider === 'judge') {
        opts.capture?.push(messages[0]?.content ?? '');
        if (opts.judge instanceof Error) throw opts.judge;
        return { content: opts.judge ?? '{}', model: 'judge-model', provider };
      }
      return {
        content: fanoutResponse(provider === 'groq' ? 20 : 40, 20),
        model: `${provider}-model`,
        provider,
      };
    },
    searchRag: async (collection) => [{ ...HITS[0]!, collection }],
  };
}

const JUDGE_VERDICT = JSON.stringify({
  scores: [
    { candidateId: 'cand-1', score: 92, rationale: 'C2 reste a 3 mm de U1, aucun chevauchement.' },
    { candidateId: 'cand-2', score: 60, rationale: 'C2 eloigne de U1 (25 mm), bords encombres.' },
  ],
  selectedId: 'cand-1',
  justification: 'Le placement cand-1 respecte la proximite C2/U1 et evite les chevauchements.',
});

describe('buildMfgJudgePrompt (Axe 3 - juge de placement)', () => {
  it('1. contient les positions des candidats, pas seulement les netlists', () => {
    const prompt = buildMfgJudgePrompt(
      'clignotant LED',
      [candidate('cand-1', 'groq', 20, 20), candidate('cand-2', 'gemini', 40, 30)],
      HITS,
    );
    expect(prompt).toContain('PLACEMENTS CANDIDATS');
    expect(prompt).toContain('| U1 | 20 | 20 | 0 |');
    expect(prompt).toContain('| U1 | 40 | 30 | 0 |');
    expect(prompt).toContain('| C2 | 23 | 20 | 0 |');
  });

  it('2. injecte les regles DESIGN1, le board reel et le placement de reference', () => {
    const prompt = buildMfgJudgePrompt(
      'clignotant LED',
      [candidate('cand-1', 'groq', 20, 20)],
      HITS,
      {
        rules: DESIGN1_RULES,
        referencePlacement: [{ ref: 'U1', xMm: 20, yMm: 20, rotationDeg: 0 }],
        board: { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
      },
    );
    expect(prompt).toContain('C2 (decouplage) au plus pres de U1.VCC');
    expect(prompt).toContain('Plateau reel: 70 x 55 mm');
    expect(prompt).toContain('PLACEMENT INITIAL DE REFERENCE');
    expect(prompt).toContain('| U1 | 20 | 20 | 0 |');
  });

  it('3. exige une justification francaise sur le placement, jamais la netlist', () => {
    const prompt = buildMfgJudgePrompt('x', [candidate('cand-1', 'groq', 1, 2)], HITS);
    expect(prompt).toContain('chevauchements');
    expect(prompt).toContain('proximites');
    expect(prompt).toContain('parler de placement');
    expect(prompt).toContain('jamais de netlist');
  });
});

describe('runMfgGenerate (Axe 3 -selection et fallback)', () => {
  it('4. juge en echec -> message clair, plus de "Selection deterministe"', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: deps({ judge: new Error('budget LLM epuise') }),
    });
    expect(result.judgeError).toContain('budget LLM epuise');
    expect(result.justification).toContain('Juge en échec — score géométrique seul');
    expect(result.justification).not.toContain('Selection deterministe');
  });

  it('5. juge valide -> justification de placement et selection modifiee', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: deps({ judge: JUDGE_VERDICT }),
    });
    expect(result.selectedId).toBe('cand-1');
    expect(result.justification).toContain('proximite C2/U1');
    expect(result.justification).not.toContain('Selection deterministe');
    expect(result.candidates[0]?.judgeScore).toBe(92);
    expect(result.candidates[0]?.rationale).toContain('chevauchement');
  });

  it('6. transmet regles DESIGN1, reference et board au juge', async () => {
    const capture: string[] = [];
    await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      currentState: {
        components: [],
        board: { originX: 0, originY: 0, widthMm: 70, heightMm: 55 },
      },
      judgeRules: DESIGN1_RULES,
      referencePlacement: [{ ref: 'U1', xMm: 20, yMm: 20, rotationDeg: 0 }],
      deps: deps({ judge: JUDGE_VERDICT, capture }),
    });
    expect(capture).toHaveLength(1);
    expect(capture[0]).toContain('C2 (decouplage) au plus pres de U1.VCC');
    expect(capture[0]).toContain('Plateau reel: 70 x 55 mm');
    expect(capture[0]).toContain('PLACEMENT INITIAL DE REFERENCE');
  });
});
