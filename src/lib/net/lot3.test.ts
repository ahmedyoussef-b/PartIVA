import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from '@/lib/pcb/design/types';
import { buildElectricalGraph, NEEDS_REVIEW } from './graph';
import { integrateProject } from './integration';
import { inferConnections } from './inference';
import { validateConstraints } from './constraint-validator';
import { checkPowerGround } from './power';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';

async function fixture() {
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
  });
  const normalized = integrateProject({
    projectId: design.projectId,
    graph,
    design,
    projectContext: null,
  }).normalized;
  return { design, graph, normalized };
}

describe('LOT 3 / E.3-m — inferConnections', () => {
  it('1. inférence LED : candidats justifiés par Evidence', async () => {
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({
      projectId: design.projectId,
      graph,
      normalized,
      design,
      useLlm: false,
    });
    expect(r.candidates.length).toBeGreaterThanOrEqual(7);
    expect(r.candidates.every((c) => c.evidence.length > 0)).toBe(true);
    expect(r.ragHits.length).toBeGreaterThan(0);
  });

  it('2. budget guard : clé deterministe et anti-concurrence', async () => {
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({
      projectId: design.projectId,
      graph,
      normalized,
      design,
      useLlm: false,
    });
    expect(r.guard.key).toBe(
      `pcb:infer:${hashKey(design.projectId + graph.components.map((c) => c.reference).join(','))}`,
    );
    const g1 = acquireLlmGuard(r.guard.key);
    const g2 = acquireLlmGuard(r.guard.key);
    expect(g1.ok).toBe(true);
    expect(g2.ok).toBe(false);
    g1.release();
  });

  it('3. LED mapping symbole A/K -> pads 1/2 resolu par table sourcee (pas d’invention)', async () => {
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({
      projectId: design.projectId,
      graph,
      normalized,
      design,
      useLlm: false,
    });
    // Mapping sourcé (KiCad LED_THT: pad 1 rect=cathode/K, pad 2 circle=anode/A).
    const led = r.needsReview.find((n) => n.type === 'led_pin_mapping');
    expect(led).toBeUndefined();
    const allPins = r.candidates.flatMap((c) => c.pins);
    expect(allPins).toContain('D1.1');
    expect(allPins).toContain('D1.2');
    expect(allPins).not.toContain('D1.K');
    expect(allPins).not.toContain('D1.A');
  });

  it('4. LDO absent du graphe -> needs_review', async () => {
    const { design, graph, normalized } = await fixture();
    const r = await inferConnections({
      projectId: design.projectId,
      graph,
      normalized,
      design,
      projectDescription: 'alimentation par LDO 3.3V',
      useLlm: false,
    });
    expect(r.needsReview.some((n) => n.type === 'ldo_absent')).toBe(true);
  });
});

describe('LOT 3 / E.3-h — validateConstraints', () => {
  it('5. VCC↔GND détecté', async () => {
    const { design, graph } = await fixture();
    const result = validateConstraints({
      graph,
      design,
      candidates: [
        { id: 'x', net: 'SHORT', pins: ['U1.8', 'U1.1'], evidence: [], status: 'proposed' },
      ],
    });
    expect(result.violations.some((v) => v.type === 'POWER_GROUND_SHORT')).toBe(true);
  });

  it('6. ERC via buildDrcErc (pas kct/kicad-cli) et aucun conflit PIN_MULTI_NET apres correction topologie R3', async () => {
    const { design, graph } = await fixture();
    const result = validateConstraints({ graph, design });
    expect(result.erc.summary).toBeDefined();
    // Fixture corrigee (decision i): OUT={U1.3,R3.1}, LED_A={R3.2,D1.A}, R3.1 retire de VCC_5V.
    // Plus de pin partage R3.2 OUT/LED_A => aucun PIN_MULTI_NET.
    expect(result.violations.some((v) => v.type === 'PIN_MULTI_NET')).toBe(false);
    expect(result.violations).toHaveLength(0);
    expect(result.status).toBe('needs_review'); // preuve reelle: erc todo (DRC-002/DRC-003) => needs_review
  });
});

describe('LOT 3 / E.3-l — checkPowerGround', () => {
  it('7. VCC/GND identifiés et needs_review si tension absente', async () => {
    const { design, graph } = await fixture();
    const r = checkPowerGround(graph, design);
    expect(r.vcc.length).toBeGreaterThan(0);
    expect(r.gnd.length).toBeGreaterThan(0);
    expect(r.status).toBe(NEEDS_REVIEW);
    expect(r.needsReview.some((m) => m.includes('plages de tension absentes'))).toBe(true);
  });
});
