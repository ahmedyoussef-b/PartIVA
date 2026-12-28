'use client';

import { useState } from 'react';
import { ComponentSourcingPanel } from '@/components/pcb/ComponentSourcingPanel';

export function LegacySourcingPanel({
  projectId,
  cdcValidated,
}: {
  projectId: string;
  cdcValidated: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-md border border-border bg-background/60">
      <button
        type="button"
        className="w-full px-2 py-2 text-left text-xs font-medium text-foreground hover:bg-muted"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {open ? 'Masquer' : 'Ouvrir'} le panneau Sourcing & Routage (legacy)
      </button>
      {open && (
        <div className="space-y-2 border-t border-border p-2">
          <div className="text-[11px] text-amber-700">
            Flux legacy distinct du flux MGF : derni?re action utilisateur prioritaire (D7).
            Utiliser en d?pannage/avanc?.
          </div>
          <ComponentSourcingPanel projectId={projectId} cdcValidated={cdcValidated} />
        </div>
      )}
    </div>
  );
}
