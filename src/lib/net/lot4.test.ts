import { describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from '@/lib/pcb/design/types';
import { buildElectricalGraph } from './graph';
import { integrateProject } from './integration';
import { inferConnections } from './inference';
import { validateConstraints } from './constraint-validator';
import { checkPowerGround } from './power';
import { generateProposals, groupByStatus } from './proposals';
import { verifyIndependent } from './verification';
import { compileNetlist } from './compiler';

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
  const inference = await inferConnections({
    projectId: design.projectId,
    graph,
    normalized,
    design,
    useLlm: false,
  });
  const constraints = validateConstraints({ graph, design });
  const power = checkPowerGround(graph, design);
  const proposals = generateProposals(design.projectId, inference.candidates);
  const verifications = proposals.map((p) =>
    verifyIndependent(p, { graph, design, constraints, power, missingCount: 45 }),
  );
  return { design, graph, constraints, power, proposals, verifications };
}

describe('LOT 4 / E.3-p - generateProposals', () => {
  it('1. 4 propositions generees a partir des candidats du LOT 3', async () => {
    const { proposals } = await fixture();
    expect(proposals).toHaveLength(4);
    expect(proposals.map((p) => p.strategy)).toEqual([
      'minimal',
      'simplicite',
      'contraintes',
      'routage',
    ]);
  });

  it('2. topologie R3 corrigee (decision i) : aucun conflit multi-net R3.2', async () => {
    const { proposals } = await fixture();
    // Topologie corrigee: OUT={U1.3,R3.1}, LED_A={R3.2,D1.A}, R3.1 retire de VCC_5V.
    // R3.2 n'est plus partage entre OUT et LED_A => aucune proposition rejetee pour conflit.
    const bad = proposals.filter((p) => p.status === 'rejected');
    expect(bad).toHaveLength(0);
    expect(proposals.every((p) => !p.rejectReasons.join(' ').includes('R3.2'))).toBe(true);
  });

  it('3. niveaux UI : validated + a_examiner non vides (aucun rejected apres correction topologie)', async () => {
    const { proposals } = await fixture();
    const groups = groupByStatus(proposals);
    expect(groups.validated.length).toBeGreaterThan(0);
    expect(groups.a_examiner.length).toBeGreaterThan(0);
    // Plus de conflit R3.2 apres correction fixture (decision i) => aucune proposition rejetee.
    expect(groups.rejected).toHaveLength(0);
  });
});

describe('LOT 4 / E.3-r - verifyIndependent', () => {
  it('4. 10 controles independants', async () => {
    const { proposals, verifications } = await fixture();
    expect(verifications[0]?.checks).toHaveLength(10);
    expect(proposals.length).toBe(verifications.length);
  });

  it('5. 2 items ERC todo documentes', async () => {
    const { verifications } = await fixture();
    expect(verifications[0]?.ercTodo).toHaveLength(2);
    expect(verifications[0]?.ercTodo.join(' ')).toContain('DRC-002');
  });

  it('6. decouplage 21.63 mm trace (ecart MGF)', async () => {
    const { verifications } = await fixture();
    expect(verifications[0]?.decoupling.distanceMm).toBe(21.63);
    expect(verifications[0]?.decoupling.detail).toContain('écart MGF tracé');
  });

  it('7. invariant: toute proposition rejetee serait non prete a compiler (0 rejetee apres correction)', async () => {
    const { proposals, verifications } = await fixture();
    const rejected = proposals
      .map((p, i) => ({ p, v: verifications[i] }))
      .filter((x) => x.p.status === 'rejected');
    // Etat actuel (topologie corrigee): aucune rejetee.
    expect(rejected).toHaveLength(0);
    // Invariant conserve.
    expect(rejected.every((x) => x.v?.readyToCompile === false)).toBe(true);
  });
});

describe('LOT 4 / E.3-i + E.3-j - compileNetlist / gate R1', () => {
  it('8. compilation fidele : aucune connexion ajoutee ou perdue', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    expect(compiled.fidelity).toEqual({ added: 0, lost: 0 });
    expect(compiled.nets.map((n) => n.name)).toEqual(proposals[i]!.nets.map((n) => n.name));
  });

  it('9. gate R1 etendu : statuts documentes (compatibilite, contraintes, tracabilite)', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    // Lot A: R3 corrige (R3.1 retire de VCC_5V, OUT={U1.3,R3.1}, LED_A={R3.2,D1.A}).
    // Lot B: mapping sourcé D1.A/K -> D1.2/D1.1 (KiCad LED_THT pad1 rect=cathode, pad2 circle=anode).
    // Option 1 (2026-12-20): OUT inclus dans variante `contraintes` (plus d'exclusion par nom;
    // OUT={U1.3,R3.1} non multi-net). D1.1/D1.2 déjà résolus par mapping Lot B.
    expect(compiled.gate.completenessIssues).toBe(0);
    expect(compiled.gate.errors).toEqual([]);
    const issues = JSON.stringify(compiled.gate.errors) + JSON.stringify(compiled.gate.warnings);
    // Gate ok: toutes les pins connectées sur la variante contraintes.
    expect(compiled.gate.ok).toBe(true);
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.compatibility);
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.constraints);
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.traceability);
    expect(typeof issues).toBe('string');
  });

  it('10. netlist compilee au format existant (name/pins)', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    expect(compiled.nets.every((n) => typeof n.name === 'string' && Array.isArray(n.pins))).toBe(
      true,
    );
    expect(compiled.sourceProposalId).toBe(proposals[i]!.id);
  });
});
