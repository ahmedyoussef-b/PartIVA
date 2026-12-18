import { describe, expect, it } from 'vitest';
import { enrichNetPins, enrichNetlist, loadValidatedPins } from './electrical-knowledge-integrate';
import type { ValidatedPinData } from './electrical-knowledge-validate';

function makePin(overrides: Partial<ValidatedPinData>): ValidatedPinData {
  return {
    pin_id: 'U1.1',
    component_ref: 'U1',
    pin_number: '1',
    pin_name: 'GND',
    electrical_type: 'ground',
    voltage_limits: { min_v: null, max_v: null, nominal_v: null },
    current_limits: { min_a: null, max_a: null, nominal_a: null },
    source_references: [{ source: 'datasheet', ref: 'spec.md', locator: 'pin table', confidence: 'medium' }],
    verification_status: 'needs_review',
    notes: '',
    validation_status: 'needs_review',
    validation_notes: ['Hérité LOT2: needs_review (extraction heuristique/non prouvée)'],
    ...overrides,
  };
}

const U1_8 = makePin({ pin_id: 'U1.8', pin_number: '8', pin_name: 'VCC', electrical_type: 'power', voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null } });
const LDO_2 = makePin({ pin_id: 'U2.2', component_ref: 'U2', pin_number: '2', pin_name: 'VOUT', electrical_type: 'power', voltage_limits: { min_v: null, max_v: null, nominal_v: 3.3 } });

describe('electrical-knowledge-integrate', () => {
  it('enrichit U1.8 (needs_review) avec métadonnées électriques', () => {
    const res = enrichNetPins({ name: 'VCC_5V', pins: ['J1.1', 'U1.8'] }, [U1_8]);
    const u18 = res.pinDetails.find((p) => p.pin === 'U1.8');
    expect(u18?.electrical?.validation_status).toBe('needs_review');
    expect(u18?.electrical?.electrical_type).toBe('power');
    expect(u18?.electrical?.voltage_limits?.max_v).toBe(16);
    expect(u18?.unknown).toBeNull();
  });

  it('enrichit LDO (U2.2) en needs_review', () => {
    const res = enrichNetPins({ name: 'VOUT_3V3', pins: ['U2.2'] }, [LDO_2]);
    const p = res.pinDetails[0];
    expect(p.electrical?.pin_name).toBe('VOUT');
    expect(p.electrical?.validation_status).toBe('needs_review');
    expect(p.unknown).toBeNull();
  });

  it('pin inconnu => electrical null + unknown explicite', () => {
    const res = enrichNetPins({ name: 'MISC', pins: ['X9.1'] }, [U1_8]);
    expect(res.pinDetails[0].electrical).toBeNull();
    expect(res.pinDetails[0].unknown).toContain('X9.1');
  });

  it('C1/C2/D1 sans pin validée => unknowns explicites (pas d invention)', () => {
    const res = enrichNetPins({ name: 'GND', pins: ['C1.2', 'C2.2', 'D1.K'] }, [U1_8]);
    expect(res.pinDetails.every((p) => p.electrical === null)).toBe(true);
    expect(res.pinDetails.map((p) => p.unknown)).toEqual([
      expect.stringContaining('C1.2'),
      expect.stringContaining('C2.2'),
      expect.stringContaining('D1.K'),
    ]);
  });

  it('fallback quand pins-validated.json absent (loadValidatedPins) => unknowns explicites', async () => {
    const loaded = await loadValidatedPins('__missing_project__');
    expect(loaded.pins).toEqual([]);
    expect(loaded.unknowns[0]).toContain('pins-validated.json absent ou illisible');

    const result = enrichNetlist('__missing_project__', [{ name: 'VCC_5V', pins: ['U1.8'] }], loaded);
    expect(result.summary.enriched).toBe(0);
    expect(result.summary.unknown).toBe(1);
    expect(result.unknowns.some((u) => u.includes('pins-validated.json absent'))).toBe(true);
    expect(result.unknowns.some((u) => u.includes('U1.8'))).toBe(true);
  });

  it('enrichNetlist agrège summary (enriched/unknown/needs_review)', () => {
    const loaded = { projectId: 'p', sourceFile: 'pins-validated.json', pins: [U1_8, LDO_2], unknowns: [] };
    const result = enrichNetlist('p', [
      { name: 'VCC_5V', pins: ['U1.8', 'J1.1'] },
      { name: 'VOUT', pins: ['U2.2'] },
    ], loaded);
    expect(result.summary).toEqual({ nets: 2, pins: 3, enriched: 2, unknown: 1, needs_review: 2, fixture: 0 });
  });

  it('fixture pin enrichie (source fixture, non datasheet réelle) => electrical présent + validation_status fixture', () => {
    const C1_1: ValidatedPinData = {
      pin_id: 'C1.1', component_ref: 'C1', pin_number: '1', pin_name: 'PLUS', electrical_type: 'passive',
      voltage_limits: { min_v: null, max_v: 16, nominal_v: null },
      current_limits: { min_a: null, max_a: 0, nominal_a: null },
      source_references: [{ source: 'fixture', ref: 'src/lib/rag/fixtures/electrical/fixture_c1_capacitor.md', locator: 'fixture locale', confidence: 'low' }],
      verification_status: 'fixture', notes: '[FIXTURE]', validation_status: 'fixture', validation_notes: ['R1-R3 OK', 'FIXTURE'],
    };
    const res = enrichNetPins({ name: 'N1', pins: ['C1.1'] }, [C1_1]);
    expect(res.pinDetails[0].unknown).toBeNull();
    expect(res.pinDetails[0].electrical?.validation_status).toBe('fixture');
    expect(res.pinDetails[0].electrical?.source_references[0].source).toBe('fixture');
  });
});
