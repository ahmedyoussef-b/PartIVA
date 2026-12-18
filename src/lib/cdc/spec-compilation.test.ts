import { describe, expect, it } from 'vitest';
import { buildSpecCompilation } from './spec-compilation';
import type { SpecificationVerification } from './spec-verification';
import type { RepairProposal } from './spec-repair';

const verificationOk: SpecificationVerification = {
  checks: [{ id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'ok' }],
  globalOk: true,
  unknowns: [],
  validation_status: 'valid',
  generatedAt: new Date().toISOString(),
  projectId: 'p1',
  inputHash: 'h',
  ragHitsCount: 0,
  source: 'test',
};

const verificationBad: SpecificationVerification = {
  ...verificationOk,
  globalOk: false,
  validation_status: 'needs_review',
  checks: [{ id: 'SV-003', name: 'Cohérence', ok: false, severity: 'error', message: 'Contradiction' }],
  unknowns: ['Contradiction tension'],
};

const repairEmpty: RepairProposal = {
  proposals: [],
  globalRepairable: false,
  unknowns: [],
  validation_status: 'valid',
  generatedAt: new Date().toISOString(),
  projectId: 'p1',
  inputHash: 'h',
  source: 'test',
};

const fullInput = {
  projectId: 'p1',
  spec: [
    { key: 'input_voltage', value: '5V', category: 'electrical' },
    { key: 'board_width_mm', value: '50', category: 'mechanical' },
  ],
  cdcText: 'Carte 50x30mm alimentation 5V USB-C avec LED',
  requirementsStructure: { validation_status: 'valid', requirements: [{ id: 'R1' }] } as any,
  semanticIr: { validation_status: 'valid', intents: [{ id: 'I1' }] } as any,
  functionalIr: { validation_status: 'valid', functions: [{ id: 'F1', name: 'Alimenter' }], subFunctions: [] } as any,
  feasibility: { validation_status: 'valid' } as any,
  parameters: { validation_status: 'valid', parameters: [{ id: 'P1', name: 'input_voltage', value: '5', unit: 'V', category: 'electrical' }] } as any,
  constraints: { validation_status: 'valid', constraints: [{ id: 'C1', type: 'electrical', description: '5V max', severity: 'hard' }], dependencies: [] } as any,
  verification: verificationOk,
  repair: repairEmpty,
  ragHitsCount: 0,
};

describe('buildSpecCompilation (CDC-11)', () => {
  it('compilation complète => globalReady true + valid', () => {
    const out = buildSpecCompilation(fullInput as any);
    expect(out.globalReady).toBe(true);
    expect(out.validation_status).toBe('valid');
    expect(out.unknowns.filter((u) => u.includes('non prête'))).toEqual([]);
    const names = out.sections.map((s) => s.name);
    expect(names).toEqual(['electrical', 'functional', 'mechanical', 'constraints', 'parameters', 'verification', 'repair']);
    expect(out.sections.every((s) => s.status !== 'missing')).toBe(true);
  });

  it('compilation partielle (verification KO) => globalReady false + unknowns', () => {
    const out = buildSpecCompilation({ ...fullInput, verification: verificationBad } as any);
    expect(out.globalReady).toBe(false);
    expect(out.validation_status).toBe('needs_review');
    expect(out.unknowns.some((u) => u.includes('CDC-9 globalOk != true'))).toBe(true);
  });

  it('SPEC1 vide => incomplete + unknowns explicites', () => {
    const out = buildSpecCompilation({ ...fullInput, spec: [] } as any);
    expect(out.validation_status).toBe('incomplete');
    expect(out.globalReady).toBe(false);
    expect(out.unknowns.some((u) => u.includes('SPEC1 absent ou vide'))).toBe(true);
  });

  it('section manquante (parameters/constraints absents) => globalReady false', () => {
    const out = buildSpecCompilation({
      ...fullInput,
      parameters: { validation_status: 'valid', parameters: [] } as any,
      constraints: { validation_status: 'valid', constraints: [], dependencies: [] } as any,
    } as any);
    expect(out.globalReady).toBe(false);
    const electrical = out.sections.find((s) => s.name === 'electrical');
    const constraints = out.sections.find((s) => s.name === 'constraints');
    const parameters = out.sections.find((s) => s.name === 'parameters');
    expect(electrical?.status).toBe('missing');
    expect(constraints?.status).toBe('missing');
    expect(parameters?.status).toBe('missing');
    expect(out.unknowns.some((u) => u.includes('sections manquantes'))).toBe(true);
  });

  it('verification/repair intégrés dans les sections', () => {
    const out = buildSpecCompilation({
      ...fullInput,
      verification: verificationBad,
      repair: { ...repairEmpty, validation_status: 'needs_review', globalRepairable: true, proposals: [{ checkId: 'SV-003' }] as any },
    } as any);
    const ver = out.sections.find((s) => s.name === 'verification');
    const rep = out.sections.find((s) => s.name === 'repair');
    expect(ver?.status).toBe('present');
    expect((ver?.content as any).globalOk).toBe(false);
    expect(rep?.status).toBe('present');
    expect((rep?.content as any).globalRepairable).toBe(true);
    expect((rep?.content as any).proposalsCount).toBe(1);
  });
});
