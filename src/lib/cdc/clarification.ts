import { createHash } from 'node:crypto';
import type { SpecificationVerification } from '@/lib/cdc/spec-verification';
import type { RepairProposal } from '@/lib/cdc/spec-repair';
import type { CompiledSpecification } from '@/lib/cdc/spec-compilation';

export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface ClarificationQuestion {
  id: string; // CLQ-001
  target: string; // champ CDC2/SPEC1 ou artefact
  question: string;
  options: string[];
  blocking: boolean;
  source: string;
}

export interface ClarificationQuestions {
  questions: ClarificationQuestion[];
  globalBlocking: boolean;
  unknowns: string[];
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  source: string;
}

export interface ClarificationInput {
  projectId?: string;
  spec?: Array<{ key: string; value: string; category?: string; status?: string; source?: string | null }>;
  cdcText?: string;
  requirementsStructure?: any | null;
  semanticIr?: any | null;
  functionalIr?: any | null;
  feasibility?: any | null;
  parameters?: any | null;
  constraints?: any | null;
  verification?: SpecificationVerification | null;
  repair?: RepairProposal | null;
  compilation?: CompiledSpecification | null;
  ragHitsCount?: number;
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function hashInput(input: ClarificationInput): string {
  const payload = JSON.stringify({
    projectId: input.projectId ?? null,
    specCount: Array.isArray(input.spec) ? input.spec.length : 0,
    cdcText: input.cdcText ?? '',
    ver: input.verification?.validation_status ?? null,
    repair: input.repair?.validation_status ?? null,
    comp: input.compilation?.validation_status ?? null,
    ragHitsCount: input.ragHitsCount ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function q(id: string, target: string, question: string, options: string[], blocking: boolean, source: string): ClarificationQuestion {
  return { id, target, question, options, blocking, source };
}

export function buildClarificationQuestions(input: ClarificationInput): ClarificationQuestions {
  const spec = Array.isArray(input.spec) ? input.spec : [];
  const cdcText = asString(input.cdcText);
  const unknowns: string[] = [];
  const questions: ClarificationQuestion[] = [];
  let n = 1;
  const nextId = () => `CLQ-${String(n++).padStart(3, '0')}`;

  // Early return if CDC2/SPEC1 vides
  if (spec.length === 0 && !cdcText) {
    unknowns.push('CDC2/SPEC1 absents ou vides: clarification impossible (contexte insuffisant).');
    questions.push(q(
      nextId(),
      'CDC2/SPEC1',
      'Aucun CDC2/SPEC1 fourni. Pouvez-vous fournir le cahier des charges (CDC2) et/ou les exigences SPEC1 (key/value) ?',
      ['Fournir CDC2 textuel', 'Fournir SPEC1 (key/value)', 'Fournir les deux'],
      true,
      'input'
    ));
    return {
      questions,
      globalBlocking: true,
      unknowns,
      validation_status: 'incomplete',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      source: 'CDC2+SPEC1+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+CompiledSpecification+RAG',
    };
  }

  // Points flous / absents dans SPEC1
  for (const r of spec) {
    const key = asString(r.key) || '(clé vide)';
    const value = asString(r.value);
    const status = asString(r.status).toLowerCase();
    if (!value) {
      questions.push(q(
        nextId(),
        `SPEC1.${key}`,
        `La valeur de "${key}" est absente. Quelle est la valeur attendue ?`,
        ['Préciser la valeur', 'Marquer comme non applicable', 'Laisser en unknown'],
        true,
        'SPEC1'
      ));
    } else if (status === 'to_define' || status === 'unknown' || value.toLowerCase() === 'unknown' || value.toLowerCase() === 'to_define') {
      questions.push(q(
        nextId(),
        `SPEC1.${key}`,
        `Le champ "${key}" est ambigu (${value}). Pouvez-vous préciser ?`,
        ['Préciser la valeur', 'Conserver comme contrainte ouverte', 'Marquer needs_review'],
        true,
        'SPEC1'
      ));
    }
  }

  // Contradictions / checks CDC-9 en échec
  const failedChecks = (input.verification?.checks ?? []).filter((c) => !c.ok);
  for (const c of failedChecks) {
    questions.push(q(
      nextId(),
      `CDC-9.${c.id}`,
      `La vérification CDC-9 "${c.name}" a échoué: ${c.message} Quelle correction appliquer ?`,
      ['Corriger SPEC1', 'Corriger CDC2', 'Accepter le risque (needs_review)'],
      c.severity === 'error',
      'SpecificationVerification'
    ));
  }
  if (!input.verification) {
    unknowns.push('SpecificationVerification (CDC-9) absente: impossible de dériver les questions de contradiction.');
  }

  // Propositions CDC-10 non applicables
  if (input.repair && input.repair.globalRepairable === false && (input.repair.proposals?.length ?? 0) > 0) {
    questions.push(q(
      nextId(),
      'CDC-10.repair',
      `CDC-10 a produit ${input.repair.proposals.length} proposition(s) mais aucune réparation automatique n'est applicable (globalRepairable=false). Quelle action souhaitez-vous ?`,
      ['Compléter SPEC1/CDC2 manuellement', 'Relancer après correction', 'Ignorer pour l’instant (needs_review)'],
      true,
      'RepairProposal'
    ));
  }
  if (!input.repair) {
    unknowns.push('RepairProposal (CDC-10) absent: impossible d’évaluer les réparations non applicables.');
  }

  // Sections manquantes CDC-11
  const missingSections = (input.compilation?.sections ?? []).filter((s) => s.status === 'missing');
  for (const s of missingSections) {
    questions.push(q(
      nextId(),
      `CDC-11.${s.name}`,
      `La section compilée "${s.name}" est manquante. Pouvez-vous fournir les informations nécessaires (${s.sources.join(', ')}) ?`,
      ['Fournir les informations', 'Marquer non applicable', 'Laisser en unknown'],
      true,
      'CompiledSpecification'
    ));
  }
  if (!input.compilation) {
    unknowns.push('CompiledSpecification (CDC-11) absente: impossible de dériver les questions de sections manquantes.');
  }

  // Si CDC2 absent mais SPEC1 présent (ou inverse) - signal
  if (!cdcText && spec.length > 0) {
    unknowns.push('CDC2 absent: questions de traçabilité CDC2 limitées.');
    questions.push(q(
      nextId(),
      'CDC2',
      'Le texte CDC2 est absent alors que SPEC1 existe. Voulez-vous fournir le CDC2 pour vérification de traçabilité ?',
      ['Fournir CDC2', 'Continuer sans CDC2 (needs_review)'],
      false,
      'input'
    ));
  }
  if (cdcText && spec.length === 0) {
    unknowns.push('SPEC1 absent: questions sur exigences SPEC1 limitées.');
    // not early-return because CDC2 exists; but blocking to get SPEC1
    questions.push(q(
      nextId(),
      'SPEC1',
      'Le CDC2 est présent mais SPEC1 est vide. Pouvez-vous fournir/valider les exigences SPEC1 ?',
      ['Générer/compléter SPEC1', 'Fournir SPEC1 manuellement'],
      true,
      'input'
    ));
  }

  const globalBlocking = questions.some((qq) => qq.blocking);
  const validation_status: ValidationStatus = questions.length === 0
    ? 'valid'
    : (globalBlocking ? 'needs_review' : 'needs_review');

  // If no questions but upstream unknowns exist, mark needs_review
  const finalStatus: ValidationStatus = questions.length === 0 && unknowns.length === 0 ? 'valid' : (questions.length === 0 ? 'needs_review' : validation_status);

  return {
    questions,
    globalBlocking,
    unknowns,
    validation_status: finalStatus,
    generatedAt: new Date().toISOString(),
    projectId: input.projectId,
    inputHash: hashInput(input),
    source: 'CDC2+SPEC1+RequirementsStructure+SemanticIR+FunctionalIR+Feasibility+ParameterEngineering+ConstraintDependency+SpecificationVerification+RepairProposal+CompiledSpecification+RAG',
  };
}
