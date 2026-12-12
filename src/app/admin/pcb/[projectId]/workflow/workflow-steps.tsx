'use client';

import { useRouter } from 'next/navigation';
import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';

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

  return (
    <div className="space-y-2" data-testid="workflow-steps">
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
            onClick={() => router.push(`/admin/pcb/${projectId}#card-sourcing`)}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
          >
            Générer les composants
          </button>
        </div>
      )}

      {cdcValidated && (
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
            onClick={() => router.push(`/admin/pcb/${projectId}#${next.anchor}`)}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
          >
            {next.label}
          </button>
        </div>
      )}
    </div>
  );
}

export default WorkflowSteps;
