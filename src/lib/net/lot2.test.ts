import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from '@/lib/pcb/design/types';
import { buildElectricalGraph, NEEDS_REVIEW, type ElectricalGraph } from './graph';
import { integrateProject } from './integration';
import { buildCompatibilityReport, checkElectricalCompatibility } from './compatibility';

async function fixture(): Promise<{ design: Design1; graph: ElectricalGraph }> {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', 'cmxcgfelq00002ofc4sty18if.json'),
      'utf8',
    ),
  ) as Design1;
  const graph = buildElectricalGraph({
    projectId: design.projectId,
    components: design.netlist.components.map((c) => ({
      ref: c.ref,
      name: c.name,
      footprint: c.footprint,
      value: c.value,
    })),
    nets: design.netlist.nets.map((n) => ({ name: n.name, pins: n.pins ?? [], type: n.type })),
    rules: design.placement.rules,
    source: 'test-fixture',
  });
  return { design, graph };
}

describe('LOT 2 / E.3-n — integrateProject', () => {
  it('1. fusion 2 sources : aucun identifiant perdu', async () => {
    const { design, graph } = await fixture();
    const r = integrateProject({ projectId: design.projectId, graph, design });
    expect(r.normalized.components.map((c) => c.reference).sort()).toEqual(
      graph.components.map((c) => c.reference).sort(),
    );
    expect(r.normalized.sources.map((s) => s.id)).toEqual(['A', 'B', 'C']);
    expect(r.normalized.sources[2]?.available).toBe(false);
  });

  it('2. conflit NET_PINS_MISMATCH détecté et tracé', async () => {
    const { design, graph } = await fixture();
    const altered: Design1 = {
      ...design,
      netlist: {
        ...design.netlist,
        nets: design.netlist.nets.map((n, i) =>
          i === 0 ? { ...n, pins: [...(n.pins ?? []), 'ZZ9.1'] } : n,
        ),
      },
    };
    const r = integrateProject({ projectId: design.projectId, graph, design: altered });
    expect(r.conflicts.some((c) => c.type === 'NET_PINS_MISMATCH')).toBe(true);
    expect(r.conflicts.every((c) => c.resolution === 'reported')).toBe(true);
  });

  it('3. aucune modification silencieuse : connexions A conservées', async () => {
    const { design, graph } = await fixture();
    const altered: Design1 = {
      ...design,
      netlist: {
        ...design.netlist,
        nets: design.netlist.nets.map((n) => ({ ...n, pins: ['AUTRE.1'] })),
      },
    };
    const r = integrateProject({ projectId: design.projectId, graph, design: altered });
    expect(r.normalized.nets[0]?.member_pin_ids).toEqual(graph.nets[0]?.member_pin_ids);
  });

  it('4. ProjectContext absent → fallback DESIGN1 seul prouvé', async () => {
    const { design, graph } = await fixture();
    const r = integrateProject({ projectId: design.projectId, graph, design });
    expect(r.missing.items.some((m) => m.field === 'ProjectContext')).toBe(true);
    expect(r.dataQuality.sourcesUsed).toEqual(['A', 'B']);
    // Choix preuve reelle: missing.status=needs_review (ProjectContext absent) correspond au nom du test.
    // dataQuality.status est 'integrated' car 0 conflit apres correction fixture R3 (code integration.ts L245).
    expect(r.missing.status).toBe(NEEDS_REVIEW);
  });
});

describe('LOT 2 / E.3-f — checkElectricalCompatibility', () => {
  const makePin = (overrides: Record<string, unknown> = {}) => ({
    pin_id: 'pin:p:U1:8',
    component_id: 'cmp:p:U1',
    pin_number: '8',
    pin_name: null,
    electrical_type: null,
    functions: ['VCC_5V'],
    voltage_limits: null,
    current_limits: null,
    source_references: ['rag_spec'],
    validation_status: NEEDS_REVIEW,
    ...overrides,
  });
  const makeNet = (name = 'VCC_5V', net_type = 'power') => ({
    net_id: 'net:p:' + name,
    net_name: name,
    net_type,
    member_pin_ids: ['pin:p:U1:8'],
    constraints: [],
    source_requirements: [],
    origin: 'test',
    status: NEEDS_REVIEW,
  });

  it('5. tension absente → needs_review, aucune valeur inventée', () => {
    const r = checkElectricalCompatibility(makePin(), makeNet());
    expect(r.status).toBe(NEEDS_REVIEW);
    expect(r.reasons.join(' ')).toContain('aucune valeur 3.3V/5V inventée');
    expect(r.voltage).toBeNull();
  });

  it('6. limites présentes : tension conforme → valid, hors plage → invalid', () => {
    const pin = makePin({
      voltage_limits: { min: 4.5, max: 5.5 },
      current_limits: { min: null, max: 200 },
    });
    const ok = checkElectricalCompatibility(pin, makeNet(), { netVoltage: { min: 5, max: 5 } });
    expect(ok.status).toBe('valid');
    const bad = checkElectricalCompatibility(pin, makeNet(), {
      netVoltage: { min: 3.3, max: 3.3 },
    });
    expect(bad.status).toBe('invalid');
  });

  it('7. rapport U1 / LED / LDO absent avec needs_review explicite', async () => {
    const { graph } = await fixture();
    const report = buildCompatibilityReport(graph, ['U1', 'D1', 'LDO']);
    expect(report.rows.some((r) => r.reference === 'U1' && r.status === NEEDS_REVIEW)).toBe(true);
    expect(report.rows.some((r) => r.reference === 'D1')).toBe(true);
    const ldo = report.rows.find((r) => r.reference === 'LDO');
    expect(ldo?.status).toBe(NEEDS_REVIEW);
    expect(ldo?.reasons.join(' ')).toContain('composant absent du graphe');
  });

  it('8. current_limits présent (max connu) sans comparaison charge => pas de needs_review pour motif courant', () => {
    const pin = makePin({
      voltage_limits: { min: 4.5, max: 16 },
      current_limits: { min: null, max: 0.015 },
    });
    const r = checkElectricalCompatibility(pin, makeNet('VCC_5V', 'power'), { netVoltage: { min: 5, max: 5 } });
    expect(r.status).toBe('valid');
    expect(r.reasons.join(' ')).not.toContain('courant absent');
  });

  it('9. net ground => netVoltage par défaut 0V (pas d invention)', () => {
    const pin = makePin({
      voltage_limits: { min: 0, max: 0 },
      current_limits: { min: null, max: 0.2 },
    });
    const r = checkElectricalCompatibility(pin, makeNet('GND', 'ground'));
    expect(r.status).toBe('valid');
    expect(r.reasons.join(' ')).toContain('tension du net dans la plage de la broche');
  });
});
