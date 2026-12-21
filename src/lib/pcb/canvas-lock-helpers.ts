// D-UI-RESET-INCOMPLET — helpers lecture verrou/proposal localStorage (testables node).
export function readPlacementLocked(projectId: string | undefined): boolean {
  if (!projectId || typeof window === 'undefined') return false;
  try {
    return !!window.localStorage.getItem(`pcb-mgf-applied:${projectId}`);
  } catch {
    return false;
  }
}

export function readProposalParam(projectId: string | undefined): string | null {
  if (!projectId || typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(`pcb-mgf-proposal:${projectId}`);
  } catch {
    return null;
  }
}
