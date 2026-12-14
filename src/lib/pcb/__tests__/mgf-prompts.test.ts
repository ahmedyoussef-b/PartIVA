import { describe, expect, it } from 'vitest';
import {
  buildComponentPlacementPrompt,
  buildConstrainedPlacementPrompt,
  buildCrossReviewPrompt,
  buildGlobalRefinementPrompt,
  buildPlacementPrompt,
  buildSingleNetCorrectionPrompt,
  buildTargetedCorrectionPrompt,
  buildMoveEvaluationPrompt,
  type PlacementPromptInput,
} from '../mgf-prompts';
import type { AdoptedFlux } from '../adopted-flux';

const RULES = ['Connecteurs sur le bord', 'Découplage près des broches'];

function makeAdopted(n: number): AdoptedFlux {
  return {
    projectId: 'p1',
    runId: 'mfg-1',
    components: Array.from({ length: n }, (_, i) => ({
      ref: `U${i + 1}`,
      name: `Composant ${i + 1}`,
      footprint: `Package_DIP:DIP-${i + 8}`,
      value: `${i + 1}uF`,
      xMm: 10 + i,
      yMm: 20 + i,
      rotationDeg: i % 4 === 0 ? 90 : 0,
    })),
    board: { originX: 5, originY: 5, widthMm: 100, heightMm: 80 },
    anchors: [],
    adoptedAt: '2026-12-13T00:00:00.000Z',
  };
}

const BASE: PlacementPromptInput = {
  adopted: makeAdopted(2),
  ragHits: [{ collection: 'rag_spec', title: 'IPC-2221', section: 'clearance', score: 1.25 }],
  rules: RULES,
};

describe('buildPlacementPrompt', () => {
  it('1. contient les refs, positions initiales et regles', () => {
    const prompt = buildPlacementPrompt(BASE);
    expect(prompt).toContain('U1');
    expect(prompt).toContain('U2');
    expect(prompt).toContain('| U1 | 10 | 20 | 90 |');
    expect(prompt).toContain('| U2 | 11 | 21 | 0 |');
    expect(prompt).toContain('1. Connecteurs sur le bord');
    expect(prompt).toContain('2. Découplage près des broches');
    expect(prompt).toContain('Plateau : 100 x 80 mm');
  });

  it('2. contient la consigne de ne pas modifier la liste', () => {
    expect(buildPlacementPrompt(BASE)).toContain('EXACTEMENT les mêmes composants');
  });

  it('3. contient le format JSON attendu', () => {
    const prompt = buildPlacementPrompt(BASE);
    expect(prompt).toContain('"placement":');
    expect(prompt).toContain('"rationale":');
  });

  it('4. tronque le contenu RAG a 200 chars', () => {
    const long = 'x'.repeat(500);
    const prompt = buildPlacementPrompt({
      ...BASE,
      ragHits: [{ title: 'Doc', section: 's', score: 1, content: long }],
    });
    expect(prompt).toContain('x'.repeat(200));
    expect(prompt).not.toContain('x'.repeat(201));
  });

  it('5. flux adopte vide -> throw explicite', () => {
    expect(() => buildPlacementPrompt({ ...BASE, adopted: { ...makeAdopted(0) } })).toThrow(
      /Flux adopté vide/,
    );
  });

  it('6. 50+ composants -> tronque a 50 sans throw', () => {
    const prompt = buildPlacementPrompt({ ...BASE, adopted: makeAdopted(55) });
    expect(prompt).toContain('U50');
    expect(prompt).not.toContain('U51');
    expect(prompt).toContain('tronquée à 50 composants sur 55');
  });

  it('7. avec 2 anchors (U1, J1) -> section ANCHORS et refs listees', () => {
    const adopted = makeAdopted(2);
    adopted.components[1] = { ...adopted.components[1]!, ref: 'J1', name: 'Connector' };
    adopted.anchors = ['U1', 'J1'];
    const prompt = buildPlacementPrompt({ ...BASE, adopted });
    expect(prompt).toContain('## ANCHORS');
    expect(prompt).toContain('NE JAMAIS DÉPLACER');
    expect(prompt).toContain('| U1 |');
    expect(prompt).toContain('| J1 |');
    expect(prompt).toContain('Connecteur');
  });

  it('8. sans anchors -> mention explicite', () => {
    expect(buildPlacementPrompt(BASE)).toContain('(aucun anchor pour ce projet)');
  });

  it('9. consigne finale sur les anchors', () => {
    expect(buildPlacementPrompt(BASE)).toContain(
      'Tu ne dois PAS modifier les positions des anchors',
    );
  });

  it('14. feedback injecte dans le prompt', () => {
    const prompt = buildPlacementPrompt({
      ...BASE,
      feedback: [
        {
          rejectedComponents: [{ ref: 'U1', xMm: 1, yMm: 2, rotationDeg: 0 }],
          appliedComponents: [{ ref: 'U1', xMm: 3, yMm: 4, rotationDeg: 90 }],
          reason: 'trop loin de J1',
        },
      ],
    });
    expect(prompt).toContain('## EXEMPLES DE PRÉFÉRENCES UTILISATEUR');
    expect(prompt).toContain('trop loin de J1');
    expect(prompt).toContain('| U1 | 1 | 2 | 0 |');
    expect(prompt).toContain('| U1 | 3 | 4 | 90 |');
  });

  it('15. sans feedback -> section absente', () => {
    expect(buildPlacementPrompt(BASE)).not.toContain('## EXEMPLES DE PRÉFÉRENCES UTILISATEUR');
  });
});

