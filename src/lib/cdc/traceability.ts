import { createHash } from 'node:crypto';

export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface TraceabilityEntry {
  specElement: string;
  cdc2Source: string | null;
  cdc1Source: string | null;
  chain: string[]; // e.g. ["CDC1","CDC2","SPEC1.input_voltage"]
  status: 'traced' | 'partial' | 'gap';
}

export interface TraceabilityMatrix {
  entries: TraceabilityEntry[];
  coverage: number; // 0..100 (% of SPEC1 elements traced to CDC2)
  gaps: string[];
  unknowns: string[];
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  source: string;
}

export interface TraceabilityInput {
  projectId?: string;
  cdc1Text?: string;
  cdc2Text?: string; // aka cdcText
  spec?: Array<{ key: string; value: string; category?: string; status?: string; source?: string | null }>;
  requirementsStructure?: any | null;
  semanticIr?: any | null;
  functionalIr?: any | null;
  feasibility?: any | null;
  parameters?: any | null;
  constraints?: any | null;
  verification?: any | null;
  repair?: any | null;
  compilation?: any | null;
  clarification?: any | null;
  ragHitsCount?: number;
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function hashInput(input: TraceabilityInput): string {
  const payload = JSON.stringify({
    projectId: input.projectId ?? null,
    cdc1: asString(input.cdc1Text),
    cdc2: asString(input.cdc2Text),
    specCount: Array.isArray(input.spec) ? input.spec.length : 0,
    ragHitsCount: input.ragHitsCount ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function findSource(text: string, key: string, value: string): string | null {
  const hay = text.toLowerCase();
  const keyTokens = key.toLowerCase().split(/[_\s-]+/).filter((t) => t.length >= 3);
  for (const t of keyTokens) {
    if (hay.includes(t)) return `token:${t}`;
  }
  const v = value.toLowerCase().trim();
  if (v && v.length <= 60 && hay.includes(v)) return `value:${value}`;
  // numeric anchor (avoid matching stray digits inside tokens like "CDC2")
  const num = v.match(/-?\d+(?:[.,]\d+)?/);
  if (num) {
    const n = num[0];
    const escaped = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (re.test(text)) return `number:${n}`;
  }
  return null;
}

export function buildTraceabilityMatrix(input: TraceabilityInput): TraceabilityMatrix {
  const spec = Array.isArray(input.spec) ? input.spec : [];
  const cdc1 = asString(input.cdc1Text);
  const cdc2 = asString(input.cdc2Text);
  const unknowns: string[] = [];
  const entries: TraceabilityEntry[] = [];
  const gaps: string[] = [];

  // Early return if CDC1/CDC2/SPEC1 vides
  if (!cdc1 || !cdc2 || spec.length === 0) {
    if (!cdc1) unknowns.push('CDC1 absent ou vide: traçabilité CDC2→CDC1 non évaluable.');
    if (!cdc2) unknowns.push('CDC2 absent ou vide: traçabilité SPEC1→CDC2 non évaluable.');
    if (spec.length === 0) unknowns.push('SPEC1 absent ou vide: traçabilité SPEC1→CDC2/CDC1 non évaluable.');
    // still emit placeholder entries for known empty spec? none
    return {
      entries,
      coverage: 0,
      gaps: spec.length === 0 ? ['SPEC1'] : [],
      unknowns,
      validation_status: 'incomplete',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      source: 'CDC1+CDC2+SPEC1+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+CompiledSpecification+ClarificationQuestions+RAG',
    };
  }

  let tracedCount = 0;
  for (const r of spec) {
    const key = asString(r.key) || '(clé vide)';
    const value = asString(r.value);
    const specElement = `SPEC1.${key}`;
    const cdc2Source = findSource(cdc2, key, value);
    const cdc1Source = findSource(cdc1, key, value);
    const chain = ['CDC1', 'CDC2', specElement];

    let status: TraceabilityEntry['status'] = 'gap';
    if (cdc2Source && cdc1Source) {
      status = 'traced';
      tracedCount++;
    } else if (cdc2Source || cdc1Source) {
      status = 'partial';
      // partial counts as not fully traced for coverage
    } else {
      status = 'gap';
      gaps.push(specElement);
    }

    if (!cdc2Source) unknowns.push(`Traçabilité manquante SPEC1→CDC2 pour ${specElement}.`);
    if (!cdc1Source) unknowns.push(`Traçabilité manquante CDC2/CDC1 pour ${specElement} (source CDC1 non trouvée).`);

    entries.push({ specElement, cdc2Source, cdc1Source, chain, status });
  }

  // Deduplicate unknowns but keep readable (limit)
  const uniqUnknowns = Array.from(new Set(unknowns));
  const coverage = spec.length > 0 ? Math.round((tracedCount / spec.length) * 100) : 0;

  return {
    entries,
    coverage,
    gaps,
    unknowns: uniqUnknowns,
    validation_status: gaps.length === 0 && uniqUnknowns.length === 0 ? 'valid' : 'needs_review',
    generatedAt: new Date().toISOString(),
    projectId: input.projectId,
    inputHash: hashInput(input),
    source: 'CDC1+CDC2+SPEC1+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+CompiledSpecification+ClarificationQuestions+RAG',
  };
}
