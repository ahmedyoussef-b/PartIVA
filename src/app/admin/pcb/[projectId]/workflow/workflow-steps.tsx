'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';
import type { PlacementState } from '@/lib/pcb/placement-state';
import { nextPendingRef, placementProgress } from '@/lib/pcb/placement-ui';
import { emitConsoleEntry, loggedFetch } from './workflow-console';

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
  const [appliedRunId, setAppliedRunId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    // Persiste pour survivre au rechargement (le placement applique reste applique).
    return window.localStorage.getItem(`pcb-mgf-applied:${projectId}`);
  });
  // Etape C - placement d'un seul composant a la fois.
  const [placementState, setPlacementState] = useState<PlacementState | null>(null);
  const [initialProposalHandled, setInitialProposalHandled] = useState<'accepted' | 'refused' | null>(() => {
    if (typeof window === 'undefined') return null;
    const v = window.localStorage.getItem(`pcb-initial-proposal:${projectId}`);
    return v === 'accepted' || v === 'refused' ? v : null;
  });
  const [placeComponentMsg, setPlaceComponentMsg] = useState<string | null>(null);
  const [lastPlacementFallback, setLastPlacementFallback] = useState(false);
  const nextRef = nextPendingRef(placementState);
  const progress = placementProgress(placementState);
  const initialProposal = !!placementState &&
    Array.isArray(placementState.components) &&
    placementState.components.length > 0 &&
    (placementState.components.every((c) => c.status === 'pending') && (placementState.currentIndex ?? 0) === 0);
  const initialProposalActive = initialProposal && !initialProposalHandled;
  const [allComponentsValidated, setAllComponentsValidated] = useState(false);
  // P2.6 - nets : generation, affichage, validation/rejet par net, application.
  const [netsBusy, setNetsBusy] = useState(false);
  const [netsStarted, setNetsStarted] = useState(false);
  const [netsApplied, setNetsApplied] = useState(false);
  const netsPending = netsStarted && !netsApplied;
  const [placingBoard, setPlacingBoard] = useState(false);
  const [placeBoardMsg, setPlaceBoardMsg] = useState<string | null>(null);
  // Compactage progressif de la colonne droite : chaque etape declenchee compacte
  // une carte de plus depuis le haut (titre + texte masques, bouton d'etat garde).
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

  // Restaure le dernier rapport de proposition apres rafraichissement.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/pcb/flux/proposals?projectId=${encodeURIComponent(projectId)}&full=1`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const json = await res.json();
        const list = Array.isArray(json.proposals) ? json.proposals : [];
        const last = list[list.length - 1] ?? null;
        if (!last || cancelled) return;
        setPlaceProposal(last);
        setProposalsCount(last.iteration);
        window.dispatchEvent(new CustomEvent('pcb:mgf-proposal', { detail: last }));
      } catch {
        // best-effort : pas de restauration si l'index est illisible
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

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

  // Les nets appliqués (depuis le volet résultat) font avancer la séquence.
  useEffect(() => {
    const applied = () => setNetsApplied(true);
    const pending = () => setNetsStarted(true);
    window.addEventListener('pcb:nets-applied', applied);
    window.addEventListener('pcb:nets-pending', pending);
    return () => {
      window.removeEventListener('pcb:nets-applied', applied);
      window.removeEventListener('pcb:nets-pending', pending);
    };
  }, []);

  const generateComponents = async () => {
    setGenerating(true);
    setResetError(null);
    emitConsoleEntry({ type: 'GÉNÉRATION', summary: 'Génération des composants demandée', impact: 'CDC → DESIGN1 / composants' });
    try {
      const res = await loggedFetch('/api/pcb/design', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId }),
      }, { type: 'GÉNÉRATION', summary: 'Générer les composants', impact: 'Flux CDC → netlist/composants' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.message || json.error || `Erreur ${res.status}`);
      window.localStorage.setItem(`pcb-workflow-generated:${projectId}`, '1');
      setGenerated(true);
      emitConsoleEntry({ type: 'GÉNÉRATION', summary: 'Composants générés (réponse OK)', detail: { keys: Object.keys((json as Record<string, unknown>) || {}) }, impact: 'Étape suivante: placement/validation' });
      window.dispatchEvent(new Event('pcb:board-refresh'));
      router.refresh();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Génération impossible';
      setResetError(msg);
      emitConsoleEntry({ type: 'ERREUR', summary: 'Génération composants échouée', detail: { error: msg } });
    } finally {
      setGenerating(false);
    }
  };

  // Etape C : lecture de l'etat persistant et placement d'un composant a la fois.
  const fetchPlacementState = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/pcb/flux/place-component?projectId=${encodeURIComponent(projectId)}`,
        { cache: 'no-store' },
      );
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.state) setPlacementState(json.state as PlacementState);
    } catch {
      // best-effort : l'etat reste affiche tel quel.
    }
  }, [projectId]);

  useEffect(() => {
    const id = setTimeout(() => void fetchPlacementState(), 0);
    return () => clearTimeout(id);
  }, [fetchPlacementState]);

  const placeComponents = useCallback(
    async (opts: { ref?: string; all?: boolean; validate?: boolean } = {}) => {
      setMgfBusy(true);
      setMgfError(null);
      setPlaceComponentMsg(null);
      const actionType = opts.validate ? 'VERDICT' : opts.ref ? 'RE-OPT' : 'PLACEMENT';
      const summary = opts.validate
        ? 'Validation emplacement (E.2/E.3)'
        : opts.ref
          ? `Re-optimiser ${opts.ref}`
          : opts.all
            ? 'Placer tous les composants'
            : 'Placer le composant suivant';
      emitConsoleEntry({ type: actionType, summary: `${summary} — demandé`, detail: opts, impact: 'Flux MGF placement' });
      try {
        const res = await loggedFetch('/api/pcb/flux/place-component', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projectId, ...opts }),
        }, { type: actionType, summary, impact: 'Flux MGF placement/validation' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.ok === false) {
          throw new Error(json.error || `Erreur ${res.status}`);
        }
        setPlacementState(json.state as PlacementState);
        const placedArr = Array.isArray(json.placed) ? (json.placed as Array<{ ref?: string; x?: number; y?: number; source?: string; score?: number; rationale?: string }>) : [];
        const count = placedArr.length;
        const fallback = placedArr.some((p) => p?.source === 'fallback');
        setLastPlacementFallback(fallback);
        emitConsoleEntry({
          type: opts.validate ? 'VERDICT' : actionType,
          summary: `${summary} — résultat (${count} composant(s), fallback=${fallback})`,
          detail: {
            opts,
            count,
            fallback,
            placed: placedArr,
            verdict: (json as { verdict?: unknown }).verdict ?? null,
            state: (json as { state?: { currentIndex?: number; components?: Array<{ ref?: string; x?: number; y?: number; status?: string; score?: number | null }> } }).state ? {
              currentIndex: (json as { state: { currentIndex?: number } }).state.currentIndex,
              components: (((json as { state: { components?: Array<{ ref?: string; x?: number; y?: number; status?: string; score?: number | null }> } }).state.components) || []).map((c) => ({ ref: c.ref, x: c.x, y: c.y, status: c.status, score: c.score })),
            } : null,
          },
          impact: fallback ? 'Mode dégradé (fallback LLM)' : 'Placement MGF',
        });
        setPlaceComponentMsg(
          opts.validate
            ? (json?.verdict?.assembly?.globalOk && json?.verdict?.quality?.globalOk
              ? 'Emplacement validé (E.2/E.3 OK).'
              : 'Emplacement validé (voir verdict E.2/E.3).')
            : opts.ref
              ? `${opts.ref} ré-optimisé.`
              : count > 0
                ? `${count} composant(s) placé(s).`
                : 'Placement terminé.',
        );
        window.dispatchEvent(new Event('pcb:board-refresh'));
      } catch (e) {
        setMgfError(e instanceof Error ? e.message : 'Placement impossible');
      } finally {
        setMgfBusy(false);
      }
    },
    [projectId],
  );

  useEffect(() => {
    const handler = (event: Event) => {
      const ref = (event as CustomEvent<{ ref?: string }>).detail?.ref;
      if (ref) void placeComponents({ ref });
    };
    window.addEventListener('pcb:reoptimize', handler);
    return () => window.removeEventListener('pcb:reoptimize', handler);
  }, [placeComponents]);

  const handleValidatePlacement = async () => {
    await placeComponents({ validate: true });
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
      window.localStorage.setItem(`pcb-mgf-applied:${projectId}`, placeProposal.runId);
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
    setNetsStarted(true);
    setNetsApplied(false);
    try {
      const res = await fetch('/api/pcb/flux/generate-nets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, adoptedRunId: placeProposal?.runId }),
      });
      const json = await res.json().catch(() => ({}));
      const validation =
        json.validation ??
        (Array.isArray(json.errors) && json.errors.length > 0
          ? { ok: false, errors: json.errors }
          : null);
      // Le rapport (nets, validation, erreur) est rendu dans le volet gauche bas.
      window.dispatchEvent(
        new CustomEvent('pcb:nets-proposal', {
          detail: {
            runId: typeof json.runId === 'string' ? json.runId : null,
            nets: Array.isArray(json.nets) ? json.nets : [],
            validation,
            error: res.ok
              ? undefined
              : `${json.stage ?? ''} ${json.error ?? `Erreur ${res.status}`}`.trim(),
          },
        }),
      );
    } catch (e) {
      window.dispatchEvent(
        new CustomEvent('pcb:nets-proposal', {
          detail: {
            runId: null,
            nets: [],
            validation: null,
            error: e instanceof Error ? e.message : 'Génération des nets impossible',
          },
        }),
      );
    } finally {
      setNetsBusy(false);
    }
  };

  const handlePlaceOnBoard = async () => {
    setPlacingBoard(true);
    setPlaceBoardMsg(null);
    try {
      const adoptedRes = await fetch(
        `/api/pcb/flux/adopt?projectId=${encodeURIComponent(projectId)}&resolve=1`,
        { cache: 'no-store' },
      );
      const adoptedJson = await adoptedRes.json().catch(() => ({}));
      if (!adoptedRes.ok) throw new Error(adoptedJson.error || `Erreur ${adoptedRes.status}`);
      const components = (adoptedJson.adopted?.components ?? []) as Array<{
        ref: string;
        name: string;
        footprint?: string;
        libName?: string;
        footprintName?: string;
        value?: string;
        xMm: number;
        yMm: number;
        rotationDeg: number;
      }>;
      const payload = components
        .filter((c) => c.libName && c.footprintName)
        .map((c) => ({
          libName: c.libName,
          footprintName: c.footprintName,
          reference: c.ref,
          value: c.value || c.name,
          xMm: c.xMm,
          yMm: c.yMm,
          rotation: c.rotationDeg,
        }));
      const skipped = components.length - payload.length;
      if (payload.length === 0) {
        throw new Error('Aucune empreinte exploitable (format Lib:Named requis)');
      }
      const res = await fetch('/api/pcb/place/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, dryRun: false, force: true, components: payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setPlaceBoardMsg(
        `${json.placed ?? payload.length} composant(s) placé(s) sur le plateau${skipped > 0 ? ` · ${skipped} ignoré(s) sans empreinte` : ''}.`,
      );
      window.dispatchEvent(new Event('pcb:board-refresh'));
      router.refresh();
    } catch (e) {
      setPlaceBoardMsg(e instanceof Error ? e.message : 'Placement impossible');
    } finally {
      setPlacingBoard(false);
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
    setMgfError(null);
    setPlaceComponentMsg(null);
    setPlacementState(null);
    setLastPlacementFallback(false);
    try {
      emitConsoleEntry({ type: 'ACTION', summary: 'Réinitialisation workflow demandée', detail: { projectId }, impact: 'Reset CDC→placement (archive flux)' });
      const res = await loggedFetch(`/api/pcb/projects/${projectId}/board`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reset' }),
      }, { type: 'ACTION', summary: 'Reset board/projet', impact: 'Retour état post-CDC' });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      window.localStorage.removeItem(`pcb-workflow-generated:${projectId}`);
      window.localStorage.removeItem(`pcb-mgf-proposal:${projectId}`);
      window.localStorage.removeItem(`pcb-mgf-applied:${projectId}`);
      setAppliedRunId(null);
      setPlaceProposal(null);
      window.dispatchEvent(new Event('pcb:mgf-reset'));
      // Le compactage progressif retombe a zero apres reset.
      setNetsStarted(false);
      setNetsApplied(false);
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
            Un clic = un composant : U1 d&apos;abord, puis J1, R1, R2, R3, C1, C2, D1. Les composants
            déjà placés servent de contraintes (1 appel LLM par composant).
          </div>
          <div className="mb-2 text-[11px] font-medium" data-testid="workflow-placement-progress">
            {!placementState
              ? 'Initialisation du placement…'
              : nextRef
                ? `Placement ${nextRef} (${progress.fixed}/${progress.total})`
                : `Placement terminé (${progress.fixed}/${progress.total})`}
          </div>
          <button
            type="button"
            data-testid="workflow-place-next-btn"
            disabled={mgfBusy || !placementState || !nextRef}
            onClick={() => placeComponents()}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
          >
            {mgfBusy && nextRef
              ? 'Placement…'
              : nextRef
                ? `Placer le composant suivant (${nextRef})`
                : 'Tous les composants sont placés'}
          </button>
          <button
            type="button"
            data-testid="workflow-validate-placement-btn"
            disabled={mgfBusy || !placementState || !!nextRef}
            onClick={handleValidatePlacement}
            className="mt-1 w-full rounded border border-emerald-600 px-2 py-1 text-[11px] font-medium text-emerald-700 disabled:opacity-50"
          >
            {mgfBusy && !nextRef ? 'Validation…' : "Valider l'emplacement (E.2/E.3)"}
          </button>
          <button
            type="button"
            data-testid="workflow-place-all-btn"
            disabled={mgfBusy || !placementState || !nextRef}
            onClick={() => placeComponents({ all: true })}
            className="mt-1 w-full rounded border px-2 py-1 text-[11px] font-medium disabled:opacity-50"
          >
            Placer tout
          </button>
          {placeComponentMsg && (
            <div className="mt-1 text-[10px] text-emerald-700" data-testid="workflow-place-msg">
              {placeComponentMsg}
            </div>
          )}
          {lastPlacementFallback && (
            <div
              className="mt-2 rounded border border-amber-300 bg-amber-50 p-1.5 text-[11px] text-amber-800"
              data-testid="workflow-placement-degraded-badge"
            >
              Mode dégradé: placement déterministe (fallback LLM).
            </div>
          )}
          {placementState && (
            <div className="mt-2 space-y-1" data-testid="workflow-placement-components">
              {placementState.components.map((c) => (
                <div key={c.ref} className="flex items-center justify-between gap-1 text-[10px]">
                  <span className="truncate">
                    {c.ref} ·{' '}
                    {c.status === 'fixed'
                      ? `fixé (${c.x.toFixed(2)}, ${c.y.toFixed(2)}) · score ${c.score ?? '-'}`
                      : 'en attente'}
                  </span>
                  {c.status === 'fixed' && (
                    <button
                      type="button"
                      data-testid={`workflow-reoptimize-${c.ref}`}
                      disabled={mgfBusy}
                      onClick={() => placeComponents({ ref: c.ref })}
                      className="shrink-0 rounded border px-1 py-0.5 text-[10px] text-primary disabled:opacity-50"
                    >
                      Re-optimiser {c.ref}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {initialProposalActive ? (
            <div className="mt-2 space-y-1 rounded border bg-background p-2 text-[11px]" data-testid="workflow-initial-proposal">
              <div className="font-semibold">Proposition initiale (placement-state)</div>
              <div className="text-muted-foreground">
                {placementState?.components?.length ?? 0} composants · tous en attente · ordre: {(placementState?.order || []).join(', ')}
              </div>
              <div className="text-muted-foreground">Accepter = garder cette base et passer au placement. Refuser = passer aussi au placement (repositionnement manuel/séquentiel).</div>
              <div className="flex gap-2">
                <button
                  type="button"
                  data-testid="workflow-initial-proposal-accept"
                  className="rounded border border-emerald-600 px-2 py-1 text-emerald-700"
                  onClick={() => {
                    setInitialProposalHandled('accepted');
                    window.localStorage.setItem(`pcb-initial-proposal:${projectId}`, 'accepted');
                    emitConsoleEntry({ type: 'ACTION', summary: 'Proposition initiale acceptée', detail: { projectId }, impact: 'Mode placement activé (base conservée)' });
                  }}
                >
                  Accepter
                </button>
                <button
                  type="button"
                  data-testid="workflow-initial-proposal-refuse"
                  className="rounded border border-amber-600 px-2 py-1 text-amber-700"
                  onClick={() => {
                    setInitialProposalHandled('refused');
                    window.localStorage.setItem(`pcb-initial-proposal:${projectId}`, 'refused');
                    emitConsoleEntry({ type: 'ACTION', summary: 'Proposition initiale refusée', detail: { projectId }, impact: 'Mode placement activé (repositionnement)' });
                  }}
                >
                  Refuser
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-1 text-[11px] text-muted-foreground" data-testid="workflow-proposals-counter">
              {proposalsCount > 0 ? `Proposition #${proposalCycle}/10` : "Aucune proposition pour l'instant"}
            </div>
          )}
          {mgfError && (
            <div className="mt-2 rounded border border-red-200 bg-red-50 p-1.5 text-[11px] text-red-700">
              {mgfError}
            </div>
          )}
          {!initialProposalActive && placeProposal && (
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

      {netsPending && (
        <div
          className="animate-in fade-in duration-700 motion-reduce:animate-none rounded-lg border bg-card p-3"
          data-testid="workflow-card-validate-nets"
        >
          <div className="mb-1 text-xs font-semibold text-muted-foreground">Valider ces nets</div>
          <div className="mb-2 text-[11px] text-muted-foreground">
            Vérifie chaque net dans le volet résultat, puis applique la netlist.
          </div>
          <button
            type="button"
            data-testid="workflow-validate-nets-btn"
            onClick={() => window.dispatchEvent(new Event('pcb:request-apply-nets'))}
            className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground"
          >
            Valider ces nets
          </button>
        </div>
      )}

      {cdcValidated &&
        (generated || state.nextActionId !== 'components') &&
        !(placeProposal && !appliedRunId) &&
        !netsPending &&
        !(state.nextActionId === 'nets' && appliedRunId === null) && (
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
                {netsBusy ? 'Traitement…' : netsStarted ? 'Regénérer les nets' : 'Générer les nets'}
              </button>
              <div className="text-[11px] text-muted-foreground">
                Rapport des nets affiché dans le volet résultat (à gauche).
              </div>
            </div>
          ) : state.nextActionId === 'place' ? (
            <div className="space-y-1">
              <button
                type="button"
                data-testid="workflow-place-board-btn"
                disabled={placingBoard}
                onClick={handlePlaceOnBoard}
                className="w-full rounded bg-primary px-2 py-1 text-xs font-medium text-primary-foreground disabled:opacity-50"
              >
                {placingBoard ? 'Placement…' : 'Placer les composants sur le plateau'}
              </button>
              {placeBoardMsg && (
                <div
                  className="rounded border bg-background p-1.5 text-[11px]"
                  data-testid="workflow-place-board-message"
                >
                  {placeBoardMsg}
                </div>
              )}
            </div>
          ) : (
            <div
              className="rounded border bg-background p-1.5 text-[11px] text-muted-foreground"
              data-testid="workflow-next-info"
            >
              Étape suivante : {next.label} — action native pas encore disponible dans ce
              workflow (aucune redirection vers l’ancien layout).
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default WorkflowSteps;
