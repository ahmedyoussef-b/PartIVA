import { describe, expect, it } from 'vitest';
import { buildClarificationQuestions } from './clarification';
import type { SpecificationVerification } from './spec-verification';
import type { RepairProposal } from './spec-repair';
import type { CompiledSpecification } from './spec-compilation';

const verificationOk: SpecificationVerification = {
  checks: [{ id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'ok' }],
  globalOk: true, unknowns: [], validation_status: 'valid', generatedAt: new Date().toISOString(), source: 'test'
} as unknown as SpecificationVerification;

const verificationBad: SpecificationVerification = {
  ...verificationOk,
  globalOk: false,
  validation_status: 'needs_review',
  checks: [
    { id: 'SV-001', name: 'SPEC1 présent', ok: true, severity: 'info', message: 'ok' },
    { id: 'SV-003', name: 'Cohérence', ok: false, severity: 'error', message: 'Contradiction tension: min (12) > max (5).' },
  ],
} as unknown as SpecificationVerification;

const repairNotApplicable: RepairProposal = {
  proposals: [{ checkId: 'SV-001', field: 'SPEC1', currentValue: 'absent', proposedValue: null, reason: 'x', source: 'CDC-9/SpecificationVerification', severity: 'error' }],
  globalRepairable: false,
  unknowns: ['SPEC1 absent ou vide'],
  validation_status: 'incomplete',
  generatedAt: new Date().toISOString(),
  source: 'test',
} as unknown as RepairProposal;

const compilationMissing: CompiledSpecification = {
  sections: [
    { name: 'electrical', content: {}, sources: ['ParameterEngineering'], status: 'missing' },
    { name: 'functional', content: {}, sources: ['FunctionalIR'], status: 'present' },
  ],
  globalReady: false,
  unknowns: ['Section electrical manquante'],
  validation_status: 'needs_review',
  generatedAt: new Date().toISOString(),
  source: 'test',
} as unknown as CompiledSpecification;

describe('buildClarificationQuestions (CDC-12)', () => {
  it('ambiguïté (to_define/unknown) => question bloquante', () => {
    const out = buildClarificationQuestions({
      projectId: 'p1',
      spec: [{ key: 'voltage', value: 'to_define', status: 'to_define' }],
      cdcText: 'Carte 5V',
      verification: verificationOk,
      repair: { proposals: [], globalRepairable: false, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as RepairProposal,
      compilation: { sections: [], globalReady: true, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as CompiledSpecification,
    });
    expect(out.questions.length).toBeGreaterThan(0);
    const q = out.questions.find((x) => x.target === 'SPEC1.voltage');
    expect(q).toBeTruthy();
    expect(q?.blocking).toBe(true);
    expect(out.globalBlocking).toBe(true);
  });

  it('point absent (valeur vide) => question bloquante', () => {
    const out = buildClarificationQuestions({
      spec: [{ key: 'input_voltage', value: '', status: 'to_verify' }],
      cdcText: 'Alim',
      verification: verificationOk,
      repair: { proposals: [], globalRepairable: false, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as RepairProposal,
      compilation: { sections: [], globalReady: true, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as CompiledSpecification,
    });
    const q = out.questions.find((x) => x.target === 'SPEC1.input_voltage');
    expect(q).toBeTruthy();
    expect(q?.blocking).toBe(true);
  });

  it('contradiction CDC-9 en échec => question', () => {
    const out = buildClarificationQuestions({
      spec: [{ key: 'input_voltage', value: '5V' }],
      cdcText: '5V',
      verification: verificationBad,
      repair: { proposals: [], globalRepairable: false, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as RepairProposal,
      compilation: { sections: [], globalReady: false, unknowns: [], validation_status: 'needs_review', generatedAt: '', source: 't' } as unknown as CompiledSpecification,
    });
    const q = out.questions.find((x) => x.target === 'CDC-9.SV-003');
    expect(q).toBeTruthy();
    expect(q?.blocking).toBe(true);
    expect(q?.source).toBe('SpecificationVerification');
  });

  it('globalBlocking false quand seulement question non bloquante (CDC2 absent)', () => {
    const out = buildClarificationQuestions({
      spec: [{ key: 'input_voltage', value: '5V', status: 'confirmed' }],
      cdcText: '',
      verification: verificationOk,
      repair: { proposals: [], globalRepairable: false, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as RepairProposal,
      compilation: { sections: [], globalReady: true, unknowns: [], validation_status: 'valid', generatedAt: '', source: 't' } as unknown as CompiledSpecification,
    });
    expect(out.questions.length).toBe(1);
    expect(out.questions[0].target).toBe('CDC2');
    expect(out.questions[0].blocking).toBe(false);
    expect(out.globalBlocking).toBe(false);
    expect(out.validation_status).toBe('needs_review');
  });

  it('CDC2/SPEC1 vides => incomplete + unknown + question bloquante', () => {
    const out = buildClarificationQuestions({ projectId: 'p1', spec: [], cdcText: '' });
    expect(out.validation_status).toBe('incomplete');
    expect(out.globalBlocking).toBe(true);
    expect(out.unknowns.some((u) => u.includes('CDC2/SPEC1 absents ou vides'))).toBe(true);
    expect(out.questions[0].target).toBe('CDC2/SPEC1');
  });

  it('propositions CDC-10 non applicables + sections CDC-11 manquantes => questions', () => {
    const out = buildClarificationQuestions({
      spec: [{ key: 'x', value: '1' }],
      cdcText: 'cdc',
      verification: verificationOk,
      repair: repairNotApplicable,
      compilation: compilationMissing,
    });
    expect(out.questions.some((q) => q.target === 'CDC-10.repair')).toBe(true);
    expect(out.questions.some((q) => q.target === 'CDC-11.electrical')).toBe(true);
    expect(out.globalBlocking).toBe(true);
  });
});
