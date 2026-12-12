'use client';

import { useEffect } from 'react';
import { createKicadFile } from '@/lib/pcb/client/kicad-file';

/**
 * Dès l'accès à la page : si le projet n'a pas de fichier KiCad référencé,
 * en crée un (plateau vide) puis rafraîchit le canvas. Best-effort : en cas
 * d'échec, le canvas affiche l'erreur (panneau A3).
 */
export function EnsureBoard({ projectId }: { projectId: string }) {
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const status = (await fetch(`/api/pcb/projects/${projectId}/board/status`)
          .then((r) => r.json())
          .catch(() => null)) as { inDb?: boolean } | null;
        if (cancelled || status?.inDb) return;
        await createKicadFile(projectId);
        if (!cancelled) window.dispatchEvent(new Event('pcb:board-refresh'));
      } catch {
        // best-effort : le canvas affichera l'erreur le cas échéant
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return null;
}
