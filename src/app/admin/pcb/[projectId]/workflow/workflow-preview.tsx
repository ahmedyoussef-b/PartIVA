'use client';

import { usePcbLiveState } from '@/components/pcb/PcbLiveStateProvider';

/**
 * Aperçu contextuel de l'étape courante (carte du bas, volet gauche).
 * Suit `nextActionId` fourni par PcbLiveStateProvider (polling 3 s).
 */
export function WorkflowPreview() {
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
      title = 'Aperçu vérifications';
      rows.push(['Conforme', s.compliant ? 'oui' : 'non'], ['Violations DRC', String(s.drcViolations)]);
  }
  rows.push([
    'Fichier KiCad',
    s.kicadFilePath ? (s.onDisk ? 'présent' : 'absent du disque') : 'non référencé',
  ]);

  return (
    <div data-testid="workflow-preview" className="w-full">
      <div className="mb-1 text-xs font-semibold text-muted-foreground">{title}</div>
      <dl className="space-y-0.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-2">
            <dt>{k}</dt>
            <dd className="font-mono text-foreground">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default WorkflowPreview;
