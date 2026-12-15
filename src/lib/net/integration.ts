// LOT 2 / E.3-n — Input Integration Engine.
// Source A = schéma/DESIGN1 (placement-graph.json), Source B = CDC technique +
// architecture + composants + broches + contraintes (DESIGN1.specSummary,
// netlist, placement.rules) et ProjectContext quand il existe.
// Une connexion approuvée n'est jamais modifiée silencieusement : les conflits
// sont rapportés, pas appliqués (CDC §2.1).

import type { Design1 } from '@/lib/pcb/design/types';
import { NEEDS_REVIEW, type ElectricalGraph } from './graph';

export interface IntegrationInput {
  projectId: string;
  graph: ElectricalGraph;
  design: Design1;
  projectContext?: unknown | null;
}

export interface IntegrationConflict {
  conflict_id: string;
  type: string;
  refs: string[];
  source_a: string;
  source_b: string;
  severity: 'hard' | 'soft' | 'unknown';
  resolution: 'reported';
}

export interface NormalizedProject {
  projectId: string;
  sources: Array<{ id: string; type: string; available: boolean; detail: string }>;
  components: Array<{ reference: string; footprint_id: string | null; value: string | null; source: string }>;
  nets: Array<{ net_name: string; net_type: string; member_pin_ids: string[]; status: string; source: string }>;
  constraints: ElectricalGraph['constraints'];
}

export interface DataQualityReport {
  sourcesUsed: string[];
  components: number;
  nets: number;
  pins: number;
  conflicts: number;
  unknownFields: number;
  completeness: number;
  status: string;
}

export interface MissingItem {
  field: string;
  component_ref: string | null;
  reason: string;
  expected_source: string;
  status: string;
}

export interface MissingInformationReport {
  items: MissingItem[];
  status: string;
}

export interface IntegrationResult {
  normalized: NormalizedProject;
  dataQuality: DataQualityReport;
  missing: MissingInformationReport;
  conflicts: IntegrationConflict[];
}

const key = (pins: string[]) => [...pins].sort().join('|');

