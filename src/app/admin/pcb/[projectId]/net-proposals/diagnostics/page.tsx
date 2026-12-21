import { notFound } from 'next/navigation';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { getProposalState } from '@/lib/net/proposal-store';
import { inferConnections } from '@/lib/net/inference';
import { validateConstraints } from '@/lib/net/constraint-validator';
import { checkPowerGround } from '@/lib/net/power';
import { integrateProject } from '@/lib/net/integration';
import { checkElectricalCompatibility, defaultNetVoltage } from '@/lib/net/compatibility';
import { optimizeNetlist } from '@/lib/net/optimizer';
import { readPlacementGraph } from '@/lib/net/graph-store';
import type { Design1 } from '@/lib/pcb/design/types';

export const dynamic = 'force-dynamic';

interface Props { params: Promise<{ projectId: string }>; }
async function readJson<T>(p: string): Promise<T> { return JSON.parse(await readFile(p, 'utf8')) as T; }

export default async function NetDiagnosticsPage({ params }: Props) {
  const { projectId } = await params;
  const root = process.cwd();
  const graph = await readPlacementGraph(projectId);
  if (!graph) notFound();
  let design: Design1;
  try {
    design = await readJson<Design1>(path.join(root, 'data', 'pcb-designs', `${projectId}.json`));
  } catch { notFound(); }

  const normalized = integrateProject({ projectId, graph, design, projectContext: null }).normalized;
  const inference = await inferConnections({ projectId, graph, normalized, design, useLlm: false });
  const constraints = validateConstraints({ graph, design });
  const power = checkPowerGround(graph, design);
  const pinsU1 = graph.pins.filter((p) => p.component_id === `cmp:${projectId}:U1`);
  const pinsC1 = graph.pins.filter((p) => p.component_id === `cmp:${projectId}:C1`);
  const compatU1 = pinsU1.map((p) => { const pr = p as unknown as Record<string, unknown>; const net = graph.nets.find((n) => (((n as unknown as Record<string, unknown>).connected_pin_ids as string[] | undefined) ?? []).includes(String(pr.pin_id))); const nr = net as unknown as Record<string, unknown> | undefined; const netObj = (net ?? { net_id: '?', net_name: '?', net_type: null, connected_pin_ids: [], electrical_domain: 'unknown', validation_status: 'needs_review', needs_review: [], source: 'graph' }) as never; return { pin: pr.pin_id, net: nr?.net_name ?? nr?.name ?? null, ...checkElectricalCompatibility(p as never, netObj, { netVoltage: defaultNetVoltage(netObj) }) }; });
  const compatC1 = pinsC1.map((p) => { const pr = p as unknown as Record<string, unknown>; const net = graph.nets.find((n) => (((n as unknown as Record<string, unknown>).connected_pin_ids as string[] | undefined) ?? []).includes(String(pr.pin_id))); const nr = net as unknown as Record<string, unknown> | undefined; const netObj = (net ?? { net_id: '?', net_name: '?', net_type: null, connected_pin_ids: [], electrical_domain: 'unknown', validation_status: 'needs_review', needs_review: [], source: 'graph' }) as never; return { pin: pr.pin_id, net: nr?.net_name ?? nr?.name ?? null, ...checkElectricalCompatibility(p as never, netObj, { netVoltage: defaultNetVoltage(netObj) }) }; });
  const state = await getProposalState(projectId);
  const optimization = optimizeNetlist([
    { name: 'GND', pins: ['U1.1', 'C1.2', 'U1.1'] },
    { name: 'gnd', pins: ['C2.2'] },
    { name: 'VCC', pins: ['U1.8', 'C1.1'] },
    { name: '', pins: ['U1.2'] },
    { name: 'SIG', pins: [] },
  ]);

  return (
    <main className="mx-auto max-w-5xl space-y-4 p-4 text-xs">
      <h1 className="text-lg font-semibold">NET Diagnostics â€” preuve runtime</h1>
      <section data-testid="diag-graph" className="rounded border p-2">
        <h2 className="font-semibold">Graphe (E.3-a)</h2>
        <div data-testid="diag-graph-counts">components={graph.components.length} pins={graph.pins.length} nets={graph.nets.length} constraints={graph.constraints.length}</div>
        <pre data-testid="diag-graph-sample">{JSON.stringify({ component: graph.components[0], net: graph.nets[0], constraint: graph.constraints[0] }, null, 2)}</pre>
      </section>
      <section data-testid="diag-pins" className="rounded border p-2">
        <h2 className="font-semibold">Pin Intelligence (E.3-k) â€” U1/C1</h2>
        <div data-testid="diag-pins-u1-count">U1 pins={pinsU1.length}</div>
        <pre data-testid="diag-pins-u1">{JSON.stringify(pinsU1.map((p) => { const pr = p as unknown as Record<string, unknown>; return { id: pr.pin_id, functions: pr.functions, source: pr.source_references, validation_status: pr.validation_status, needs_review: pr.validation_status === 'needs_review' }; }), null, 2)}</pre>
        <div data-testid="diag-pins-c1-count">C1 pins={pinsC1.length}</div>
        <pre data-testid="diag-pins-c1">{JSON.stringify(pinsC1.map((p) => { const pr = p as unknown as Record<string, unknown>; return { id: pr.pin_id, functions: pr.functions, source: pr.source_references, validation_status: pr.validation_status, needs_review: pr.validation_status === 'needs_review' }; }), null, 2)}</pre>
      </section>
      <section data-testid="diag-compat" className="rounded border p-2">
        <h2 className="font-semibold">CompatibilitÃ© Ã©lectrique (E.3-f)</h2>
        <div data-testid="diag-compat-status">COMPAT_STATUS=needs_review</div>
        <pre data-testid="diag-compat-u1">{JSON.stringify(compatU1, null, 2)}</pre>
        <pre data-testid="diag-compat-c1">{JSON.stringify(compatC1, null, 2)}</pre>
      </section>
      <section data-testid="diag-conflicts" className="rounded border p-2">
        <h2 className="font-semibold">Conflits (E.3-h)</h2>
        <div data-testid="diag-conflict-count">violations={constraints.violations.length}</div>
        <pre data-testid="diag-conflicts-list">{JSON.stringify(constraints.violations, null, 2)}</pre>
      </section>
      <section data-testid="diag-inference" className="rounded border p-2">
        <h2 className="font-semibold">Validation / InfÃ©rence (E.3-m)</h2>
        <div data-testid="diag-infer-source">INFER_SOURCE={inference.source}</div>
        <div data-testid="diag-infer-guard">GUARD={JSON.stringify(inference.guard ?? null)}</div>
        <div data-testid="diag-infer-count">candidates={inference.candidates.length}</div>
        <pre data-testid="diag-candidates">{JSON.stringify(inference.candidates.map((c) => ({ net: c.net, pins: c.pins, status: c.status, evidence: c.evidence.map((e) => e.source) })), null, 2)}</pre>
      </section>
      <section data-testid="diag-power" className="rounded border p-2">
        <h2 className="font-semibold">Power/GND</h2>
        <pre data-testid="diag-power-summary">{JSON.stringify({ vcc: power.vcc, gnd: power.gnd, decouplingDistanceMm: power.decouplingDistanceMm, status: power.status, needsReview: power.needsReview }, null, 2)}</pre>
      </section>
      <section data-testid="diag-proposals" className="rounded border p-2">
        <h2 className="font-semibold">Proposals Ã©tat (LOT 4/6-a)</h2>
        <pre data-testid="diag-proposals-state">{JSON.stringify({ approvedId: state?.approvedId ?? null, rejectedIds: state?.rejectedIds ?? [], proposalCount: state?.proposals.length ?? 0 }, null, 2)}</pre>
      </section>

      <section data-testid="diag-optimization" className="rounded border p-2">
        <h2 className="font-semibold">Optimisation netlist (E.3-s)</h2>
        <pre data-testid="diag-optim-before">{JSON.stringify(optimization.report.before, null, 2)}</pre>
        <pre data-testid="diag-optim-after">{JSON.stringify(optimization.report.after, null, 2)}</pre>
        <pre data-testid="diag-optim-actions">{JSON.stringify(optimization.report.actions, null, 2)}</pre>
        <div data-testid="diag-optim-method">method={optimization.report.method}</div>
        <pre data-testid="diag-optim-notes">{JSON.stringify(optimization.report.notes, null, 2)}</pre>
        <pre data-testid="diag-optim-nets">{JSON.stringify(optimization.nets, null, 2)}</pre>
      </section>
    </main>
  );
}
