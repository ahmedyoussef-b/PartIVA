import { describe, expect, it } from 'vitest';
import { buildConstraintDependency, parseConstraintDependency } from '@/lib/cdc/constraints';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';
import type { ParameterEngineering } from '@/lib/cdc/parameters';

const semantic: SemanticIR = { objectives: ['Obj'], functions: ['Alimenter'], actors: [], environment: [], needs: ['5V'], unknowns: [], source: 'CDC1', validation_status: 'valid', generatedAt: new Date().toISOString() };
const functional: FunctionalIR = { functions: [{ id: 'fn-1', name: 'Alimenter', description: '', subFunctions: ['Réguler'], source: 'CDC1', validation_status: 'needs_review' }], dependencies: [], unknowns: [], source: 'CDC1+SemanticIR', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const reqs: RequirementsStructure = { requirements: [{ id: 'FR-001', type: 'functional', text: 'Alimenter 5V', status: 'confirmed', source: 'CDC1', derivedFrom: 'fn-1' }], counts: { functional: 1, performance: 0, nonFunctional: 0 }, unknowns: [], source: 'CDC1+SemanticIR+FunctionalIR', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const feas: FeasibilityAnalysis = { assessments: [{ requirementId: 'FR-001', feasible: 'yes', constraints: [], limitations: [], recommendations: [], source: 'RequirementsStructure', validation_status: 'needs_review' }], globalFeasibility: 'feasible', unknowns: [], source: 'x', validation_status: 'needs_review', generatedAt: new Date().toISOString() };
const params: ParameterEngineering = { parameters: [{ id: 'PARAM-001', name: 'tension_alimentation', category: 'electrical', value: 5, unit: 'V', min: null, max: null, tolerance: null, appliesTo: ['FR-001'], status: 'confirmed', source: 'CDC1', derivedFrom: 'FR-001', validation_status: 'needs_review' }], unknowns: [], source: 'x', validation_status: 'needs_review', generatedAt: new Date().toISOString() };

const emptySemantic: SemanticIR = { ...semantic, objectives: [], functions: [], needs: [], validation_status: 'incomplete', unknowns: ['vide'] };
const emptyFunctional: FunctionalIR = { ...functional, functions: [], validation_status: 'incomplete', unknowns: ['vide'] };
const emptyReqs: RequirementsStructure = { ...reqs, requirements: [], counts: { functional: 0, performance: 0, nonFunctional: 0 }, validation_status: 'incomplete', unknowns: ['vide'] };
const emptyFeas: FeasibilityAnalysis = { ...feas, assessments: [], globalFeasibility: 'unknown', validation_status: 'incomplete', unknowns: ['vide'] };
const emptyParams: ParameterEngineering = { ...params, parameters: [], validation_status: 'incomplete', unknowns: ['vide'] };

describe('CDC-7 - Constraint & Dependency', () => {
  it('construit contraintes/dépendances avec RAG injecté', async () => {
    const cd = await buildConstraintDependency(reqs, params, feas, semantic, functional, {
      projectId: 'p1',
      searchRagFn: async () => [{ chunk: { content: 'decoupling near regulator' } }] as unknown as Parameters<typeof extractConstraints>[1]['searchRagFn'],
      callLlm: async () => JSON.stringify({
        constraints: [{ id: 'x', type: 'electrical', description: 'Découplage requis près du régulateur', appliesTo: ['FR-001', 'PARAM-001'], severity: 'hard', source: 'RAG', derivedFrom: 'FR-001', validation_status: 'needs_review' }],
        dependencies: [{ id: 'x', from: 'PARAM-001', to: 'FR-001', type: 'requires', description: 'La tension 5V conditionne FR-001', source: 'RequirementsStructure', validation_status: 'needs_review' }],
        unknowns: ['Valeur condensateur de découplage non prouvée']
      }),
    });
    expect(cd.constraints[0]).toMatchObject({ id: 'CON-001', severity: 'hard' });
    expect(cd.dependencies[0]).toMatchObject({ id: 'DEP-001', from: 'PARAM-001', to: 'FR-001', type: 'requires' });
    expect(cd.ragHitsCount).toBe(1);
    expect(cd.validation_status).toBe('needs_review');
  });

  it('entrées vides => incomplete + unknown explicite', async () => {
    const cd = await buildConstraintDependency(emptyReqs, emptyParams, emptyFeas, emptySemantic, emptyFunctional, { projectId: 'p2', callLlm: async () => '{}' });
    expect(cd.constraints).toHaveLength(0);
    expect(cd.dependencies).toHaveLength(0);
    expect(cd.validation_status).toBe('incomplete');
    expect(cd.unknowns.join(' ')).toMatch(/vide|impossible|needs_review/i);
  });

  it('contrainte incomplète/non prouvée => needs_review + unknown', () => {
    const cd = parseConstraintDependency(JSON.stringify({
      constraints: [{ type: 'thermal', description: 'Température limitée', appliesTo: [], severity: 'unknown', source: 'CDC1' }],
      dependencies: [],
      unknowns: []
    }));
    expect(cd.constraints[0].validation_status).toBe('needs_review');
    expect(cd.validation_status).toBe('needs_review');
    expect(cd.unknowns.some((u) => u.includes('CON-001'))).toBe(true);
  });

  it('JSON invalide => aucune invention + unknown explicite', () => {
    const cd = parseConstraintDependency('not json');
    expect(cd.constraints).toHaveLength(0);
    expect(cd.dependencies).toHaveLength(0);
    expect(cd.unknowns.length).toBeGreaterThan(0);
    expect(cd.validation_status).toBe('incomplete');
  });

  it('normalise dépendance/type invalide et ignore dépendance sans from/to', () => {
    const cd = parseConstraintDependency(JSON.stringify({
      constraints: [],
      dependencies: [
        { from: 'PARAM-001', to: 'FR-001', type: 'weird', description: 'lien', source: 'CDC1' },
        { from: '', to: 'FR-001', type: 'requires', description: 'bad' }
      ],
      unknowns: []
    }));
    expect(cd.dependencies).toHaveLength(1);
    expect(cd.dependencies[0].type).toBe('other');
    expect(cd.dependencies[0].id).toBe('DEP-001');
  });
});
