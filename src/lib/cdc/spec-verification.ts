import { createHash } from 'node:crypto';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';
import type { ParameterEngineering } from '@/lib/cdc/parameters';
import type { ConstraintDependency } from '@/lib/cdc/constraints';

export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface SpecCheck {
  id: string;
  name: string;
  ok: boolean;
  severity: 'error' | 'warning' | 'info';
  message: string;
}

export interface SpecificationVerification {
  checks: SpecCheck[];
  globalOk: boolean;
  unknowns: string[];
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  ragHitsCount?: number;
  source: string;
}

export interface SpecVerificationInput {
  projectId?: string;
  spec: Array<{ key: string; value: string; category?: string; status?: string; source?: string | null }>;
  cdcText?: string;
  requirementsStructure?: RequirementsStructure | null;
  semanticIr?: SemanticIR | null;
  functionalIr?: FunctionalIR | null;
  feasibility?: FeasibilityAnalysis | null;
  parameters?: ParameterEngineering | null;
  constraints?: ConstraintDependency | null;
  ragHitsCount?: number;
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function hashInput(input: SpecVerificationInput): string {
  const payload = JSON.stringify({
    projectId: input.projectId ?? null,
    spec: input.spec ?? [],
    cdcText: input.cdcText ?? '',
    rs: input.requirementsStructure?.validation_status ?? null,
    sir: input.semanticIr?.validation_status ?? null,
    fir: input.functionalIr?.validation_status ?? null,
    feas: input.feasibility?.validation_status ?? null,
    params: input.parameters?.validation_status ?? null,
    cons: input.constraints?.validation_status ?? null,
    ragHitsCount: input.ragHitsCount ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function hasContradiction(spec: SpecVerificationInput['spec']): string[] {
  const issues: string[] = [];
  const byKey = new Map<string, string>();
  for (const r of spec) {
    const key = asString(r.key).toLowerCase();
    const value = asString(r.value);
    if (!key || !value) continue;
    byKey.set(key, value);
  }

  // simple deterministic contradictions
  const minV = Number(byKey.get('input_voltage_min_v') ?? byKey.get('voltage_min_v') ?? '');
  const maxV = Number(byKey.get('input_voltage_max_v') ?? byKey.get('voltage_max_v') ?? '');
  if (Number.isFinite(minV) && Number.isFinite(maxV) && minV > maxV) {
    issues.push(`Contradiction tension: min (${minV}) > max (${maxV}).`);
  }

  for (const [k, v] of byKey.entries()) {
    if (/frequency|freq_hz|clock/i.test(k)) {
      const n = Number(v.replace(/[^0-9+-.]/g, ''));
      if (Number.isFinite(n) && n < 0) issues.push(`Contradiction fréquence: ${k}=${v} (négatif).`);
    }
  }

  // duplicate key with different values
  const seen = new Map<string, Set<string>>();
  for (const r of spec) {
    const key = asString(r.key).toLowerCase();
    const value = asString(r.value).toLowerCase();
    if (!key || !value) continue;
    if (!seen.has(key)) seen.set(key, new Set());
    seen.get(key)!.add(value);
  }
  for (const [k, values] of seen.entries()) {
    if (values.size > 1) issues.push(`Contradiction: clé "${k}" a plusieurs valeurs (${Array.from(values).join(' | ')}).`);
  }

  return issues;
}

export function buildSpecVerification(input: SpecVerificationInput): SpecificationVerification {
  const spec = Array.isArray(input.spec) ? input.spec : [];
  const unknowns: string[] = [];
  const checks: SpecCheck[] = [];

  const hasSpec = spec.length > 0;
  const hasCdc = asString(input.cdcText).length > 0;
  const hasReqStruct = !!input.requirementsStructure && Array.isArray(input.requirementsStructure.requirements);
  const hasSemantic = !!input.semanticIr;
  const hasFunctional = !!input.functionalIr;
  const hasFeasibility = !!input.feasibility;
  const hasParameters = !!input.parameters;
  const hasConstraints = !!input.constraints;

  // Early return if SPEC1 absent/empty
  if (!hasSpec) {
    unknowns.push('SPEC1 absent ou vide: vérification impossible (complétude/cohérence/traçabilité non évaluables).');
    checks.push({
      id: 'SV-001',
      name: 'SPEC1 présent',
      ok: false,
      severity: 'error',
      message: 'SPEC1 absent ou vide.',
    });
    checks.push({
      id: 'SV-002',
      name: 'CDC2 présent',
      ok: hasCdc,
      severity: hasCdc ? 'info' : 'warning',
      message: hasCdc ? 'CDC2 présent.' : 'CDC2 absent (traçabilité limitée).',
    });
    return {
      checks,
      globalOk: false,
      unknowns,
      validation_status: 'incomplete',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      ragHitsCount: input.ragHitsCount ?? 0,
      source: 'SPEC1+CDC2+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+RAG',
    };
  }

  // Completeness
  const missingFields = spec
    .filter((r) => !asString(r.key) || !asString(r.value))
    .map((r) => asString(r.key) || '(clé vide)');
  checks.push({
    id: 'SV-001',
    name: 'SPEC1 présent',
    ok: true,
    severity: 'info',
    message: `SPEC1 présent (${spec.length} exigences).`,
  });
  checks.push({
    id: 'SV-002',
    name: 'Complétude champs requis',
    ok: missingFields.length === 0,
    severity: missingFields.length === 0 ? 'info' : 'error',
    message:
      missingFields.length === 0
        ? 'Tous les champs requis (key/value) sont présents.'
        : `Champs manquants/vides: ${missingFields.slice(0, 8).join(', ')}${missingFields.length > 8 ? '…' : ''}.`,
  });

  // Coherence
  const contradictions = hasContradiction(spec);
  checks.push({
    id: 'SV-003',
    name: 'Cohérence (contradictions)',
    ok: contradictions.length === 0,
    severity: contradictions.length === 0 ? 'info' : 'error',
    message:
      contradictions.length === 0
        ? 'Aucune contradiction déterministe détectée.'
        : contradictions.slice(0, 5).join(' '),
  });
  if (contradictions.length > 0) unknowns.push(...contradictions);

  // Traceability
  const cdcLower = asString(input.cdcText).toLowerCase();
  const traceMissing: string[] = [];
  if (!hasCdc) {
    unknowns.push('CDC2 absent: traçabilité spec→CDC2 non vérifiable.');
  } else {
    for (const r of spec.slice(0, 50)) {
      const key = asString(r.key).toLowerCase();
      const value = asString(r.value).toLowerCase();
      const keyToken = key.split('_').filter((t) => t.length >= 3)[0];
      const found = (keyToken && cdcLower.includes(keyToken)) || (value && value.length <= 40 && cdcLower.includes(value));
      if (!found) traceMissing.push(asString(r.key) || '(sans clé)');
    }
  }
  checks.push({
    id: 'SV-004',
    name: 'Traçabilité spec → CDC2',
    ok: hasCdc && traceMissing.length === 0,
    severity: !hasCdc ? 'warning' : traceMissing.length === 0 ? 'info' : 'warning',
    message: !hasCdc
      ? 'CDC2 absent: traçabilité non vérifiable.'
      : traceMissing.length === 0
        ? 'Traçabilité spec→CDC2 vérifiée (heuristique déterministe).'
        : `Traçabilité partielle: ${traceMissing.length} exigence(s) sans ancrage CDC2 évident (ex: ${traceMissing.slice(0, 5).join(', ')}).`,
  });
  if (hasCdc && traceMissing.length > 0) {
    unknowns.push(`Traçabilité partielle: ${traceMissing.length} exigence(s) sans ancrage CDC2 évident.`);
  }

  // Upstream IR presence (completeness of verification context)
  const missingDeps: string[] = [];
  if (!hasReqStruct) missingDeps.push('RequirementsStructure');
  if (!hasSemantic) missingDeps.push('SemanticIR');
  if (!hasFunctional) missingDeps.push('FunctionalIR');
  if (!hasFeasibility) missingDeps.push('Feasibility');
  if (!hasParameters) missingDeps.push('ParameterEngineering');
  if (!hasConstraints) missingDeps.push('ConstraintDependency');
  checks.push({
    id: 'SV-005',
    name: 'Contexte CDC amont disponible',
    ok: missingDeps.length === 0,
    severity: missingDeps.length === 0 ? 'info' : 'warning',
    message:
      missingDeps.length === 0
        ? 'Tous les artefacts CDC amont sont disponibles.'
        : `Artefacts CDC amont manquants: ${missingDeps.join(', ')}.`,
  });
  if (missingDeps.length > 0) unknowns.push(`Artefacts CDC amont manquants: ${missingDeps.join(', ')}.`);

  const hasError = checks.some((c) => !c.ok && c.severity === 'error');
  const hasWarning = checks.some((c) => !c.ok && c.severity === 'warning');
  const validation_status: ValidationStatus = hasError ? 'needs_review' : hasWarning ? 'needs_review' : 'valid';

  return {
    checks,
    globalOk: !hasError && !hasWarning,
    unknowns,
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: input.projectId,
    inputHash: hashInput(input),
    ragHitsCount: input.ragHitsCount ?? 0,
    source: 'SPEC1+CDC2+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+RAG',
  };
}
