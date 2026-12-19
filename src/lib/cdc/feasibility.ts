import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { searchRag } from '@/lib/rag/store';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';

export type FeasibleValue = 'yes' | 'no' | 'uncertain';
export type FeasibilityStatus = 'needs_review' | 'valid' | 'incomplete';

export interface FeasibilityAssessment {
  requirementId: string;
  feasible: FeasibleValue;
  constraints: string[];
  limitations: string[];
  recommendations: string[];
  source: string;
  validation_status: FeasibilityStatus;
}

export interface FeasibilityAnalysis {
  assessments: FeasibilityAssessment[];
  globalFeasibility: 'feasible' | 'infeasible' | 'uncertain' | 'unknown';
  unknowns: string[];
  source: string;
  validation_status: FeasibilityStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  ragHitsCount?: number;
}

export interface BuildFeasibilityOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  callLlm?: (prompt: string) => Promise<string>;
  /** For tests: inject rag hits. */
  searchRagFn?: typeof searchRag;
}

const EMPTY: Omit<FeasibilityAnalysis, 'generatedAt'> = {
  assessments: [],
  globalFeasibility: 'unknown',
  unknowns: [],
  source: 'CDC1+SemanticIR+FunctionalIR+RequirementsStructure+RAG',
  validation_status: 'needs_review',
};

function asString(v: unknown): string { return typeof v === 'string' ? v.trim() : ''; }
function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v)).filter(Boolean);
}
function normFeasible(v: unknown): FeasibleValue {
  return v === 'yes' || v === 'no' || v === 'uncertain' ? v : 'uncertain';
}
function normStatus(v: unknown): FeasibilityStatus {
  return v === 'valid' || v === 'needs_review' || v === 'incomplete' ? v : 'needs_review';
}

function normalizeAssessment(value: unknown): FeasibilityAssessment | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const requirementId = asString(o.requirementId);
  if (!requirementId) return null;
  const feasible = normFeasible(o.feasible);
  const constraints = asStringArray(o.constraints);
  const limitations = asStringArray(o.limitations);
  const recommendations = asStringArray(o.recommendations);
  const unknownsForItem = feasible === 'uncertain' || (constraints.length === 0 && limitations.length === 0 && recommendations.length === 0);
  return {
    requirementId,
    feasible,
    constraints,
    limitations,
    recommendations,
    source: asString(o.source) || 'RequirementsStructure',
    validation_status: normStatus(o.validation_status ?? (unknownsForItem ? 'needs_review' : 'needs_review')),
  };
}

export function buildFeasibilityPrompt(
  requirementsStructure: RequirementsStructure,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  ragContext: string,
): string {
  return [
    'Tu produis une analyse de faisabilité technique (Engineering Feasibility) à partir des exigences structurées.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"assessments":[{"requirementId":"FR-001","feasible":"yes|no|uncertain","constraints":[],"limitations":[],"recommendations":[],"source":"RequirementsStructure|RAG|CDC1","validation_status":"needs_review|valid|incomplete"}],"globalFeasibility":"feasible|infeasible|uncertain|unknown","unknowns":[]}',
    'Règles:',
    '- N\'invente aucune valeur numérique ni contrainte non justifiée.',
    '- Si information insuffisante (tension/courant/composant/limite inconnue), feasible="uncertain" et ajoute unknown explicite.',
    '- "no" uniquement si contradiction/contrainte dure explicite.',
    '- Recommandations = actions de vérification/clarification, sans inventer de specs.',
    '- Utilise le contexte RAG comme référence seulement.',
    '',
    'RequirementsStructure:',
    JSON.stringify(requirementsStructure),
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

export function parseFeasibilityAnalysis(
  raw: string,
  meta?: { projectId?: string; inputHash?: string; ragHitsCount?: number },
): FeasibilityAnalysis {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }

  const assessments = Array.isArray(parsed.assessments)
    ? (parsed.assessments as unknown[]).map(normalizeAssessment).filter((v): v is FeasibilityAssessment => v !== null)
    : [];
  const unknowns = asStringArray(parsed.unknowns);

  if (assessments.length === 0 && unknowns.length === 0) {
    unknowns.push('Aucune évaluation de faisabilité produite (entrées vides/non exploitables) - needs_review');
  }
  for (const a of assessments) {
    if (a.feasible === 'uncertain') unknowns.push(`Faisabilité incertaine pour ${a.requirementId} - needs_review`);
    if (a.feasible === 'no') a.validation_status = 'needs_review';
  }

  const uniqUnknowns = Array.from(new Set(unknowns));
  let globalFeasibility: FeasibilityAnalysis['globalFeasibility'] = 'unknown';
  if (assessments.length > 0) {
    if (assessments.some((a) => a.feasible === 'no')) globalFeasibility = 'infeasible';
    else if (assessments.some((a) => a.feasible === 'uncertain')) globalFeasibility = 'uncertain';
    else globalFeasibility = 'feasible';
  }

  const validation_status: FeasibilityStatus =
    assessments.length === 0 ? 'incomplete' : (globalFeasibility === 'feasible' && uniqUnknowns.length === 0 ? 'valid' : 'needs_review');

  return {
    ...EMPTY,
    assessments,
    globalFeasibility,
    unknowns: uniqUnknowns,
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    inputHash: meta?.inputHash,
    ragHitsCount: meta?.ragHitsCount ?? 0,
  };
}

export async function buildFeasibilityAnalysis(
  requirementsStructure: RequirementsStructure,
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  options: BuildFeasibilityOptions = {},
): Promise<FeasibilityAnalysis> {
  const metaBase = { projectId: options.projectId, inputHash: hashKey(JSON.stringify({ requirementsStructure, semanticIR, functionalIR })) };
  const hasSignal = (requirementsStructure?.requirements?.length ?? 0) > 0;
  if (!hasSignal) {
    return parseFeasibilityAnalysis('{"unknowns":["Requirements Structure vide - faisabilité impossible (needs_review)"]}', { ...metaBase, ragHitsCount: 0 });
  }

  // RAG (additif) : consultation rag_spec pour contraintes/standards. Non bloquant.
  let ragContext = '';
  let ragHitsCount = 0;
  try {
    const ragQuery = requirementsStructure.requirements.map((r) => r.text).join(' ').slice(0, 1200) || 'PCB feasibility constraints standards';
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

  const guard = acquireLlmGuard(`cdc:feasibility:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseFeasibilityAnalysis('{"unknowns":["Extraction LLM Feasibility non exécutée (guard lock actif) - needs_review"]}', { ...metaBase, ragHitsCount }),
      globalFeasibility: 'unknown',
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildFeasibilityPrompt(requirementsStructure, semanticIR, functionalIR, ragContext);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1600,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseFeasibilityAnalysis(raw, { ...metaBase, ragHitsCount });
  } finally {
    guard.release();
  }
}
