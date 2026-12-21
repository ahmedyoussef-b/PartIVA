'use client';

import { useEffect, useRef, useState } from 'react';
import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';
import { canApplyNets } from '@/lib/pcb/nets-apply-gating';

/** Rapport de proposition MGF affiche a la place des cartes composantes. */
interface PlacementReportView {
  iteration: number;
  runId: string;
  components: Array<{ ref: string; name: string; xMm: number; yMm: number; rotationDeg: number }>;
  score: number;
  rationale: string;
  ragHits: Array<{ title: string; section: string; score: number }>;
  localScores?: Array<{ ref: string; score: number; reasons: string[] }>;
}

/** Rapport nets envoye par la carte de droite (P2.6). */
interface NetsReportView {
  runId: string | null;
  nets: Array<{
    name: string;
    pins: string[];
    status?: 'pending' | 'validated' | 'rejected';
  }>;
  validation: { ok: boolean; errors: string[] } | null;
  error?: string;
}

interface AutoAdjustmentView {
  componentRef: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  score: number;
  reason: string;
  applied?: boolean;
}

/** Rapport de deplacement manuel envoye par le canvas (Phase C). */
interface MoveReportView {
  ref: string;
  from: { x: number; y: number } | null;
  to: { x: number; y: number };
  score: number;
  criteria: Array<{ id: string; label: string; score: number; explanation: string }>;
  decision: 'validated' | 'rejected';
  suggestion?: { x: number; y: number; score: number };
  ai?: { decision: 'validated' | 'rejected'; score: number; rationale: string } | null;
  mode: 'manual' | 'auto-adjust';
}

/** Decoupe le rationale en phrases (les '|' sont des concatenations de propositions). */
function rationaleSegments(rationale: string): string[] {
  const parts = rationale
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    const last = parts[parts.length - 1];
    // Artefact de troncature : dernier fragment court sans ponctuation finale.
    if (last && !/[.!?…]$/.test(last) && last.length < 40) parts.pop();
  }
  return parts.length > 0 ? parts : [rationale.trim()];
}

