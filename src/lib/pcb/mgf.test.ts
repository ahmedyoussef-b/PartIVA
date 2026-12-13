import { describe, expect, it } from 'vitest';
import { buildMfgNetlistPrompt, pickMfgProviders, runMfgGenerate, type MfgDeps } from './mgf';

const VALID_SMALL = JSON.stringify({
  components: [{ ref: 'U1', name: 'NE555' }, { ref: 'R1', name: 'Resistor' }, { ref: 'C1', name: 'Cap' }],
  nets: [
    { name: 'VCC', type: 'power', pins: ['U1.8', 'R1.1'] },
    { name: 'GND', type: 'ground', pins: ['U1.1', 'C1.2'] },
  ],
  notes: ['ok'],
});

const VALID_LARGE = JSON.stringify({
  components: [
    { ref: 'U1', name: 'NE555' },
    { ref: 'R1', name: 'Resistor' },
    { ref: 'R2', name: 'Resistor' },
    { ref: 'C1', name: 'Cap' },
  ],
  nets: [
    { name: 'VCC', type: 'power', pins: ['U1.8', 'R1.1'] },
    { name: 'GND', type: 'ground', pins: ['U1.1', 'C1.2'] },
    { name: 'OUT', type: 'signal', pins: ['U1.3', 'R2.2'] },
  ],
  notes: ['ok'],
});

const INVALID_TOO_FEW_COMPONENTS = JSON.stringify({
  components: [{ ref: 'U1', name: 'NE555' }],
  nets: [{ name: 'VCC', type: 'power', pins: ['U1.8'] }],
});

function fakeDeps(responses: Record<string, string | Error>): MfgDeps {
  return {
    availableProviders: Object.keys(responses),
    callLlm: async (provider) => {
      const r = responses[provider];
      if (r instanceof Error) throw r;
      return { content: r, model: `${provider}-model`, provider };
    },
  };
}

describe('pickMfgProviders', () => {
  it('1. respecte l ordre demande, dedouble et ignore les indisponibles', () => {
    expect(pickMfgProviders(['groq', 'mistral', 'openai'], 'mistral,groq,mistral,openai')).toEqual([
      'mistral',
      'groq',
      'openai',
    ]);
  });
});

describe('runMfgGenerate (Phase A1, selection deterministe)', () => {
  it('2. 3 providers -> 3 candidats, le meilleur valide est selectionne', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'bloc alimentation 5V NE555',
      deps: fakeDeps({
        groq: VALID_SMALL,
        cerebras: VALID_LARGE,
        together: INVALID_TOO_FEW_COMPONENTS,
      }),
    });

    expect(result.candidates).toHaveLength(3);
    expect(result.candidates.map((c) => c.valid)).toEqual([true, true, false]);
    expect(result.selectedId).toBe('cand-2');
    expect(result.degraded).toBe(false);
  });

  it('3. un candidat invalide est exclu de la selection', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({ groq: INVALID_TOO_FEW_COMPONENTS, cerebras: VALID_SMALL }),
    });

    expect(result.candidates[0]?.valid).toBe(false);
    expect(result.selectedId).toBe('cand-2');
  });

  it('4. un seul provider disponible -> degraded avec raison', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({ groq: VALID_SMALL }),
    });

    expect(result.candidates).toHaveLength(1);
    expect(result.degraded).toBe(true);
    expect(result.degradedReasons.join(' ')).toContain('1/3');
  });

  it('5. tous les appels echouent -> aucun candidat valide, pas de selection', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({
        groq: new Error('boom groq'),
        cerebras: new Error('boom cerebras'),
        together: new Error('boom together'),
      }),
    });

    expect(result.candidates).toHaveLength(3);
    expect(result.candidates.every((c) => !c.valid)).toBe(true);
    expect(result.selectedId).toBeNull();
    expect(result.degraded).toBe(true);
    expect(result.degradedReasons.join(' ')).toContain('aucun candidat valide');
  });

  it('6. JSON invalide -> candidat invalide, pas de fallback silencieux', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({ groq: 'pas du json', cerebras: VALID_SMALL }),
    });

    expect(result.candidates[0]?.valid).toBe(false);
    expect(result.candidates[0]?.validationErrors).toContain('JSON netlist invalide');
    expect(result.selectedId).toBe('cand-2');
  });
});

