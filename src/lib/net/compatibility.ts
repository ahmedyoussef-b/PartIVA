// LOT 2 / E.3-f — Compatibilité électrique déterministe (aucun LLM).
// Tant que voltage_limits/current_limits sont absents (LOT 1,
// D-NET-PIN-DATA-ABSENT), le verdict est explicitement needs_review :
// aucune tension 3.3V/5V n'est inventée.

import { NEEDS_REVIEW, type ElectricalGraph, type GraphNet, type GraphPin } from './graph';

export type CompatibilityStatus = 'valid' | 'needs_review' | 'invalid';

export interface CompatibilityResult {
  status: CompatibilityStatus;
  reasons: string[];
  voltage: { min: number | null; max: number | null } | null;
  current: { min: number | null; max: number | null } | null;
  rules: string[];
}

export interface CompatibilityRow {
  reference: string;
  pin_number: string;
  net_name: string;
  status: CompatibilityStatus;
  reasons: string[];
}

const worst = (a: CompatibilityStatus, b: CompatibilityStatus): CompatibilityStatus => {
  if (a === 'invalid' || b === 'invalid') return 'invalid';
  if (a === 'needs_review' || b === 'needs_review') return 'needs_review';
  return 'valid';
};

/**
 * Tension par défaut déduite du type de net (source: net_type uniquement).
 * - ground -> 0V (convention physique).
 * - power/signal/autre -> null (pas d'invention 3.3V/5V sans valeur explicite).
 */
export function defaultNetVoltage(net: GraphNet): { min: number; max: number } | null {
  if (net.net_type === 'ground') return { min: 0, max: 0 };
  return null;
}

/** Vérifie une broche sur un net, à partir des seules données connues. */
export function checkElectricalCompatibility(
  pin: GraphPin,
  net: GraphNet,
  opts: { netVoltage?: { min: number; max: number } | null } = {},
): CompatibilityResult {
  const reasons: string[] = [];
  const rules: string[] = [];
  let status: CompatibilityStatus = 'valid';

  rules.push('niveau logique : la plage de la broche doit contenir la tension du net');
  const netVoltage = opts.netVoltage ?? defaultNetVoltage(net);
  if (pin.voltage_limits === null) {
    status = worst(status, NEEDS_REVIEW);
    reasons.push('tension absente (voltage_limits=null) — aucune valeur 3.3V/5V inventée (D-NET-PIN-DATA-ABSENT)');
  } else if (netVoltage) {
    const inside =
      (pin.voltage_limits.min === null || netVoltage.min >= pin.voltage_limits.min) &&
      (pin.voltage_limits.max === null || netVoltage.max <= pin.voltage_limits.max);
    if (!inside) {
      status = worst(status, 'invalid');
      reasons.push(`tension du net [${netVoltage.min}, ${netVoltage.max}] hors plage de la broche`);
    } else {
      reasons.push('tension du net dans la plage de la broche');
    }
  } else {
    status = worst(status, NEEDS_REVIEW);
    reasons.push('tension du net non déclarée — comparaison impossible');
  }

  rules.push('courant max : la broche doit supporter le courant du net');
  // Limite acceptée: on ne compare pas charge/capacité (non modélisée). Seule l'absence de limite => needs_review.
  if (pin.current_limits === null) {
    status = worst(status, NEEDS_REVIEW);
    reasons.push('courant absent (current_limits=null) — needs_review');
  }

  if (pin.electrical_type !== null && /open.?drain/i.test(pin.electrical_type)) {
    rules.push('open-drain : un pull-up est requis');
    status = worst(status, NEEDS_REVIEW);
    reasons.push('open-drain détecté — présence du pull-up non prouvée');
  }

  if (net.net_type === 'ground' && pin.electrical_type !== null && /power/i.test(pin.electrical_type)) {
    rules.push('une broche d’alimentation ne doit pas être reliée à la masse');
    status = worst(status, 'invalid');
    reasons.push('broche power reliée à un net ground');
  }

  return { status, reasons, voltage: pin.voltage_limits, current: pin.current_limits, rules };
}

/** Rapport de compatibilité pour les références demandées. */
export function buildCompatibilityReport(
  graph: ElectricalGraph,
  refs: string[],
  netVoltages: Record<string, { min: number; max: number }> = {},
): { rows: CompatibilityRow[]; status: CompatibilityStatus } {
  const rows: CompatibilityRow[] = [];
  for (const ref of refs) {
    const pins = graph.pins.filter((p) => p.component_id.endsWith(':' + ref));
    if (pins.length === 0) {
      rows.push({
        reference: ref,
        pin_number: '—',
        net_name: '—',
        status: NEEDS_REVIEW,
        reasons: ['composant absent du graphe — aucune broche à vérifier'],
      });
      continue;
    }
    for (const pin of pins) {
      const netNames = pin.functions ?? [];
      if (netNames.length === 0) {
        rows.push({
          reference: ref,
          pin_number: pin.pin_number,
          net_name: '—',
          status: NEEDS_REVIEW,
          reasons: ['broche non rattachée à un net'],
        });
        continue;
      }
      for (const netName of netNames) {
        const net = graph.nets.find((n) => n.net_name === netName);
        if (!net) continue;
        const result = checkElectricalCompatibility(pin, net, {
          netVoltage: netVoltages[netName] ?? defaultNetVoltage(net),
        });
        rows.push({
          reference: ref,
          pin_number: pin.pin_number,
          net_name: netName,
          status: result.status,
          reasons: result.reasons,
        });
      }
    }
  }
  return {
    rows,
    status: rows.some((r) => r.status === 'invalid')
      ? 'invalid'
      : rows.some((r) => r.status === NEEDS_REVIEW)
        ? NEEDS_REVIEW
        : 'valid',
  };
}