describe('prompts C.4 (raffinement + cross-review)', () => {
  const adopted = makeAdopted(2);
  const assembled = [
    { ref: 'U1', xMm: 10, yMm: 20, rotationDeg: 0 },
    { ref: 'U2', xMm: 30, yMm: 40, rotationDeg: 90 },
  ];

  it('16. buildGlobalRefinementPrompt : placement assemble + consigne alternative', () => {
    const prompt = buildGlobalRefinementPrompt({
      assembledPlacement: assembled,
      adopted,
      rules: RULES,
      ragHits: [{ title: 'IPC', section: 's', score: 1 }],
    });
    expect(prompt).toContain('## PLACEMENT ASSEMBLÉ');
    expect(prompt).toContain('| U1 | 10 | 20 | 0 |');
    expect(prompt).toContain('version ALTERNATIVE');
    expect(prompt).toContain('Ne modifie PAS la liste des composants');
  });

  it('17. buildCrossReviewPrompt avec 2 propositions : sources et criteres', () => {
    const prompt = buildCrossReviewPrompt({
      proposals: [
        { source: 'assembled', components: assembled, rationale: 'base' },
        { source: 'gemini', components: assembled, rationale: 'alt' },
      ],
      adopted,
      rules: RULES,
    });
    expect(prompt).toContain('PROPOSITION A (assembled)');
    expect(prompt).toContain('PROPOSITION B (gemini)');
    expect(prompt).toContain('## CRITÈRES');
    expect(prompt).toContain('"selectedSource"');
  });

  it('18. buildCrossReviewPrompt avec 3 propositions', () => {
    const prompt = buildCrossReviewPrompt({
      proposals: [
        { source: 'assembled', components: assembled, rationale: 'a' },
        { source: 'gemini', components: assembled, rationale: 'b' },
        { source: 'cloudflare', components: assembled, rationale: 'c' },
      ],
      adopted,
      rules: RULES,
    });
    expect(prompt).toContain('PROPOSITION C (cloudflare)');
  });
});

describe('buildTargetedCorrectionPrompt', () => {
  const adopted = makeAdopted(3);
  const faulty = [
    { ref: 'U2', name: 'Composant 2', localScore: 45, reasons: ['trop loin de U1 (15mm)'] },
    { ref: 'U3', name: 'Composant 3', localScore: 30, reasons: ['chevauchement avec U1'] },
  ];
  const placed = [
    { ref: 'U1', xMm: 10, yMm: 10, rotationDeg: 0 },
    { ref: 'R1', xMm: 20, yMm: 20, rotationDeg: 0 },
    { ref: 'R2', xMm: 30, yMm: 30, rotationDeg: 0 },
  ];

  it('19. 2 fautifs + 3 figes', () => {
    const prompt = buildTargetedCorrectionPrompt({
      adopted,
      faultyComponents: faulty,
      placedSoFar: placed,
      ragHits: [],
      rules: RULES,
    });
    expect(prompt).toContain('| U2 | Composant 2 | 45 |');
    expect(prompt).toContain('| U3 | Composant 3 | 30 |');
    for (const p of placed) expect(prompt).toContain(`| ${p.ref} | ${p.xMm} | ${p.yMm} |`);
    expect(prompt).toContain('Ne déplace PAS les composants figés');
  });

  it('20. 0 fautif -> throw', () => {
    expect(() =>
      buildTargetedCorrectionPrompt({
        adopted,
        faultyComponents: [],
        placedSoFar: placed,
        ragHits: [],
        rules: RULES,
      }),
    ).toThrow(/Aucun composant fautif/);
  });

  it('21. 1 fautif, 0 fige', () => {
    const prompt = buildTargetedCorrectionPrompt({
      adopted,
      faultyComponents: [faulty[0]!],
      placedSoFar: [],
      ragHits: [],
      rules: RULES,
    });
    expect(prompt).toContain('| U2 |');
    expect(prompt).toContain('(aucun)');
  });
});

