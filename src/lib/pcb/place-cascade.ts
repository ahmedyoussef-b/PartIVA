// Correction 2 - cascade de re-validation apres Re-optimiser <ref>.
// Quand un composant reference (U1) bouge, les composants deja fixes qui
// dependent de lui (regles electriques E.1) sont verifies et replaces si
// leur distance depasse le seuil. Les rationales sont recalculees.

import type { Design1 } from './design/types';
import type { PlacementState } from './placement-state';
import { pinDistanceBetween } from './design-rules';
import { componentByRef, markFixed } from './place-component';
import { pinOffset, rotateOffset } from './pin-offsets';

export interface DependencyRule {
  ref: string;
  pin: string;
  movedPin: string;
  maxMm: number;
}

/** Dependances electriques du IC de reference (E.1). */
export const U1_DEPENDENCIES: DependencyRule[] = [
  { ref: 'R1', pin: '2', movedPin: '7', maxMm: 10 },
  { ref: 'R2', pin: '1', movedPin: '7', maxMm: 10 },
  { ref: 'C1', pin: '1', movedPin: '6', maxMm: 10 },
  { ref: 'C2', pin: '1', movedPin: '8', maxMm: 5 },
];

export interface CascadeChange {
  ref: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  rationale: string;
}

export interface CascadeResult {
  state: PlacementState;
  changed: CascadeChange[];
  violations: string[];
}

function footprintOf(design: Design1, ref: string): string {
  return (
    design.netlist.components.find(
      (c) => c.ref.trim().toUpperCase() === ref.trim().toUpperCase(),
    )?.footprint ?? ''
  );
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Re-valide et, si besoin, replace les dependants d'un composant re-optimise. */
export function revalidateDependents(
  state: PlacementState,
  movedRef: string,
  design: Design1,
): CascadeResult {
  const result: CascadeResult = { state, changed: [], violations: [] };
  if (movedRef.trim().toUpperCase() !== 'U1') return result;
  const moved = componentByRef(state, 'U1');
  if (!moved || moved.status !== 'fixed') return result;

  const b = state.board;
  const clampX = (v: number) => Math.min(Math.max(v, b.originX + 2), b.originX + b.widthMm - 2);
  const clampY = (v: number) => Math.min(Math.max(v, b.originY + 2), b.originY + b.heightMm - 2);

  for (const rule of U1_DEPENDENCIES) {
    const dep = componentByRef(result.state, rule.ref);
    if (!dep || dep.status !== 'fixed') continue;
    const toCandidate = (c: typeof dep) => ({
      ref: c.ref,
      xMm: c.x,
      yMm: c.y,
      rotationDeg: c.rotation,
    });
    const gap = pinDistanceBetween(toCandidate(dep), rule.pin, toCandidate(moved), rule.movedPin, design);
    if (gap !== null && gap <= rule.maxMm) {
      const rationale = `cascade_revalidated : ${rule.ref} conforme (distance pins ${gap.toFixed(1)} mm <= ${rule.maxMm} mm).`;
      if (dep.rationale !== rationale) {
        const next = {
          ...result.state,
          components: result.state.components.map((c) =>
            c.ref === dep.ref ? { ...c, rationale } : c,
          ),
        };
        result.state = next;
        result.changed.push({
          ref: rule.ref,
          from: { x: dep.x, y: dep.y },
          to: { x: dep.x, y: dep.y },
          rationale,
        });
      }
      continue;
    }

    result.violations.push(`${rule.ref}.${rule.pin} à ${gap?.toFixed(1) ?? '?'} mm de ${movedRef}.${rule.movedPin} (max ${rule.maxMm} mm)`);

    const movedOffset = rotateOffset(
      pinOffset(footprintOf(design, 'U1'), rule.movedPin) ?? { dx: 0, dy: 0 },
      moved.rotation,
    );
    const depOffset = rotateOffset(
      pinOffset(footprintOf(design, rule.ref), rule.pin) ?? { dx: 0, dy: 0 },
      dep.rotation,
    );
    const targetPin = { x: moved.x + movedOffset.dx, y: moved.y + movedOffset.dy };
    const base = { x: targetPin.x - depOffset.dx, y: targetPin.y - depOffset.dy };
    // Offset de 2 mm : les broches ne doivent pas etre exactement
    // superposees (court-circuit), tout en restant bien sous le seuil.
    const options = [
      { x: base.x + 2, y: base.y },
      { x: base.x, y: base.y + 2 },
      { x: base.x - 2, y: base.y },
      { x: base.x, y: base.y - 2 },
      base,
    ];
    const chosen = options[0]!;
    const point = {
      xMm: round2(clampX(chosen.x)),
      yMm: round2(clampY(chosen.y)),
      rotationDeg: dep.rotation,
    };
    const rationale = `cascade_revalidated : ${rule.ref} replacé après déplacement de ${movedRef} (distance pins ${gap?.toFixed(1) ?? '?'} mm > ${rule.maxMm} mm).`;
    result.state = markFixed(result.state, rule.ref, point, 70, rationale, false);
    result.changed.push({
      ref: rule.ref,
      from: { x: dep.x, y: dep.y },
      to: { x: point.xMm, y: point.yMm },
      rationale,
    });
  }
  return result;
}
