import { describe, expect, it } from 'vitest';
import { buildSpecRepair } from './spec-repair';
import type { SpecificationVerification } from './spec-verification';

const baseVerification = (overrides: Partial<SpecificationVerification> = {}): SpecificationVerification => ({
  checks: [
    { id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'SPEC1 présent (2 exigences).' },
    { id: 'SV-002', name: 'Complétude champs requis', ok: true, severity: 'info', message: 'ok' },
    { id: 'SV-003', name: 'Cohérence (contradictions)', ok: true, severity: 'info', message: 'ok' },
    { id: 'SV-004', name: 'Traçabilité spec → CDC2', ok: true, severity: 'info', message: 'ok' },
    { id: 'SV-005', name: 'Contexte CDC amont disponible', ok: true, severity: 'info', message: 'ok' },
  ],
  globalOk: true,
  unknowns: [],
  validation_status: 'valid',
  generatedAt: new Date().toISOString(),
  projectId: 'p1',
  inputHash: 'h',
  ragHitsCount: 0,
  source: 'test',
  ...overrides,
});

describe('buildSpecRepair (CDC-10)', () => {
  it('globalOk true => rien à réparer', () => {
    const out = buildSpecRepair({
      projectId: 'p1',
      verification: baseVerification(),
      spec: [{ key: 'input_voltage', value: '5V' }],
      cdcText: '5V',
    });
    expect(out.globalRepairable).toBe(false);
    expect(out.proposals).toEqual([]);
    expect(out.validation_status).toBe('valid');
    expect(out.unknowns).toEqual([]);
  });

  it('globalOk false avec check en échec => proposition', () => {
    const out = buildSpecRepair({
      projectId: 'p1',
      verification: baseVerification({
        globalOk: false,
        validation_status: 'needs_review',
        checks: [
          { id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-002', name: 'Complétude champs requis', ok: false, severity: 'error', message: 'Champs manquants/vides: power.' },
          { id: 'SV-003', name: 'Cohérence (contradictions)', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-004', name: 'Traçabilité spec → CDC2', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-005', name: 'Contexte CDC amont disponible', ok: true, severity: 'info', message: 'ok' },
        ],
      }),
      spec: [{ key: 'power', value: '' }],
      cdcText: 'carte 5V',
    });
    expect(out.globalRepairable).toBe(true);
    expect(out.validation_status).toBe('needs_review');
    expect(out.proposals.length).toBe(1);
    expect(out.proposals[0].checkId).toBe('SV-002');
    expect(out.proposals[0].source).toBe('CDC-9/SpecificationVerification');
    expect(out.proposals[0].reason).toContain('Compléter');
  });

  it('SPEC1 vide => incomplete + unknown explicite (pas de réparation auto)', () => {
    const out = buildSpecRepair({
      projectId: 'p1',
      verification: baseVerification({
        globalOk: false,
        validation_status: 'incomplete',
        checks: [
          { id: 'SV-001', name: 'SPEC1 présent', ok: false, severity: 'error', message: 'SPEC1 absent ou vide.' },
          { id: 'SV-002', name: 'CDC2 présent', ok: false, severity: 'warning', message: 'CDC2 absent (traçabilité limitée).' },
        ],
        unknowns: ['SPEC1 absent ou vide: vérification impossible (complétude/cohérence/traçabilité non évaluables).'],
      }),
      spec: [],
      cdcText: '',
    });
    expect(out.validation_status).toBe('incomplete');
    expect(out.globalRepairable).toBe(false);
    expect(out.unknowns.some((u) => u.includes('SPEC1 absent ou vide'))).toBe(true);
    expect(out.proposals.length).toBeGreaterThan(0); // proposals for failed checks exist
    expect(out.proposals[0].checkId).toBe('SV-001');
  });

  it('proposition porte source/severity/champ', () => {
    const out = buildSpecRepair({
      verification: baseVerification({
        globalOk: false,
        validation_status: 'needs_review',
        checks: [
          { id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-002', name: 'Complétude champs requis', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-003', name: 'Cohérence (contradictions)', ok: false, severity: 'error', message: 'Contradiction tension: min (12) > max (5).' },
          { id: 'SV-004', name: 'Traçabilité spec → CDC2', ok: true, severity: 'info', message: 'ok' },
          { id: 'SV-005', name: 'Contexte CDC amont disponible', ok: true, severity: 'info', message: 'ok' },
        ],
      }),
      spec: [{ key: 'input_voltage_min_v', value: '12' }, { key: 'input_voltage_max_v', value: '5' }],
    });
    expect(out.proposals[0]).toMatchObject({
      checkId: 'SV-003',
      field: 'SPEC1.contradiction',
      source: 'CDC-9/SpecificationVerification',
      severity: 'error',
    });
    expect(out.proposals[0].currentValue).toBeTruthy();
    expect(out.proposals[0].reason).toContain('Contradiction');
  });

  it('globalRepairable false quand verification absente', () => {
    const out = buildSpecRepair({ projectId: 'p1', verification: null, spec: [{ key: 'a', value: 'b' }] });
    expect(out.validation_status).toBe('incomplete');
    expect(out.globalRepairable).toBe(false);
    expect(out.unknowns[0]).toContain('SpecificationVerification (CDC-9) absente');
  });
});
