import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { searchRag } from '@/lib/rag/store';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';
import type { ParameterEngineering } from '@/lib/cdc/parameters';

export type ConstraintSeverity = 'hard' | 'soft' | 'unknown';
export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface EngineeringConstraint {
  id: string; // CON-001
  type: string; // electrical/thermal/mechanical/timing/interface/regulatory/other
  description: string;
  appliesTo: string[];
  severity: ConstraintSeverity;
  source: string;
  derivedFrom?: string;
  validation_status: ValidationStatus;
}

export interface EngineeringDependency {
  id: string; // DEP-001
  from: string;
  to: string;
  type: 'requires' | 'impacts' | 'conflicts' | 'derives_from' | 'other';
  description: string;
  source: string;
  validation_status: ValidationStatus;
}

export interface ConstraintDependency {
  constraints: EngineeringConstraint[];
  dependencies: EngineeringDependency[];
  unknowns: string[];
  source: string;
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  ragHitsCount?: number;
}

export interface BuildConstraintDependencyOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  callLlm?: (prompt: string) => Promise<string>;
  searchRagFn?: typeof searchRag;
}

const EMPTY: Omit<ConstraintDependency, 'generatedAt'> = {
  constraints: [],
  dependencies: [],
  unknowns: [],
  source: 'CDC1+SemanticIR+FunctionalIR+RequirementsStructure+Feasibility+ParameterEngineering+RAG',
  validation_status: 'needs_review',
};

function asString(v: unknown): string { return typeof v === 'string' ? v.trim() : ''; }
function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v)).filter(Boolean);
}
function normSeverity(v: unknown): ConstraintSeverity {
  return v === 'hard' || v === 'soft' || v === 'unknown' ? v : 'unknown';
}
function normDepType(v: unknown): EngineeringDependency['type'] {
  return v === 'requires' || v === 'impacts' || v === 'conflicts' || v === 'derives_from' || v === 'other' ? v : 'other';
}
function normValidation(v: unknown): ValidationStatus {
  return v === 'valid' || v === 'needs_review' || v === 'incomplete' ? v : 'needs_review';
}

function normalizeConstraint(value: unknown, index: number): EngineeringConstraint | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const description = asString(o.description);
  if (!description) return null;
  return {
    id: asString(o.id) || `CON-${String(index + 1).padStart(3, '0')}`,
    type: asString(o.type) || 'other',
    description,
    appliesTo: asStringArray(o.appliesTo),
    severity: normSeverity(o.severity),
    source: asString(o.source) || 'CDC1',
    derivedFrom: asString(o.derivedFrom) || undefined,
    validation_status: normValidation(o.validation_status),
  };
}

function normalizeDependency(value: unknown, index: number): EngineeringDependency | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const from = asString(o.from);
  const to = asString(o.to);
  if (!from || !to) return null;
  return {
    id: asString(o.id) || `DEP-${String(index + 1).padStart(3, '0')}`,
    from,
    to,
    type: normDepType(o.type),
    description: asString(o.description),
    source: asString(o.source) || 'CDC1',
    validation_status: normValidation(o.validation_status),
  };
}

export function buildConstraintDependencyPrompt(
  requirementsStructure: RequirementsStructure,
  parameterEngineering: ParameterEngineering,
  feasibility: FeasibilityAnalysis,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  ragContext: string,
): string {
  return [
    'Tu produis une analyse de contraintes et dépendances (Constraint & Dependency) pour un CDC électronique.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"constraints":[{"id":"CON-001","type":"electrical|thermal|mechanical|timing|interface|regulatory|other","description":"","appliesTo":["FR-001","PARAM-001"],"severity":"hard|soft|unknown","source":"CDC1|SemanticIR|FunctionalIR|RequirementsStructure|Feasibility|ParameterEngineering|RAG","derivedFrom":"FR-001","validation_status":"needs_review|valid|incomplete"}],"dependencies":[{"id":"DEP-001","from":"PARAM-001","to":"FR-001","type":"requires|impacts|conflicts|derives_from|other","description":"","source":"CDC1|RAG","validation_status":"needs_review|valid|incomplete"}],"unknowns":[]}',
    'Règles:',
    '- N\'invente AUCUNE contrainte ni valeur numérique non prouvée.',
    '- Si une dépendance/contrainte est plausible mais non prouvée, mets severity="unknown" ou validation_status="needs_review" et ajoute unknown explicite.',
    '- Relie les contraintes/dépendances aux IDs existants (FR/PR/NFR, PARAM, fn) quand possible.',
    '- Si information insuffisante, unknown explicite plutôt qu\'invention.',
    '- Utilise le contexte RAG comme référence seulement.',
    '',
    'RequirementsStructure:', JSON.stringify(requirementsStructure),
    'ParameterEngineering:', JSON.stringify(parameterEngineering),
    'Feasibility:', JSON.stringify(feasibility),
    'SemanticIR:', JSON.stringify(semanticIR),
    'FunctionalIR:', JSON.stringify(functionalIR),
    'Contexte RAG (rag_spec):', ragContext || '(aucun hit)',
  ].join('\n');
}

