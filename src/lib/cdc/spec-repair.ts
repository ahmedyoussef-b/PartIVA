import { createHash } from 'node:crypto';
import type { SpecificationVerification, SpecCheck } from '@/lib/cdc/spec-verification';

export type ValidationStatus = 'needs_review' | 'valid' | 'incomplete';

export interface RepairProposalEntry {
  checkId: string;
  field: string;
  currentValue: string | null;
  proposedValue: string | null;
  reason: string;
  source: string;
  severity: 'error' | 'warning' | 'info';
}

export interface RepairProposal {
  proposals: RepairProposalEntry[];
  globalRepairable: boolean;
  unknowns: string[];
  validation_status: ValidationStatus;
  generatedAt: string;
  projectId?: string;
  inputHash?: string;
  source: string;
}

export interface SpecRepairInput {
  projectId?: string;
  verification?: SpecificationVerification | null;
  spec?: Array<{ key: string; value: string; category?: string; status?: string; source?: string | null }>;
  cdcText?: string;
  ragHitsCount?: number;
}

function asString(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function hashInput(input: SpecRepairInput): string {
  const payload = JSON.stringify({
    projectId: input.projectId ?? null,
    verificationStatus: input.verification?.validation_status ?? null,
    verificationGlobalOk: input.verification?.globalOk ?? null,
    checks: (input.verification?.checks ?? []).map((c) => ({ id: c.id, ok: c.ok })),
    specCount: Array.isArray(input.spec) ? input.spec.length : 0,
    cdcText: input.cdcText ?? '',
    ragHitsCount: input.ragHitsCount ?? null,
  });
  return createHash('sha256').update(payload).digest('hex');
}

function proposalForCheck(check: SpecCheck): RepairProposalEntry {
  const base = {
    checkId: check.id,
    source: 'CDC-9/SpecificationVerification',
    severity: check.severity,
  };

  switch (check.id) {
    case 'SV-001':
      return {
        ...base,
        field: 'SPEC1',
        currentValue: 'absent/vide',
        proposedValue: null,
        reason: 'Fournir un CDC1/SPEC1 exploitable (exigences key/value) puis relancer l’analyse.',
        severity: 'error',
      };
    case 'SV-002':
      return {
        ...base,
        field: 'SPEC1.key/value',
        currentValue: 'champ(s) manquant(s)',
        proposedValue: null,
        reason: `Compléter les champs key/value manquants. Détail: ${check.message}`,
      };
    case 'SV-003':
      return {
        ...base,
        field: 'SPEC1.contradiction',
        currentValue: 'valeurs contradictoires',
        proposedValue: null,
        reason: `Corriger la contradiction détectée. Détail: ${check.message}`,
      };
    case 'SV-004':
      return {
        ...base,
        field: 'SPEC1.traceability',
        currentValue: 'ancrage CDC2 partiel/manquant',
        proposedValue: null,
        reason: `Ajouter une référence explicite CDC2 (ou aligner les termes). Détail: ${check.message}`,
        severity: 'warning',
      };
    case 'SV-005':
      return {
        ...base,
        field: 'CDC.amont',
        currentValue: 'artefacts CDC amont manquants',
        proposedValue: null,
        reason: `Relancer le pipeline CDC amont pour produire les artefacts manquants. Détail: ${check.message}`,
        severity: 'warning',
      };
    default:
      return {
        ...base,
        field: check.name || check.id,
        currentValue: 'non conforme',
        proposedValue: null,
        reason: `Corriger le check en échec: ${check.message}`,
      };
  }
}

export function buildSpecRepair(input: SpecRepairInput): RepairProposal {
  const verification = input.verification ?? null;
  const spec = Array.isArray(input.spec) ? input.spec : [];
  const unknowns: string[] = [];

  if (!verification) {
    unknowns.push('SpecificationVerification (CDC-9) absente: réparation non évaluable.');
    return {
      proposals: [],
      globalRepairable: false,
      unknowns,
      validation_status: 'incomplete',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      source: 'SpecificationVerification+SPEC1+CDC2+RAG',
    };
  }

  if (spec.length === 0) {
    // keep explicit even if verification already said so
    if (!unknowns.some((u) => u.includes('SPEC1'))) {
      unknowns.push('SPEC1 absent ou vide: réparation automatique impossible (fournir SPEC1/CDC1).');
    }
  }

  if (verification.globalOk === true) {
    return {
      proposals: [],
      globalRepairable: false,
      unknowns,
      validation_status: 'valid',
      generatedAt: new Date().toISOString(),
      projectId: input.projectId,
      inputHash: hashInput(input),
      source: 'SpecificationVerification+SPEC1+CDC2+RAG',
    };
  }

  const failed = (verification.checks ?? []).filter((c) => !c.ok);
  const proposals = failed.map(proposalForCheck);

  // if SPEC1 empty there is nothing concretely repairable automatically beyond providing input
  const globalRepairable = proposals.some((p) => p.checkId !== 'SV-001') && spec.length > 0;
  if (spec.length === 0) {
    unknowns.push('Aucune proposition automatique applicable sans SPEC1.');
  }
  if (failed.length === 0) {
    unknowns.push('Verification globalOk=false mais aucun check en échec fourni (incohérence entrée).');
  }

  return {
    proposals,
    globalRepairable,
    unknowns,
    validation_status: spec.length === 0 ? 'incomplete' : 'needs_review',
    generatedAt: new Date().toISOString(),
    projectId: input.projectId,
    inputHash: hashInput(input),
    source: 'SpecificationVerification+SPEC1+CDC2+RAG',
  };
}
