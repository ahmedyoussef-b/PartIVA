import { describe, expect, it } from 'vitest';
import { buildElectricalGraph, NEEDS_REVIEW, type GraphInput } from './graph';

const input = (overrides: Partial<GraphInput> = {}): GraphInput => ({
  projectId: 'cmxcgfelq00002ofc4sty18if',
  components: [
    { ref: 'U1', name: 'NE555', footprint: 'Package_DIP:DIP-8_W7.62mm', value: 'NE555' },
    { ref: 'C1', name: 'Capacitor', footprint: 'Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm' },
  ],
  nets: [
    { name: 'VCC_5V', pins: ['U1.8', 'C1.1'] },
    { name: 'GND', pins: ['U1.1', 'C1.2'] },
  ],
  rules: ['Placer C2 au plus près de U1.VCC (<= 5 mm).', 'Respecter les clearances fabricant.'],
  ...overrides,
});

describe('buildElectricalGraph (LOT 1 / E.3-a)', () => {
  it('1. Component : bibliothèque/empreinte séparées, statut needs_review', () => {
    const g = buildElectricalGraph(input());
    const u1 = g.components.find((c) => c.reference === 'U1')!;
    expect(u1).toMatchObject({
      component_id: 'cmp:cmxcgfelq00002ofc4sty18if:U1',
      library_id: 'Package_DIP',
      footprint_id: 'DIP-8_W7.62mm',
      value: 'NE555',
      datasheet_reference: null,
      validation_status: NEEDS_REVIEW,
    });
  });

  it('2. Pin U1 : 8 broches réelles depuis l’empreinte KiCad installée', () => {
    const g = buildElectricalGraph(input());
    const u1Pins = g.pins.filter((p) => p.component_id.endsWith(':U1'));
    expect(u1Pins.map((p) => p.pin_number)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    expect(u1Pins.every((p) => p.electrical_type === null && p.voltage_limits === null)).toBe(true);
    expect(u1Pins.every((p) => p.validation_status === NEEDS_REVIEW)).toBe(true);
  });

  it('3. Pin C1 : 2 broches, champs électriques explicitement inconnus', () => {
    const g = buildElectricalGraph(input());
    const c1Pins = g.pins.filter((p) => p.component_id.endsWith(':C1'));
    expect(c1Pins.map((p) => p.pin_number)).toEqual(['1', '2']);
    expect(c1Pins.every((p) => p.current_limits === null && p.pin_name === null)).toBe(true);
    expect(c1Pins.every((p) => p.validation_status === NEEDS_REVIEW)).toBe(true);
  });

  it('4. Net : type inféré et member_pin_ids réels', () => {
    const g = buildElectricalGraph(input());
    const vcc = g.nets.find((n) => n.net_name === 'VCC_5V')!;
    expect(vcc.net_type).toBe('power');
    expect(vcc.member_pin_ids).toContain('pin:cmxcgfelq00002ofc4sty18if:U1.8');
    expect(g.nets.find((n) => n.net_name === 'GND')?.net_type).toBe('ground');
    expect(vcc.status).toBe(NEEDS_REVIEW);
  });

  it('5. NetConstraint : HARD si seuil numérique, UNKNOWN sinon', () => {
    const g = buildElectricalGraph(input());
    expect(g.constraints[0]).toMatchObject({
      constraint_type: 'HARD',
      expected_value: 5,
      unit: 'mm',
      source: 'DESIGN1.placement.rules',
      status: NEEDS_REVIEW,
    });
    expect(g.constraints[1]?.constraint_type).toBe('UNKNOWN');
  });

  it('6. sources absentes -> unknowns explicites, aucune valeur inventée', () => {
    const g = buildElectricalGraph(input());
    expect(g.unknowns).toContain('projectContext:absent (CdcDocument.projectContextJson)');
    expect(g.unknowns).toContain('ragContext:absent');
    expect(g.pins.every((p) => p.source_references.length === 0)).toBe(true);
  });

  it('7. ragContext fourni -> source_references renseignée', () => {
    const g = buildElectricalGraph(input({ ragContext: 'IPC-2221 clearance 0.2 mm' }));
    expect(g.pins.every((p) => p.source_references.includes('rag_spec'))).toBe(true);
  });
});
