// D-UI-RESET-INCOMPLET — reset client unifié (localStorage + événements).
// Nettoyage client uniquement ; l'appel serveur (POST board action:reset)
// reste dans les composants appelants.
const RESET_KEYS = [
  'pcb-workflow-generated',
  'pcb-mgf-proposal',
  'pcb-mgf-applied',
  'pcb-initial-proposal',
] as const;

export function resetPcbClientState(projectId: string): void {
  if (typeof window === 'undefined') return;
  for (const key of RESET_KEYS) {
    try {
      window.localStorage.removeItem(`${key}:${projectId}`);
    } catch {
      // localStorage indisponible (SSR, mode privé) — ignorer.
    }
  }
  window.dispatchEvent(new Event('pcb:mgf-reset'));
  window.dispatchEvent(new Event('pcb:sourcing-reset'));
  window.dispatchEvent(new Event('pcb:board-refresh'));
}
