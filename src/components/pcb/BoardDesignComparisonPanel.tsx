'use client';

import React from 'react';
import { diffBoardVsDesign, type BoardDesignDiff } from '@/lib/pcb/board-design-diff';
import type { Design1 } from '@/lib/pcb/design/types';

type BoardLite = {
  components: Array<{
    reference: string;
    value?: string;
    footprint?: string;
    libName?: string;
  }>;
};

export function BoardDesignComparisonPanel({ projectId }: { projectId: string }) {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [, setDesign] = React.useState<Design1 | null>(null);
  const [board, setBoard] = React.useState<BoardLite | null>(null);
  const [diff, setDiff] = React.useState<BoardDesignDiff | null>(null);
  const [designAbsent, setDesignAbsent] = React.useState(false);
  const [boardAbsent, setBoardAbsent] = React.useState(false);
  const [reloadKey, setReloadKey] = React.useState(0);

  React.useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset state before async fetch; intentional synchronous reset
    setLoading(true);
    setError(null);
    setDesignAbsent(false);
    setBoardAbsent(false);
    setDesign(null);
    setBoard(null);
    setDiff(null);

    const load = async () => {
      try {
        const [designRes, boardRes] = await Promise.all([
          fetch(`/api/pcb/design?projectId=${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
          fetch(`/api/pcb/board/render?projectId=${encodeURIComponent(projectId)}`, { cache: 'no-store' }),
        ]);
        if (cancelled) return;

        let nextDesign: Design1 | null = null;
        let nextBoard: BoardLite | null = null;

        if (designRes.status === 404) {
          setDesignAbsent(true);
        } else if (designRes.ok) {
          const json = await designRes.json();
          nextDesign = (json.design as Design1) ?? null;
          setDesign(nextDesign);
        } else {
          const json = await designRes.json().catch(() => ({}));
          setError(String(json.error || `Erreur ${designRes.status}`));
        }

        if (boardRes.status === 400 || boardRes.status === 404) {
          setBoardAbsent(true);
        } else if (boardRes.ok) {
          const json = await boardRes.json();
          nextBoard = json as BoardLite;
          setBoard(nextBoard);
        } else {
          const json = await boardRes.json().catch(() => ({}));
          setError(String(json.error || `Erreur ${boardRes.status}`));
        }

        if (nextDesign && nextBoard) {
          setDiff(diffBoardVsDesign(nextDesign, nextBoard));
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erreur de comparaison');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">Composants DESIGN1 ↔ board</span>
        <button
          type="button"
          disabled={loading}
          onClick={() => setReloadKey((value) => value + 1)}
          className="rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-50"
        >
          {loading ? 'Rechargement…' : 'Recharger la comparaison'}
        </button>
      </div>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-800">{error}</div>
      )}
      {designAbsent && (
        <div className="rounded border border-gray-200 bg-muted p-2 text-sm text-muted-foreground">
          Aucun DESIGN1 généré : impossible de comparer.
        </div>
      )}
      {boardAbsent && (
        <div className="rounded border border-gray-200 bg-muted p-2 text-sm text-muted-foreground">
          Aucun board chargé : impossible de comparer.
        </div>
      )}
      {loading && <div className="text-sm text-muted-foreground">Chargement de la comparaison…</div>}

      {diff && (
        <div className="space-y-2 text-sm">
          {diff.missing.length > 0 && (
            <div className="rounded border border-red-200 bg-red-50 p-2 text-red-800">
              <span className="font-semibold">
                Composants manquants (DESIGN1 non présents sur le board) :
              </span>{' '}
              {diff.missing.join(', ')}
            </div>
          )}
          {diff.extra.length > 0 && (
            <div className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-900">
              <span className="font-semibold">Composants non planifiés (board hors DESIGN1) :</span>{' '}
              {diff.extra.join(', ')}
            </div>
          )}
          {diff.mismatches.length > 0 && (
            <div className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-900">
              <span className="font-semibold">Divergences (même ref, valeurs différentes) :</span>{' '}
              {diff.mismatches
                .map((m) => `${m.ref}.${m.field} : ${m.designValue} ≠ ${m.boardValue}`)
                .join(' · ')}
            </div>
          )}
          {diff.missing.length === 0 && diff.extra.length === 0 && diff.mismatches.length === 0 && (
            <div className="rounded border border-green-200 bg-green-50 p-2 text-green-800">
              Board synchronisé avec DESIGN1 ({board?.components.length ?? 0} composants).
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default BoardDesignComparisonPanel;
