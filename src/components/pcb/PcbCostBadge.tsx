'use client';

import { usePcbLiveState } from './PcbLiveStateProvider';

/** E6 (0a) : coût BOM (initial, serveur) + fabrication estimée (client). */
export function PcbCostBadge() {
  const { costBom, costFab } = usePcbLiveState();

  return (
    <span className="text-right text-sm font-semibold text-muted-foreground">
      <span className="block" data-testid="pcb-cost-bom">
        {costBom
          ? costBom.currency === 'EUR'
            ? `BOM : ${(costBom.total * 3.3).toFixed(2)} DT (≈${costBom.total.toFixed(2)} EUR @3,3)`
            : `BOM : ${costBom.total.toFixed(2)} ${costBom.currency}`
          : 'BOM : —'}
      </span>
      <span className="block" data-testid="pcb-cost-fab">
        {costFab && costFab.ok && typeof costFab.price === 'number'
          ? `Fabrication : ${costFab.price.toFixed(2)} USD (JLCPCB estimé)`
          : 'Fabrication : —'}
      </span>
    </span>
  );
}

export default PcbCostBadge;
