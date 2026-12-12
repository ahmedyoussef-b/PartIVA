'use client';

import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';

/**
 * Aperçu contextuel de l'étape courante (carte du bas, volet gauche).
 * Suit `nextActionId` fourni par PcbLiveStateProvider (polling 3 s).
 */
export function WorkflowPreview({ cdcText = '' }: { cdcText?: string }) {
  const { state: s } = usePcbLiveState();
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
    <div data-testid="workflow-preview" className="w-full">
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
