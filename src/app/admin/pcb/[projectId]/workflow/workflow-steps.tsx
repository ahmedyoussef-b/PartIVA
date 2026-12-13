'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';
import type { MfgGenerateResult } from '@/lib/pcb/mgf';

const NEXT_LABELS: Record<string, { label: string; anchor: string }> = {
  components: { label: 'Générer les composants', anchor: 'card-sourcing' },
  nets: { label: 'Générer les nets', anchor: 'card-sourcing' },
  place: { label: 'Placer les composants', anchor: 'card-placement' },
  route: { label: 'Router la carte', anchor: 'card-sourcing' },
  review: { label: 'Vérifications finales', anchor: 'card-review' },
  analyze: { label: 'Analyser le CDC', anchor: 'card-cdc' },
};

/**
 * Assistant séquentiel du volet droit (Bloc E).
 * Une seule carte active à la fois ; les cartes passées restent visibles
 * (désactivées), les suivantes n'apparaissent qu'après validation.
 * Source de vérité : PcbLiveStateProvider (polling 3 s, aucun état local).
 */
export function WorkflowSteps({ projectId }: { projectId: string }) {
  const router = useRouter();
  const { state } = usePcbLiveState();
  const cdcValidated = state.cdcValidated;
  const next = NEXT_LABELS[state.nextActionId] ?? { label: state.nextActionId, anchor: 'card-sourcing' };
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [mgfBusy, setMgfBusy] = useState(false);
  const [mgfError, setMgfError] = useState<string | null>(null);
  const [mgfResult, setMgfResult] = useState<MfgGenerateResult | null>(null);
  const [generated, setGenerated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(`pcb-workflow-generated:${projectId}`) === '1';
  });

  const generateComponents = async () => {
    setGenerating(true);
    setResetError(null);
    try {
      const res = await fetch('/api/pcb/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || json.error || `Erreur ${res.status}`);
      window.localStorage.setItem(`pcb-workflow-generated:${projectId}`, '1');
      setGenerated(true);
      window.dispatchEvent(new Event('pcb:board-refresh'));
      router.refresh();
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Génération impossible');
    } finally {
      setGenerating(false);
    }
  };

  const runMgf = async () => {
    setMgfBusy(true);
    setMgfError(null);
    try {
      const res = await fetch('/api/pcb/flux/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setMgfResult(json.result as MfgGenerateResult);
    } catch (e) {
      setMgfError(e instanceof Error ? e.message : 'Generation MGF impossible');
    } finally {
      setMgfBusy(false);
    }
  };

  const resetAll = async () => {
    if (
      !window.confirm(
        'Réinitialiser tout ce qui est dérivé du CDC (composants, nets, validations) ? Le CDC validé est conservé.',
      )
    ) {
      return;
    }
    setResetting(true);
    setResetError(null);
    try {
      const res = await fetch(`/api/pcb/projects/${projectId}/board`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      window.localStorage.removeItem(`pcb-workflow-generated:${projectId}`);
      setGenerated(false);
      window.dispatchEvent(new Event('pcb:board-refresh'));
      router.refresh();
    } catch (e) {
      setResetError(e instanceof Error ? e.message : 'Réinitialisation impossible');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-2" data-testid="workflow-steps">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-muted-foreground">Repartir du CDC validé</span>
        <button
          type="button"
          data-testid="workflow-reset-btn"
          disabled={resetting}
          onClick={resetAll}
          className="rounded border border-red-300 px-2 py-0.5 text-[11px] font-medium text-red-700 disabled:opacity-50"
        >
          {resetting ? 'Réinitialisation…' : 'Réinitialiser'}
        </button>
      </div>
      {resetError && <div className="rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700">{resetError}</div>}
      <div className="rounded-lg border bg-card p-3" data-testid="workflow-card-cdc">
        <div className="mb-1 text-xs font-semibold text-muted-foreground">
          1. Cahier des charges
        </div>
        <div className="mb-2 text-[11px] text-muted-foreground">
          {cdcValidated ? 'CDC validé.' : 'CDC non validé : complétez-le pour continuer.'}
        </div>
        {cdcValidated ? (
          <button
            type="button"
            disabled
            data-testid="workflow-cdc-btn"
            className="w-full rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 disabled:opacity-100"
          >
            CDC validé ✓
          </button>
        ) : (
          <button
            type="button"
            data-testid="workflow-cdc-btn"
            onClick={() => router.push(`/admin/pcb/${projectId}/cahier-des-charges`)}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
          >
            Compléter le CDC
          </button>
        )}
      </div>

      {cdcValidated && (
        <div className="rounded-lg border bg-card p-3" data-testid="workflow-card-components">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">2. Générer les composants</div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            Générer les composants du board (LLM).
          </div>
          <button
            type="button"
            data-testid="workflow-components-btn"
            disabled={generating || generated}
            onClick={generateComponents}
            className={`w-full rounded px-2 py-1 text-xs font-medium disabled:opacity-100 ${
              generated
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-700'
                : 'bg-primary text-primary-foreground disabled:opacity-50'
            }`}
          >
            {generated ? 'Générer les composants ✓' : generating ? 'Génération…' : 'Générer les composants'}
          </button>
        </div>
      )}

      {cdcValidated && (
        <div className="rounded-lg border bg-card p-3" data-testid="workflow-card-mgf">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">Flux multi-IA (MGF)</div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            3 IA generent un flux CDC vers netlist ; un juge RAG selectionne le plus pertinent.
          </div>
          <button
            type="button"
            data-testid="workflow-mgf-btn"
            disabled={mgfBusy}
            onClick={runMgf}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {mgfBusy ? 'Generation…' : mgfResult ? 'Regenerer 3 flux' : 'Generer 3 flux'}
          </button>
          {mgfError && (
            <div className="mt-2 rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700">
              {mgfError}
            </div>
          )}
          {mgfResult && (
            <div className="mt-2 space-y-1 text-[11px]" data-testid="workflow-mgf-result">
              <div className="font-medium">
                Selection : {mgfResult.selectedId ?? 'aucune'} - {mgfResult.justification}
              </div>
              {mgfResult.candidates.map((c) => (
                <div key={c.id} className="flex items-center justify-between gap-2 rounded border px-1.5 py-0.5">
                  <span>
                    {c.id} · {c.provider}
                  </span>
                  <span>
                    {c.valid ? 'valide' : 'invalide'}
                    {typeof c.judgeScore === 'number' ? ` · juge ${c.judgeScore}` : ''}
                  </span>
                </div>
              ))}
              {mgfResult.degraded && (
                <div className="text-amber-700">Mode degrade : {mgfResult.degradedReasons.join(' ; ')}</div>
              )}
            </div>
          )}
        </div>
      )}

      {cdcValidated && (generated || state.nextActionId !== 'components') && (
        <div className="rounded-lg border bg-card p-3" data-testid="workflow-card-next">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">
            2. Étape suivante
          </div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            Action courante : <code>{state.nextActionId}</code>
          </div>
          <button
            type="button"
            data-testid="workflow-next-btn"
            onClick={() =>
              router.push(
                `/admin/pcb/${projectId}#${
                  state.nextActionId === 'components' ? 'card-sourcing' : next.anchor
                }`,
              )
            }
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
          >
            {state.nextActionId === 'components' ? 'Mise à jour de l’étape…' : next.label}
          </button>
        </div>
      )}
    </div>
  );
}

export default WorkflowSteps;
