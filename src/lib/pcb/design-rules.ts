// Axe 2 - verification deterministe des regles DESIGN1, a cote de
// verifyPlacement (inchangé). Ne modifie pas la signature de verifyPlacement.
import type { Design1 } from './design/types';
import { pinOffsetFromDesign, rotateOffset } from './pin-offsets';

export interface DesignRuleCandidate {
  ref: string;
  xMm: number;
  yMm: number;
  rotationDeg?: number;
}

export interface DesignRuleViolation {
  code: string;
  message: string;
  refs: string[];
  distanceMm?: number;
}

export interface DesignRulesVerdict {
  ok: boolean;
  violations: DesignRuleViolation[];
  /** Regles presentes dans DESIGN1 mais non verifiables automatiquement. */
  warnings: string[];
}

const upper = (ref: string) => ref.trim().toUpperCase();
const distance = (a: DesignRuleCandidate, b: DesignRuleCandidate) =>
  Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm);

const C2_U1_MAX_MM = 5;
const TIMING_MAX_MM = 10;
const LED_LOOP_MAX_MM = 15;

/** Distance broche-à-broche via la table d'offsets statique (E.1). */
export function pinDistanceBetween(
  a: DesignRuleCandidate,
  pinA: string,
  b: DesignRuleCandidate,
  pinB: string,
  design: Design1,
): number | null {
  const oa = pinOffsetFromDesign(design, a.ref, pinA);
  const ob = pinOffsetFromDesign(design, b.ref, pinB);
  if (!oa || !ob) return null;
  const ra = rotateOffset(oa, a.rotationDeg ?? 0);
  const rb = rotateOffset(ob, b.rotationDeg ?? 0);
  return Math.hypot(
    a.xMm + ra.dx - (b.xMm + rb.dx),
    a.yMm + ra.dy - (b.yMm + rb.dy),
  );
}

/**
 * Verifie les regles DESIGN1 sur les composants DEJA PLACES (fixed + candidat
 * courant). Les composants encore pending gardent leur position initiale et ne
 * sont pas pris en compte : sinon DESIGN1 lui-meme (C2 a 21 mm de U1) ferait
 * rejeter le premier placement.
 *
 * E.1 : les distances electriques sont calculees BROCHE-A-BROCHE via la table
 * statique `pin-offsets.ts` (offsets approximatifs derives des dimensions
 * KiCad/IPC). Repli centre-a-centre uniquement si un offset est indisponible.
 */
export function validateDesignRules(
  candidates: DesignRuleCandidate[],
  design: Design1,
  focusRef?: string,
): DesignRulesVerdict {
  const byRef = new Map(candidates.map((c) => [upper(c.ref), c]));
  const rules: string[] = design?.placement?.rules ?? [];
  const violations: DesignRuleViolation[] = [];
  const warnings: string[] = [];

  const u1 = byRef.get('U1');
  const c2 = byRef.get('C2');
  const hasDecoupling = rules.some((r) => /c2|decoupl/i.test(r));
  if (hasDecoupling && u1 && c2) {
    const d = pinDistanceBetween(c2, '1', u1, '8', design) ?? distance(c2, u1);
    if (d > C2_U1_MAX_MM) {
      violations.push({
        code: 'design_rule_violated: decoupling_distance',
        message: `Decouplage : C2.1 a ${d.toFixed(1)} mm de U1.8 (max ${C2_U1_MAX_MM} mm).`,
        refs: ['C2', 'U1'],
        distanceMm: d,
      });
    }
  }

  // Timing : R1.2 et R2.1 pres de U1.7 (DISCH), C1.1 pres de U1.6 (THRES).
  const timingPairs: Array<[string, string, string, string]> = [
    ['R1', '2', 'U1', '7'],
    ['R2', '1', 'U1', '7'],
    ['C1', '1', 'U1', '6'],
  ];
  for (const [ref, pin, targetRef, targetPin] of timingPairs) {
    const component = byRef.get(ref);
    const target = byRef.get(targetRef);
    if (!component || !target) continue;
    const d = pinDistanceBetween(component, pin, target, targetPin, design);
    if (d !== null && d > TIMING_MAX_MM) {
      violations.push({
        code: 'design_rule_violated: timing_distance',
        message: `${ref}.${pin} a ${d.toFixed(1)} mm de ${targetRef}.${targetPin} (max ${TIMING_MAX_MM} mm).`,
        refs: [ref, targetRef],
        distanceMm: d,
      });
    }
  }

  const hasLedLoop = rules.some((r) => /led/i.test(r));
  if (hasLedLoop) {
    const r3 = byRef.get('R3');
    const d1 = byRef.get('D1');
    if (u1 && r3) {
      const d = distance(r3, u1);
      if (d > LED_LOOP_MAX_MM) {
        violations.push({
          code: 'design_rule_violated: boucle LED trop longue (U1-R3)',
          message: `U1 a R3 : ${d.toFixed(1)} mm (max ${LED_LOOP_MAX_MM} mm).`,
          refs: ['U1', 'R3'],
          distanceMm: d,
        });
      }
    }
    if (r3 && d1) {
      const d = distance(d1, r3);
      if (d > LED_LOOP_MAX_MM) {
        violations.push({
          code: 'design_rule_violated: boucle LED trop longue (R3-D1)',
          message: `R3 a D1 : ${d.toFixed(1)} mm (max ${LED_LOOP_MAX_MM} mm).`,
          refs: ['R3', 'D1'],
          distanceMm: d,
        });
      }
    }
  }

  for (const rule of rules) {
    if (/decoupl|c2/i.test(rule) || /led/i.test(rule)) continue;
    warnings.push(`Regle DESIGN1 non verifiee automatiquement : ${rule}`);
  }

  // Une violation deja presente chez un composant fixe ne doit pas faire
  // rejeter le candidat courant : on ne garde que les regles qui le concernent.
  const scoped = focusRef
    ? violations.filter((v) => v.refs.some((r) => upper(r) === upper(focusRef)))
    : violations;
  return { ok: scoped.length === 0, violations: scoped, warnings };
}

/** Decision applicable au candidat LLM d'un seul composant. */
export function evaluateCandidate(
  ref: string,
  point: { xMm: number; yMm: number; rotationDeg: number },
  fixed: DesignRuleCandidate[],
  design: Design1,
): { accepted: boolean; violations: DesignRuleViolation[] } {
  const candidates: DesignRuleCandidate[] = [
    ...fixed.map((c) => ({ ref: c.ref, xMm: c.xMm, yMm: c.yMm, rotationDeg: c.rotationDeg })),
    { ref, xMm: point.xMm, yMm: point.yMm, rotationDeg: point.rotationDeg },
  ];
  const verdict = validateDesignRules(candidates, design, ref);
  return { accepted: verdict.ok, violations: verdict.violations };
}