export function parseConstraintDependency(
  raw: string,
  meta?: { projectId?: string; inputHash?: string; ragHitsCount?: number },
): ConstraintDependency {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }

  const constraints = Array.isArray(parsed.constraints)
    ? (parsed.constraints as unknown[]).map(normalizeConstraint).filter((v): v is EngineeringConstraint => v !== null)
      .map((c, i) => ({ ...c, id: `CON-${String(i + 1).padStart(3, '0')}` }))
    : [];
  const dependencies = Array.isArray(parsed.dependencies)
    ? (parsed.dependencies as unknown[]).map(normalizeDependency).filter((v): v is EngineeringDependency => v !== null)
      .map((d, i) => ({ ...d, id: `DEP-${String(i + 1).padStart(3, '0')}` }))
    : [];
  const unknowns = asStringArray(parsed.unknowns);

  if (constraints.length === 0 && dependencies.length === 0 && unknowns.length === 0) {
    unknowns.push('Aucune contrainte/dépendance extractible (entrées vides/non exploitables) - needs_review');
  }
  for (const c of constraints) {
    if (c.severity === 'unknown' || c.appliesTo.length === 0) {
      unknowns.push(`Contrainte ${c.id} incomplète/non prouvée - needs_review`);
      c.validation_status = 'needs_review';
    }
  }
  for (const d of dependencies) {
    if (!d.description) {
      unknowns.push(`Dépendance ${d.id} sans description prouvée - needs_review`);
      d.validation_status = 'needs_review';
    }
  }

  const uniqUnknowns = Array.from(new Set(unknowns));
  const validation_status: ValidationStatus =
    (constraints.length === 0 && dependencies.length === 0) ? 'incomplete' : (uniqUnknowns.length > 0 ? 'needs_review' : 'valid');

  return {
    ...EMPTY,
    constraints,
    dependencies,
    unknowns: uniqUnknowns,
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    inputHash: meta?.inputHash,
    ragHitsCount: meta?.ragHitsCount ?? 0,
  };
}

export async function buildConstraintDependency(
  requirementsStructure: RequirementsStructure,
  parameterEngineering: ParameterEngineering,
  feasibility: FeasibilityAnalysis,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  options: BuildConstraintDependencyOptions = {},
): Promise<ConstraintDependency> {
  const metaBase = { projectId: options.projectId, inputHash: hashKey(JSON.stringify({ requirementsStructure, parameterEngineering, feasibility, semanticIR, functionalIR })) };
  const hasSignal =
    (requirementsStructure?.requirements?.length ?? 0) > 0 ||
    (parameterEngineering?.parameters?.length ?? 0) > 0 ||
    (feasibility?.assessments?.length ?? 0) > 0 ||
    (semanticIR?.functions?.length ?? 0) > 0 || (functionalIR?.functions?.length ?? 0) > 0;

  if (!hasSignal) {
    return parseConstraintDependency('{"unknowns":["CDC1/IR vides - extraction contraintes/dépendances impossible (needs_review)"]}', { ...metaBase, ragHitsCount: 0 });
  }

  let ragContext = '';
  let ragHitsCount = 0;
  try {
    const ragQuery = [
      ...requirementsStructure.requirements.slice(0, 6).map((r) => r.text),
      ...parameterEngineering.parameters.slice(0, 6).map((p) => `${p.name} ${p.unit ?? ''}`),
      'contraintes dépendances PCB alimentation découplage EMI thermique impédance',
    ].join(' ').slice(0, 1200);
    const hits = await (options.searchRagFn ?? searchRag)('rag_spec', ragQuery, 5);
    ragHitsCount = hits.length;
    if (hits.length > 0) {
      ragContext = hits.map((h: unknown, i: number) => {
        const rec = h as Record<string, unknown>;
        const chunk = rec.chunk as Record<string, unknown> | undefined;
        const content = (chunk?.content ?? rec.content ?? '') as string;
        return `- [RAG${i + 1}] ${String(content).slice(0, 300)}`;
      }).join('\n');
    }
  } catch {
    // non bloquant
  }

  const guard = acquireLlmGuard(`cdc:constraints:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseConstraintDependency('{"unknowns":["Extraction LLM contraintes/dépendances non exécutée (guard lock actif) - needs_review"]}', { ...metaBase, ragHitsCount }),
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildConstraintDependencyPrompt(requirementsStructure, parameterEngineering, feasibility, semanticIR, functionalIR, ragContext);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1600,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseConstraintDependency(raw, { ...metaBase, ragHitsCount });
  } finally {
    guard.release();
  }
}