function judgeDeps(opts: {
  fanout: Record<string, string | Error>;
  judge?: string | Error;
  judgeProvider?: string;
  rag?: 'ok' | 'throw';
}): MfgDeps {
  const judgeProvider = opts.judgeProvider ?? 'judge';
  return {
    availableProviders: Object.keys(opts.fanout),
    judgeProvider,
    callLlm: async (provider) => {
      if (provider === judgeProvider && opts.judge !== undefined) {
        if (opts.judge instanceof Error) throw opts.judge;
        return { content: opts.judge, model: 'judge-model', provider };
      }
      const r = opts.fanout[provider];
      if (r === undefined) throw new Error(`provider inattendu: ${provider}`);
      if (r instanceof Error) throw r;
      return { content: r, model: `${provider}-model`, provider };
    },
    searchRag: async (collection) => {
      if (opts.rag === 'throw') throw new Error('rag down');
      return [{ collection, title: 'IPC-2221', section: 'clearance', content: 'clearance 0.2 mm', score: 1.2 }];
    },
  };
}

describe('runMfgGenerate (Phase A2, juge RAG)', () => {
  it('7. le juge peut selectionner un autre candidat que le score deterministe', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'alimentation 5V',
      deps: judgeDeps({
        fanout: { groq: VALID_SMALL, cerebras: VALID_LARGE, together: INVALID_TOO_FEW_COMPONENTS },
        judge: JSON.stringify({
          scores: [
            { candidateId: 'cand-1', score: 90, rationale: 'simple et correct' },
            { candidateId: 'cand-2', score: 70, rationale: 'plus complet' },
          ],
          selectedId: 'cand-1',
          justification: 'juge ok',
        }),
      }),
    });

    expect(result.selectedId).toBe('cand-1');
    expect(result.justification).toBe('juge ok');
    expect(result.judgeError).toBeUndefined();
    expect(result.candidates[0]?.judgeScore).toBe(90);
    expect(result.degraded).toBe(false);
  });

  it('8. juge avec JSON invalide -> selection deterministe conservee', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: judgeDeps({
        fanout: { groq: VALID_SMALL, cerebras: VALID_LARGE },
        judge: 'pas du json',
      }),
    });

    expect(result.selectedId).toBe('cand-2');
    expect(result.judgeError).toBe('JSON juge invalide');
    expect(result.degraded).toBe(true);
  });

  it('9. RAG en echec -> juge non execute, selection deterministe', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: judgeDeps({ fanout: { groq: VALID_SMALL, cerebras: VALID_LARGE }, rag: 'throw' }),
    });

    expect(result.selectedId).toBe('cand-2');
    expect(result.judgeError).toBe('rag down');
    expect(result.degradedReasons).toContain('juge RAG en echec');
  });

  it('10. juge selectionnant un id inconnu -> ignore, selection deterministe', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: judgeDeps({
        fanout: { groq: VALID_SMALL, cerebras: VALID_LARGE },
        judge: JSON.stringify({
          scores: [{ candidateId: 'cand-9', score: 99, rationale: 'fantome' }],
          selectedId: 'cand-9',
          justification: 'fantome',
        }),
      }),
    });

    expect(result.selectedId).toBe('cand-2');
    expect(result.judgeError).toContain('selectedId inconnu');
  });
});

