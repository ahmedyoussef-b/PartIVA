export type DesignVerdict = 'VERT' | 'ROUGE';

export interface DesignNetConnection {
  from: string; // componentRef.pin
  to: string;   // componentRef.pin
  net: string;
}

export interface DesignPinElectrical {
  pin: string;
  componentRef: string;
  pinKey: string;
  electrical: {
    pin_name: string;
    electrical_type: string;
    voltage_limits: { min_v: number | null; max_v: number | null; nominal_v: number | null };
    current_limits: { min_a: number | null; max_a: number | null; nominal_a: number | null };
    source_references: Array<{ source: string; ref: string; locator: string; confidence: string }>;
    verification_status: string;
    validation_status: 'validated' | 'needs_review' | 'unknown' | 'fixture';
    validation_notes: string[];
  } | null;
  unknown: string | null;
}

export interface DesignNetDef {
  name: string;
  pins: string[]; // e.g. ["U1.VCC", "C1.1"]
  type?: 'power' | 'ground' | 'signal' | 'clock' | 'analog' | 'other';
  pinDetails?: DesignPinElectrical[]; // RAG-ELK-LOT4 (additif, optionnel)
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
