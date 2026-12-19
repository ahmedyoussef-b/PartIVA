'use client';

import React from 'react';

type HealthResponse = {
  ok: true;
  board: {
    inDb: boolean;
    onDisk: boolean;
    footprints: number;
    tracks: number;
    status: 'absent' | 'db_only' | 'loaded' | 'missing_on_disk';
  };
  drc: { violations: number; compliant: boolean; status: 'ok' | 'warnings' | 'errors' };
  routing: {
    attempts: number;
    lastTracks: number | null;
    lastViolations: number | null;
    status: 'pending' | 'ok' | 'warnings';
  };
  design1: { status: 'synced' | 'desynced' | 'absent' };
};

type BadgeState = 'done' | 'warning' | 'error' | 'neutral';

const BADGE_BASE = 'rounded-full px-2 py-0.5 text-[11px] font-medium';

const STATE_CLASSES: Record<BadgeState, string> = {
  done: 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-700',
  warning: 'border border-amber-500/30 bg-amber-500/15 text-amber-700',
  error: 'border border-red-200 bg-red-50 text-red-700',
  neutral: 'border border-border bg-muted text-muted-foreground',
};

function Badge({
  testId,
  state,
  label,
}: {
  testId: string;
  state: BadgeState;
  label: string;
}) {
  return (
    <span data-testid={testId} data-state={state} className={`${BADGE_BASE} ${STATE_CLASSES[state]}`}>
      {label}
    </span>
  );
}

function boardBadge(status: HealthResponse['board']['status']): {
  state: BadgeState;
  label: string;
} {
  switch (status) {
    case 'loaded':
      return { state: 'done', label: 'Board chargé' };
    case 'missing_on_disk':
      return { state: 'error', label: 'Board en BDD, fichier absent' };
    case 'db_only':
      return { state: 'warning', label: 'Board non référencé' };
    default:
      return { state: 'neutral', label: 'Board absent' };
  }
}

function drcBadge(drc: HealthResponse['drc']): { state: BadgeState; label: string } {
  switch (drc.status) {
    case 'ok':
      return { state: 'done', label: 'DRC : 0' };
    case 'errors':
      return { state: 'error', label: `DRC : ${drc.violations} erreur(s)` };
    default:
      return { state: 'warning', label: 'DRC : non conforme' };
  }
}

function routingBadge(routing: HealthResponse['routing']): {
  state: BadgeState;
  label: string;
} {
  switch (routing.status) {
    case 'ok':
      return { state: 'done', label: 'Routage : ok' };
    case 'pending':
      return { state: 'neutral', label: 'Routage : pending' };
    default:
      return {
        state: 'warning',
        label: `Routage : ${routing.lastViolations ?? '?'} violation(s)`,
      };
  }
}

function design1Badge(status: HealthResponse['design1']['status']): {
  state: BadgeState;
  label: string;
} {
  switch (status) {
    case 'synced':
      return { state: 'done', label: 'DESIGN1 synchronisé' };
    case 'desynced':
      return { state: 'warning', label: 'DESIGN1 désynchronisé' };
    default:
      return { state: 'neutral', label: 'DESIGN1 absent' };
  }
}

export function BoardHealthBadges({ projectId }: { projectId: string }) {
  const [data, setData] = React.useState<HealthResponse | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset state before async fetch; intentional synchronous reset
    setData(null);
    setError(null);
    setLoading(true);

    const load = async () => {
      try {
        const res = await fetch(`/api/pcb/projects/${projectId}/health`, { cache: 'no-store' });
        if (cancelled) return;
        if (!res.ok) {
          setError(`Erreur ${res.status}`);
          return;
        }
        const json = (await res.json()) as HealthResponse;
        if (!cancelled) setData(json);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Erreur de chargement');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return (
    <div data-testid="board-health-badges" className="flex flex-wrap items-center gap-1.5">
      {loading ? (
        <span className="text-xs text-muted-foreground">Santé…</span>
      ) : error ? (
        <Badge testId="badge-health-error" state="error" label="Santé board indisponible" />
      ) : data ? (
        <>
          <Badge testId="badge-board" {...boardBadge(data.board.status)} />
          <Badge testId="badge-drc" {...drcBadge(data.drc)} />
          <Badge testId="badge-routing" {...routingBadge(data.routing)} />
          <Badge testId="badge-design1" {...design1Badge(data.design1.status)} />
        </>
      ) : null}
    </div>
  );
}

export default BoardHealthBadges;
