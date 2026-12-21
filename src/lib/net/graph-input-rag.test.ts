import { describe, expect, it } from 'vitest';
import { buildElectricalGraph, NEEDS_REVIEW, type GraphInput, type ValidatedPinLimits } from './graph';
import { loadValidatedPins } from './graph-input';
import { buildCompatibilityReport } from './compatibility';

function baseInput(overrides: Partial<GraphInput> = {}): GraphInput {
  return {
    projectId: 'p1',
    components: [{ ref: 'U1', footprint: 'Package_DIP:DIP-8_W7.62mm', value: 'NE555' }],
    nets: [{ name: 'VCC_5V', pins: ['U1.8', 'U1.4'], type: 'power' }],
    ...overrides,
  };
}

describe('graph RAG pins mapping (D-NET-COMPAT-NEEDS-REVIEW)', () => {
  it('mappe voltage_limits/current_limits/validation_status depuis validatedPins', () => {
    const validatedPins = new Map<string, ValidatedPinLimits>([
      ['U1.8', { voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null }, current_limits: { min_a: null, max_a: 0.015, nominal_a: null }, validation_status: 'validated' }],
      ['U1.4', { voltage_limits: { min_v: 0.3, max_v: 1, nominal_v: 0.7 }, current_limits: { min_a: null, max_a: null, nominal_a: null }, validation_status: 'validated' }],
    ]);
    const g = buildElectricalGraph(baseInput({ validatedPins }));
    const u18 = g.pins.find((p) => p.pin_number === '8');
    const u14 = g.pins.find((p) => p.pin_number === '4');
    const u11 = g.pins.find((p) => p.pin_number === '1');

    expect(u18?.voltage_limits).toEqual({ min: 4.5, max: 16 });
    expect(u18?.current_limits).toEqual({ min: null, max: 0.015 });
    expect(u18?.validation_status).toBe('validated');

    expect(u14?.voltage_limits).toEqual({ min: 0.3, max: 1 }); // nominal ignoré par GraphPin
    expect(u14?.current_limits).toBeNull();
    expect(u14?.validation_status).toBe('validated');

    // pin absent de la map => fallback null + needs_review
    expect(u11?.voltage_limits).toBeNull();
    expect(u11?.current_limits).toBeNull();
    expect(u11?.validation_status).toBe(NEEDS_REVIEW);
  });

  it('fallback null si validatedPins absent', () => {
    const g = buildElectricalGraph(baseInput());
    const u18 = g.pins.find((p) => p.pin_number === '8');
    expect(u18?.voltage_limits).toBeNull();
    expect(u18?.current_limits).toBeNull();
    expect(u18?.validation_status).toBe(NEEDS_REVIEW);
  });

  it('loadValidatedPins retourne unknown explicite si fichier absent', async () => {
    const res = await loadValidatedPins('__project_absent__');
    expect(res.map.size).toBe(0);
    expect(res.unknowns.length).toBeGreaterThan(0);
    expect(res.unknowns[0]).toContain('pins-validated.json absent ou illisible');
  });

  it('end-to-end léger: U1.8 avec voltage+current + netVoltage fourni => valid ; netVoltage null => needs_review', () => {
    const validatedPins = new Map<string, ValidatedPinLimits>([
      ['U1.8', { voltage_limits: { min_v: 4.5, max_v: 16, nominal_v: null }, current_limits: { min_a: null, max_a: 0.015, nominal_a: null }, validation_status: 'validated' }],
    ]);
    const g = buildElectricalGraph(baseInput({ validatedPins }));

    const reportOk = buildCompatibilityReport(g, ['U1'], { VCC_5V: { min: 5, max: 5 } });
    const rowOk = reportOk.rows.find((r) => r.reference === 'U1' && r.pin_number === '8');
    expect(rowOk?.status).toBe('valid');

    // net power sans netVoltage explicite => defaultNetVoltage(power)=null => needs_review
    const reportNoV = buildCompatibilityReport(g, ['U1'], {});
    const rowNoV = reportNoV.rows.find((r) => r.reference === 'U1' && r.pin_number === '8');
    expect(rowNoV?.status).toBe('needs_review');
    expect(rowNoV?.reasons.join(' ')).toContain('tension du net non déclarée');
  });
});