/** Dedoublonne les sources RAG (titre+section), garde le score max et le nombre d'occurrences. */
function dedupeRagHits(hits: Array<{ title: string; section: string; score: number }>) {
  const map = new Map<string, { title: string; section: string; score: number; count: number }>();
  for (const hit of hits) {
    const key = `${hit.title}|${hit.section}`;
    const previous = map.get(key);
    if (previous) {
      previous.count += 1;
      previous.score = Math.max(previous.score, hit.score);
    } else {
      map.set(key, { ...hit, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.score - a.score);
}

/** Titre RAG compact : groupe entre parentheses si le titre est long. */
function shortRagTitle(title: string): string {
  if (title.length <= 30) return title;
  const groups = title.match(/\([^)]+\)/g);
  if (groups && groups.length > 0) {
    return (groups[groups.length - 1] ?? title).replace(/[()]/g, '');
  }
  return `${title.slice(0, 27)}…`;
}

/** Scores locaux : ligne synthetique si tout est parfait, sinon seulement les fautifs. */
function renderLocalScores(scores: Array<{ ref: string; score: number; reasons: string[] }>) {
  const noConstraint = (s: { reasons: string[] }) =>
    s.reasons.every((r) => r === 'aucune contrainte locale');
  if (scores.every((s) => s.score === 100) && scores.every(noConstraint)) {
    return (
      <div className="text-emerald-700">
        {scores.length}/{scores.length} composants à 100/100 (aucune contrainte locale)
      </div>
    );
  }
  return [...scores]
    .filter((s) => s.score < 100 || !noConstraint(s))
    .sort((a, b) => a.score - b.score)
    .map((s) => (
      <div
        key={s.ref}
        className={`flex items-center justify-between gap-2 ${
          s.score < 50 ? 'text-red-700' : s.score < 80 ? 'text-orange-600' : 'text-emerald-700'
        }`}
      >
        <span className="shrink-0">{s.ref}</span>
        <span className="shrink-0">{s.score}/100</span>
        <span className="truncate text-muted-foreground" title={s.reasons.join(' · ')}>
          {s.reasons.join(' · ')}
        </span>
      </div>
    ));
}

type DesignComponent = { ref: string; name: string; value?: string; footprint?: string };
type DesignPlacement = { ref: string; xMm: number; yMm: number; rotationDeg: number };
type DesignLite = {
  netlist?: { components?: DesignComponent[] };
  placement?: { components?: DesignPlacement[] };
};

/**
 * Aperçu du résultat du pipeline (carte du bas, volet gauche).
 * Source unique : le résultat complet (DESIGN1) via GET /api/pcb/design.
 * On en extrait les composants et on les affiche en petites cartes,
 * rafraîchies sur la même cadence que les étapes de droite (3 s).
 */
export function WorkflowPreview({ projectId, cdcText = '' }: { projectId: string; cdcText?: string }) {
  const { state: s } = usePcbLiveState();
  const [design, setDesign] = useState<DesignLite | null>(null);
  const [loading, setLoading] = useState(true);
  const [generated, setGenerated] = useState(false);
  const [stockByRef, setStockByRef] = useState<Record<string, number | null>>({});
  // Statut persisté par référence : un bouton Valider/Rejeter déjà actionné
  // ne reste pas fonctionnel (y compris après rechargement).
  const [statusByRef, setStatusByRef] = useState<Record<string, 'validated' | 'rejected'>>({});
  const [mgfReport, setMgfReport] = useState<PlacementReportView | null>(null);
  // Nets persistés en base (PcbNet) : affichés après rechargement à la place des cartes.
  const [persistedNets, setPersistedNets] = useState<Array<{ name: string; pins: string[] }>>([]);
  const [mgfPhase, setMgfPhase] = useState<'cards' | 'fadingOut' | 'report'>('cards');
  const fadeTimer = useRef<number | null>(null);
  const [rationaleExpanded, setRationaleExpanded] = useState(false);
  const [netsReport, setNetsReport] = useState<NetsReportView | null>(null);
  const [netsApplyBusy, setNetsApplyBusy] = useState(false);
  const [netsApplyMsg, setNetsApplyMsg] = useState<string | null>(null);
  const netsRestoreRef = useRef(false);
  const [netBusy, setNetBusy] = useState<string | null>(null);
  const [netMsg, setNetMsg] = useState<string | null>(null);
  const [moveReport, setMoveReport] = useState<MoveReportView | null>(null);
  const [autoAdjustment, setAutoAdjustment] = useState<AutoAdjustmentView | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (!cancelled) {
        setGenerated(window.localStorage.getItem(`pcb-workflow-generated:${projectId}`) === '1');
      }
      try {
        const boardRes = await fetch(
          `/api/pcb/board/render?projectId=${encodeURIComponent(projectId)}`,
          { cache: 'no-store' },
        );
        if (boardRes.ok) {
          const bj = (await boardRes.json()) as {
            components?: Array<{ reference: string; stock?: number | null; status?: string }>;
            nets?: Array<{ name: string; pins: string[] }>;
          };
          if (!cancelled) setPersistedNets(Array.isArray(bj.nets) ? bj.nets : []);
          // Restaure une generation de nets non appliquee (une seule fois).
          if (!netsRestoreRef.current) {
            netsRestoreRef.current = true;
            try {
              const netsRes = await fetch(
                `/api/pcb/flux/generate-nets?projectId=${encodeURIComponent(projectId)}`,
                { cache: 'no-store' },
              );
              if (netsRes.ok) {
                const nj = (await netsRes.json()) as {
                  run?: {
                    runId: string;
                    nets: Array<{
                      name: string;
                      pins: string[];
                      status?: 'pending' | 'validated' | 'rejected';
                    }>;
                    validation?: { ok: boolean; errors: string[] } | null;
                  } | null;
                };
                const run = nj.run;
                if (run?.nets?.length) {
                  const applied = new Set(
                    (Array.isArray(bj.nets) ? bj.nets : []).map(
                      (n) => `${n.name}|${n.pins.join(',')}`,
                    ),
                  );
                  const same =
                    applied.size === run.nets.length &&
                    run.nets.every((n) => applied.has(`${n.name}|${n.pins.join(',')}`));
                  if (!same && !cancelled) {
                    setNetsReport({
                      runId: run.runId,
                      nets: run.nets.map((n) => ({ ...n, status: n.status ?? 'pending' })),
                      validation: run.validation ?? null,
                    });
                    window.dispatchEvent(new Event('pcb:nets-pending'));
                  }
                }
              }
            } catch {
              // restauration best-effort
            }
          }
          const next: Record<string, number | null> = {};
          const nextStatus: Record<string, 'validated' | 'rejected'> = {};
          for (const c of bj.components ?? []) {
            const ref = String(c.reference).toUpperCase();
            next[ref] = typeof c.stock === 'number' ? c.stock : null;
            if (c.status === 'validated' || c.status === 'rejected') nextStatus[ref] = c.status;
          }
          if (!cancelled) {
            setStockByRef(next);
            setStatusByRef(nextStatus);
          }
        }
        const res = await fetch(`/api/pcb/design?projectId=${encodeURIComponent(projectId)}`, {
          cache: 'no-store',
        });
        if (!res.ok) {
          if (!cancelled && res.status === 404) setDesign(null);
          return;
        }
        const json = (await res.json()) as { design?: DesignLite };
        if (!cancelled) setDesign(json.design ?? null);
      } catch {
        // best-effort : on garde le dernier résultat connu
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void load();
    const interval = window.setInterval(() => void load(), 3000);
    const handler = () => void load();
    window.addEventListener('pcb:board-refresh', handler);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('pcb:board-refresh', handler);
    };
  }, [projectId]);

  // Rapport MGF : fade out lent des cartes composantes puis fade in lent du rapport.
  useEffect(() => {
    const onResult = (event: Event) => {
      const detail = (event as CustomEvent<PlacementReportView>).detail;
      if (!detail) return;
      setMgfReport(detail);
      setRationaleExpanded(false);
      setMgfPhase((phase) => (phase === 'report' ? 'report' : 'fadingOut'));
      if (fadeTimer.current) window.clearTimeout(fadeTimer.current);
      fadeTimer.current = window.setTimeout(() => setMgfPhase('report'), 800);
    };
    const onReset = () => {
      if (fadeTimer.current) window.clearTimeout(fadeTimer.current);
      setMgfReport(null);
      setMgfPhase('cards');
    };
    const onNets = (event: Event) => {
      const detail = (event as CustomEvent<NetsReportView>).detail;
      if (!detail) return;
      setNetsReport({
        ...detail,
        nets: (detail.nets ?? []).map((n) => ({ ...n, status: 'pending' as const })),
      });
      setNetsApplyMsg(null);
    };
    const onMoveReport = (event: Event) => {
      const detail = (event as CustomEvent<MoveReportView>).detail;
      if (detail) setMoveReport(detail);
    };
    window.addEventListener('pcb:mgf-proposal', onResult);
    window.addEventListener('pcb:mgf-reset', onReset);
    window.addEventListener('pcb:nets-proposal', onNets);
    window.addEventListener('pcb:move-report', onMoveReport);
    return () => {
      window.removeEventListener('pcb:mgf-proposal', onResult);
      window.removeEventListener('pcb:mgf-reset', onReset);
      window.removeEventListener('pcb:nets-proposal', onNets);
      window.removeEventListener('pcb:move-report', onMoveReport);
      if (fadeTimer.current) window.clearTimeout(fadeTimer.current);
    };
  }, []);

  const setNetStatus = async (index: number, status: 'validated' | 'rejected') => {
    if (!netsReport?.runId) return;
    const net = netsReport.nets[index];
    if (!net) return;
    setNetBusy(net.name);
    setNetMsg(null);
    try {
      const res = await fetch('/api/pcb/flux/nets-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, netsRunId: netsReport.runId, netName: net.name, status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setNetsReport((prev) =>
        prev
          ? { ...prev, nets: prev.nets.map((n, i) => (i === index ? { ...n, status } : n)) }
          : prev,
      );
    } catch (e) {
      setNetMsg(e instanceof Error ? e.message : 'Mise à jour du statut impossible');
    } finally {
      setNetBusy(null);
    }
  };

  const correctNet = async (index: number) => {
    if (!netsReport?.runId) return;
    const net = netsReport.nets[index];
    if (!net) return;
    setNetBusy(net.name);
    setNetMsg(null);
    setAutoAdjustment(null);
    try {
      const res = await fetch('/api/pcb/flux/correct-net', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, netsRunId: netsReport.runId, targetNetName: net.name }),
      });
      const json = await res.json().catch(() => ({}));
      setAutoAdjustment((json.autoAdjustment as AutoAdjustmentView | null) ?? null);
      if (!res.ok) throw new Error(json.reason || json.error || `Erreur ${res.status}`);
      setNetsReport((prev) =>
        prev
          ? {
              ...prev,
              nets: prev.nets.map((n, i) =>
                i === index ? { ...n, pins: json.net?.pins ?? n.pins, status: 'pending' } : n,
              ),
            }
          : prev,
      );
      setNetMsg(
        `Net ${net.name} corrigé : ${(json.net?.pins ?? []).join(', ')} - statut pending (à valider)`,
      );
    } catch (e) {
      setNetMsg(
        `Correction de ${net.name} rejetée : ${e instanceof Error ? e.message : 'échec'} - rollback effectué`,
      );
    } finally {
      setNetBusy(null);
    }
  };

  const applyNets = async () => {
    if (!netsReport?.runId) return;
    setNetsApplyBusy(true);
    setNetsApplyMsg(null);
    try {
      const res = await fetch('/api/pcb/flux/apply-nets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, netsRunId: netsReport.runId, mode: 'validated-only' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      setNetsApplyMsg(`Nets appliqués (${json.count ?? 0})`);
      setNetsReport(null);
      window.dispatchEvent(new Event('pcb:nets-applied'));
      window.dispatchEvent(new Event('pcb:board-refresh'));
    } catch (e) {
      setNetsApplyMsg(e instanceof Error ? e.message : 'Application impossible');
    } finally {
      setNetsApplyBusy(false);
    }
  };

  useEffect(() => {
    const onRequestApply = () => {
      if (!netsReport?.runId || !netsReport.validation?.ok) {
        setNetsApplyMsg('Génération de nets invalide.');
        return;
      }
      const gating = canApplyNets(netsReport.nets);
      if (gating.ready) void applyNets();
      else setNetsApplyMsg(gating.reason ?? "Validez ou rejetez chaque net avant d'appliquer.");
    };
    window.addEventListener('pcb:request-apply-nets', onRequestApply);
    return () => window.removeEventListener('pcb:request-apply-nets', onRequestApply);
    // applyNets est recree a chaque rendu ; il depend de netsReport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netsReport]);

  const components = design?.netlist?.components ?? [];
  const placementByRef = new Map(
    (design?.placement?.components ?? []).map((p) => [p.ref.toUpperCase(), p]),
  );

  // Signale au volet droit (carte Valider emplacement) l'avancement des validations.
  const componentsTotal = components.length;
  const componentsValidated = components.filter(
    (c) => statusByRef[c.ref.toUpperCase()] === 'validated',
  ).length;
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('pcb:components-status', {
        detail: { total: componentsTotal, validated: componentsValidated },
      }),
    );
  }, [componentsTotal, componentsValidated]);

  const setStatus = async (c: DesignComponent, status: 'validated' | 'rejected') => {
    const p = placementByRef.get(c.ref.toUpperCase());
    setBusyRef(c.ref);
    try {
      const res = await fetch('/api/pcb/components', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          components: [
            {
              reference: c.ref,
              name: c.value || c.name,
              footprint: c.footprint ?? null,
              positionX: p?.xMm ?? null,
              positionY: p?.yMm ?? null,
              rotation: p?.rotationDeg ?? 0,
              status,
            },
          ],
        }),
      });
      if (!res.ok) throw new Error();
      setStatusByRef((prev) => ({ ...prev, [c.ref.toUpperCase()]: status }));
      window.dispatchEvent(new Event('pcb:board-refresh'));
    } catch {
      // best-effort : l'aperçu garde l'état connu
    } finally {
      setBusyRef(null);
    }
  };

  if (loading && !design) {
    return (
      <div data-testid="workflow-preview" className="flex h-full min-h-0 w-full flex-col">
        <div className="text-[11px] text-muted-foreground">Chargement du résultat…</div>
      </div>
    );
  }

  const hasReport =
    !!netsReport ||
    !!moveReport ||
    persistedNets.length > 0 ||
    (mgfPhase === 'report' && !!mgfReport);
  if (!hasReport && (!generated || components.length === 0)) {
    return (
      <div data-testid="workflow-preview" className="flex h-full min-h-0 w-full flex-col">
        {s.cdcValidated && (
          <div
            className="mb-2 flex min-h-0 flex-col rounded border bg-background p-2"
            data-testid="workflow-cdc-result"
          >
            <div className="mb-1 text-xs font-semibold text-emerald-700">Résultat CDC ✓</div>
            <div className="text-[11px] text-muted-foreground">
              {s.requirementsCount} exigence(s)
            </div>
            {cdcText && (
              <div className="mt-1 min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-foreground">
                {cdcText
                  .split('\n')
                  .map((line) => line.replace(/^#{1,6}\s*/, ''))
                  .join('\n')}
              </div>
            )}
          </div>
        )}
        <div className="text-[11px] text-muted-foreground">
          Aucun résultat de pipeline : lancez la génération.
        </div>
      </div>
    );
  }

  return (
    <div data-testid="workflow-preview" className="flex h-full min-h-0 w-full flex-col">
      {moveReport ? (
        <div
          data-testid="workflow-move-report"
          className="animate-in fade-in duration-700 motion-reduce:animate-none min-h-0 flex-1 overflow-auto rounded border bg-background p-2 text-[11px]"
        >
          <div className="mb-1 text-xs font-semibold text-emerald-700">
            Déplacement {moveReport.ref} · score {moveReport.score}/100 ·{' '}
            {moveReport.decision === 'validated' ? 'validé' : 'rejeté'}
          </div>
          <div className="text-muted-foreground">
            {moveReport.from ? `(${moveReport.from.x}, ${moveReport.from.y}) → ` : ''}
            ({moveReport.to.x}, {moveReport.to.y}) mm · mode {moveReport.mode}
          </div>
          <div className="mt-1 space-y-0.5">
            {moveReport.criteria.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-2">
                <span className="shrink-0">{c.label}</span>
                <span
                  className={
                    c.score < 50 ? 'text-red-700' : c.score < 80 ? 'text-orange-600' : 'text-emerald-700'
                  }
                >
                  {c.score}/100
                </span>
                <span className="truncate text-muted-foreground" title={c.explanation}>
                  {c.explanation}
                </span>
              </div>
            ))}
          </div>
          {moveReport.ai && (
            <div className="mt-1 text-muted-foreground" data-testid="workflow-move-ai">
              Avis IA : {moveReport.ai.decision} · {moveReport.ai.score}/100 - {moveReport.ai.rationale}
            </div>
          )}
          {moveReport.suggestion && (
            <button
              type="button"
              data-testid="workflow-apply-suggestion-btn"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent('pcb:apply-move-suggestion', {
                    detail: { componentRef: moveReport.ref, suggestion: moveReport.suggestion },
                  }),
                )
              }
              className="mt-1 w-full rounded border border-primary px-2 py-1 text-primary"
            >
              Appliquer la suggestion ({moveReport.suggestion.x}, {moveReport.suggestion.y}) · score{' '}
              {moveReport.suggestion.score}
            </button>
          )}
        </div>
      ) : netsReport ? (
        <div
          data-testid="workflow-nets-report"
          className="animate-in fade-in duration-700 motion-reduce:animate-none min-h-0 flex-1 overflow-auto rounded border bg-background p-2 text-[11px]"
        >
          <div className="mb-1 text-xs font-semibold text-emerald-700">
            Nets générés{netsReport.runId ? ` · ${netsReport.runId.slice(0, 12)}` : ''}
          </div>
          {netsReport.error && <div className="text-red-700">{netsReport.error}</div>}
          {netsReport.validation && (
            <div className={netsReport.validation.ok ? 'text-emerald-700' : 'text-red-700'}>
              Validation :{' '}
              {netsReport.validation.ok
                ? 'ok'
                : `${netsReport.validation.errors.length} erreur(s)`}
            </div>
          )}
          <div className="mt-1 space-y-0.5">
            {netsReport.nets.map((n, i) => (
              <div
                key={`${n.name}-${i}`}
                className="flex items-center justify-between gap-1 border-b py-0.5"
              >
                <span className="truncate" title={`${n.name} : ${n.pins.join(', ')}`}>
                  {n.name} : {n.pins.join(', ')}{' '}
                  <span className="text-muted-foreground">({n.status ?? 'pending'})</span>
                </span>
                <span className="flex shrink-0 gap-1">
                  {n.status !== 'validated' && (
                    <button
                      type="button"
                      disabled={netBusy === n.name}
                      onClick={() => correctNet(i)}
                      title="Corriger ce net"
                      data-testid={`workflow-correct-net-${n.name}`}
                      className="rounded border border-primary px-1 text-primary disabled:opacity-50"
                    >
                      {netBusy === n.name ? '…' : '⟳'}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={n.status === 'validated' || netBusy === n.name}
                    onClick={() => setNetStatus(i, 'validated')}
                    className="rounded border border-emerald-600 px-1 text-emerald-700 disabled:opacity-50"
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    disabled={n.status === 'rejected' || netBusy === n.name}
                    onClick={() => setNetStatus(i, 'rejected')}
                    className="rounded border border-red-600 px-1 text-red-700 disabled:opacity-50"
                  >
                    ✗
                  </button>
                </span>
              </div>
            ))}
          </div>
          {netMsg && (
            <div className="mt-1 text-[11px] text-muted-foreground" data-testid="workflow-net-message">
              {netMsg}
            </div>
          )}
          {autoAdjustment && (
            <div
              className="mt-1 rounded border border-amber-300 bg-amber-50 p-1.5 text-[11px]"
              data-testid="workflow-auto-adjustment"
            >
              <div>
                Ajustement automatique : {autoAdjustment.componentRef} ({autoAdjustment.from.x},{' '}
                {autoAdjustment.from.y}) → ({autoAdjustment.to.x}, {autoAdjustment.to.y}) · score{' '}
                {autoAdjustment.score}
              </div>
              <div className="text-muted-foreground">{autoAdjustment.reason}</div>
              {autoAdjustment.applied ? (
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    data-testid="workflow-apply-adjustment-btn"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('pcb:apply-auto-adjust', {
                          detail: {
                            componentRef: autoAdjustment.componentRef,
                            to: autoAdjustment.to,
                            runId: netsReport?.runId,
                          },
                        }),
                      )
                    }
                    className="flex-1 rounded border border-emerald-600 px-2 py-1 text-emerald-700"
                  >
                    Appliquer l’ajustement
                  </button>
                  <button
                    type="button"
                    data-testid="workflow-reject-adjustment-btn"
                    onClick={() =>
                      window.dispatchEvent(
                        new CustomEvent('pcb:reject-auto-adjust', {
                          detail: {
                            componentRef: autoAdjustment.componentRef,
                            from: autoAdjustment.from,
                            runId: netsReport?.runId,
                          },
                        }),
                      )
                    }
                    className="flex-1 rounded border border-amber-600 px-2 py-1 text-amber-700"
                  >
                    Rejeter l’ajustement
                  </button>
                </div>
              ) : (
                <div className="mt-1 text-amber-700" data-testid="workflow-auto-adjustment-disabled">
                  Non appliqué (flag désactivé)
                </div>
              )}
            </div>
          )}
          <button
            type="button"
            data-testid="workflow-apply-nets-btn"
            disabled={
              netsApplyBusy ||
              !netsReport.runId ||
              !netsReport.validation?.ok ||
              !canApplyNets(netsReport.nets).ready
            }
            onClick={applyNets}
            className="mt-1 w-full rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white disabled:opacity-50"
          >
            {netsApplyBusy
              ? 'Application...'
              : `Appliquer ces nets (${canApplyNets(netsReport.nets).validatedCount} validés)`}
          </button>
          {netsApplyMsg && <div className="mt-1 text-muted-foreground">{netsApplyMsg}</div>}
        </div>
      ) : persistedNets.length > 0 ? (
        <div
          data-testid="workflow-persisted-nets"
          className="min-h-0 flex-1 overflow-auto rounded border bg-background p-2 text-[11px]"
        >
          <div className="mb-1 text-xs font-semibold text-emerald-700">
            Nets en base ({persistedNets.length})
          </div>
          {persistedNets.map((n, i) => (
            <div
              key={`${n.name}-${i}`}
              className="flex items-center justify-between gap-1 border-b py-0.5"
            >
              <span className="truncate" title={`${n.name} : ${n.pins.join(', ')}`}>
                {n.name} : {n.pins.join(', ')}
              </span>
              <span className="shrink-0 text-emerald-700">appliqué</span>
            </div>
          ))}
        </div>
      ) : mgfPhase === 'report' && mgfReport ? (
        <div
          data-testid="workflow-mgf-report"
          className="animate-in fade-in duration-700 motion-reduce:animate-none min-h-0 flex-1 overflow-auto rounded border bg-background p-2 text-[11px]"
        >
          <div className="mb-1 text-xs font-semibold text-emerald-700">
            {mgfReport.iteration > 0
              ? `Proposition #${mgfReport.iteration}`
              : 'Proposition initiale (multi-IA)'}{' '}
            · score {mgfReport.score}
          </div>
          <div className="text-[10px] text-muted-foreground">
            {mgfReport.components.length} composant(s) ·{' '}
            {mgfReport.iteration > 0
              ? `${mgfReport.ragHits.length} source(s) RAG`
              : 'RAG : non attaché au run'}
          </div>

          <div className="mt-1 border-t pt-1">
            <div className={rationaleExpanded ? '' : 'line-clamp-3'}>
              {rationaleSegments(mgfReport.rationale).map((sentence, i) => (
                <p key={i} className="mb-0.5 last:mb-0">
                  {sentence}
                </p>
              ))}
            </div>
            {rationaleSegments(mgfReport.rationale).length > 1 ||
            mgfReport.rationale.length > 160 ? (
              <button
                type="button"
                className="mt-0.5 text-[10px] text-primary"
                onClick={() => setRationaleExpanded((v) => !v)}
              >
                {rationaleExpanded ? 'Voir moins' : 'Voir plus'}
              </button>
            ) : null}
          </div>

          {mgfReport.ragHits.length > 0 && (
            <div className="mt-1 border-t pt-1">
              <div className="font-semibold">Sources RAG :</div>
              {dedupeRagHits(mgfReport.ragHits)
                .slice(0, 3)
                .map((h) => (
                  <div
                    key={`${h.title}-${h.section}`}
                    className="truncate text-muted-foreground"
                    title={`${h.title} (${h.section})`}
                  >
                    - {shortRagTitle(h.title)} ({h.section}) · {h.score.toFixed(2)}
                    {h.count > 1 ? ` ×${h.count}` : ''}
                  </div>
                ))}
            </div>
          )}

          {mgfReport.localScores && mgfReport.localScores.length > 0 && (
            <div className="mt-1 border-t pt-1">
              <div className="font-semibold">Scores par composant :</div>
              {renderLocalScores(mgfReport.localScores)}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`min-h-0 flex flex-1 flex-col transition-opacity duration-700 ${mgfPhase === 'fadingOut' ? 'opacity-0' : 'opacity-100'}`}
        >
          <div className="mb-1 text-xs font-semibold text-muted-foreground">
            Composants du résultat ({components.length})
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-1.5 overflow-auto sm:grid-cols-3">
        {components.map((c) => {
          const p = placementByRef.get(c.ref.toUpperCase());
          return (
            <div
              key={c.ref}
              data-testid={`component-card-${c.ref}`}
              className="animate-in fade-in duration-300 motion-reduce:animate-none rounded border bg-background p-1.5 text-[11px] text-foreground"
            >
              <div className="font-mono font-semibold">{c.ref}</div>
              <div className="truncate" title={c.name}>
                {c.name}
              </div>
              {c.value && <div className="text-[10px] text-muted-foreground">{c.value}</div>}
              <div className="truncate text-[10px] text-muted-foreground" title={c.footprint}>
                {c.footprint ?? '—'}
              </div>
              {(() => {
                const stock = stockByRef[c.ref.toUpperCase()];
                const inStock = typeof stock === 'number' && stock > 0;
                return (
                  <div
                    className={`text-[10px] font-medium ${inStock ? 'text-emerald-700' : 'text-red-700'}`}
                  >
                    {inStock ? `En stock (${stock})` : typeof stock === 'number' ? 'Hors stock' : 'Absent du stock'}
                  </div>
                );
              })()}
              {p && (
                <div className="text-[10px] text-muted-foreground">
                  ({p.xMm}, {p.yMm}) mm · {p.rotationDeg}°
                </div>
              )}
              <div className="mt-1 flex gap-1">
                <button
                  type="button"
                  disabled={busyRef === c.ref || statusByRef[c.ref.toUpperCase()] === 'validated'}
                  onClick={() => setStatus(c, 'validated')}
                  className="flex-1 rounded border border-emerald-600 px-1 py-0.5 text-[10px] font-medium text-emerald-700 disabled:opacity-50"
                >
                  {busyRef === c.ref
                    ? '…'
                    : statusByRef[c.ref.toUpperCase()] === 'validated'
                      ? 'Validé ✓'
                      : 'Valider'}
                </button>
                <button
                  type="button"
                  disabled={busyRef === c.ref || statusByRef[c.ref.toUpperCase()] === 'rejected'}
                  onClick={() => setStatus(c, 'rejected')}
                  className="flex-1 rounded border border-red-600 px-1 py-0.5 text-[10px] font-medium text-red-700 disabled:opacity-50"
                >
                  {busyRef === c.ref
                    ? '…'
                    : statusByRef[c.ref.toUpperCase()] === 'rejected'
                      ? 'Rejeté'
                      : 'Rejeter'}
                </button>
                <button
                  type="button"
                  data-testid={`component-reoptimize-${c.ref}`}
                  onClick={() =>
                    window.dispatchEvent(
                      new CustomEvent('pcb:reoptimize', { detail: { ref: c.ref } }),
                    )
                  }
                  title="Re-optimiser ce composant seul"
                  className="flex-1 rounded border px-1 py-0.5 text-[10px] font-medium text-primary"
                >
                  Re-optimiser
                </button>
              </div>
            </div>
          );
        })}
          </div>
        </div>
      )}
    </div>
  );
}

export default WorkflowPreview;
