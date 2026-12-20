// LOT 4 / E.3-p — Alternative Generation à partir des candidats inférés (LOT 3).
// Aucune connexion inventée : les propositions ne font que sélectionner/grouper
// les candidats existants. Une proposition avec violation hard n'est jamais
// présentée comme prête à compiler.

import type { ConnectionCandidate } from './inference';

export type ProposalStatus = 'validated' | 'a_examiner' | 'rejected';

export interface ProposalNet {
  name: string;
  pins: string[];
}

export interface NetProposal {
  id: string;
  name: string;
  strategy: 'minimal' | 'simplicite' | 'contraintes' | 'routage';
  nets: ProposalNet[];
  metrics: {
    netCount: number;
    pinCount: number;
    conflictCount: number;
    evidenceCount: number;
    traceabilityCount: number;
  };
  status: ProposalStatus;
  rejectReasons: string[];
  limits: string[];
  evidence: Array<{ net: string; source: string; detail: string }>;
}

function duplicates(netList: ProposalNet[]): string[] {
  const seen = new Map<string, string>();
  const duplicatesFound = new Set<string>();
  for (const net of netList) {
    for (const pin of net.pins) {
      const previous = seen.get(pin);
      if (previous && previous !== net.name) duplicatesFound.add(pin);
      else seen.set(pin, net.name);
    }
  }
  return [...duplicatesFound];
}

function make(
  projectId: string,
  strategy: NetProposal['strategy'],
  name: string,
  selected: ConnectionCandidate[],
  all: ConnectionCandidate[],
): NetProposal {
  const nets = selected.map((c) => ({ name: c.net, pins: [...c.pins] }));
  const dup = duplicates(nets);
  const evidence = selected.flatMap((c) =>
    c.evidence.map((e) => ({ net: c.net, source: e.source, detail: e.detail })),
  );
  const missing = all.filter((c) => !selected.some((s) => s.net === c.net)).map((c) => c.net);
  const rejectReasons = dup.map((pin) => `${pin} appartient à plusieurs nets (${pin})`);
  const status: ProposalStatus =
    rejectReasons.length > 0 ? 'rejected' : strategy === 'contraintes' ? 'validated' : 'a_examiner';
  return {
    id: `proposal:${projectId}:${strategy}`,
    name,
    strategy,
    nets,
    metrics: {
      netCount: nets.length,
      pinCount: nets.reduce((n, net) => n + net.pins.length, 0),
      conflictCount: dup.length,
      evidenceCount: evidence.length,
      traceabilityCount: evidence.filter((e) => e.source !== 'graph').length,
    },
    status,
    rejectReasons,
    limits: [
      ...missing.map((net) => `net ${net} non retenu dans cette variante`),
      'voltage_limits absents — compatibilité électrique needs_review (D-NET-PIN-DATA-ABSENT)',
    ],
    evidence,
  };
}

/** Regroupement utilisé par l'UI de décision (3 niveaux). */
export function groupByStatus(proposals: NetProposal[]): Record<ProposalStatus, NetProposal[]> {
  return {
    validated: proposals.filter((p) => p.status === 'validated'),
    a_examiner: proposals.filter((p) => p.status === 'a_examiner'),
    rejected: proposals.filter((p) => p.status === 'rejected'),
  };
}

/** Génère 4 variations déterministes à partir des candidats existants. */
export function generateProposals(
  projectId: string,
  candidates: ConnectionCandidate[],
): NetProposal[] {
  const byName = (name: string) => candidates.filter((c) => c.net === name);
  const get = (name: string) => byName(name)[0];
  const minimalNames = ['VCC_5V', 'GND', 'OUT'];
  const minimal = minimalNames.map(get).filter((c): c is ConnectionCandidate => !!c);
  const contraintes = candidates.filter(
    (c) =>
      !duplicates(candidates.map((x) => ({ name: x.net, pins: x.pins }))).includes(c.pins[0] ?? ''),
  );
  return [
    make(projectId, 'minimal', 'A — Minimal (alimentation + sortie)', minimal, candidates),
    make(projectId, 'simplicite', 'B — Simplicité (tous les nets)', candidates, candidates),
    make(
      projectId,
      'contraintes',
      'C — Contraintes (pas de broche multi-net)',
      contraintes,
      candidates,
    ),
    make(projectId, 'routage', 'D — Routage (tous les nets, regroupés)', candidates, candidates),
  ];
}