describe('buildConstrainedPlacementPrompt', () => {
  const adopted = { ...makeAdopted(2), anchors: ['U1'] };

  it('22. avec contraintes -> quadrant et composant', () => {
    const prompt = buildConstrainedPlacementPrompt({
      adopted,
      targetComponent: { ref: 'U2', name: 'Composant 2', footprint: 'DIP-9' },
      placedSoFar: [{ ref: 'U1', xMm: 10, yMm: 20, rotationDeg: 0 }],
      ragHits: [],
      rules: RULES,
      constraints: { minX: 5, maxX: 15, minY: 6, maxY: 16 },
    });
    expect(prompt).toContain('x ∈ [5, 15]');
    expect(prompt).toContain('y ∈ [6, 16]');
    expect(prompt).toContain('ref: U2');
  });

  it('23. sans contraintes -> board entier', () => {
    const prompt = buildConstrainedPlacementPrompt({
      adopted,
      targetComponent: { ref: 'U2', name: 'x' },
      placedSoFar: [],
      ragHits: [],
      rules: RULES,
    });
    expect(prompt).toContain('quadrant : board entier');
  });

  it('24. cible anchor -> signale (defensif)', () => {
    const prompt = buildConstrainedPlacementPrompt({
      adopted,
      targetComponent: { ref: 'U1', name: 'NE555' },
      placedSoFar: [],
      ragHits: [],
      rules: RULES,
    });
    expect(prompt).toMatch(/anchor figé/);
  });

  it('27. buildMoveEvaluationPrompt : etat du flux + score geometrique + RAG', () => {
    const prompt = buildMoveEvaluationPrompt({
      adopted,
      componentRef: 'U1',
      from: { x: 10, y: 20 },
      to: { x: 15, y: 25 },
      geometric: {
        score: 72,
        criteria: [{ label: 'Clearance bord', score: 100, explanation: 'OK' }],
      },
      ragHits: [{ title: 'IPC-2221', section: 'clearance', score: 1.1, content: 'x' }],
      rules: RULES,
    });
    expect(prompt).toContain('ETAT INITIAL DU FLUX ADOPTE');
    expect(prompt).toContain('position initiale : (10, 20) mm -> nouvelle position : (15, 25) mm');
    expect(prompt).toContain('SCORE GEOMETRIQUE (algorithme) : 72/100');
    expect(prompt).toContain('IPC-2221');
    expect(prompt).toContain('"decision": "validated" | "rejected"');
  });
});

describe('buildSingleNetCorrectionPrompt', () => {
  it('25. contient le net cible, ses composants et l erreur', () => {
    const prompt = buildSingleNetCorrectionPrompt({
      net: { name: 'RESET', pins: ['U1.4', 'R1.2'] },
      components: [
        { reference: 'U1', name: 'NE555', footprint: 'DIP-8' },
        { reference: 'R1', name: 'Resistor' },
        { reference: 'R9', name: 'Hors net' },
      ],
      ragHits: [{ title: 'IPC', section: 'clearance', score: 1 }],
      validationError: 'R1.2 inconnu',
    });
    expect(prompt).toContain('name: RESET');
    expect(prompt).toContain('| U1 | NE555 | DIP-8 |');
    expect(prompt).toContain('| R1 |');
    expect(prompt).not.toContain('| R9 |');
    expect(prompt).toContain('R1.2 inconnu');
  });

  it('26. isolation : aucun autre net dans le prompt', () => {
    const prompt = buildSingleNetCorrectionPrompt({
      net: { name: 'RESET', pins: ['U1.4', 'R1.2'] },
      components: [{ reference: 'U1' }, { reference: 'R1' }],
      ragHits: [],
    });
    expect(prompt).not.toContain('GND');
    expect(prompt).toContain('Ne modifie pas les autres nets');
  });
});

describe('buildComponentPlacementPrompt', () => {
  const adopted = { ...makeAdopted(2), anchors: ['U1'] };
  const placedSoFar = [{ ref: 'U1', xMm: 10, yMm: 20, rotationDeg: 90 }];
  const base = {
    adopted,
    placedSoFar,
    ragHits: [{ collection: 'rag_spec', title: 'IPC-2221', section: 'clearance', score: 1 }],
    rules: RULES,
  };

  it('10. contient la cible, les composants places et les anchors', () => {
    const prompt = buildComponentPlacementPrompt({
      ...base,
      targetComponent: { ref: 'U2', name: 'Composant 2', footprint: 'Package_DIP:DIP-9' },
    });
    expect(prompt).toContain('## COMPOSANT À PLACER');
    expect(prompt).toContain('ref: U2');
    expect(prompt).toContain('| U1 | 10 | 20 | 90 |');
    expect(prompt).toContain('## ANCHORS');
    expect(prompt).toContain('- U1');
  });

  it('11. previousError -> section ERREUR PRÉCÉDENTE', () => {
    const prompt = buildComponentPlacementPrompt({
      ...base,
      targetComponent: { ref: 'U2', name: 'x' },
      previousError: 'Chevauchement : U2 et U1',
    });
    expect(prompt).toContain('## ERREUR PRÉCÉDENTE');
    expect(prompt).toContain('Chevauchement : U2 et U1');
  });

  it('12. placedSoFar vide -> mention explicite', () => {
    const prompt = buildComponentPlacementPrompt({
      ...base,
      placedSoFar: [],
      targetComponent: { ref: 'U2', name: 'x' },
    });
    expect(prompt).toContain("(aucun composant placé pour l'instant)");
  });

  it('13. cible deja anchor -> signale dans le prompt', () => {
    const prompt = buildComponentPlacementPrompt({
      ...base,
      targetComponent: { ref: 'U1', name: 'NE555' },
    });
    expect(prompt).toMatch(/anchor figé/);
  });
});
