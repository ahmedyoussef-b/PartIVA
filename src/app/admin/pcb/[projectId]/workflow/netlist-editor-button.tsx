'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { NetlistEditorModal } from '@/components/pcb/NetlistEditorModal';

export function NetlistEditorButton({ projectId }: { projectId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="w-full rounded border border-border bg-background px-3 py-2 text-left text-xs text-foreground hover:bg-muted"
        onClick={() => setOpen(true)}
      >
        {'?diter la Netlist (legacy)'}
      </button>
      {open && (
        <NetlistEditorModal
          projectId={projectId}
          onClose={() => setOpen(false)}
          onSaved={() => {
            window.dispatchEvent(new Event('pcb:board-refresh'));
            router.refresh();
          }}
        />
      )}
    </>
  );
}