describe('regle stricte composants figes', () => {
  it('11. un candidat qui ajoute une reference est invalide', async () => {
    const extra = JSON.stringify({
      components: [
        { ref: 'U1', name: 'a' },
        { ref: 'R1', name: 'b' },
        { ref: 'C1', name: 'c' },
        { ref: 'R2', name: 'd' },
      ],
      nets: [
        { name: 'VCC', type: 'power', pins: ['U1.8', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'C1.2'] },
      ],
    });
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      allowedRefs: ['U1', 'R1', 'C1'],
      deps: fakeDeps({ groq: extra }),
    });

    expect(result.candidates[0]?.valid).toBe(false);
    expect(result.candidates[0]?.validationErrors.join(' ')).toContain('composants modifies');
    expect(result.selectedId).toBeNull();
  });

  it('12. memes references -> valide, placement propose filtre sur les refs autorisees', async () => {
    const content = JSON.stringify({
      components: [
        { ref: 'U1', name: 'a' },
        { ref: 'R1', name: 'b' },
        { ref: 'C1', name: 'c' },
      ],
      nets: [
        { name: 'VCC', type: 'power', pins: ['U1.8', 'R1.1'] },
        { name: 'GND', type: 'ground', pins: ['U1.1', 'C1.2'] },
      ],
      placement: [
        { ref: 'U1', xMm: 5, yMm: 6, rotationDeg: 0 },
        { ref: 'X9', xMm: 1, yMm: 1, rotationDeg: 0 },
      ],
    });
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      allowedRefs: ['U1', 'R1', 'C1'],
      deps: fakeDeps({ groq: content }),
    });

    expect(result.candidates[0]?.valid).toBe(true);
    expect(result.candidates[0]?.proposedPlacement?.map((p) => p.ref)).toEqual(['U1']);
  });

  it('13. le prompt rappelle la regle stricte quand allowedRefs est fourni', () => {
    const prompt = buildMfgNetlistPrompt('cdc', ['U1', 'R1']);
    expect(prompt).toContain('REGLE STRICTE');
    expect(prompt).toContain('U1, R1');
  });

  it('14. fences markdown parsees ; echec de parsing -> rawContent conserve', async () => {
    const fenced = 'Voici le resultat:\n```json\n' + VALID_SMALL + '\n```\nFin.';
    const ok = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({ groq: fenced }),
    });
    expect(ok.candidates[0]?.valid).toBe(true);

    const bad = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      deps: fakeDeps({ groq: 'pas du json' }),
    });
    expect(bad.candidates[0]?.rawContent).toBe('pas du json');
  });

  it('15. nature modifiee vs flux de reference -> candidat rejete', async () => {
    const result = await runMfgGenerate({
      projectId: 'p1',
      cdcTechnique: 'x',
      allowedRefs: ['U1', 'R1', 'C1'],
      referenceComponents: [
        { ref: 'U1', name: 'NE556' },
        { ref: 'R1', name: 'Resistor' },
        { ref: 'C1', name: 'Cap' },
      ],
      deps: fakeDeps({ groq: VALID_SMALL }),
    });

    expect(result.candidates[0]?.valid).toBe(false);
    expect(result.candidates[0]?.validationErrors.join(' ')).toContain('nature modifiee U1');
    expect(result.selectedId).toBeNull();
  });

  it('16. le prompt inclut l etat courant complet et les regles d optimisation', () => {
    const prompt = buildMfgNetlistPrompt('cdc', ['U1', 'R1'], {
      components: [{ ref: 'U1', name: 'NE555' }],
      currentState: {
        board: { originX: 10, originY: 20, widthMm: 100, heightMm: 80 },
        components: [
          { ref: 'U1', name: 'NE555', xMm: 15, yMm: 25, rotationDeg: 0, status: 'validated' },
        ],
        nets: [{ name: 'VCC', pins: ['U1.8'] }],
      },
      rules: ['Regle A', 'Regle B'],
    });

    expect(prompt).toContain('ETAT ACTUEL COMPLET DU PLATEAU');
    expect(prompt).toContain('U1(NE555)@(15,25)');
    expect(prompt).toContain('Nets (1) : VCC[1]');
    expect(prompt).toContain('REGLES D OPTIMISATION');
    expect(prompt).toContain('1. Regle A');
  });
});
