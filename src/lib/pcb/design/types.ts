export type DesignVerdict = 'VERT' | 'ROUGE';

export interface DesignNetConnection {
  from: string; // componentRef.pin
  to: string;   // componentRef.pin
  net: string;
}

export interface DesignNetDef {
  name: string;
  pins: string[]; // e.g. ["U1.VCC", "C1.1"]
  type?: 'power' | 'ground' | 'signal' | 'clock' | 'analog' | 'other';
}

export interface DesignComponentPlacement {
  ref: string;
  name: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
  side: 'top' | 'bottom';
  note?: string;
}

export interface DesignRuleCheck {
  id: string;
  label: string;
  category: 'netlist' | 'placement' | 'drc_erc' | 'simulation' | 'sourcing' | 'general';
  status: 'pass' | 'fail' | 'warning' | 'todo';
  detail: string;
  source?: string;
}

export interface DesignSimulation {
  name: string;
  type: 'power' | 'signal' | 'thermal' | 'timing' | 'other';
  input: Record<string, unknown>;
  result: Record<string, unknown>;
  pass: boolean;
  note?: string;
}

export interface DesignSourceCitation {
  collection: 'rag_spec' | 'rag_cdc';
  title: string;
  source: string;
  score: number;
  excerpt: string;
}

export interface Design1 {
  id: string; // projectId
  projectId: string;
  projectName: string;
  version: 1;
  status: 'draft' | 'validated' | 'rejected';
  generatedAt: string;
  updatedAt: string;
  kicadPcbPath?: string;
  specSummary: {
    projectName: string;
    description: string;
    requirementCount: number;
    constraints: string[];
  };
  netlist: {
    components: Array<{ ref: string; name: string; value?: string; footprint?: string; role?: string }>;
    nets: DesignNetDef[];
    connections: DesignNetConnection[];
    notes: string[];
  };
  placement: {
    board: { widthMm: number; heightMm: number; layers: number; thicknessMm: number };
    components: DesignComponentPlacement[];
    rules: string[];
  };
  drcErc: {
    checks: DesignRuleCheck[];
    summary: { pass: number; fail: number; warning: number; todo: number };
  };
  simulations: DesignSimulation[];
  ragCitations: DesignSourceCitation[];
  validation?: {
    verdict: DesignVerdict;
    checkedAt: string;
    checklist: Array<{
      id: string;
      label: string;
      level: 'obligatoire' | 'contextuel' | 'optionnel';
      ok: boolean;
      detail: string;
    }>;
    blockers: string[];
  };
}
