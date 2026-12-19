// LOT 4 / E.3-r — Vérification indépendante (10 contrôles).
// Ne dépend pas de l'IA ayant généré les NETS. Aucun appel LLM.
import type { Design1 } from '@/lib/pcb/design/types';
import type { ElectricalGraph } from './graph';
import type { NetProposal } from './proposals';
import type { PowerGroundResult } from './power';
import type { ConstraintValidationResult } from './constraint-validator';

export type CheckStatus = 'pass' | 'fail' | 'needs_review';

export interface VerificationCheck {
  id: string;
  name: string;
  status: CheckStatus;
  detail: string;
}

export interface VerificationReport {
  proposalId: string;
  checks: VerificationCheck[];
  readyToCompile: boolean;
  ercTodo: string[];
  decoupling: { distanceMm: number | null; detail: string };
}

export function verifyIndependent(
  proposal: NetProposal,
  context: {
    graph: ElectricalGraph;
    design: Design1;
    constraints: ConstraintValidationResult;
    power: PowerGroundResult;
    missingCount?: number;
  },
): VerificationReport {
  const { graph, constraints, power } = context;
  const knownRefs = new Set(graph.components.map((c) => c.reference));
  const allPins = proposal.nets.flatMap((n) => n.pins);
  const unknown = [
    ...new Set(allPins.map((p) => p.split('.')[0] ?? '').filter((r) => r && !knownRefs.has(r))),
  ];
  const hasPower = proposal.nets.some((n) => /vcc|vdd|5v|3v3/i.test(n.name));
  const hasGnd = proposal.nets.some((n) => /gnd|ground|vss/i.test(n.name));
  const hasSignal = proposal.nets.some((n) => !/vcc|vdd|gnd|ground/i.test(n.name));
  const shortNets = proposal.nets.filter((n) => n.pins.length < 2).map((n) => n.name);
  const voltageAbsent = graph.pins.length > 0 && graph.pins.every((p) => p.voltage_limits === null);
  const ercTodo = (context.design.drcErc?.checks ?? [])
    .filter((c) => c.status === 'todo')
    .map((c) => `${c.id ?? c.label ?? 'check'}: ${c.detail ?? 'todo'}`);

  const checks: VerificationCheck[] = [
    {
      id: 'pin',
      name: 'Pin',
      status: unknown.length ? 'fail' : 'pass',
      detail: unknown.length
        ? `références inconnues : ${unknown.join(', ')}`
        : `${allPins.length} broches, toutes référencées`,
    },
    {
      id: 'electrical',
      name: 'Electrical',
      status: voltageAbsent ? 'needs_review' : 'pass',
      detail: voltageAbsent
        ? 'voltage_limits absents sur toutes les broches (D-NET-PIN-DATA-ABSENT)'
        : 'plages de tension disponibles',
    },
    {
      id: 'power',
      name: 'Power',
      status: hasPower && hasGnd ? (voltageAbsent ? 'needs_review' : 'pass') : 'fail',
      detail: `vcc=${power.vcc.join(',') || '—'} gnd=${power.gnd.join(',') || '—'}${voltageAbsent ? ' — compatibilité needs_review' : ''}`,
    },
    {
      id: 'signal',
      name: 'Signal',
      status: hasSignal ? 'pass' : 'needs_review',
      detail: hasSignal
        ? `${proposal.nets.filter((n) => !/vcc|gnd/i.test(n.name)).length} nets signal`
        : 'aucun net signal',
    },
    {
      id: 'connectivity',
      name: 'Connectivity',
      status: shortNets.length ? 'fail' : 'pass',
      detail: shortNets.length
        ? `nets à une seule broche : ${shortNets.join(', ')}`
        : `${proposal.nets.length} nets, ${allPins.length} connexions`,
    },
    {
      id: 'conflict',
      name: 'Conflict',
      status: proposal.metrics.conflictCount > 0 ? 'fail' : 'pass',
      detail:
        `${proposal.metrics.conflictCount} conflit(s) proposition` +
        (proposal.metrics.conflictCount > 0 ? ` : ${proposal.rejectReasons.join(' ; ')}` : '') +
        ` ; ${constraints.violations.length} violation(s) graphe`,
    },
    {
      id: 'completeness',
      name: 'Completeness',
      status: (context.missingCount ?? 0) > 0 ? 'needs_review' : 'pass',
      detail: `${context.missingCount ?? 0} champs manquants dans le projet normalisé`,
    },
    {
      id: 'traceability',
      name: 'Traceability',
      status: proposal.metrics.evidenceCount > 0 ? 'pass' : 'fail',
      detail: `${proposal.metrics.evidenceCount} preuves, ${proposal.metrics.traceabilityCount} hors graphe`,
    },
    {
      id: 'erc',
      name: 'ERC',
      status: constraints.erc.summary.fail > 0 ? 'fail' : ercTodo.length ? 'needs_review' : 'pass',
      detail: `pass=${constraints.erc.summary.pass} fail=${constraints.erc.summary.fail} todo=${ercTodo.length}`,
    },
    {
      id: 'netlist',
      name: 'Netlist',
      status: proposal.nets.length > 0 ? 'pass' : 'fail',
      detail: `${proposal.nets.length} nets prêts pour compilation`,
    },
  ];

  return {
    proposalId: proposal.id,
    checks,
    readyToCompile: proposal.status !== 'rejected' && checks.every((c) => c.status !== 'fail'),
    ercTodo,
    decoupling: {
      distanceMm: power.decouplingDistanceMm,
      detail: `C2 ↔ U1 = ${power.decouplingDistanceMm ?? '?'} mm (règle DESIGN1 ≤ 5 mm) — écart MGF tracé`,
    },
  };
}
