import { describe, expect, it } from 'vitest';
import { buildFunctionalIR, parseFunctionalIR } from '@/lib/cdc/functional-ir';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';

const semanticValid: SemanticIR = {
  objectives: ['Mesurer une température'],
  functions: ['Mesurer', 'Afficher'],
  actors: ['Utilisateur'],
  environment: ['Intérieur'],
  needs: ['Affichage local'],
  unknowns: [],
  source: 'CDC1',
  validation_status: 'valid',
  generatedAt: new Date().toISOString(),
};

const semanticEmpty: SemanticIR = {
  objectives: [],
  functions: [],
  actors: [],
  environment: [],
  needs: [],
  unknowns: ['CDC1 vide - aucun champ extractible (needs_review)'],
  source: 'CDC1',
  validation_status: 'incomplete',
  generatedAt: new Date().toISOString(),
};

describe('CDC-3 - Functional IR', () => {
  it('construit un Functional IR depuis un Semantic IR valide (LLM injecté)', async () => {
    const ir = await buildFunctionalIR(semanticValid, 'CDC texte', {
      projectId: 'p1',
      callLlm: async () => JSON.stringify({
        functions: [
          { id: 'fn-1', name: 'Mesurer', description: 'Mesurer la température', subFunctions: ['Capter', 'Convertir'], source: 'SemanticIR', validation_status: 'needs_review' },
          { id: 'fn-2', name: 'Afficher', description: 'Afficher la valeur', subFunctions: ['Formater', 'Rafraîchir écran'], source: 'SemanticIR', validation_status: 'needs_review' }
        ],
        dependencies: [{ from: 'fn-1', to: 'fn-2', type: 'data', source: 'SemanticIR' }],
        unknowns: ['Seuils de mesure non précisés - needs_review']
      }),
    });
    expect(ir.functions).toHaveLength(2);
    expect(ir.functions[0].subFunctions).toContain('Capter');
    expect(ir.dependencies[0]).toMatchObject({ from: 'fn-1', to: 'fn-2', type: 'data' });
    expect(ir.validation_status).toBe('needs_review');
    expect(ir.source).toBe('CDC1+SemanticIR');
  });

  it('retourne incomplete + unknown explicite quand Semantic IR et CDC1 sont vides', async () => {
    const ir = await buildFunctionalIR(semanticEmpty, '', { projectId: 'p2', callLlm: async () => '{"functions":[],"dependencies":[],"unknowns":[]}' });
    expect(ir.functions).toHaveLength(0);
    expect(ir.validation_status).toBe('incomplete');
    expect(ir.unknowns.join(' ')).toMatch(/vide|impossible|needs_review/i);
  });

  it('marque needs_review et ajoute unknown quand une fonction n a pas de sous-fonctions prouvées', () => {
    const ir = parseFunctionalIR(JSON.stringify({
      functions: [{ id: 'fn-1', name: 'Alimenter', description: '', subFunctions: [], source: 'CDC1', validation_status: 'valid' }],
      dependencies: [],
      unknowns: []
    }));
    expect(ir.functions[0].validation_status).toBe('needs_review');
    expect(ir.unknowns.some((u) => u.includes('fn-1') && u.includes('needs_review'))).toBe(true);
    expect(ir.validation_status).toBe('needs_review');
  });

  it('ne fabrique pas de fonctions quand JSON invalide/vide: unknown explicite', () => {
    const ir = parseFunctionalIR('not json');
    expect(ir.functions).toHaveLength(0);
    expect(ir.dependencies).toHaveLength(0);
    expect(ir.unknowns.length).toBeGreaterThan(0);
    expect(ir.validation_status).toBe('incomplete');
  });

  it('normalise les dépendances et conserve la traçabilité source', () => {
    const ir = parseFunctionalIR(JSON.stringify({
      functions: [{ id: 'fn-1', name: 'Mesurer', subFunctions: ['Capter'], source: 'CDC1', validation_status: 'needs_review' }],
      dependencies: [{ from: 'fn-1', to: 'fn-2', type: 'power', source: 'SemanticIR' }, { from: '', to: 'fn-2', type: 'data' }],
      unknowns: []
    }));
    expect(ir.dependencies).toHaveLength(1);
    expect(ir.dependencies[0]).toEqual({ from: 'fn-1', to: 'fn-2', type: 'power', source: 'SemanticIR' });
    expect(ir.functions[0].source).toBe('CDC1');
  });
});
