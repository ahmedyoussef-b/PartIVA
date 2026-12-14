'use client';

import { useEffect, useState } from 'react';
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

interface PlacementProposalView {
  iteration: number;
  runId: string;
  components: Array<{
    ref: string;
    name: string;
    footprint?: string;
    value?: string;
    xMm: number;
    yMm: number;
    rotationDeg: number;
  }>;
  score: number;
  rationale: string;
  ragHits: Array<{ title: string; section: string; score: number }>;
  localScores?: Array<{ ref: string; score: number; reasons: string[] }>;
}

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
  const [placeProposal, setPlaceProposal] = useState<PlacementProposalView | null>(null);
  const [proposalsCount, setProposalsCount] = useState(0);
  // Cycle d'affichage : apres la 10e proposition, on repart a #1/10.
  const proposalCycle = proposalsCount === 0 ? 0 : ((proposalsCount - 1) % 10) + 1;
  const [applyBusy, setApplyBusy] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<string | null>(null);
  const [appliedRunId, setAppliedRunId] = useState<string | null>(null);
  const [allComponentsValidated, setAllComponentsValidated] = useState(false);
  // P2.6 - nets : generation, affichage, validation/rejet par net, application.
  const [netsBusy, setNetsBusy] = useState(false);
  const [netsError, setNetsError] = useState<string | null>(null);
  const [netsRunId, setNetsRunId] = useState<string | null>(null);
  const [netsValidation, setNetsValidation] = useState<{ ok: boolean; errors: string[] } | null>(null);
  const [netsList, setNetsList] = useState<
    Array<{ name: string; pins: string[]; status: 'pending' | 'validated' | 'rejected' }>
  >([]);
  const [netsApplied, setNetsApplied] = useState(false);
  // Compactage progressif de la colonne droite : chaque etape declenchee compacte
  // une carte de plus depuis le haut (titre + texte masques, bouton d'etat garde).
  const netsStarted = netsBusy || netsRunId !== null;
  const compactionLevel = (netsStarted ? 1 : 0) + (netsApplied ? 1 : 0);

  // La carte Valider emplacement n'apparait que si TOUTES les composantes du
  // volet resultat ont ete validees par leur bouton Valider.
  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ total?: number; validated?: number }>).detail;
      setAllComponentsValidated(
        !!detail && (detail.total ?? 0) > 0 && (detail.validated ?? 0) >= (detail.total ?? 0),
      );
    };
    window.addEventListener('pcb:components-status', handler);
    return () => window.removeEventListener('pcb:components-status', handler);
  }, []);

  const [generated, setGenerated] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(`pcb-workflow-generated:${projectId}`) === '1';
  });

  // Compteur #n/10 derive de l'index reellement persiste (placement-proposals.json).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/pcb/flux/proposals?projectId=${encodeURIComponent(projectId)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled) setProposalsCount(typeof json.count === 'number' ? json.count : 0);
      } catch {
        // silencieux : le compteur reste a 0
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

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

  const handleValidatePlacement = async () => {
    setMgfBusy(true);
    setMgfError(null);
    try {
      const res = await fetch('/api/pcb/flux/place-optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 409) {
        throw new Error(json.error || 'Aucun flux adopté — veuillez d’abord adopter un flux.');
      }
      if (res.status === 422) {
        throw new Error(
          `${json.stage ?? 'validation'} : ${json.error ?? 'placement invalide'}${
            Array.isArray(json.errors) && json.errors.length
              ? ` (${json.errors.join('; ')})`
              : ''
          }`,
        );
      }
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      const proposal = json.proposal as PlacementProposalView;
      setPlaceProposal(proposal);
      // Le volet resultat substitue les cartes composantes par la proposition.
      window.dispatchEvent(new CustomEvent('pcb:mgf-proposal', { detail: proposal }));
      setProposalsCount(proposal.iteration);
      setApplyError(null);
      setApplySuccess(null);
      setAppliedRunId(null);
      // Affiche sur le plateau uniquement les composantes de la proposition.
      window.localStorage.setItem(`pcb-mgf-proposal:${projectId}`, proposal.runId);
      window.dispatchEvent(new Event('pcb:board-refresh'));
    } catch (e) {
      setMgfError(e instanceof Error ? e.message : 'Validation emplacement impossible');
    } finally {
      setMgfBusy(false);
    }
  };

  const handleApplyProposal = async () => {
    if (!placeProposal) return;
    setApplyBusy(true);
    setApplyError(null);
    setApplySuccess(null);
    try {
      const res = await fetch('/api/pcb/flux/adopt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, runId: placeProposal.runId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.ok === false) {
        throw new Error(json.error || `Erreur ${res.status}`);
      }
      // La proposition reste affichee pour montrer le message de succes.
      setAppliedRunId(placeProposal.runId);
      setApplySuccess('Placement appliqué avec succès.');
      window.dispatchEvent(new Event('pcb:board-refresh'));
    } catch (e) {
      setApplyError(e instanceof Error ? e.message : 'Application impossible');
    } finally {
      setApplyBusy(false);
    }
  };

  const handleGenerateNets = async () => {
    setNetsBusy(true);
    setNetsError(null);
    setNetsApplied(false);
    try {
      const res = await fetch('/api/pcb/flux/generate-nets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, adoptedRunId: placeProposal?.runId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 422) {
        const detail = Array.isArray(json.errors)
          ? json.errors
              .map((e: { code?: string; message?: string } | string) =>
                typeof e === 'string' ? e : `${e.code ?? 'erreur'}: ${e.message ?? ''}`,
              )
              .join('; ')
          : '';
        setNetsError(`${json.stage ?? 'validation'} : ${json.error ?? 'netlist invalide'}${detail ? ` (${detail})` : ''}`);
        if (Array.isArray(json.nets)) {
          setNetsList(
            json.nets.map((n: { name: string; pins: string[] }) => ({ ...n, status: 'pending' as const })),
          );
        }
        setNetsValidation({ ok: false, errors: json.errors ?? [] });
        return;
      }
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setNetsRunId(json.runId as string);
      setNetsValidation(json.validation ?? null);
      setNetsList(
        (json.nets ?? []).map((n: { name: string; pins: string[] }) => ({
          ...n,
          status: 'pending' as const,
        })),
      );
    } catch (e) {
      setNetsError(e instanceof Error ? e.message : 'Génération des nets impossible');
    } finally {
      setNetsBusy(false);
    }
  };

  const handleApplyNets = async () => {
    if (!netsRunId) return;
    setNetsBusy(true);
    setNetsError(null);
    try {
      const res = await fetch('/api/pcb/flux/apply-nets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, netsRunId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setNetsApplied(true);
      window.dispatchEvent(new Event('pcb:board-refresh'));
      router.refresh();
    } catch (e) {
      setNetsError(e instanceof Error ? e.message : 'Application des nets impossible');
    } finally {
      setNetsBusy(false);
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
      window.localStorage.removeItem(`pcb-mgf-proposal:${projectId}`);
      window.dispatchEvent(new Event('pcb:mgf-reset'));
      // Le compactage progressif retombe a zero apres reset.
      setNetsRunId(null);
      setNetsList([]);
      setNetsValidation(null);
      setNetsApplied(false);
      setNetsError(null);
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
        {compactionLevel < 1 && (
          <>
            <div className="mb-1 text-xs font-semibold text-muted-foreground">
              1. Cahier des charges
            </div>
            <div className="mb-2 text-[11px] text-muted-foreground">
              {cdcValidated ? 'CDC validé.' : 'CDC non validé : complétez-le pour continuer.'}
            </div>
          </>
        )}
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
        <div className="animate-in fade-in duration-700 motion-reduce:animate-none rounded-lg border bg-card p-3" data-testid="workflow-card-components">
          {compactionLevel < 2 && (
            <>
              <div className="mb-1 text-xs font-semibold text-muted-foreground">2. Générer les composants</div>
              <div className="mb-2 text-[11px] text-muted-foreground">
                Générer les composants du board (LLM).
              </div>
            </>
          )}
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

      {cdcValidated && allComponentsValidated && (
        <div className="animate-in fade-in duration-700 motion-reduce:animate-none rounded-lg border bg-card p-3" data-testid="workflow-card-mgf">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">Valider emplacement</div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            3 IA generent un flux CDC vers netlist ; un juge RAG selectionne le plus pertinent et son
            meilleur emplacement est affiche sur le plateau (composantes seules).
          </div>
          <button
            type="button"
            data-testid="workflow-mgf-btn"
            disabled={mgfBusy || appliedRunId !== null}
            onClick={handleValidatePlacement}
            className={`w-full rounded px-2 py-1 text-xs font-medium ${
              appliedRunId !== null
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-700 disabled:opacity-100'
                : 'bg-primary text-primary-foreground disabled:opacity-50'
            }`}
          >
            {appliedRunId !== null
              ? 'Valider emplacement ✓'
              : mgfBusy
                ? 'Validation…'
                : 'Valider emplacement'}
          </button>
          <div className="mt-1 text-[11px] text-muted-foreground" data-testid="workflow-proposals-counter">
            {proposalsCount > 0 ? `Proposition #${proposalCycle}/10` : "Aucune proposition pour l'instant"}
          </div>
          {mgfError && (
            <div className="mt-2 rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700">
              {mgfError}
            </div>
          )}
          {placeProposal && (
            <div
              className="mt-2 space-y-1 rounded border bg-background p-1.5 text-[11px]"
              data-testid="workflow-placement-proposal"
            >
              <div className="text-muted-foreground">
                Rapport et scores affiches dans le volet resultat (a gauche).
              </div>
              <button
                type="button"
                data-testid="workflow-apply-proposal-btn"
                disabled={applyBusy || appliedRunId === placeProposal.runId}
                onClick={handleApplyProposal}
                className="mt-1 w-full rounded border border-emerald-600 px-2 py-1 text-[11px] font-medium text-emerald-700 disabled:opacity-50"
              >
                {applyBusy
                  ? 'Application…'
                  : appliedRunId === placeProposal.runId
                    ? 'Placement appliqué ✓'
                    : 'Appliquer cette proposition'}
              </button>
              {applyError && (
                <div className="text-red-700" data-testid="workflow-apply-error">
                  {applyError}
                </div>
              )}
              {applySuccess && (
                <div className="text-emerald-700" data-testid="workflow-apply-success">
                  {applySuccess}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {cdcValidated &&
        (generated || state.nextActionId !== 'components') &&
        !(placeProposal && !appliedRunId) && (
        <div className="animate-in fade-in duration-700 motion-reduce:animate-none rounded-lg border bg-card p-3" data-testid="workflow-card-next">
          <div className="mb-1 text-xs font-semibold text-muted-foreground">
            2. Étape suivante
          </div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            Action courante : <code>{state.nextActionId}</code>
          </div>
          {state.nextActionId === 'nets' ? (
            <div className="space-y-1">
              <button
                type="button"
                data-testid="workflow-generate-nets-btn"
                disabled={netsBusy}
                onClick={handleGenerateNets}
                className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              >
                {netsBusy ? 'Traitement…' : netsRunId ? 'Regénérer les nets' : 'Générer les nets'}
              </button>
              {netsError && (
                <div
                  className="rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700"
                  data-testid="workflow-nets-error"
                >
                  {netsError}
                </div>
              )}
              {netsList.length > 0 && (
                <div className="space-y-0.5 text-[11px]" data-testid="workflow-nets-list">
                  {netsList.map((n, i) => (
                    <div
                      key={`${n.name}-${i}`}
                      className="flex items-center justify-between gap-1 border-b py-0.5"
                    >
                      <span className="truncate" title={`${n.name} : ${n.pins.join(', ')}`}>
                        {n.name} : {n.pins.join(', ')}
                      </span>
                      <span className="flex shrink-0 gap-1">
                        <button
                          type="button"
                          disabled={n.status === 'validated'}
                          onClick={() =>
                            setNetsList((prev) =>
                              prev.map((x, j) => (j === i ? { ...x, status: 'validated' } : x)),
                            )
                          }
                          className="rounded border border-emerald-600 px-1 text-emerald-700 disabled:opacity-50"
                        >
                          ✓
                        </button>
                        <button
                          type="button"
                          disabled={n.status === 'rejected'}
                          onClick={() =>
                            setNetsList((prev) =>
                              prev.map((x, j) => (j === i ? { ...x, status: 'rejected' } : x)),
                            )
                          }
                          className="rounded border border-red-600 px-1 text-red-700 disabled:opacity-50"
                        >
                          ✗
                        </button>
                      </span>
                    </div>
                  ))}
                  <button
                    type="button"
                    data-testid="workflow-apply-nets-btn"
                    disabled={
                      netsBusy ||
                      netsApplied ||
                      !netsRunId ||
                      !netsValidation?.ok ||
                      !netsList.every((n) => n.status === 'validated')
                    }
                    onClick={handleApplyNets}
                    className="mt-1 w-full rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
                  >
                    {netsApplied ? 'Nets appliqués ✓' : 'Appliquer ces nets'}
                  </button>
                </div>
              )}
            </div>
          ) : (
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
          )}
        </div>
      )}
    </div>
  );
}

export default WorkflowSteps;
