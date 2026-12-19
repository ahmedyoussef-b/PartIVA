import { describe, expect, it } from 'vitest';
import { buildFeasibilityAnalysis, parseFeasibilityAnalysis } from '@/lib/cdc/feasibility';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';

const semantic: SemanticIR = { objectives: ['Obj'], functions: ['Mesurer'], actors: [], environment: [], needs: [], unknowns: [], source: 'CDC1', validation_status: 'valid', generatedAt: new Date().toISOString() };
const functional: FunctionalIR = { functions: [{ id: 'fn-1', name: 'Mesurer', description: '', subFunctions: ['Capter'], source: 'CDC1', validation_status: 'needs_review' }], dependencies: [], unknowns: [], source: 'CDC1+SemanticIR', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const reqs: RequirementsStructure = {
  requirements: [
    { id: 'FR-001', type: 'functional', text: 'Mesurer la température', status: 'confirmed', source: 'FunctionalIR', derivedFrom: 'fn-1' },
    { id: 'PR-001', type: 'performance', text: 'Précision 0.1C', status: 'to_define', source: 'SemanticIR' },
  ],
  counts: { functional: 1, performance: 1, nonFunctional: 0 },
  unknowns: [],
  source: 'CDC1+SemanticIR+FunctionalIR',
  validation_status: 'needs_review',
  generatedAt: new Date().toISOString(),
};
const emptyReqs: RequirementsStructure = { requirements: [], counts: { functional: 0, performance: 0, nonFunctional: 0 }, unknowns: ['vide'], source: 'CDC1+SemanticIR+FunctionalIR', validation_status: 'incomplete', generatedAt: new Date().toISOString() };

describe('CDC-5 - Engineering Feasibility', () => {
  it('produit des assessments faisabilité avec RAG injecté', async () => {
    const fa = await buildFeasibilityAnalysis(reqs, semantic, functional, {
      projectId: 'p1',
      searchRagFn: async () => [{ chunk: { content: 'PCB thermal sensor guidelines' } }] as unknown as Parameters<typeof extractFeasibility>[1]['searchRagFn'],
      callLlm: async () => JSON.stringify({
        assessments: [
          { requirementId: 'FR-001', feasible: 'yes', constraints: ['Capteur température requis'], limitations: [], recommendations: ['Vérifier plage'], source: 'RequirementsStructure', validation_status: 'needs_review' },
          { requirementId: 'PR-001', feasible: 'uncertain', constraints: [], limitations: ['Précision non définie'], recommendations: ['Clarifier précision'], source: 'RequirementsStructure', validation_status: 'needs_review' }
        ],
        globalFeasibility: 'uncertain',
        unknowns: ['Précision cible absente']
      }),
    });
    expect(fa.assessments).toHaveLength(2);
    expect(fa.assessments[0].feasible).toBe('yes');
    expect(fa.assessments[1].feasible).toBe('uncertain');
    expect(fa.globalFeasibility).toBe('uncertain');
    expect(fa.ragHitsCount).toBe(1);
    expect(fa.unknowns.some((u) => u.includes('PR-001'))).toBe(true);
  });

  it('retourne incomplete+unknown quand Requirements Structure vide', async () => {
    const fa = await buildFeasibilityAnalysis(emptyReqs, semantic, functional, { projectId: 'p2', callLlm: async () => '{}' });
    expect(fa.assessments).toHaveLength(0);
    expect(fa.globalFeasibility).toBe('unknown');
    expect(fa.validation_status).toBe('incomplete');
    expect(fa.unknowns.join(' ')).toMatch(/vide|impossible|needs_review/i);
  });

  it('marque infeasible quand une exigence est explicitement non faisable', () => {
    const fa = parseFeasibilityAnalysis(JSON.stringify({
      assessments: [
        { requirementId: 'FR-001', feasible: 'no', constraints: ['Contrainte dure'], limitations: ['Composant absent'], recommendations: ['Revoir exigence'], source: 'RequirementsStructure', validation_status: 'needs_review' }
      ],
      globalFeasibility: 'infeasible',
      unknowns: []
    }));
    expect(fa.globalFeasibility).toBe('infeasible');
    expect(fa.validation_status).toBe('needs_review');
  });

  it('JSON invalide => aucune évaluation inventée + unknown explicite', () => {
    const fa = parseFeasibilityAnalysis('not json');
    expect(fa.assessments).toHaveLength(0);
    expect(fa.globalFeasibility).toBe('unknown');
    expect(fa.validation_status).toBe('incomplete');
    expect(fa.unknowns.length).toBeGreaterThan(0);
  });

  it('normalise feasible inconnu en uncertain (pas de faux oui)', () => {
    const fa = parseFeasibilityAnalysis(JSON.stringify({
      assessments: [{ requirementId: 'FR-002', feasible: 'maybe', constraints: [], limitations: [], recommendations: [], source: 'CDC1' }],
      unknowns: []
    }));
    expect(fa.assessments[0].feasible).toBe('uncertain');
    expect(fa.globalFeasibility).toBe('uncertain');
    expect(fa.unknowns.some((u) => u.includes('FR-002'))).toBe(true);
  });
});
