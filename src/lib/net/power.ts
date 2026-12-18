// LOT 3 / E.3-l — Power & Ground Engine (module dédié, réutilise ensurePowerNets).
// Aucune tension inventée : needs_review quand voltage_limits est absent.

import type { Design1 } from '@/lib/pcb/design/types';
import { ensurePowerNets } from '@/lib/pcb/netlist-guidance';
import { NEEDS_REVIEW, type ElectricalGraph } from './graph';

export interface PowerGroundResult {
  vcc: string[];
  gnd: string[];
  fixedRefs: string[];
  warnings: string[];
  needsReview: string[];
  decouplingDistanceMm: number | null;
  status: 'valid' | typeof NEEDS_REVIEW;
}

export function checkPowerGround(
  graph: ElectricalGraph,
  design: Design1,
): PowerGroundResult {
  const padsByRef = new Map<string, string[]>();
  for (const pin of graph.pins) {
    const ref = pin.component_id.split(':').pop() ?? '';
    if (!padsByRef.has(ref)) padsByRef.set(ref, []);
    padsByRef.get(ref)!.push(pin.pin_number);
  }
  const nets = graph.nets.map((n) => ({
    name: n.net_name,
    pins: n.member_pin_ids.map((id) => id.split(':').slice(2).join('.')),
  }));
  const fix = ensurePowerNets(
    graph.components.map((c) => ({ reference: c.reference })),
    nets,
    padsByRef,
  );

  const vcc = fix.nets.filter((n) => /vcc|vdd|5v|3v3/i.test(n.name)).map((n) => n.name);
  const gnd = fix.nets.filter((n) => /gnd|ground|vss/i.test(n.name)).map((n) => n.name);
  const needsReview: string[] = [];
  if (graph.pins.every((p) => p.voltage_limits === null)) {
    needsReview.push('plages de tension absentes (D-NET-PIN-DATA-ABSENT) — cohérence alim non vérifiable');
  }
  if (vcc.length === 0) needsReview.push('aucun net VCC identifié');
  if (gnd.length === 0) needsReview.push('aucun net GND identifié');

  const u1 = design.placement.components.find((c) => c.ref === 'U1');
  const c2 = design.placement.components.find((c) => c.ref === 'C2');
  const decouplingDistanceMm =
    u1 && c2 ? Math.round(Math.hypot(c2.xMm - u1.xMm, c2.yMm - u1.yMm) * 100) / 100 : null;
  if (decouplingDistanceMm !== null && decouplingDistanceMm > 5) {
    needsReview.push(`C2 à ${decouplingDistanceMm} mm de U1 (> 5 mm, règle DESIGN1)`);
  }

  return {
    vcc,
    gnd,
    fixedRefs: [...fix.fixedRefs],
    warnings: [...fix.warnings],
    needsReview,
    decouplingDistanceMm,
    status: needsReview.length > 0 ? NEEDS_REVIEW : 'valid',
  };
}
