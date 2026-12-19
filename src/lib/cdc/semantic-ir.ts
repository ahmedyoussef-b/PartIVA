import { callGroq } from '@/lib/ai/groq-client';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';

export type SemanticIrStatus = 'needs_review' | 'valid' | 'incomplete';

export interface SemanticIR {
  objectives: string[];
  functions: string[];
  actors: string[];
  environment: string[];
  needs: string[];
  unknowns: string[];
  source: string;
  validation_status: SemanticIrStatus;
  generatedAt: string;
  projectId?: string;
  cdcHash?: string;
}

export interface BuildSemanticIrOptions {
  projectId?: string;
  apiKey?: string;
  model?: string;
  /** For tests: inject LLM output or disable network. */
  callLlm?: (prompt: string) => Promise<string>;
}

const EMPTY: Omit<SemanticIR, 'generatedAt'> = {
  objectives: [],
  functions: [],
  actors: [],
  environment: [],
  needs: [],
  unknowns: [],
  source: 'CDC1',
  validation_status: 'needs_review',
};

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => (typeof v === 'string' ? v.trim() : ''))
    .filter((v) => v.length > 0);
}

export function buildSemanticIrPrompt(cdc1Text: string): string {
  return [
    'Tu extrais un Semantic IR (Intermediate Representation) depuis un CDC client.',
    'Réponds UNIQUEMENT en JSON valide avec exactement ces clés:',
    '{"objectives":[],"functions":[],"actors":[],"environment":[],"needs":[],"unknowns":[]}',
    'Règles:',
    '- N invente aucune information absente du CDC.',
    '- Si une information est manquante/ambigue, ajoute une entrée explicite dans unknowns.',
    '- Chaque entrée est une phrase courte.',
    '- source implicite = CDC1.',
    '',
    'CDC1:',
    cdc1Text.trim(),
  ].join('\n');
}

export function parseSemanticIR(raw: string, meta?: { projectId?: string; cdcHash?: string }): SemanticIR {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw);
  } catch {
    // try to salvage JSON object
    const m = raw.match(/\{[\s\S]*\}/);
    if (m) {
      try { parsed = JSON.parse(m[0]); } catch { parsed = {}; }
    }
  }
  const objectives = asStringArray(parsed.objectives);
  const functions = asStringArray(parsed.functions);
  const actors = asStringArray(parsed.actors);
  const environment = asStringArray(parsed.environment);
  const needs = asStringArray(parsed.needs);
  const unknowns = asStringArray(parsed.unknowns);

  const knownCount = objectives.length + functions.length + actors.length + environment.length + needs.length;
  if (knownCount === 0 && unknowns.length === 0) {
    unknowns.push('CDC1 absent ou non exploitable - extraction impossible (needs_review)');
  }
  if (knownCount > 0 && unknowns.length === 0) {
    // keep explicit: no invented unknowns
  }
  const validation_status: SemanticIrStatus =
    knownCount === 0 ? 'incomplete' : unknowns.length > 0 ? 'needs_review' : 'valid';

  return {
    ...EMPTY,
    objectives,
    functions,
    actors,
    environment,
    needs,
    unknowns,
    source: 'CDC1',
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: meta?.projectId,
    cdcHash: meta?.cdcHash,
  };
}

export async function buildSemanticIR(cdc1Text: string, options: BuildSemanticIrOptions = {}): Promise<SemanticIR> {
  const text = (cdc1Text ?? '').trim();
  const meta = { projectId: options.projectId, cdcHash: text ? hashKey(text) : undefined };

  if (!text) {
    return parseSemanticIR('{"unknowns":["CDC1 vide - aucun champ extractible (needs_review)"]}', meta);
  }

  const guard = acquireLlmGuard(`cdc:semantic-ir:${options.projectId ?? 'unknown'}`);
  if (!guard.ok) {
    return {
      ...parseSemanticIR('{"unknowns":["Extraction LLM non exécutée (guard lock actif) - needs_review"]}', meta),
      validation_status: 'needs_review',
    };
  }

  try {
    const prompt = buildSemanticIrPrompt(text);
    const raw = options.callLlm
      ? await options.callLlm(prompt)
      : (await callGroq([{ role: 'user', content: prompt }], options.apiKey, {
          model: options.model,
          temperature: 0,
          maxTokens: 1200,
          timeout: 30000,
          responseFormat: 'json_object',
        })).content;
    return parseSemanticIR(raw, meta);
  } finally {
    guard.release();
  }
}
