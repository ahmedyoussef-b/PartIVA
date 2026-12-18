import { describe, expect, it } from 'vitest';
import { buildSemanticIR, buildSemanticIrPrompt, parseSemanticIR } from './semantic-ir';

describe('CDC Semantic IR (LOT CDC-1)', () => {
  it('parse un IR valide', () => {
    const ir = parseSemanticIR(JSON.stringify({
      objectives: ['Mesurer température'],
      functions: ['Afficher la mesure'],
      actors: ['Opérateur'],
      environment: ['Atelier intérieur'],
      needs: ['Lecture en Celsius'],
      unknowns: [],
    }), { projectId: 'p1', cdcHash: 'h1' });
    expect(ir.validation_status).toBe('valid');
    expect(ir.objectives).toEqual(['Mesurer température']);
    expect(ir.source).toBe('CDC1');
    expect(ir.projectId).toBe('p1');
  });

  it('CDC1 vide -> incomplete + unknown explicite', async () => {
    const ir = await buildSemanticIR('   ', { projectId: 'p1' });
    expect(ir.validation_status).toBe('incomplete');
    expect(ir.unknowns.join(' ')).toMatch(/CDC1 vide/);
  });

  it('JSON invalide/ambigu -> needs_review avec unknown explicite', () => {
    const ir = parseSemanticIR('pas du json', { projectId: 'p2' });
    expect(ir.validation_status).toBe('incomplete');
    expect(ir.unknowns.length).toBeGreaterThan(0);
  });

  it('champs manquants -> needs_review et unknowns conservés', () => {
    const ir = parseSemanticIR(JSON.stringify({
      objectives: ['Faire un PCB'],
      functions: [],
      unknowns: ['Tension d alimentation non précisée'],
    }));
    expect(ir.validation_status).toBe('needs_review');
    expect(ir.unknowns).toContain('Tension d alimentation non précisée');
    expect(ir.functions).toEqual([]);
  });

  it('buildSemanticIR utilise l injection LLM (pas réseau) et normalise', async () => {
    const ir = await buildSemanticIR('CDC texte', {
      projectId: 'p3',
      callLlm: async () => JSON.stringify({
        objectives: ['Obj'],
        functions: ['F1'],
        actors: [],
        environment: [],
        needs: ['N1'],
        unknowns: ['Puissance non précisée'],
      }),
    });
    expect(ir.validation_status).toBe('needs_review');
    expect(ir.needs).toEqual(['N1']);
    expect(ir.unknowns).toEqual(['Puissance non précisée']);
    expect(ir.cdcHash).toBeTruthy();
  });

  it('buildSemanticIrPrompt contient le CDC1 et interdit invention', () => {
    const p = buildSemanticIrPrompt('Mon CDC');
    expect(p).toContain('Mon CDC');
    expect(p).toMatch(/N invente aucune information/);
  });
});
