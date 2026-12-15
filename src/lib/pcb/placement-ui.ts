// Correctif UI (nextRef / compteur) : dériver l'affichage de l'état réel des
// composants (fixed/pending), pas de currentIndex (non avancé par Re-optimiser).
import type { PlacementState } from './placement-state';

const upper = (ref: string) => ref.trim().toUpperCase();

/** Premier composant encore pending dans l'ordre électrique, ou null. */
export function nextPendingRef(state: PlacementState | null): string | null {
  if (!state) return null;
  for (const ref of state.order) {
    const component = state.components.find((c) => upper(c.ref) === upper(ref));
    if (component && component.status === 'pending') return component.ref;
  }
  return null;
}

/** Progression = nombre de fixed / total, indépendamment de currentIndex. */
export function placementProgress(state: PlacementState | null): {
  fixed: number;
  total: number;
  label: string;
} {
  const total = state?.components.length ?? 0;
  const fixed = state ? state.components.filter((c) => c.status === 'fixed').length : 0;
  return { fixed, total, label: `${fixed}/${total}` };
}
