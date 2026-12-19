import { describe, expect, it } from 'vitest';
import { buildSpecVerification } from './spec-verification';

const base = {
  projectId: 'p1',
  cdcText: 'Alimentation 5V USB-C, LED témoin, fréquence 1Hz, carte 50x30mm',
  requirementsStructure: { validation_status: 'valid', requirements: [] } as unknown as import('./requirements-struct').RequirementsStructure,
  semanticIr: { validation_status: 'valid' } as unknown as import('./semantic-ir').SemanticIR,
  functionalIr: { validation_status: 'valid' } as unknown as import('./functional-ir').FunctionalIR,
  feasibility: { validation_status: 'valid' } as unknown as import('./feasibility').FeasibilityAnalysis,
  parameters: { validation_status: 'valid' } as unknown as import('./parameters').ParameterEngineering,
  constraints: { validation_status: 'valid' } as unknown as import('./constraints').ConstraintDependency,
  ragHitsCount: 0,
};

describe('buildSpecVerification (CDC-9)', () => {
  it('SPEC1 valide + contexte complet => checks ok', () => {
    const out = buildSpecVerification({
      ...base,
      spec: [
        { key: 'input_voltage', value: '5V USB-C', category: 'power' },
        { key: 'led_indicator', value: '1 LED témoin', category: 'ui' },
        { key: 'frequency', value: '1Hz', category: 'timing' },
      ],
    });
    expect(out.validation_status).toBe('valid');
    expect(out.globalOk).toBe(true);
    expect(out.checks.find((c) => c.id === 'SV-001')?.ok).toBe(true);
    expect(out.checks.find((c) => c.id === 'SV-002')?.ok).toBe(true);
    expect(out.checks.find((c) => c.id === 'SV-003')?.ok).toBe(true);
    expect(out.unknowns).toEqual([]);
  });

  it('SPEC1 incomplet (champ vide) => needs_review + check KO', () => {
    const out = buildSpecVerification({
      ...base,
      spec: [
        { key: 'input_voltage', value: '', category: 'power' },
      ],
    });
    expect(out.globalOk).toBe(false);
    expect(out.validation_status).toBe('needs_review');
    expect(out.checks.find((c) => c.id === 'SV-002')?.ok).toBe(false);
  });

  it('contradiction (min > max) => needs_review + unknown explicite', () => {
    const out = buildSpecVerification({
      ...base,
      spec: [
        { key: 'input_voltage_min_v', value: '12' },
        { key: 'input_voltage_max_v', value: '5' },
      ],
    });
    expect(out.globalOk).toBe(false);
    expect(out.checks.find((c) => c.id === 'SV-003')?.ok).toBe(false);
    expect(out.unknowns.some((u) => u.includes('Contradiction tension'))).toBe(true);
  });

  it('traçabilité CDC2 manquante/partielle => warning needs_review', () => {
    const out = buildSpecVerification({
      ...base,
      cdcText: 'Carte USB uniquement',
      spec: [
        { key: 'motor_torque_nm', value: '2Nm', category: 'mechanical' },
      ],
    });
    expect(out.checks.find((c) => c.id === 'SV-004')?.ok).toBe(false);
    expect(out.validation_status).toBe('needs_review');
    expect(out.unknowns.some((u) => u.toLowerCase().includes('traçabilité'))).toBe(true);
  });

  it('SPEC1 vide => incomplete + unknown explicite (early return)', () => {
    const out = buildSpecVerification({
      ...base,
      spec: [],
      ragHitsCount: 2,
    });
    expect(out.validation_status).toBe('incomplete');
    expect(out.globalOk).toBe(false);
    expect(out.unknowns.length).toBeGreaterThan(0);
    expect(out.unknowns[0]).toContain('SPEC1 absent ou vide');
    expect(out.checks.find((c) => c.id === 'SV-001')?.ok).toBe(false);
    expect(out.ragHitsCount).toBe(2);
  });
});
