export interface RepairNetInput {
  name: string;
  pins: string[];
}

export interface RepairComponentInput {
  reference: string;
  footprint?: string | null;
}

export interface RepairContext {
  padsByRef: Map<string, string[]>;
  footprintsByRef: Map<string, string>;
  mode?: string;
}

export interface NetlistRepairResult {
  nets: RepairNetInput[];
  actions: string[];
  unresolved: string[];
}

/**
 * Minimal netlist repair (safe no-op baseline).
 * Keeps nets unchanged; reports no automatic actions.
 */
export function repairNetlist(
  _components: RepairComponentInput[],
  nets: RepairNetInput[],
  _ctx: RepairContext,
): NetlistRepairResult {
  void _ctx;
  return {
    nets: nets.map((n) => ({ name: n.name, pins: [...(n.pins || [])] })),
    actions: [],
    unresolved: [],
  };
}

export function summarizeRepair(result: NetlistRepairResult): string {
  return `actions=${result.actions.length} unresolved=${result.unresolved.length} nets=${result.nets.length}`;
}
