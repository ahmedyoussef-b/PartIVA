'use client';

import { useEffect, useState } from 'react';
import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';

type BoardComponentLite = {
  reference: string;
  value?: string;
  status?: string;
  stock?: number | null;
  footprint?: string;
  x?: number;
  y?: number;
  rotation?: number;
};
type BoardLite = { components?: BoardComponentLite[] };

/**
 * Aperçu contextuel (carte du bas, volet gauche).
 * - Si des composants existent réellement sur le board : petites cartes par composant
 *   (statut/stock), re-fetch à chaque changement d'étape ou événement `pcb:board-refresh`.
 * - Sinon : résultat du CDC (si validé) + aperçu de l'étape courante.
 */
export function WorkflowPreview({ projectId, cdcText = '' }: { projectId: string; cdcText?: string }) {
  const { state: s } = usePcbLiveState();
  const [board, setBoard] = useState<BoardLite | null>(null);
  const [busyRef, setBusyRef] = useState<string | null>(null);

  const setStatus = async (c: BoardComponentLite, status: 'validated' | 'rejected') => {
    setBusyRef(c.reference);
    try {
      const res = await fetch('/api/pcb/components', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId,
          components: [
            {
              reference: c.reference,
              name: c.value || c.reference,
              symbol: c.footprint ?? null,
              footprint: c.footprint ?? null,
              positionX: c.x ?? null,
              positionY: c.y ?? null,
              rotation: c.rotation ?? 0,
              status,
            },
          ],
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
      window.dispatchEvent(new Event('pcb:board-refresh'));
    } catch {
      // best-effort : l'aperçu garde l'état connu
    } finally {
      setBusyRef(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch(
          `/api/pcb/board/render?projectId=${encodeURIComponent(projectId)}`,
          { cache: 'no-store' },
        );
        if (!res.ok) return;
        const json = (await res.json()) as BoardLite;
        if (!cancelled) setBoard(json);
      } catch {
        // best-effort : le panneau garde le dernier état connu
      }
    };
    void load();
    // Même cadence que PcbLiveStateProvider (3 s) : l'aperçu suit les cartes de droite
    // (une validation de statut ne change pas forcément nextActionId).
    const interval = window.setInterval(() => void load(), 3000);
    const handler = () => void load();
    window.addEventListener('pcb:board-refresh', handler);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener('pcb:board-refresh', handler);
    };
  }, [projectId]);

  const components = board?.components ?? [];
  // Ne pas anticiper : les composants ne s'affichent qu'une fois la génération réellement faite
  // (vérité BDD via wizard-state), pas sur un board résiduel.
  const generationDone = s.componentsCount > 0;

  if (generationDone && components.length > 0) {
    return (
      <div data-testid="workflow-preview" className="flex h-full min-h-0 w-full flex-col">
        <div className="mb-1 text-xs font-semibold text-muted-foreground">
          Composants générés ({components.length})
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-1.5 overflow-auto sm:grid-cols-3">
          {components.map((c) => (
            <div
              key={c.reference}
              data-testid={`component-card-${c.reference}`}
              className={`rounded border p-1.5 text-[11px] ${
                c.status === 'validated'
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : c.status === 'rejected'
                    ? 'border-red-300 bg-red-50 text-red-800'
                    : 'bg-background text-foreground'
              }`}
            >
              <div className="font-mono font-semibold">{c.reference}</div>
              <div className="truncate" title={c.value}>
                {c.value || '—'}
              </div>
              <div className="text-[10px] text-muted-foreground">
                {c.status ?? 'proposed'}
                {typeof c.stock === 'number' ? ` · stock ${c.stock}` : ''}
              </div>
              <div className="mt-1 flex gap-1">
                <button
                  type="button"
                  disabled={busyRef !== null}
                  onClick={() => setStatus(c, 'validated')}
                  className="flex-1 rounded border border-emerald-600 px-1 py-0.5 text-[10px] font-medium text-emerald-700 disabled:opacity-50"
                >
                  Valider
                </button>
                <button
                  type="button"
                  disabled={busyRef !== null}
                  onClick={() => setStatus(c, 'rejected')}
                  className="flex-1 rounded border border-red-600 px-1 py-0.5 text-[10px] font-medium text-red-700 disabled:opacity-50"
                >
                  Rejeter
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  let title = 'Aperçu';
  const rows: Array<[string, string]> = [];
  switch (s.nextActionId) {
    case 'analyze':
      title = 'Aperçu CDC';
      rows.push(['CDC validé', s.cdcValidated ? 'oui' : 'non'], ['Exigences', String(s.requirementsCount)]);
      break;
    case 'components':
      title = 'Aperçu composants';
      rows.push(['Proposés', String(s.proposedComponents)], ['Persistés', String(s.persistedComponents)]);
      break;
    case 'nets':
      title = 'Aperçu nets';
      rows.push(['Nets', String(s.netsCount)], ['Heuristiques', String(s.heuristicNets)]);
      break;
    case 'place':
      title = 'Aperçu placement';
      rows.push(['Footprints', String(s.footprints)], ['Plateau', `${s.boardWidthMm} × ${s.boardHeightMm} mm`]);
      break;
    case 'route':
      title = 'Aperçu routage';
      rows.push(['Pistes', String(s.tracks)], ['Zones', String(s.zones)]);
      break;
    default:
      title = '';
  }

  return (
    <div data-testid="workflow-preview" className="flex h-full min-h-0 w-full flex-col">
      {s.cdcValidated && (
        <div
          className="mb-2 flex h-full min-h-0 flex-col rounded border bg-background p-2"
          data-testid="workflow-cdc-result"
        >
          <div className="mb-1 text-xs font-semibold text-emerald-700">Résultat CDC ✓</div>
          <div className="text-[11px] text-muted-foreground">{s.requirementsCount} exigence(s)</div>
          {cdcText ? (
            <div className="mt-1 min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words font-sans text-xs leading-relaxed text-foreground">
              {cdcText
                .split('\n')
                .map((line) => line.replace(/^#{1,6}\s*/, ''))
                .join('\n')}
            </div>
          ) : (
            <div className="mt-1 text-[11px] text-muted-foreground">Texte CDC indisponible.</div>
          )}
        </div>
      )}
      {title && <div className="mb-1 text-xs font-semibold text-muted-foreground">{title}</div>}
      {rows.length > 0 && (
        <dl className="space-y-0.5">
          {rows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-2">
              <dt>{k}</dt>
              <dd className="font-mono text-foreground">{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

export default WorkflowPreview;
