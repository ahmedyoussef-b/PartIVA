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
    components: design.netlist.components.map((c) => ({ ref: c.ref, name: c.name, footprint: c.footprint, value: c.value })),
    nets: design.netlist.nets.map((n) => ({ name: n.name, pins: n.pins ?? [], type: n.type })),
    rules: design.placement.rules,
  });
  const normalized = integrateProject({ projectId: design.projectId, graph, design, projectContext: null }).normalized;
  const inference = await inferConnections({
    projectId: design.projectId, graph, normalized, design, useLlm: false,
  });
  const constraints = validateConstraints({ graph, design });
  const power = checkPowerGround(graph, design);
  const proposals = generateProposals(design.projectId, inference.candidates);
  const verifications = proposals.map((p) =>
    verifyIndependent(p, { graph, design, constraints, power, missingCount: 45 }),
  );
  return { design, graph, constraints, power, proposals, verifications };
}

describe('LOT 4 / E.3-p — generateProposals', () => {
  it('1. 4 propositions générées à partir des candidats du LOT 3', async () => {
    const { proposals } = await fixture();
    expect(proposals).toHaveLength(4);
    expect(proposals.map((p) => p.strategy)).toEqual(['minimal', 'simplicite', 'contraintes', 'routage']);
  });

  it('2. R3.2 multi-net marqué : propositions rejectées', async () => {
    const { proposals } = await fixture();
    const bad = proposals.filter((p) => p.status === 'rejected');
    expect(bad.length).toBeGreaterThan(0);
    expect(bad.every((p) => p.rejectReasons.join(' ').includes('R3.2'))).toBe(true);
  });

  it('3. 3 niveaux d’UI non vides', async () => {
    const { proposals } = await fixture();
    const groups = groupByStatus(proposals);
    expect(groups.validated.length).toBeGreaterThan(0);
    expect(groups.a_examiner.length).toBeGreaterThan(0);
    expect(groups.rejected.length).toBeGreaterThan(0);
  });
});

describe('LOT 4 / E.3-r — verifyIndependent', () => {
  it('4. 10 contrôles indépendants', async () => {
    const { proposals, verifications } = await fixture();
    expect(verifications[0]?.checks).toHaveLength(10);
    expect(proposals.length).toBe(verifications.length);
  });

  it('5. 2 items ERC todo documentés', async () => {
    const { verifications } = await fixture();
    expect(verifications[0]?.ercTodo).toHaveLength(2);
    expect(verifications[0]?.ercTodo.join(' ')).toContain('DRC-002');
  });

  it('6. découplage 21.63 mm tracé (écart MGF)', async () => {
    const { verifications } = await fixture();
    expect(verifications[0]?.decoupling.distanceMm).toBe(21.63);
    expect(verifications[0]?.decoupling.detail).toContain('écart MGF tracé');
  });

  it('7. proposition rejectée jamais prête à compiler', async () => {
    const { proposals, verifications } = await fixture();
    const rejectedIndex = proposals.findIndex((p) => p.status === 'rejected');
    expect(verifications[rejectedIndex]?.readyToCompile).toBe(false);
  });
});

describe('LOT 4 / E.3-i + E.3-j — compileNetlist / gate R1', () => {
  it('8. compilation fidèle : aucune connexion ajoutée ou perdue', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    expect(compiled.fidelity).toEqual({ added: 0, lost: 0 });
    expect(compiled.nets.map((n) => n.name)).toEqual(proposals[i]!.nets.map((n) => n.name));
  });

  it('9. gate R1 étendu : statuts documentés (compatibilité, contraintes, traçabilité)', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    expect(typeof compiled.gate.completenessIssues).toBe('number');
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.compatibility);
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.constraints);
    expect(['pass', 'fail', 'needs_review']).toContain(compiled.gate.traceability);
  });

  it('10. netlist compilée au format existant (name/pins)', async () => {
    const { design, graph, proposals, verifications } = await fixture();
    const i = proposals.findIndex((p) => p.status === 'validated');
    const compiled = compileNetlist(design.projectId, proposals[i]!, graph, verifications[i]!);
    expect(compiled.nets.every((n) => typeof n.name === 'string' && Array.isArray(n.pins))).toBe(true);
    expect(compiled.sourceProposalId).toBe(proposals[i]!.id);
  });
});
