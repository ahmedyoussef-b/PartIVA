'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { RequirementForm } from '@/components/pcb/RequirementForm';

export default function NouveauPcbPage() {
  const searchParams = useSearchParams();
  const projectId = searchParams.get('projectId')?.trim() || undefined;

  useEffect(() => {
    console.info(
      projectId
        ? `[PCB:NOUVEAU] Reprise du CDC projet ${projectId}`
        : "[PCB:NOUVEAU] Création d'un projet vierge",
    );
  }, [projectId]);

  return (
    <div className="py-2">
      <RequirementForm key={projectId || 'new'} projectId={projectId} />
    </div>
  );
}
