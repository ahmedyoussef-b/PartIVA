export type FabVerdict = 'VERT' | 'ROUGE';

export interface FabFile {
  name: string;
  kind: 'gerber' | 'drill' | 'bom' | 'cpl' | 'drc' | 'note';
  contentType: string;
  size: number;
}

export interface Gerber1 {
  id: string; // projectId
  projectId: string;
  projectName: string;
  version: 1;
  status: 'draft' | 'validated' | 'rejected';
  manufacturer: 'JLCPCB' | 'PCBWay' | 'Generic';
  generatedAt: string;
  updatedAt: string;
  sourceDesign: {
    projectId: string;
    generatedAt?: string;
    componentCount: number;
    netCount: number;
  };
  routing: {
    mode: 'external_freerouting' | 'internal_planned' | 'not_run';
    status: 'ok' | 'pending' | 'skipped' | 'error';
    detail: string;
  };
  drc: {
    profile: string;
    checks: Array<{ id: string; label: string; status: 'pass' | 'fail' | 'warning' | 'todo'; detail: string; source?: string }>;
    summary: { pass: number; fail: number; warning: number; todo: number };
  };
  bom: {
    items: Array<{ ref: string; name: string; value?: string; footprint?: string; quantity: number }>;
    csv: string;
  };
  cpl: {
    items: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number; side: 'top' | 'bottom' }>;
    csv: string;
  };
  files: FabFile[];
  ragCitations: Array<{ collection: 'rag_spec' | 'rag_cdc'; title: string; source: string; score: number; excerpt: string }>;
  validation?: {
    verdict: FabVerdict;
    checkedAt: string;
    checklist: Array<{ id: string; label: string; level: 'obligatoire' | 'contextuel' | 'optionnel'; ok: boolean; detail: string }>;
    blockers: string[];
  };
  artifact: {
    zipPath?: string;
    fileName?: string;
  };
}
