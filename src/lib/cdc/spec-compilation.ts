import { createHash } from 'node:crypto';
import type { SemanticIR } from '@/lib/cdc/semantic-ir';
import type { FunctionalIR } from '@/lib/cdc/functional-ir';
import type { RequirementsStructure } from '@/lib/cdc/requirements-struct';
import type { FeasibilityAnalysis } from '@/lib/cdc/feasibility';
import type { ParameterEngineering } from '@/lib/cdc/parameters';
import type { ConstraintDependency } from '@/lib/cdc/constraints';
import type { SpecificationVerification } from '@/lib/cdc/spec-verification';
import type { RepairProposal } from '@/lib/cdc/spec-repair';

export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface CompiledSection {
  name: string;
  content: Record<string, unknown>;
  sources: string[];
  status: 'present' | 'partial' | 'missing';
}

export interface CompiledSpecification {
  sections: CompiledSection[];
  globalReady: boolean;
  unknowns: string[];
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  source: string;
}

export interface SpecCompilationInput {
  projectId?: string;
  spec?: Array<{ key: string; value: string; category?: string; status?: string; source?: string | null }>;
  cdcText?: string;
  requirementsStructure?: RequirementsStructure | null;
  semanticIr?: SemanticIR | null;
  functionalIr?: FunctionalIR | null;
  feasibility?: FeasibilityAnalysis | null;
  parameters?: ParameterEngineering | null;
  constraints?: ConstraintDependency | null;
  verification?: SpecificationVerification | null;
  repair?: RepairProposal | null;
  ragHitsCount?: number;
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function hashInput(input: SpecCompilationInput): string {
  const payload = JSON.stringify({
    projectId: input.projectId ?? null,
    specCount: Array.isArray(input.spec) ? input.spec.length : 0,
    cdcText: input.cdcText ?? '',
    rs: input.requirementsStructure?.validation_status ?? null,
    sir: input.semanticIr?.validation_status ?? null,
    fir: input.functionalIr?.validation_status ?? null,
    feas: input.feasibility?.validation_status ?? null,
    params: input.parameters?.validation_status ?? null,
    cons: input.constraints?.validation_status ?? null,
    ver: input.verification?.validation_status ?? null,
    verOk: input.verification?.globalOk ?? null,
    repair: input.repair?.validation_status ?? null,
    ragHitsCount: input.ragHitsCount ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function section(name: string, content: Record<string, unknown>, sources: string[], present: boolean, partial = false): CompiledSection {
  return { name, content, sources, status: present ? (partial ? 'partial' : 'present') : 'missing' };
}

export function buildSpecCompilation(input: SpecCompilationInput): CompiledSpecification {
  const spec = Array.isArray(input.spec) ? input.spec : [];
  const unknowns: string[] = [];
  const sections: CompiledSection[] = [];

  if (spec.length === 0) {
    unknowns.push('SPEC1 absent ou vide: compilation impossible (sections non évaluables).');
    return {
      sections: [
        section('electrical', { items: [] }, ['ParameterEngineering', 'ConstraintDependency'], false),
        section('functional', { items: [] }, ['SemanticIR', 'FunctionalIR'], false),
        section('mechanical', { items: [] }, ['SPEC1', 'CDC2', 'RequirementsStructure'], false),
        section('constraints', { items: [] }, ['ConstraintDependency'], false),
        section('parameters', { items: [] }, ['ParameterEngineering'], false),
        section('verification', { status: input.verification?.validation_status ?? 'unknown' }, ['SpecificationVerification'], !!input.verification),
        section('repair', { status: input.repair?.validation_status ?? 'unknown' }, ['RepairProposal'], !!input.repair),
      ],
      globalReady: false,
      unknowns,
      validation_status: 'incomplete',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      source: 'SPEC1+CDC2+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+RAG',
    };
  }

  // electrical
  const electricalParams = ((input.parameters?.parameters ?? []) as unknown as Array<Record<string, unknown>>).filter((p) => {
    const cat = asString(p?.category).toLowerCase();
    const name = asString(p?.name ?? p?.key).toLowerCase();
    return /electrical|power|voltage|current|signal/.test(cat) || /volt|current|amp|power|vcc|vdd/.test(name);
  });
  const electricalConstraints = ((input.constraints?.constraints ?? []) as unknown as Array<Record<string, unknown>>).filter((c) => {
    const t = asString(c?.type).toLowerCase();
    return /electrical|power|thermal/.test(t);
  });
  const electricalPresent = electricalParams.length > 0 || electricalConstraints.length > 0;
  if (!electricalPresent) unknowns.push('Section electrical: aucune donnée issue de ParameterEngineering/ConstraintDependency.');
  sections.push(section('electrical', {
    parameters: electricalParams.map((p) => ({ id: (p.id as string | undefined) ?? null, name: (p.name as string | undefined) ?? (p.key as string | undefined) ?? null, value: (p.value as string | number | undefined) ?? null, unit: (p.unit as string | undefined) ?? null, status: (p.validation_status as string | undefined) ?? null })),
    constraints: electricalConstraints.map((c) => ({ id: (c.id as string | undefined) ?? null, type: (c.type as string | undefined) ?? null, description: (c.description as string | undefined) ?? null, severity: (c.severity as string | undefined) ?? null, status: (c.validation_status as string | undefined) ?? null })),
  }, ['ParameterEngineering', 'ConstraintDependency'], electricalPresent, electricalPresent && (!input.parameters || !input.constraints)));

  // functional
  const functions = input.functionalIr?.functions ?? [];
  const subFunctions = (functions as unknown as Array<Record<string, unknown>>).flatMap((f) => Array.isArray(f?.subFunctions) ? (f.subFunctions as unknown[]) : []);
  const semanticIntents = ((input.semanticIr as Record<string, unknown> | null | undefined)?.intents as unknown[] | undefined) ?? [];
  const functionalPresent = functions.length > 0 || subFunctions.length > 0 || semanticIntents.length > 0;
  if (!functionalPresent) unknowns.push('Section functional: aucune donnée issue de SemanticIR/FunctionalIR.');
  sections.push(section('functional', {
    functions: (functions as unknown as Array<Record<string, unknown>>).map((f) => ({ id: (f.id as string | undefined) ?? null, name: (f.name as string | undefined) ?? null, status: (f.validation_status as string | undefined) ?? null })),
    subFunctionsCount: subFunctions.length,
    semanticIntentsCount: Array.isArray(semanticIntents) ? semanticIntents.length : 0,
  }, ['SemanticIR', 'FunctionalIR'], functionalPresent, functionalPresent && (!input.functionalIr || !input.semanticIr)));

  // mechanical
  const mechReqs = spec.filter((r) => {
    const k = asString(r.key).toLowerCase();
    const c = asString(r.category).toLowerCase();
    return /mechanical|dimension|size|board|enclosure|pcb|mm|width|height|thickness/.test(c) || /dimension|width|height|thickness|board|enclosure|mm/.test(k);
  });
  const cdcText = asString(input.cdcText);
  const mechanicalPresent = mechReqs.length > 0 || /dimension|mm|boitier|boîtier|carte|pcb/i.test(cdcText);
  if (!mechanicalPresent) unknowns.push('Section mechanical: aucune exigence/donnée mécanique détectée (SPEC1/CDC2).');
  sections.push(section('mechanical', {
    requirements: mechReqs.map((r) => ({ key: r.key, value: r.value, category: r.category ?? null, status: r.status ?? null })),
    cdcMention: /dimension|mm|boitier|boîtier|carte|pcb/i.test(cdcText) ? true : false,
  }, ['SPEC1', 'CDC2', 'RequirementsStructure'], mechanicalPresent));

  // constraints
  const allConstraints = input.constraints?.constraints ?? [];
  const allDeps = input.constraints?.dependencies ?? [];
  const constraintsPresent = allConstraints.length > 0 || allDeps.length > 0;
  if (!constraintsPresent) unknowns.push('Section constraints: aucune contrainte/dépendance issue de ConstraintDependency.');
  sections.push(section('constraints', {
    constraints: (allConstraints as unknown as Array<Record<string, unknown>>).map((c) => ({ id: (c.id as string | undefined) ?? null, type: (c.type as string | undefined) ?? null, description: (c.description as string | undefined) ?? null, severity: (c.severity as string | undefined) ?? null, status: (c.validation_status as string | undefined) ?? null })),
    dependencies: (allDeps as unknown as Array<Record<string, unknown>>).map((d) => ({ id: (d.id as string | undefined) ?? null, from: (d.from as string | undefined) ?? null, to: (d.to as string | undefined) ?? null, type: (d.type as string | undefined) ?? null, status: (d.validation_status as string | undefined) ?? null })),
  }, ['ConstraintDependency'], constraintsPresent, constraintsPresent && !input.constraints));

  // parameters
  const allParams = input.parameters?.parameters ?? [];
  const parametersPresent = allParams.length > 0;
  if (!parametersPresent) unknowns.push('Section parameters: aucun paramètre issu de ParameterEngineering.');
  sections.push(section('parameters', {
    parameters: (allParams as unknown as Array<Record<string, unknown>>).map((p) => ({ id: (p.id as string | undefined) ?? null, name: (p.name as string | undefined) ?? (p.key as string | undefined) ?? null, value: (p.value as string | number | undefined) ?? null, unit: (p.unit as string | undefined) ?? null, category: (p.category as string | undefined) ?? null, status: (p.validation_status as string | undefined) ?? null })),
  }, ['ParameterEngineering'], parametersPresent, parametersPresent && !input.parameters));

  // verification
  const verificationPresent = !!input.verification;
  if (!verificationPresent) unknowns.push('Section verification: artefact CDC-9 absent.');
  sections.push(section('verification', {
    status: input.verification?.validation_status ?? 'missing',
    globalOk: input.verification?.globalOk ?? null,
    checksCount: input.verification?.checks?.length ?? 0,
    unknowns: input.verification?.unknowns ?? [],
  }, ['SpecificationVerification'], verificationPresent));

  // repair
  const repairPresent = !!input.repair;
  if (!repairPresent) unknowns.push('Section repair: artefact CDC-10 absent.');
  sections.push(section('repair', {
    status: input.repair?.validation_status ?? 'missing',
    globalRepairable: input.repair?.globalRepairable ?? null,
    proposalsCount: input.repair?.proposals?.length ?? 0,
    unknowns: input.repair?.unknowns ?? [],
  }, ['RepairProposal'], repairPresent));

  const requiredNames = ['electrical', 'functional', 'mechanical', 'constraints', 'parameters', 'verification', 'repair'];
  const missingRequired = requiredNames.filter((n) => sections.find((s) => s.name === n)?.status === 'missing');
  const verificationOk = input.verification?.globalOk === true;
  const globalReady = missingRequired.length === 0 && verificationOk;

  if (!verificationOk) {
    if (!unknowns.some((u) => u.includes('CDC-9'))) unknowns.push('Compilation non prête: CDC-9 globalOk != true (ou vérification absente).');
  }
  if (missingRequired.length > 0) {
    unknowns.push(`Compilation non prête: sections manquantes (${missingRequired.join(', ')}).`);
  }

  void sections.some((s) => s.status === 'missing');
  const anyPartial = sections.some((s) => s.status === 'partial');
  const validation_status: ValidationStatus = !verificationPresent || spec.length === 0
    ? 'incomplete'
    : globalReady && !anyPartial
      ? 'valid'
      : 'needs_review';

  return {
    sections,
    globalReady,
    unknowns,
    validation_status,
    generatedAt: new Date().toISOString(),
    projectId: input.projectId,
    inputHash: hashInput(input),
    source: 'SPEC1+CDC2+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+RAG',
  };
}
