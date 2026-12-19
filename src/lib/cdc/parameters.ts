import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { searchRag } from '@/lib/rag/store';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';

export type ParameterCategory = 'electrical' | 'mechanical' | 'thermal' | 'timing' | 'environment' | 'interface' | 'other';
export type ParameterStatus = 'confirmed' | 'to_define' | 'needs_review';
export type ParameterValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface EngineeringParameter {
  id: string; // PARAM-001...
  name: string;
  category: ParameterCategory;
  value: string | number | null;
  unit: string | null;
  min: number | null;
  max: number | null;
  tolerance: string | null;
  appliesTo: string[];
  status: ParameterStatus;
  source: string;
  derivedFrom?: string;
  validation_status: ParameterValidationStatus;
}

export interface ParameterEngineering {
  parameters: EngineeringParameter[];
  unknowns: string[];
  source: string;
  validation_status: ParameterValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  ragHitsCount?: number;
}

export interface BuildParameterEngineeringOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  callLlm?: (prompt: string) => Promise<string>;
  searchRagFn?: typeof searchRag;
}

const EMPTY: Omit<ParameterEngineering, 'generatedAt'> = {
  parameters: [],
  unknowns: [],
  source: 'CDC1+SemanticIR+FunctionalIR+RequirementsStructure+Feasibility+RAG',
  validation_status: 'needs_review',
};

function asString(v: unknown): string { return typeof v === 'string' ? v.trim() : ''; }
function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v)).filter(Boolean);
}
function asNumberOrNull(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
function normCategory(v: unknown): ParameterCategory {
  const s = asString(v);
  const ok: ParameterCategory[] = ['electrical', 'mechanical', 'thermal', 'timing', 'environment', 'interface', 'other'];
  return (ok as string[]).includes(s) ? (s as ParameterCategory) : 'other';
}
function normStatus(v: unknown): ParameterStatus {
  return v === 'confirmed' || v === 'to_define' || v === 'needs_review' ? v : 'needs_review';
}
function normValidation(v: unknown): ParameterValidationStatus {
  return v === 'valid' || v === 'needs_review' || v === 'incomplete' ? v : 'needs_review';
}

function normalizeParameter(value: unknown, index: number): EngineeringParameter | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const name = asString(o.name);
  if (!name) return null;
  const valueField = typeof o.value === 'number' && Number.isFinite(o.value) ? o.value : (typeof o.value === 'string' && o.value.trim() ? o.value.trim() : null);
  const unit = asString(o.unit) || null;
  const min = asNumberOrNull(o.min);
  const max = asNumberOrNull(o.max);
  const tolerance = asString(o.tolerance) || null;
  const status = normStatus(o.status);
  const hasEvidence = valueField !== null || min !== null || max !== null || tolerance !== null;
  // No invention: if no evidenced value, cannot be confirmed.
  const safeStatus: ParameterStatus = (!hasEvidence && status === 'confirmed') ? 'to_define' : status;
  const validation_status = normValidation(o.validation_status ?? (safeStatus === 'confirmed' ? 'needs_review' : 'needs_review'));
  return {
    id: asString(o.id) || `PARAM-${String(index + 1).padStart(3, '0')}`,
    name,
    category: normCategory(o.category),
    value: valueField,
    unit,
    min,
    max,
    tolerance,
    appliesTo: asStringArray(o.appliesTo),
    status: safeStatus,
    source: asString(o.source) || 'CDC1',
    derivedFrom: asString(o.derivedFrom) || undefined,
    validation_status,
  };
}

