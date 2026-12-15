// LOT 4 / E.3-i + E.3-j — Compilation de la proposition approuvée vers le format
// nets-*.json existant (aucune nouvelle table Prisma — A6 non validé) et gate R1
// étendu (complétude + compatibilité + contraintes + traçabilité).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { getFootprintPadNumbers } from '@/lib/pcb/kicad-footprints';
import {
  validateNetlist,
  validateNetlistCompleteness,
  type NetlistComponent,
  type NetlistNet,
} from '@/lib/pcb/netlist-validation';
import type { ElectricalGraph } from './graph';
import type { NetProposal } from './proposals';
import type { VerificationReport } from './verification';

export interface CompiledNetlist {
  runId: string;
  projectId: string;
  createdAt: string;
  sourceProposalId: string;
  nets: NetlistNet[];
  fidelity: { added: number; lost: number };
  gate: {
    ok: boolean;
    errors: string[];
    warnings: string[];
    completenessIssues: number;
    compatibility: string;
    constraints: string;
    traceability: string;
  };
}

export function compileNetlist(
  projectId: string,
  proposal: NetProposal,
  graph: ElectricalGraph,
  verification: VerificationReport,
): CompiledNetlist {
  // Correspondance exacte : une seule source, aucune connexion ajoutée/perdue.
  const nets: NetlistNet[] = proposal.nets.map((n) => ({ name: n.name, pins: [...n.pins] }));
  const expected = new Map(proposal.nets.map((n) => [n.name, [...n.pins].sort().join('|')]));
  const actual = new Map(nets.map((n) => [n.name, [...n.pins].sort().join('|')]));
  let added = 0;
  let lost = 0;
  for (const [name, value] of actual) if (expected.get(name) !== value) added++;
  for (const [name, value] of expected) if (actual.get(name) !== value) lost++;

  const components: NetlistComponent[] = graph.components.map((c) => {
    const fp = c.footprint_id ? `${c.library_id ?? ''}:${c.footprint_id}` : '';
    return { reference: c.reference, name: c.reference, footprint: fp || null };
  });
  const validation = validateNetlist(components, nets);
  const padsByRef = new Map<string, string[]>();
  for (const component of components) {
    const fp = (component.footprint ?? '').split(':');
    padsByRef.set(
      component.reference,
      getFootprintPadNumbers(fp[0] ?? '', fp[1] ?? ''),
    );
  }
  const completeness = validateNetlistCompleteness(nets, padsByRef);

  const electrical = verification.checks.find((c) => c.id === 'electrical');
  const conflict = verification.checks.find((c) => c.id === 'conflict');
  const trace = verification.checks.find((c) => c.id === 'traceability');

  return {
    runId: `nets-${Date.now()}-${randomUUID().slice(0, 6)}`,
    projectId,
    createdAt: new Date().toISOString(),
    sourceProposalId: proposal.id,
    nets,
    fidelity: { added, lost },
    gate: {
      ok:
        added === 0 &&
        lost === 0 &&
        validation.ok &&
        completeness.length === 0 &&
        verification.readyToCompile,
      errors: validation.errors.map((e) => `${e.code}: ${e.message}`),
      warnings: validation.warnings.map((w) => `${w.code}: ${w.message}`),
      completenessIssues: completeness.length,
      compatibility: electrical?.status ?? 'unknown',
      constraints: conflict?.status ?? 'unknown',
      traceability: trace?.status ?? 'unknown',
    },
  };
}

/** Persiste dans data/pcb-flux/<pid>/nets-*.json (format existant). */
export async function persistCompiled(projectId: string, compiled: CompiledNetlist): Promise<string> {
  const dir = path.join(process.cwd(), 'data', 'pcb-flux', projectId);
  await fs.mkdir(dir, { recursive: true });
  const file = path.join(dir, `${compiled.runId}.json`);
  await fs.writeFile(file, JSON.stringify(compiled, null, 2), 'utf8');
  return `${compiled.runId}.json`;
}
