import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';

export type FunctionalIrStatus = 'needs_review' | 'valid' | 'incomplete';

export interface FunctionalFunction {
  id: string;
  name: string;
  description: string;
  subFunctions: string[];
  source: string;
  validation_status: FunctionalIrStatus;
}

export interface FunctionalDependency {
  from: string;
  to: string;
  type: 'data' | 'power' | 'control' | 'other';
  source: string;
}

export interface FunctionalIR {
  functions: FunctionalFunction[];
  dependencies: FunctionalDependency[];
  unknowns: string[];
  source: string;
  validation_status: FunctionalIrStatus;
  generatedAt: string;
  projectId?: string;
  semanticIrHash?: string;
}

export interface BuildFunctionalIrOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  /** For tests: inject LLM output or disable network. */
  callLlm?: (prompt: string) => Promise<string>;
}

const EMPTY: Omit<FunctionalIR, 'generatedAt'> = {
  functions: [],
  dependencies: [],
  unknowns: [],
  source: 'CDC1+SemanticIR',
  validation_status: 'needs_review',
};

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((v) => asString(v)).filter(Boolean);
}

function normalizeStatus(v: unknown, fallback: FunctionalIrStatus): FunctionalIrStatus {
  return v === 'valid' || v === 'needs_review' || v === 'incomplete' ? v : fallback;
}

function normalizeFunction(value: unknown, index: number): FunctionalFunction | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const name = asString(o.name);
  if (!name) return null;
  const subFunctions = asStringArray(o.subFunctions);
  const unknownsForFn = subFunctions.length === 0;
  return {
    id: asString(o.id) || `fn-${index + 1}`,
    name,
    description: asString(o.description),
    subFunctions,
    source: asString(o.source) || 'CDC1+SemanticIR',
    validation_status: normalizeStatus(o.validation_status, unknownsForFn ? 'needs_review' : 'needs_review'),
  };
}

function normalizeDependency(value: unknown): FunctionalDependency | null {
  if (!value || typeof value !== 'object') return null;
  const o = value as Record<string, unknown>;
  const from = asString(o.from);
  const to = asString(o.to);
  if (!from || !to) return null;
  const typeRaw = asString(o.type);
  const type: FunctionalDependency['type'] =
    typeRaw === 'data' || typeRaw === 'power' || typeRaw === 'control' ? typeRaw : 'other';
  return { from, to, type, source: asString(o.source) || 'CDC1+SemanticIR' };
}

export function buildFunctionalIrPrompt(semanticIR: SemanticIR, cdc1Text: string): string {
  return [
    'Tu produis un Functional IR (décomposition fonctionnelle) à partir d\'un CDC1 et d\'un Semantic IR.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"functions":[{"id":"fn-1","name":"","description":"","subFunctions":[],"source":"CDC1|SemanticIR","validation_status":"needs_review|valid|incomplete"}],"dependencies":[{"from":"fn-1","to":"fn-2","type":"data|power|control|other","source":"CDC1|SemanticIR"}],"unknowns":[]}',
    'Règles:',
    '- N\'invente aucune fonction absente du CDC/Semantic IR.',
    '- Décompose les fonctions principales en sous-fonctions quand elles sont explicitement justifiables (ex: mesurer, traiter, afficher, communiquer, alimenter) ; sinon mets l\'incertitude dans unknowns.',
    '- Si une information est manquante/ambigue, ajoute une entrée explicite dans unknowns avec "needs_review".',
    '- Utilise validation_status="needs_review" par défaut quand non prouvé.',
    '- source doit rester traçable (CDC1 ou SemanticIR).',
    '',
    'SemanticIR:',
    JSON.stringify(semanticIR),
    '',
    'CDC1:',
    (cdc1Text || '').trim(),
  ].join('\n');
}

export function parseFunctionalIR(
  raw: string,
  meta?: { projectId?: string; semanticIrHash?: string },
): FunctionalIR {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }

  const functions = Array.isArray(parsed.functions)
    ? (parsed.functions as unknown[]).map(normalizeFunction).filter((v): v is FunctionalFunction => v !== null)
    : [];
  const dependencies = Array.isArray(parsed.dependencies)
    ? (parsed.dependencies as unknown[]).map(normalizeDependency).filter((v): v is FunctionalDependency => v !== null)
    : [];
  const unknowns = asStringArray(parsed.unknowns);

  if (functions.length === 0 && unknowns.length === 0) {
    unknowns.push('Aucune fonction extractible (CDC1/Semantic IR vide ou non exploitable) - needs_review');
  }
  for (const fn of functions) {
    if (fn.subFunctions.length === 0) {
      unknowns.push(`Fonction ${fn.id} (${fn.name}) sans sous-fonctions prouvées - needs_review`);
      fn.validation_status = 'needs_review';
    }
  }

  const uniqueUnknowns = Array.from(new Set(unknowns));
  const validation_status: FunctionalIrStatus =
    functions.length === 0 ? 'incomplete' : uniqueUnknowns.length > 0 ? 'needs_review' : 'valid';

  return {
    ...EMPTY,
    functions,
    dependencies,
    unknowns: uniqueUnknowns,
    source: 'CDC1+SemanticIR',
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    semanticIrHash: meta?.semanticIrHash,
  };
}

export async function buildFunctionalIR(
  semanticIR: SemanticIR,
  cdc1Text: string,
  options: BuildFunctionalIrOptions = {},
): Promise<FunctionalIR> {
  const text = (cdc1Text ?? '').trim();
  const meta = { projectId: options.projectId, semanticIrHash: hashKey(JSON.stringify(semanticIR ?? {})) };
  const hasSemanticSignal = (semanticIR?.functions?.length ?? 0) > 0 || (semanticIR?.needs?.length ?? 0) > 0 || (semanticIR?.objectives?.length ?? 0) > 0;

  if (!text && !hasSemanticSignal) {
    return parseFunctionalIR('{"unknowns":["CDC1 vide et Semantic IR incomplet - décomposition fonctionnelle impossible (needs_review)"]}', meta);
  }

  const guard = acquireLlmGuard(`cdc:functional-ir:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseFunctionalIR('{"unknowns":["Extraction LLM Functional IR non exécutée (guard lock actif) - needs_review"]}', meta),
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildFunctionalIrPrompt(semanticIR, text);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1400,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseFunctionalIR(raw, meta);
  } finally {
    guard.release();
  }
}