/** Fusionne les deux sources sans écraser la source A. */
export function integrateProject(input: IntegrationInput): IntegrationResult {
  const { graph, design, projectId } = input;
  const conflicts: IntegrationConflict[] = [];
  const missingItems: MissingItem[] = [];

  const sourceAAvailable = graph.components.length > 0;
  const sourceBAvailable = design.netlist.components.length > 0;
  const contextAvailable = input.projectContext !== null && input.projectContext !== undefined;

  const normalized: NormalizedProject = {
    projectId,
    sources: [
      {
        id: 'A',
        type: 'schematic/DESIGN1 (placement-graph.json)',
        available: sourceAAvailable,
        detail: graph.components.length + ' composants, ' + graph.nets.length + ' nets',
      },
      {
        id: 'B',
        type: 'CDC technique (design.specSummary + netlist + rules)',
        available: sourceBAvailable,
        detail: design.netlist.components.length + ' composants, ' + design.netlist.nets.length + ' nets',
      },
      {
        id: 'C',
        type: 'ProjectContext (CdcDocument.projectContextJson)',
        available: contextAvailable,
        detail: contextAvailable ? 'présent' : 'absent — fallback DESIGN1 seul',
      },
    ],
    components: graph.components.map((c) => ({
      reference: c.reference,
      footprint_id: c.footprint_id,
      value: c.value,
      source: 'A:' + c.source,
    })),
    // Les connexions de la source A sont conservées telles quelles.
    nets: graph.nets.map((n) => ({
      net_name: n.net_name,
      net_type: n.net_type,
      member_pin_ids: [...n.member_pin_ids],
      status: n.status,
      source: 'A:' + n.origin,
    })),
    constraints: graph.constraints.map((c) => ({ ...c })),
  };

  // 1. Conflits de pins entre les deux sources (même net, pins différents).
  const designNets = new Map(design.netlist.nets.map((n) => [n.name, n.pins ?? []]));
  for (const net of graph.nets) {
    const other = designNets.get(net.net_name);
    if (!other) continue;
    const aPins = net.member_pin_ids.map((id) => id.split(':').slice(2).join('.'));
    if (key(aPins) !== key(other)) {
      conflicts.push({
        conflict_id: `conflict:${projectId}:net:${net.net_name}`,
        type: 'NET_PINS_MISMATCH',
        refs: [net.net_name],
        source_a: key(aPins),
        source_b: key(other),
        severity: 'hard',
        resolution: 'reported',
      });
    }
  }

  // 2. Une broche dans plusieurs nets (Source A).
  const pinNets = new Map<string, string[]>();
  for (const net of graph.nets) {
    for (const pinId of net.member_pin_ids) {
      if (!pinNets.has(pinId)) pinNets.set(pinId, []);
      pinNets.get(pinId)!.push(net.net_name);
    }
  }
  for (const [pinId, nets] of pinNets) {
    if (nets.length > 1) {
      conflicts.push({
        conflict_id: `conflict:${projectId}:pin:${pinId}`,
        type: 'PIN_MULTI_NET',
        refs: [pinId],
        source_a: nets.join(','),
        source_b: '—',
        severity: 'hard',
        resolution: 'reported',
      });
    }
  }

  // 3. Empreinte divergente entre A et B.
  for (const component of graph.components) {
    const other = design.netlist.components.find((c) => c.ref === component.reference);
    if (!other?.footprint || !component.footprint_id) continue;
    const otherName = other.footprint.includes(':')
      ? (other.footprint.split(':', 2)[1] ?? '')
      : other.footprint;
    if (otherName !== component.footprint_id) {
      conflicts.push({
        conflict_id: `conflict:${projectId}:footprint:${component.reference}`,
        type: 'FOOTPRINT_MISMATCH',
        refs: [component.reference],
        source_a: component.footprint_id,
        source_b: otherName,
        severity: 'hard',
        resolution: 'reported',
      });
    }
  }

  // 4. Règle de découplage non satisfaite (contrainte HARD du graphe).
  const hardConstraints = graph.constraints.filter((c) => c.constraint_type === 'HARD');
  for (const constraint of hardConstraints) {
    const decoupling = /c2|decoupl/i.test(constraint.target);
    if (!decoupling) continue;
    const powered = graph.nets.filter((n) => n.net_type === 'power' || n.net_type === 'ground');
    const c2Present = powered.some((n) => n.member_pin_ids.some((p) => p.includes(':C2.')));
    if (!c2Present) {
      conflicts.push({
        conflict_id: `conflict:${projectId}:constraint:${constraint.constraint_id}`,
        type: 'DECOUPLING_RULE_UNSATISFIED',
        refs: ['C2', 'U1'],
        source_a: 'A:nets',
        source_b: 'B:' + constraint.target,
        severity: 'hard',
        resolution: 'reported',
      });
    }
  }

  // Missing information (jamais de valeur inventée).
  if (!contextAvailable) {
    missingItems.push({
      field: 'ProjectContext',
      component_ref: null,
      reason: 'CdcDocument.projectContextJson absent — fallback DESIGN1 seul',
      expected_source: 'CdcDocument',
      status: NEEDS_REVIEW,
    });
  }
  for (const pin of graph.pins) {
    const ref = pin.component_id.split(':').pop() ?? null;
    if (pin.voltage_limits === null) {
      missingItems.push({
        field: 'voltage_limits',
        component_ref: ref,
        reason: 'tension absente des sources (D-NET-PIN-DATA-ABSENT)',
        expected_source: 'datasheet/RAG',
        status: NEEDS_REVIEW,
      });
    }
    if (pin.current_limits === null) {
      missingItems.push({
        field: 'current_limits',
        component_ref: ref,
        reason: 'courant absent des sources',
        expected_source: 'datasheet/RAG',
        status: NEEDS_REVIEW,
      });
    }
  }

  const totalFields = graph.pins.length * 3 + graph.components.length * 2;
  const knownFields = totalFields - missingItems.filter((m) => m.component_ref !== null).length;
  const completeness = totalFields > 0 ? Math.round((knownFields / totalFields) * 1000) / 10 : 0;

  return {
    normalized,
    dataQuality: {
      sourcesUsed: normalized.sources.filter((s) => s.available).map((s) => s.id),
      components: graph.components.length,
      nets: graph.nets.length,
      pins: graph.pins.length,
      conflicts: conflicts.length,
      unknownFields: missingItems.length,
      completeness,
      status: conflicts.length > 0 ? NEEDS_REVIEW : 'integrated',
    },
    missing: {
      items: missingItems,
      status: missingItems.length > 0 ? NEEDS_REVIEW : 'complete',
    },
    conflicts,
  };
}