export function buildParameterEngineeringPrompt(
  requirementsStructure: RequirementsStructure,
  feasibility: FeasibilityAnalysis,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  ragContext: string,
): string {
  return [
    'Tu produis une structuration des paramètres d\'ingénierie (Parameter Engineering) à partir des IR CDC.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"parameters":[{"id":"PARAM-001","name":"","category":"electrical|mechanical|thermal|timing|environment|interface|other","value":null,"unit":null,"min":null,"max":null,"tolerance":null,"appliesTo":["FR-001"],"status":"confirmed|to_define|needs_review","source":"CDC1|SemanticIR|FunctionalIR|RequirementsStructure|Feasibility|RAG","derivedFrom":"FR-001","validation_status":"needs_review|valid|incomplete"}],"unknowns":[]}',
    'Règles:',
    '- N\'invente AUCUNE valeur, unité, min/max, tolérance.',
    '- Si une valeur n\'est pas explicitement prouvée par une entrée source, mettre value/unit/min/max/tolerance à null et status="to_define" ou "needs_review".',
    '- status="confirmed" seulement si la valeur est explicitement présente dans une entrée traçable.',
    '- Extraire les paramètres pertinents (tension, courant, puissance, fréquence, température, dimensions, tolérance, interface/protocole, environnement) quand justifiés.',
    '- Ajouter une entrée explicite dans unknowns pour chaque paramètre critique manquant.',
    '- Utilise le contexte RAG comme référence seulement, sans inventer.',
    '',
    'RequirementsStructure:',
    JSON.stringify(requirementsStructure),
    '',
    'Feasibility:',
    JSON.stringify(feasibility),
    '',
    'SemanticIR:',
    JSON.stringify(semanticIR),
    '',
    'FunctionalIR:',
    JSON.stringify(functionalIR),
    '',
    'Contexte RAG (rag_spec):',
    ragContext || '(aucun hit)',
  ].join('\n');
}

export function parseParameterEngineering(
  raw: string,
  meta?: { projectId?: string; inputHash?: string; ragHitsCount?: number },
): ParameterEngineering {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }

  const params = Array.isArray(parsed.parameters)
    ? (parsed.parameters as unknown[]).map(normalizeParameter).filter((v): v is EngineeringParameter => v !== null)
    : [];
  // renumber
  const parameters = params.map((p, i) => ({ ...p, id: `PARAM-${String(i + 1).padStart(3, '0')}` }));
  const unknowns = asStringArray(parsed.unknowns);

  if (parameters.length === 0 && unknowns.length === 0) {
    unknowns.push('Aucun paramètre d\'ingénierie extractible (entrées vides/non exploitables) - needs_review');
  }
  for (const p of parameters) {
    const hasEvidence = p.value !== null || p.min !== null || p.max !== null || p.tolerance !== null;
    if (!hasEvidence) {
      unknowns.push(`Paramètre ${p.id} (${p.name}) sans valeur prouvée - ${p.status}`);
      if (p.status === 'confirmed') p.status = 'to_define';
      p.validation_status = 'needs_review';
    } else if (p.status === 'confirmed') {
      // still needs review unless externally verified; keep conservative
      p.validation_status = 'needs_review';
    }
  }

  const uniqUnknowns = Array.from(new Set(unknowns));
  const validation_status: ParameterValidationStatus =
    parameters.length === 0 ? 'incomplete' : (uniqUnknowns.length > 0 ? 'needs_review' : 'valid');

  return {
    ...EMPTY,
    parameters,
    unknowns: uniqUnknowns,
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    inputHash: meta?.inputHash,
    ragHitsCount: meta?.ragHitsCount ?? 0,
  };
}

export async function buildParameterEngineering(
  requirementsStructure: RequirementsStructure,
  feasibility: FeasibilityAnalysis,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  options: BuildParameterEngineeringOptions = {},
): Promise<ParameterEngineering> {
  const metaBase = { projectId: options.projectId, inputHash: hashKey(JSON.stringify({ requirementsStructure, feasibility, semanticIR, functionalIR })) };
  const hasSignal =
    (requirementsStructure?.requirements?.length ?? 0) > 0 ||
    (feasibility?.assessments?.length ?? 0) > 0 ||
    (semanticIR?.needs?.length ?? 0) > 0 || (semanticIR?.functions?.length ?? 0) > 0 || (functionalIR?.functions?.length ?? 0) > 0;

  if (!hasSignal) {
    return parseParameterEngineering('{"unknowns":["CDC1/IR vides - extraction paramètres impossible (needs_review)"]}', { ...metaBase, ragHitsCount: 0 });
  }

  let ragContext = '';
  let ragHitsCount = 0;
  try {
    const ragQuery = [
      ...requirementsStructure.requirements.slice(0, 8).map((r) => r.text),
      ...semanticIR.needs.slice(0, 5),
      'tension courant puissance fréquence température dimension tolérance interface PCB',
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

  const guard = acquireLlmGuard(`cdc:parameters:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseParameterEngineering('{"unknowns":["Extraction LLM Parameter Engineering non exécutée (guard lock actif) - needs_review"]}', { ...metaBase, ragHitsCount }),
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildParameterEngineeringPrompt(requirementsStructure, feasibility, semanticIR, functionalIR, ragContext);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1600,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseParameterEngineering(raw, { ...metaBase, ragHitsCount });
  } finally {
    guard.release();
  }
}
