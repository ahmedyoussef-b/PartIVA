'use client';

import { useCallback, useEffect, useState } from 'react';
import type { PriceTotal } from '@/lib/pcb/price-total';

interface BomPayload extends PriceTotal {
  ok: boolean;
  validatedCount: number;
  totalComponents: number;
}

/**
 * Compteur de coût du workflow Layout PCB 1 : somme des prix des composants
 * validés, rafraîchie par polling (3 s) comme PcbLiveStateProvider, et à chaque
 * événement pcb:board-refresh. Lecture seule.
 */
export function WorkflowCostCounter({ projectId }: { projectId: string }) {
  const [bom, setBom] = useState<BomPayload | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/pcb/projects/${projectId}/bom`, { cache: 'no-store' });
      if (!res.ok) {
        setUnavailable(true);
        return;
      }
      const data = (await res.json()) as BomPayload;
      if (data.ok) {
        setBom(data);
        setUnavailable(false);
      }
    } catch {
      setUnavailable(true);
    }
  }, [projectId]);

  useEffect(() => {
    // Le setState arrive après le fetch asynchrone, pas pendant le rendu.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    const interval = window.setInterval(() => void refresh(), 3000);
    const onBoardChange = () => void refresh();
    window.addEventListener('pcb:board-refresh', onBoardChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pcb:board-refresh', onBoardChange);
    };
  }, [refresh]);

  let label = 'Coût BOM : …';
  if (unavailable) label = 'Coût BOM : indisponible';
  else if (bom) {
    const amount =
      bom.currency === 'EUR'
        ? `${(bom.total * 3.3).toFixed(2)} DT (≈${bom.total.toFixed(2)} EUR)`
        : `${bom.total.toFixed(2)} ${bom.currency}`;
    label = `Coût BOM : ${amount}`;
  }

  return (
    <span
      data-testid="workflow-cost-counter"
      title={
        bom
          ? `${bom.pricedCount}/${bom.lineCount} composant(s) validé(s) valorisé(s)${
              bom.unpriced.length ? ` — sans prix : ${bom.unpriced.join(', ')}` : ''
            }`
          : 'Somme des prix des composants validés'
      }
      className="rounded-full border border-border bg-card px-3 py-1.5 font-mono text-[11px] whitespace-nowrap text-foreground"
    >
      {label}
      {bom && bom.validatedCount > 0 ? (
        <span className="ml-1.5 text-muted-foreground">
          · {bom.validatedCount} comp.
          {bom.pricedCount < bom.lineCount ? ` (${bom.pricedCount}/${bom.lineCount} valorisé)` : ''}
        </span>
      ) : null}
    </span>
  );
}

export default WorkflowCostCounter;
