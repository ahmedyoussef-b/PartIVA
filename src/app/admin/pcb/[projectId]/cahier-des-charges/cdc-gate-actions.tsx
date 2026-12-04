'use client';

import { Fragment, useState } from 'react';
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
  // Nouveaux props pour l'Innovation 3 (Négociation M1-M2)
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
  // Nouveaux props pour l'Innovation 2 (Option B) et Innovation 1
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
      toast.success('Cahier des charges validé — vous pouvez passer au layout.');
      router.refresh();
    } catch (e) {
      // Gérer le cas où la validation est bloquée par la négociation M1-M2
      if (data?.error === 'NEGOTIATION_REQUIRED') {
        // Afficher les conflits et suggestions
        const conflictText =
          data.conflicts && data.conflicts.length > 0
            ? 'Conflits détectés : ' + data.conflicts.map((c) => c.description ?? '').join(' ; ')
            : '';
        toast.error(
          `${data.message ?? 'Négociation requise'}.${conflictText ? ' ' + conflictText : ''}`,
          { duration: 10000 }
        );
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
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Erreur ${res.status}`);
      }
      setVerifyState({
        negotiationRequired: data.negotiationRequired,
        negotiationStatus: data.negotiationStatus,
        conflicts: data.conflicts,
        suggestions: data.suggestions,
        projectContextSummary: data.projectContextSummary,
      });
      if (data.compatible) {
        toast.success('Compatibilité M1 ↔ M2 vérifiée : aucun conflit détecté.');
      } else {
        toast.warning(
          `${data.conflicts?.length ?? 0} conflit(s) détecté(s) entre Module 1 et Module 2.`,
        );
      }
      router.refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Vérification M1 ↔ M2 impossible');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">
        {canFinalize && (
          <button
            type="button"
            onClick={() => void finalize()}
            disabled={saving}
            className="rounded border border-green-300 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700 disabled:opacity-50"
          >
            {saving ? 'Validation…' : 'Valider le CDC complet'}
          </button>
        )}
        {/* Bouton de vérification de compatibilité M1-M2 */}
        {!effectiveNegotiationRequired && (
          <button
            type="button"
            onClick={() => void verifyCompatibility()}
            disabled={saving || verifying}
            className="rounded border border-blue-300 bg-blue-50 px-2 py-1 text-xs font-semibold text-blue-700 disabled:opacity-50"
          >
            {verifying ? 'Vérification…' : 'Vérifier compatibilité M1↔M2'}
          </button>
        )}
        <button
          type="button"
          disabled={!ready}
          title={ready ? 'Ouvrir le layout PCB' : reason}
          onClick={() => router.push(`/admin/pcb/${projectId}`)}
          className="rounded bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
        >
          Passer au Layout PCB
        </button>
      </div>
      {redirected && (
        <p className="rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
          Veuillez compléter l'analyse du CDC avant de passer au layout.
        </p>
      )}
      {!ready && missing.length > 0 && (
        <p className="text-[10px] text-amber-700">
          Manquant : {missing.map(cdcCategoryLabel).join(', ')}
        </p>
      )}
      {/* Aperçu du contexte partagé */}
      {effectiveContextSummary && (
        <div className="mt-2 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-2">
            {(effectiveContextSummary.refusedAlternativesCount ?? 0) > 0 && (
              <span className="bg-blue-100 text-blue-800 rounded px-1.5 py-0.5 text-[9px]">
                {effectiveContextSummary.refusedAlternativesCount} alternative(s) refusée(s)
              </span>
            )}
            {(effectiveContextSummary.validatedWithReservesCount ?? 0) > 0 && (
              <span className="bg-yellow-100 text-yellow-800 rounded px-1.5 py-0.5 text-[9px]">
                {effectiveContextSummary.validatedWithReservesCount} critère(s) avec réserve
              </span>
            )}
            {(effectiveContextSummary.optimizationsRefusedCount ?? 0) > 0 && (
              <span className="bg-purple-100 text-purple-800 rounded px-1.5 py-0.5 text-[9px]">
                {effectiveContextSummary.optimizationsRefusedCount} optimisation(s) refusée(s)
              </span>
            )}
            {(effectiveContextSummary.attentionPointsCount ?? 0) > 0 && (
              <span className="bg-red-100 text-red-800 rounded px-1.5 py-0.5 text-[9px]">
                {effectiveContextSummary.attentionPointsCount} point(s) d'attention
              </span>
            )}
          </div>
        </div>
      )}
      {/* Affichage de l'état de traçabilité des sources */}
      {sources && Object.keys(sources).length > 0 && (
        <div className="mt-2 text-[10px] text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="text-[9px] font-medium">
              Sources traçabilité : {Object.keys(sources).length}/4 citées
            </span>
          </div>
          {manqueDeSources && manqueDeSources.length > 0 && (
            <div className="mt-1 text-[8px] text-red-400">
              ⚠️ {manqueDeSources.length} source(s) manquante(s) : {manqueDeSources.join(', ')}
            </div>
          )}
        </div>
      )}
      {/* Affichage de l'état de complétude SPEC1 */}
      {spec1Complete !== undefined && (
        <div className={`mt-2 text-[10px] ${spec1Complete ? 'text-green-400' : 'text-red-400'}`}>
          {spec1Complete ? 'OK' : 'X'} {spec1Complete ? 'SPEC1 complet' : 'SPEC1 incomplet'}
        </div>
      )}
      {/* Affichage de l'état de négociation */}
      {effectiveNegotiationRequired && effectiveNegotiationStatus === 'pending' && (
        <div className="mt-2 rounded border border-red-300 bg-red-50 px-2 py-1 text-[10px] text-red-800">
          ⚠️ Négociation Module 1 ↔ Module 2 en cours : {effectiveNegotiationStatus}
          {effectiveConflicts && effectiveConflicts.length > 0 && (
            <div className="mt-1 text-[9px]">
              {effectiveConflicts.map((c, i) => (
                <Fragment key={i}>
                  • {c.description}
                </Fragment>
              ))}
            </div>
          )}
        </div>
      )}
      {/* Affichage des suggestions de résolution */}
      {effectiveSuggestions && effectiveSuggestions.length > 0 && (
        <div className="mt-2 text-[10px] text-sm">
          {effectiveSuggestions.slice(0, 3).map((s, i) => (
            <Fragment key={i}>
              <span className="block text-[9px]">
                {s.priority === 'high' ? '🔴 ' : s.priority === 'medium' ? '🟡 ' : '🟢 '}
                {s.title}: {s.description.substring(0, 60)}{s.description.length > 60 ? '...' : ''}
              </span>
            </Fragment>
          ))}
          {effectiveSuggestions.length > 3 && (
            <span className="block text-[9px] text-muted-foreground">
              + {effectiveSuggestions.length - 3} autre(s) suggestion(s)
            </span>
          )}
        </div>
      )}
    </div>
  );
}