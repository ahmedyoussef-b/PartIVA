'use client';

import { useEffect } from 'react';
import { RequirementForm } from '@/components/pcb/RequirementForm';

export default function NouveauPcbPage() {
  useEffect(() => {
    console.info("[PCB:NOUVEAU] Création d'un projet vierge");
  }, []);

  return (
    <div className="py-2">
      <RequirementForm />
    </div>
  );
}
