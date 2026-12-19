import { describe, expect, it } from 'vitest';
import { buildParameterEngineering, parseParameterEngineering } from '@/lib/cdc/parameters';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';

const semantic: SemanticIR = { objectives: ['Alimenter carte'], functions: ['Alimenter'], actors: [], environment: [], needs: ['5V'], unknowns: [], source: 'CDC1', validation_status: 'valid', generatedAt: new Date().toISOString() };
const functional: FunctionalIR = { functions: [{ id: 'fn-1', name: 'Alimenter', description: '', subFunctions: ['Réguler'], source: 'CDC1', validation_status: 'needs_review' }], dependencies: [], unknowns: [], source: 'CDC1+SemanticIR', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const reqs: RequirementsStructure = { requirements: [{ id: 'FR-001', type: 'functional', text: 'Alimenter en 5V', status: 'confirmed', source: 'CDC1', derivedFrom: 'fn-1' }], counts: { functional: 1, performance: 0, nonFunctional: 0 }, unknowns: [], source: 'CDC1+SemanticIR+FunctionalIR', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const feas: FeasibilityAnalysis = { assessments: [{ requirementId: 'FR-001', feasible: 'yes', constraints: [], limitations: [], recommendations: [], source: 'RequirementsStructure', validation_status: 'needs_review' }], globalFeasibility: 'feasible', unknowns: [], source: 'CDC1+SemanticIR+FunctionalIR+RequirementsStructure+RAG', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const emptySemantic: SemanticIR = { ...semantic, objectives: [], functions: [], needs: [], validation_status: 'incomplete', unknowns: ['vide'] };
const emptyFunctional: FunctionalIR = { ...functional, functions: [], validation_status: 'incomplete', unknowns: ['vide'] };
const emptyReqs: RequirementsStructure = { ...reqs, requirements: [], counts: { functional: 0, performance: 0, nonFunctional: 0 }, validation_status: 'incomplete', unknowns: ['vide'] };
const emptyFeas: FeasibilityAnalysis = { ...feas, assessments: [], globalFeasibility: 'unknown', validation_status: 'incomplete', unknowns: ['vide'] };

describe('CDC-6 - Parameter Engineering', () => {
  it('conserve un paramètre confirmé explicite (valeur prouvée)', async () => {
    const pe = await buildParameterEngineering(reqs, feas, semantic, functional, {
      projectId: 'p1',
      searchRagFn: async () => [{ chunk: { content: '5V rail standard' } }] as unknown as Parameters<typeof extractParameters>[1]['searchRagFn'],
      callLlm: async () => JSON.stringify({
        parameters: [
          { id: 'x', name: 'tension_alimentation', category: 'electrical', value: 5, unit: 'V', min: null, max: null, tolerance: null, appliesTo: ['FR-001'], status: 'confirmed', source: 'CDC1', derivedFrom: 'FR-001', validation_status: 'needs_review' }
        ],
        unknowns: []
      }),
    });
    expect(pe.parameters).toHaveLength(1);
    expect(pe.parameters[0]).toMatchObject({ id: 'PARAM-001', name: 'tension_alimentation', value: 5, unit: 'V', status: 'confirmed' });
    expect(pe.ragHitsCount).toBe(1);
  });

  it('paramètre sans valeur prouvée => null/to_define + unknown (pas d invention)', () => {
    const pe = parseParameterEngineering(JSON.stringify({
      parameters: [
        { name: 'courant_max', category: 'electrical', value: null, unit: null, min: null, max: null, tolerance: null, appliesTo: ['FR-001'], status: 'confirmed', source: 'CDC1' }
      ],
      unknowns: []
    }));
    expect(pe.parameters[0].value).toBeNull();
    expect(pe.parameters[0].status).toBe('to_define');
    expect(pe.validation_status).toBe('needs_review');
    expect(pe.unknowns.some((u) => u.includes('courant_max') && u.includes('sans valeur prouvée'))).toBe(true);
  });

  it('CDC1/IR vides => incomplete + unknown explicite', async () => {
    const pe = await buildParameterEngineering(emptyReqs, emptyFeas, emptySemantic, emptyFunctional, { projectId: 'p2', callLlm: async () => '{}' });
    expect(pe.parameters).toHaveLength(0);
    expect(pe.validation_status).toBe('incomplete');
    expect(pe.unknowns.join(' ')).toMatch(/vide|impossible|needs_review/i);
  });

  it('normalise catégories/statuts invalides sans inventer', () => {
    const pe = parseParameterEngineering(JSON.stringify({
      parameters: [
        { name: 'freq', category: 'invalid', value: '10', unit: 'Hz', status: 'weird', source: 'SemanticIR', appliesTo: [] }
      ],
      unknowns: []
    }));
    expect(pe.parameters[0].category).toBe('other');
    expect(pe.parameters[0].status).toBe('needs_review');
    expect(pe.parameters[0].value).toBe('10');
  });

  it('JSON invalide => aucun paramètre inventé + unknown explicite', () => {
    const pe = parseParameterEngineering('not json');
    expect(pe.parameters).toHaveLength(0);
    expect(pe.unknowns.length).toBeGreaterThan(0);
    expect(pe.validation_status).toBe('incomplete');
  });
});
