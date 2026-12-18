import { describe, expect, it } from 'vitest';
import { buildRequirementsStructure, parseRequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';

const semanticValid: SemanticIR = {
  objectives: ['Surveiller la température'],
  functions: ['Mesurer', 'Afficher'],
  actors: ['Opérateur'],
  environment: ['Intérieur'],
  needs: ['Mesure précise'],
  unknowns: [],
  source: 'CDC1',
  validation_status: 'valid',
  generatedAt: new Date().toISOString(),
};

const functionalValid: FunctionalIR = {
  functions: [
    { id: 'fn-1', name: 'Mesurer', description: 'Mesure température', subFunctions: ['Capter', 'Convertir'], source: 'SemanticIR', validation_status: 'needs_review' },
  ],
  dependencies: [],
  unknowns: [],
  source: 'CDC1+SemanticIR',
  validation_status: 'needs_review',
  generatedAt: new Date().toISOString(),
};

const semanticEmpty: SemanticIR = {
  objectives: [], functions: [], actors: [], environment: [], needs: [], unknowns: ['CDC1 vide'], source: 'CDC1', validation_status: 'incomplete', generatedAt: new Date().toISOString(),
};
const functionalEmpty: FunctionalIR = {
  functions: [], dependencies: [], unknowns: ['CDC1 vide'], source: 'CDC1+SemanticIR', validation_status: 'incomplete', generatedAt: new Date().toISOString(),
};

describe('CDC-4 - Requirements Structuring', () => {
  it('construit des exigences FR/PR/NFR numérotées avec traçabilité', async () => {
    const rs = await buildRequirementsStructure(semanticValid, functionalValid, 'CDC texte', {
      projectId: 'p1',
      callLlm: async () => JSON.stringify({
        requirements: [
          { id: 'x', type: 'functional', text: 'Le système doit mesurer la température.', status: 'confirmed', source: 'FunctionalIR', derivedFrom: 'fn-1' },
          { id: 'x', type: 'performance', text: 'La mesure doit être précise.', status: 'needs_review', source: 'SemanticIR', derivedFrom: 'needs-1' },
          { id: 'x', type: 'non_functional', text: 'Le système doit fonctionner en intérieur.', status: 'confirmed', source: 'SemanticIR', derivedFrom: 'environment-1' },
        ],
        unknowns: ['Seuil de précision non défini - needs_review']
      }),
    });
    expect(rs.requirements.map((r) => r.id)).toEqual(['FR-001', 'PR-001', 'NFR-001']);
    expect(rs.counts).toEqual({ functional: 1, performance: 1, nonFunctional: 1 });
    expect(rs.requirements[0].derivedFrom).toBe('fn-1');
    expect(rs.validation_status).toBe('needs_review');
  });

  it('retourne incomplete + unknown explicite quand CDC1 et IR sont vides', async () => {
    const rs = await buildRequirementsStructure(semanticEmpty, functionalEmpty, '', { projectId: 'p2', callLlm: async () => '{"requirements":[],"unknowns":[]}' });
    expect(rs.requirements).toHaveLength(0);
    expect(rs.validation_status).toBe('incomplete');
    expect(rs.unknowns.join(' ')).toMatch(/vide|impossible|needs_review/i);
  });

  it('normalise les statuts (to_define/needs_review) et ne valide pas sans preuve', () => {
    const rs = parseRequirementsStructure(JSON.stringify({
      requirements: [
        { type: 'functional', text: 'Fonction A', status: 'to_define', source: 'SemanticIR', derivedFrom: 'fn-x' },
        { type: 'functional', text: 'Fonction B', status: 'weird', source: 'CDC1' }
      ],
      unknowns: []
    }));
    expect(rs.requirements[0].status).toBe('to_define');
    expect(rs.requirements[1].status).toBe('needs_review');
    expect(rs.validation_status).toBe('needs_review');
  });

  it('JSON invalide => aucune exigence inventée + unknown explicite', () => {
    const rs = parseRequirementsStructure('not json');
    expect(rs.requirements).toHaveLength(0);
    expect(rs.counts).toEqual({ functional: 0, performance: 0, nonFunctional: 0 });
    expect(rs.unknowns.length).toBeGreaterThan(0);
    expect(rs.validation_status).toBe('incomplete');
  });

  it('renumérote par type et ignore les entrées invalides', () => {
    const rs = parseRequirementsStructure(JSON.stringify({
      requirements: [
        { type: 'functional', text: 'FR A', status: 'confirmed', source: 'CDC1' },
        { type: 'performance', text: 'PR A', status: 'confirmed', source: 'CDC1' },
        { type: 'functional', text: 'FR B', status: 'confirmed', source: 'CDC1' },
        { type: 'bad', text: 'X', status: 'confirmed', source: 'CDC1' },
        { type: 'functional', text: '', status: 'confirmed', source: 'CDC1' }
      ],
      unknowns: []
    }));
    expect(rs.requirements.map((r) => r.id)).toEqual(['FR-001', 'PR-001', 'FR-002']);
    expect(rs.counts.functional).toBe(2);
    expect(rs.counts.performance).toBe(1);
  });
});
