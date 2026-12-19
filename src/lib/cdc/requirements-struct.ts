import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';

export type RequirementType = 'functional' | 'performance' | 'non_functional';
export type RequirementStatus = 'confirmed' | 'to_define' | 'needs_review';
export type RequirementsStructureStatus = 'needs_review' | 'valid' | 'incomplete';

export interface StructuredRequirement {
  id: string; // FR-001, PR-001, NFR-001
  type: RequirementType;
  text: string;
  status: RequirementStatus;
  source: string; // CDC1 / SemanticIR / FunctionalIR
  derivedFrom?: string;
}

export interface RequirementsStructure {
  requirements: StructuredRequirement[];
  counts: { functional: number; performance: number; nonFunctional: number };
  unknowns: string[];
  source: string;
  validation_status: RequirementsStructureStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
}

export interface BuildRequirementsStructureOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  callLlm?: (prompt: string) => Promise<string>;
}

const EMPTY: Omit<RequirementsStructure, 'generatedAt'> = {
  requirements: [],
  counts: { functional: 0, performance: 0, nonFunctional: 0 },
  unknowns: [],
  source: 'CDC1+SemanticIR+FunctionalIR',
  validation_status: 'needs_review',
};

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}
function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v)).filter(Boolean);
}
function normalizeType(v: unknown): RequirementType | null {
  return v === 'functional' || v === 'performance' || v === 'non_functional' ? v : null;
}
function normalizeStatus(v: unknown): RequirementStatus {
  return v === 'confirmed' || v === 'to_define' || v === 'needs_review' ? v : 'needs_review';
}
function prefixForType(t: RequirementType): string {
  if (t === 'functional') return 'FR';
  if (t === 'performance') return 'PR';
  return 'NFR';
}

function normalizeRequirement(value: unknown): StructuredRequirement | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const type = normalizeType(o.type);
  const text = asString(o.text);
  if (!type || !text) return null;
  const status = normalizeStatus(o.status);
  const source = asString(o.source) || 'CDC1';
  const derivedFrom = asString(o.derivedFrom) || undefined;
  const id = asString(o.id);
  return { id, type, text, status, source, derivedFrom };
}

function renumber(reqs: StructuredRequirement[]): StructuredRequirement[] {
  const counters: Record<RequirementType, number> = { functional: 0, performance: 0, non_functional: 0 };
  return reqs.map((r) => {
    counters[r.type] += 1;
    const id = `${prefixForType(r.type)}-${String(counters[r.type]).padStart(3, '0')}`;
    return { ...r, id };
  });
}

export function buildRequirementsStructurePrompt(semanticIR: SemanticIR, functionalIR: FunctionalIR, cdc1Text: string): string {
  return [
    'Tu produis une structure d\'exigences atomiques (Requirements Structuring) à partir de CDC1 + Semantic IR + Functional IR.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"requirements":[{"id":"FR-001","type":"functional|performance|non_functional","text":"","status":"confirmed|to_define|needs_review","source":"CDC1|SemanticIR|FunctionalIR","derivedFrom":"fn-1|obj-1|unknown"}],"unknowns":[]}',
    'Règles:',
    '- N\'invente aucune exigence absente des entrées.',
    '- Génère FR (functional) depuis les fonctions, PR (performance) depuis needs/objectives, NFR (non_functional) depuis environment/actors/contraintes.',
    '- status="confirmed" seulement si dérivé d\'un champ explicite; "to_define" si dérivé d\'un unknown/manque; "needs_review" si ambigu.',
    '- Chaque exigence doit être atomique, testable dans sa formulation, et traçable (source + derivedFrom).',
    '- Si une information manque, ajoute une entrée explicite dans unknowns et/ou une exigence to_define.',
    '',
    'SemanticIR:',
    JSON.stringify(semanticIR),
    '',
    'FunctionalIR:',
    JSON.stringify(functionalIR),
    '',
    'CDC1:',
    (cdc1Text || '').trim(),
  ].join('\n');
}

export function parseRequirementsStructure(
  raw: string,
  meta?: { projectId?: string; inputHash?: string },
): RequirementsStructure {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }

  const reqs = Array.isArray(parsed.requirements)
    ? (parsed.requirements as unknown[]).map(normalizeRequirement).filter((v): v is StructuredRequirement => v !== null)
    : [];
  const requirements = renumber(reqs);
  const unknowns = asStringArray(parsed.unknowns);

  if (requirements.length === 0 && unknowns.length === 0) {
    unknowns.push('Aucune exigence extractible (CDC1/Semantic IR/Functional IR vide ou non exploitable) - needs_review');
  }

  const counts = {
    functional: requirements.filter((r) => r.type === 'functional').length,
    performance: requirements.filter((r) => r.type === 'performance').length,
    nonFunctional: requirements.filter((r) => r.type === 'non_functional').length,
  };

  const hasToDefine = requirements.some((r) => r.status === 'to_define') || unknowns.length > 0;
  const validation_status: RequirementsStructureStatus =
    requirements.length === 0 ? 'incomplete' : hasToDefine ? 'needs_review' : 'valid';

  return {
    ...EMPTY,
    requirements,
    counts,
    unknowns: Array.from(new Set(unknowns)),
    source: 'CDC1+SemanticIR+FunctionalIR',
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    inputHash: meta?.inputHash,
  };
}

export async function buildRequirementsStructure(
  semanticIR: SemanticIR,
  functionalIR: FunctionalIR,
  cdc1Text: string,
  options: BuildRequirementsStructureOptions = {},
): Promise<RequirementsStructure> {
  const text = (cdc1Text ?? '').trim();
  const meta = { projectId: options.projectId, inputHash: hashKey(JSON.stringify({ semanticIR, functionalIR, text })) };
  const hasSignal =
    (semanticIR?.functions?.length ?? 0) > 0 || (semanticIR?.needs?.length ?? 0) > 0 || (semanticIR?.objectives?.length ?? 0) > 0 ||
    (functionalIR?.functions?.length ?? 0) > 0;

  if (!text && !hasSignal) {
    return parseRequirementsStructure('{"unknowns":["CDC1 vide et IR incomplets - structuration exigences impossible (needs_review)"]}', meta);
  }

  const guard = acquireLlmGuard(`cdc:requirements-struct:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseRequirementsStructure('{"unknowns":["Extraction LLM Requirements Structure non exécutée (guard lock actif) - needs_review"]}', meta),
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildRequirementsStructurePrompt(semanticIR, functionalIR, text);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1600,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseRequirementsStructure(raw, meta);
  } finally {
    guard.release();
  }
}
