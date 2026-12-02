'use client';

import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

export function WorkspaceBackButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        console.info('[PCB:WORKSPACE] Retour vers le Studio');
        router.push('/admin/pcb/projets');
      }}
      className="inline-flex items-center gap-1.5 rounded border border-input bg-card px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted"
    >
      <ArrowLeft className="h-4 w-4" />
      Retour
    </button>
  );
}
