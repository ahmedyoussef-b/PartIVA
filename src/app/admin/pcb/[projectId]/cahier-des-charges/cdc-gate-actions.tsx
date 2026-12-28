'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { cdcCategoryLabel } from '@/lib/pcb/cdc-gate';

interface Props {
  projectId: string;
  ready: boolean;
  reason: string;
  missing: string[];
  canFinalize: boolean;
  redirected: boolean;
  validated?: boolean;
  negotiationRequired?: boolean;
  negotiationStatus?: 'pending' | 'resolved';
  conflicts?: Array<{
    type: string;
    description: string;
    severity: 'critical' | 'warning' | 'info';
  }>;
  suggestions?: Array<{
    id: string;
    title: string;
    description: string;
    action: 'modify_spec1' | 'modify_context' | 'accept_risk' | 'consult_module1';
    priority: 'high' | 'medium' | 'low';
  }>;
  projectContextSummary?: {
    refusedAlternativesCount?: number;
    validatedWithReservesCount?: number;
    optimizationsRefusedCount?: number;
    attentionPointsCount?: number;
  };
  sources?: Record<string, string>;
  spec1Complete?: boolean;
  manqueDeSources?: string[];
}

export function CdcGateActions({
  projectId,
  ready,
  reason,
  missing,
  canFinalize,
  redirected,
  validated,
  negotiationRequired,
  negotiationStatus,
  conflicts,
  suggestions,
  projectContextSummary,
  sources,
  spec1Complete,
  manqueDeSources,
}: Props) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [verifyState, setVerifyState] = useState<{
    negotiationRequired?: boolean;
    negotiationStatus?: 'pending' | 'resolved';
    conflicts?: Props['conflicts'];
    suggestions?: Props['suggestions'];
    projectContextSummary?: Props['projectContextSummary'];
  } | null>(null);

  const effectiveNegotiationRequired = verifyState?.negotiationRequired ?? negotiationRequired;
  const effectiveNegotiationStatus = verifyState?.negotiationStatus ?? negotiationStatus;
  const effectiveConflicts = verifyState?.conflicts ?? conflicts;
  const effectiveSuggestions = verifyState?.suggestions ?? suggestions;
  const effectiveContextSummary = verifyState?.projectContextSummary ?? projectContextSummary;

  const finalize = async () => {
    if (saving) return;
    setSaving(true);
    let data: {
      ok?: boolean;
      message?: string;
      error?: string;
      conflicts?: Array<{ description?: string }>;
    } | null = null;
    try {
      const res = await fetch('/api/pcb/requirements/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      data = await res.json();
      if (!res.ok || !data?.ok)
        throw new Error(data?.message || data?.error || `Erreur ${res.status}`);
      toast.success('CDC validé (M2). Passage au layout possible.');
      router.refresh();
    } catch (e) {
      if (data?.error === 'NEGOTIATION_REQUIRED') {
        const conflictText = data.conflicts?.length
          ? 'Conflits : ' + data.conflicts.map((c) => c.description ?? '').join(' ; ')
          : '';
        toast.error(`${data.message ?? 'Négociation requise'}. ${conflictText}`, {
          duration: 10000,
        });
      } else {
        toast.error(e instanceof Error ? e.message : 'Validation impossible');
      }
    } finally {
      setSaving(false);
    }
  };

  const verifyCompatibility = async () => {
    if (verifying || saving) return;
    setVerifying(true);
    try {
      const res = await fetch('/api/cdc/validation-state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, action: 'verify' }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        compatible?: boolean;
        negotiationRequired?: boolean;
        negotiationStatus?: 'pending' | 'resolved';
        conflicts?: Props['conflicts'];
        suggestions?: Props['suggestions'];
        projectContextSummary?: Props['projectContextSummary'];
      };
      if (!res.ok || !data.ok) throw new Error(data.error || `Erreur ${res.status}`);
      setVerifyState({
        negotiationRequired: data.negotiationRequired,
        negotiationStatus: data.negotiationStatus,
        conflicts: data.conflicts,
        suggestions: data.suggestions,
        projectContextSummary: data.projectContextSummary,
      });
      if (data.compatible) toast.success('Compatibilité M1↔M2 vérifiée : aucun conflit détecté.');
      else toast.warning(`${data.conflicts?.length ?? 0} conflit(s) détecté(s) entre M1 et M2.`);
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Vérification M1↔M2 impossible');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          Actions CDC
        </span>
        <button
          type="button"
          onClick={() => void verifyCompatibility()}
          disabled={saving || verifying}
          className="rounded border border-blue-300 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 disabled:opacity-50"
        >
          {verifying ? 'Vérification…' : 'Vérifier compatibilité M1↔M2'}
        </button>
        {canFinalize && (
          <button
            type="button"
            onClick={() => void finalize()}
            disabled={saving}
            className="rounded border border-green-300 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 disabled:opacity-50"
          >
            {saving ? 'Validation…' : 'Lancer validation M2 (CDC)'}
          </button>
        )}
        <button
          type="button"
          disabled={!ready}
          title={ready ? 'Ouvrir le layout PCB' : reason}
          onClick={() => router.push(`/admin/pcb/${projectId}/workflow`)}
          className="rounded bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          Passer au Layout PCB
        </button>
      </div>

      {redirected && !validated && (
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
          Complétez le CDC avant de passer au layout.
        </p>
      )}
      {!ready && missing.length > 0 && !validated && (
        <p className="text-[11px] text-amber-700">
          Manquant : {missing.map(cdcCategoryLabel).join(', ')}
        </p>
      )}
      {validated && !ready && missing.length > 0 && (
        <p className="text-[11px] text-amber-700">
          CDC marqué validé mais incohérent avec le gate M2 (à revalider) :{' '}
          {missing.map(cdcCategoryLabel).join(', ')}
        </p>
      )}

      {effectiveContextSummary && (
        <div className="flex flex-wrap items-center gap-2 text-[10px] text-muted-foreground">
          {(effectiveContextSummary.refusedAlternativesCount ?? 0) > 0 && (
            <span className="rounded bg-blue-100 px-1.5 py-0.5 text-blue-800">
              {effectiveContextSummary.refusedAlternativesCount} alternative(s) refusée(s)
            </span>
          )}
          {(effectiveContextSummary.validatedWithReservesCount ?? 0) > 0 && (
            <span className="rounded bg-yellow-100 px-1.5 py-0.5 text-yellow-800">
              {effectiveContextSummary.validatedWithReservesCount} critère(s) avec réserve
            </span>
          )}
          {(effectiveContextSummary.optimizationsRefusedCount ?? 0) > 0 && (
            <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-800">
              {effectiveContextSummary.optimizationsRefusedCount} optimisation(s) refusée(s)
            </span>
          )}
          {(effectiveContextSummary.attentionPointsCount ?? 0) > 0 && (
            <span className="rounded bg-red-100 px-1.5 py-0.5 text-red-800">
              {effectiveContextSummary.attentionPointsCount} point(s) d&apos;attention
            </span>
          )}
        </div>
      )}

      {sources && Object.keys(sources).length > 0 && (
        <div className="text-[10px] text-muted-foreground">
          Sources traçabilité : {Object.keys(sources).length}/4 citées
          {manqueDeSources && manqueDeSources.length > 0
            ? ` — manquantes : ${manqueDeSources.join(', ')}`
            : ''}
        </div>
      )}
      {spec1Complete !== undefined && (
        <div className={`text-[10px] ${spec1Complete ? 'text-green-700' : 'text-red-700'}`}>
          {spec1Complete ? 'SPEC1 complet' : 'SPEC1 incomplet'}
        </div>
      )}

      {effectiveNegotiationRequired && effectiveNegotiationStatus === 'pending' && (
        <div className="rounded border border-red-300 bg-red-50 px-2 py-1 text-[11px] text-red-800">
          Négociation M1↔M2 en cours.
          {effectiveConflicts && effectiveConflicts.length > 0 && (
            <ul className="mt-1 list-disc pl-4">
              {effectiveConflicts.map((c, i) => (
                <li key={i}>{c.description}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {effectiveSuggestions && effectiveSuggestions.length > 0 && (
        <div className="text-[10px] text-muted-foreground">
          {effectiveSuggestions.slice(0, 3).map((s, i) => (
            <div key={i}>
              • {s.title}: {s.description.slice(0, 80)}
              {s.description.length > 80 ? '…' : ''}
            </div>
          ))}
          {effectiveSuggestions.length > 3 && (
            <div>+ {effectiveSuggestions.length - 3} autre(s) suggestion(s)</div>
          )}
        </div>
      )}
    </div>
  );
}
