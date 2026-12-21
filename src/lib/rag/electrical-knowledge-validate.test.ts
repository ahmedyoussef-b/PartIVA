import { describe, expect, it } from 'vitest';
import { buildValidationResult, detectConflicts, validatePinData } from './electrical-knowledge-validate';
import type { PinData } from './electrical-knowledge-extract';

function pin(overrides: Partial<PinData> = {}): PinData {
  return {
    pin_id: 'U1.8',
    component_ref: 'U1',
    pin_number: '8',
    pin_name: 'VCC',
    electrical_type: 'power_in',
    voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null },
    current_limits: { min_a: null, max_a: null, nominal_a: null },
    source_references: [{ source: 'datasheet', ref: 'ne555.md', locator: 'supply', confidence: 'medium' }],
    verification_status: 'needs_review',
    notes: '',
    ...overrides,
  };
}

describe('RAG-ELK-LOT3 validation', () => {
  it('R1: champ structurel manquant => needs_review', () => {
    const r = validatePinData(pin({ pin_name: '', component_ref: '' }));
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('R1');
    expect(r.validation_notes.join(' ')).toContain('pin_name');
  });

  it('R2: min > max => needs_review (incohérence)', () => {
    const r = validatePinData(pin({ voltage_limits: { min_v: 16, max_v: 4.5, nominal_v: null } }));
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('R2');
  });

  it('R3: valeur non-null sans source_references => needs_review', () => {
    const r = validatePinData(pin({ source_references: [] }));
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('R3');
  });

  it('R4: conflit multi-sources (même pin_id, valeurs différentes) => conserver les deux + needs_review', () => {
    const a = pin({ source_references: [{ source: 'datasheet', ref: 'a.md', locator: 'a', confidence: 'high' }], voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null } });
    const b = pin({ source_references: [{ source: 'datasheet', ref: 'b.md', locator: 'b', confidence: 'medium' }], voltage_limits: { min_v: 4.5, max_v: 18, nominal_v: null } });
    const report = detectConflicts([a, b]);
    expect(report.no_conflicts).toBe(false);
    expect(report.conflicts).toHaveLength(1);
    expect(report.conflicts[0].pin_id).toBe('U1.8');
    expect(report.conflicts[0].resolution).toBe('kept_both_needs_review');
    expect(report.conflicts[0].sources.length).toBe(2);

    const result = buildValidationResult([a, b], { now: () => new Date('2026-12-16T00:00:00Z') });
    expect(result.summary.conflicts).toBe(1);
    expect(result.pins.every(p => p.validation_status === 'needs_review')).toBe(true);
    expect(result.pins[0].validation_notes.join(' ')).toContain('R4');
  });

  it('cas sans conflit (source unique, structure OK) => needs_review hérité LOT2 (pas validated car extraction heuristique)', () => {
    const r = validatePinData(pin());
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('Hérité LOT2');

    const result = buildValidationResult([pin({ pin_id: 'U1.8' }), pin({ pin_id: 'U1.3', pin_number: '3', pin_name: 'OUT', electrical_type: 'output', voltage_limits: { min_v: null, max_v: null, nominal_v: null }, current_limits: { min_a: null, max_a: 0.225, nominal_a: null } })], { now: () => new Date('2026-12-16T00:00:00Z') });
    expect(result.report.no_conflicts).toBe(true);
    expect(result.summary.conflicts).toBe(0);
    expect(result.summary.total).toBe(2);
  });

  it('pin unknown sans données => unknown', () => {
    const r = validatePinData(pin({ electrical_type: 'unknown', voltage_limits: { min_v: null, max_v: null, nominal_v: null }, current_limits: { min_a: null, max_a: null, nominal_a: null }, source_references: [], verification_status: 'unknown' }));
    expect(r.validation_status).toBe('unknown');
  });

  it('fixture source (valeurs exemple, R1-R5 OK) => validation_status fixture (pas validated)', () => {
    const r = validatePinData(pin({
      pin_id: 'C1.1', component_ref: 'C1', pin_number: '1', pin_name: 'PLUS', electrical_type: 'passive',
      voltage_limits: { min_v: null, max_v: 16, nominal_v: null },
      current_limits: { min_a: null, max_a: 0, nominal_a: null },
      source_references: [{ source: 'fixture', ref: 'fixture_c1_capacitor.md', locator: 'fixture locale', confidence: 'low' }],
      verification_status: 'fixture',
      notes: '[FIXTURE]'
    }));
    expect(r.validation_status).toBe('fixture');
    expect(r.validation_notes.join(' ')).toContain('FIXTURE');
  });

  it('R5: R1-R3 OK + au moins un champ limite sourcé + verified extracteur => validated', () => {
    const r = validatePinData(pin({
      pin_id: 'U1.4', component_ref: 'U1', pin_number: '4', pin_name: 'RESET', electrical_type: 'input',
      voltage_limits: { min_v: 0.3, max_v: 1, nominal_v: 0.7 },
      current_limits: { min_a: null, max_a: null, nominal_a: null },
      source_references: [{ source: 'datasheet', ref: 'spec_ne555.md', locator: 'RESET voltage level', confidence: 'medium' }],
      verification_status: 'verified',
      notes: 'RESET voltage level extrait.'
    }));
    expect(r.validation_status).toBe('validated');
    expect(r.validation_notes.join(' ')).toContain('R1-R5 OK');
  });

  it('R5: R1-R3 OK mais aucun champ limite non-null => needs_review justifié', () => {
    const r = validatePinData(pin({
      pin_id: 'U1.1', component_ref: 'U1', pin_number: '1', pin_name: 'GND', electrical_type: 'ground',
      voltage_limits: { min_v: null, max_v: null, nominal_v: null },
      current_limits: { min_a: null, max_a: null, nominal_a: null },
      source_references: [{ source: 'datasheet', ref: 'spec_ne555.md', locator: 'Pin Functions', confidence: 'medium' }],
      verification_status: 'verified',
      notes: 'Type connu, pas de limite numérique.'
    }));
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('R5');
  });

  it('Héritage LOT2 conservé: needs_review extracteur => needs_review même si R1-R3+R5 OK', () => {
    const r = validatePinData(pin({
      pin_id: 'U1.8', component_ref: 'U1', pin_number: '8', pin_name: 'VCC', electrical_type: 'power_in',
      voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null },
      current_limits: { min_a: null, max_a: null, nominal_a: null },
      source_references: [{ source: 'datasheet', ref: 'spec_ne555.md', locator: 'Supply voltage', confidence: 'medium' }],
      verification_status: 'needs_review',
      notes: 'Extraction heuristique.'
    }));
    expect(r.validation_status).toBe('needs_review');
    expect(r.validation_notes.join(' ')).toContain('Hérité LOT2');
  });
});
