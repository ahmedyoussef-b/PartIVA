// LOT 5 / E.3-s — Net Optimization (heuristique locale, déterministe).
// Ne duplique pas kct/pyplacer : aucun appel externe ici. kct/pyplacer non invoqués
// dans ce lot (non prouvés disponibles dans l'environnement de test) ; optimisation
// limitée à une normalisation sûre sans violer les contraintes dures.

import type { NetlistNet } from '@/lib/pcb/netlist-validation';

export interface OptimizationReport {
  before: { netCount: number; pinCount: number; duplicatePins: number; emptyNets: number };
  after: { netCount: number; pinCount: number; duplicatePins: number; emptyNets: number };
  changed: boolean;
  actions: string[];
  method: 'heuristic-local';
  notes: string[];
}

function countDuplicatePins(nets: NetlistNet[]): number {
  const seen = new Set<string>();
  let dup = 0;
  for (const net of nets) for (const pin of net.pins) {
    const key = pin.toUpperCase();
    if (seen.has(key)) dup++;
    else seen.add(key);
  }
  return dup;
}

function pinCount(nets: NetlistNet[]): number {
  return nets.reduce((n, net) => n + net.pins.length, 0);
}

function normalizePin(pin: string): string {
  return pin.trim().toUpperCase().replace(/\s+/g, '');
}

/**
 * Optimise sans violer les contraintes dures :
 * - supprime nets vides / noms vides
 * - déduplique pins à l'intérieur d'un net
 * - fusionne uniquement des nets de même nom (normalisé) sans créer de conflit
 * - tri déterministe
 */
export function optimizeNetlist(input: NetlistNet[]): { nets: NetlistNet[]; report: OptimizationReport } {
  const before = {
    netCount: input.length,
    pinCount: pinCount(input),
    duplicatePins: countDuplicatePins(input),
    emptyNets: input.filter((n) => !n.name.trim() || n.pins.length === 0).length,
  };
  const actions: string[] = [];

  const byName = new Map<string, NetlistNet>();
  for (const raw of input) {
    const name = raw.name.trim();
    if (!name) { actions.push('drop:net-sans-nom'); continue; }
    const pins = [...new Set(raw.pins.map(normalizePin).filter(Boolean))];
    if (pins.length === 0) { actions.push(`drop:${name}:sans-pins`); continue; }
    const key = name.toUpperCase();
    const existing = byName.get(key);
    if (!existing) {
      byName.set(key, { name, pins });
    } else {
      // Fusion même nom: union de pins (pas de conflit inter-nets, même net logique).
      const merged = [...new Set([...existing.pins, ...pins])];
      if (merged.length !== existing.pins.length || name !== existing.name) actions.push(`merge:${existing.name}`);
      byName.set(key, { name: existing.name, pins: merged });
    }
  }

  const nets = [...byName.values()]
    .map((n) => ({ name: n.name, pins: [...n.pins].sort() }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const after = {
    netCount: nets.length,
    pinCount: pinCount(nets),
    duplicatePins: countDuplicatePins(nets),
    emptyNets: nets.filter((n) => !n.name.trim() || n.pins.length === 0).length,
  };

  return {
    nets,
    report: {
      before,
      after,
      changed: JSON.stringify(before) !== JSON.stringify(after) || actions.length > 0,
      actions,
      method: 'heuristic-local',
      notes: [
        'Aucun appel kct/pyplacer (non prouvé disponible dans ce run) — heuristique locale uniquement.',
        'Aucune fusion inter-nets de noms différents (contrainte dure: pas de conflit inventé).',
      ],
    },
  };
}
