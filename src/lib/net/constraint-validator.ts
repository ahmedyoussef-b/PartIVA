// LOT 3 / E.3-h — Constraint Validator (déterministe).
// Connexions interdites, conflits électriques et ERC via buildDrcErc
// (design-engine.ts) — aucun appel à kct/kicad-cli (A4 retiré).

import type { Design1 } from '@/lib/pcb/design/types';
import { buildDrcErc } from '@/lib/pcb/design/design-engine';
import { NEEDS_REVIEW, type ElectricalGraph } from './graph';
import type { ConnectionCandidate } from './inference';

export interface ConstraintViolation {
  id: string;
  type: 'POWER_GROUND_SHORT' | 'OUTPUT_OUTPUT' | 'UNKNOWN_REF' | 'PIN_MULTI_NET';
  refs: string[];
  detail: string;
  severity: 'hard';
}

export interface ConstraintValidationResult {
  violations: ConstraintViolation[];
  erc: ReturnType<typeof buildDrcErc>;
  status: 'valid' | 'violated' | typeof NEEDS_REVIEW;
}

export function validateConstraints(input: {
  graph: ElectricalGraph;
  design: Design1;
  candidates?: ConnectionCandidate[];
}): ConstraintValidationResult {
  const { graph, design } = input;
  const violations: ConstraintViolation[] = [];
  const knownRefs = new Set(graph.components.map((c) => c.reference));

  const nets = input.candidates?.length
    ? input.candidates.map((c) => ({ name: c.net, pins: c.pins }))
    : graph.nets.map((n) => ({
        name: n.net_name,
        pins: n.member_pin_ids.map((id) => id.split(':').slice(2).join('.')),
      }));

  // Sémantique des broches déduite des nets connus du graphe (source A),
  // pas du nom du net évalué : U1.8 = VCC_5V, U1.1 = GND, etc.
  const powerPins = new Set(
    graph.nets.filter((n) => n.net_type === 'power').flatMap((n) =>
      n.member_pin_ids.map((id) => id.split(':').slice(2).join('.')),
    ),
  );
  const groundPins = new Set(
    graph.nets.filter((n) => n.net_type === 'ground').flatMap((n) =>
      n.member_pin_ids.map((id) => id.split(':').slice(2).join('.')),
    ),
  );

  const pinNets = new Map<string, string[]>();
  for (const net of nets) {
    const hasPower = net.pins.some((p) =>
      powerPins.has(p) || /\.(VCC|VDD|5V|3V3)$/i.test(p) || net.name.toLowerCase().includes('vcc'),
    );
    const hasGround = net.pins.some((p) =>
      groundPins.has(p) || /GND|GROUND|VSS/i.test(p) || net.name.toLowerCase().includes('gnd'),
    );
    if (hasPower && hasGround) {
      violations.push({
        id: `violation:${net.name}:power-ground`,
        type: 'POWER_GROUND_SHORT',
        refs: [net.name],
        detail: `net ${net.name} contient à la fois alimentation et masse`,
        severity: 'hard',
      });
    }
    const outputs: string[] = [];
    for (const pin of net.pins) {
      const ref = pin.split('.')[0] ?? '';
      if (/^(U\d+|Q\d+)$/.test(ref) && /\.(OUT|Q|VO)$/i.test(pin)) outputs.push(pin);
      if (ref && !knownRefs.has(ref)) {
        violations.push({
          id: `violation:${net.name}:${pin}`,
          type: 'UNKNOWN_REF',
          refs: [pin],
          detail: `${pin} absent du graphe`,
          severity: 'hard',
        });
      }
      if (!pinNets.has(pin)) pinNets.set(pin, []);
      pinNets.get(pin)!.push(net.name);
    }
    if (outputs.length > 1) {
      violations.push({
        id: `violation:${net.name}:outputs`,
        type: 'OUTPUT_OUTPUT',
        refs: outputs,
        detail: ` plusieurs sorties actives sur le même net : ${outputs.join(', ')}`,
        severity: 'hard',
      });
    }
  }
  for (const [pin, names] of pinNets) {
    if (names.length > 1) {
      violations.push({
        id: `violation:${pin}:multi-net`,
        type: 'PIN_MULTI_NET',
        refs: [pin],
        detail: `${pin} appartient à ${names.join(' + ')}`,
        severity: 'hard',
      });
    }
  }

  const erc = buildDrcErc(design.netlist, design.placement);
  return {
    violations,
    erc,
    status: violations.length > 0 ? 'violated' : NEEDS_REVIEW,
  };
}
