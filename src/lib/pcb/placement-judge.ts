// Etape D - juge de placement DETERMINISTE (aucun appel LLM).
// Combine les briques deja existantes : scores locaux, routabilite HPWL et
// regles DESIGN1. Le budget "1 appel LLM par composant" de l'etape C est
// ainsi preserve (le juge LLM est differe, decision (dm)).

import type { Design1 } from './design/types';
import type { PlacementState } from './placement-state';
import type { ComponentPoint } from './place-component';
import { synthesizeAdopted } from './place-component';
import { validateDesignRules } from './design-rules';
import { pinOffset, rotateOffset } from './pin-offsets';
import {
  computeAllLocalScores,
  estimateRoutability,
  type NetPinMapEntry,
  type PlacementCandidate,
} from './placement-verify';

export type PlacementRejectCode = 'design_rule_violated' | 'quality_rejected' | null;

export interface PlacementVerdict {
  accepted: boolean;
  score: number; // 0-100, combinaison locale + routabilite + regles
  rationale: string; // francais, sur le placement (jamais netlist/CDC)
  rejectCode: PlacementRejectCode;
  localScore: number;
  congestion: number;
  wirelengthMm: number;
}

function netsFromDesign(design: Design1): NetPinMapEntry[] {
  return design.netlist.nets.map((n) => ({
    ref: n.name,
    connections: (n.pins ?? []).map((pin) => {
      const [component, pinNumber] = String(pin).split('.');
      return { component: component ?? '', pin: pinNumber ?? '' };
    }),
  }));
}

const round = (v: number) => Math.round(v * 10) / 10;

/**
 * Juge pur d'UN candidat pour UN composant, avec les composants deja fixes
 * comme contraintes. `state` fournit le plateau et la reference initiale.
 */
export function buildPlacementVerdict(
  candidate: ComponentPoint,
  fixed: ComponentPoint[],
  design: Design1,
  state: PlacementState,
): PlacementVerdict {
  const board = state.board;
  const placed: PlacementCandidate[] = [
    ...fixed.map((p) => ({ ref: p.ref, xMm: p.xMm, yMm: p.yMm, rotationDeg: p.rotationDeg })),
    { ref: candidate.ref, xMm: candidate.xMm, yMm: candidate.yMm, rotationDeg: candidate.rotationDeg },
  ];
  const adopted = synthesizeAdopted(state, design);
  const nets = netsFromDesign(design);
  const localScores = computeAllLocalScores(placed, adopted, nets);
  const local = localScores.find((s) => s.ref.toUpperCase() === candidate.ref.toUpperCase());
  const localScore = local?.score ?? 0;
  const rout = estimateRoutability(placed, adopted, nets);
  const rules = validateDesignRules(placed, design, candidate.ref);

  const minX = board.originX;
  const minY = board.originY;
  const maxX = board.originX + board.widthMm;
  const maxY = board.originY + board.heightMm;
  const insideBoard =
    candidate.xMm >= minX && candidate.xMm <= maxX && candidate.yMm >= minY && candidate.yMm <= maxY;

  const congestionScore = Math.max(0, 100 - Math.min(100, rout.congestion * 100));
  const score = round(0.5 * localScore + 0.3 * congestionScore + 0.2 * (rules.ok ? 100 : 0));

  const nearest = fixed.length
    ? fixed
        .map((p) => ({ ref: p.ref, d: Math.hypot(p.xMm - candidate.xMm, p.yMm - candidate.yMm) }))
        .sort((a, b) => a.d - b.d)[0]!
    : null;
  const proximity = nearest
    ? `${candidate.ref} à ${round(nearest.d)} mm de ${nearest.ref}`
    : `${candidate.ref} sans composant fixé de référence`;
  const u1Fixed = nearest?.ref.toUpperCase() === 'U1'
    ? fixed.find((f) => f.ref.toUpperCase() === 'U1')
    : undefined;
  let decoupling: string | null = null;
  if (candidate.ref.toUpperCase().startsWith('C') && u1Fixed) {
    const up = rotateOffset(
      pinOffset('Package_DIP:DIP-8_W7.62mm', '8') ?? { dx: 0, dy: 0 },
      u1Fixed.rotationDeg,
    );
    const cp = rotateOffset(
      pinOffset('Capacitor_THT:C_Disc_D5.0mm_W2.5mm_P5.00mm', '1') ?? { dx: 0, dy: 0 },
      candidate.rotationDeg,
    );
    const pinGap = Math.hypot(
      u1Fixed.xMm + up.dx - (candidate.xMm + cp.dx),
      u1Fixed.yMm + up.dy - (candidate.yMm + cp.dy),
    );
    if (pinGap <= 5) decoupling = 'découplage respecté';
  }
  const overlap = local?.reasons?.some((r) => /chevauche/i.test(r)) ? 'chevauchement détecté' : 'aucun chevauchement';

  let rejectCode: PlacementRejectCode = null;
  let rationale: string;
  if (!rules.ok) {
    rejectCode = 'design_rule_violated';
    rationale = `${rules.violations.map((v) => `${v.code} — ${v.message}`).join(' ; ')} ; ${proximity}, ${overlap}.`;
  } else if (!insideBoard) {
    rejectCode = 'quality_rejected';
    rationale = `${candidate.ref} hors du cadre ${board.widthMm} × ${board.heightMm} mm (${candidate.xMm}, ${candidate.yMm}) ; ${proximity}.`;
  } else if (localScore < 40 || rout.congestion > 0.8) {
    rejectCode = 'quality_rejected';
    rationale = `score géométrique ${localScore}/100, congestion ${round(rout.congestion * 100)} % ; ${proximity}, ${overlap}, HPWL ${round(rout.totalWirelengthMm)} mm.`;
  } else {
    const parts = [proximity, decoupling, overlap, `score ${score}/100`, `HPWL ${round(rout.totalWirelengthMm)} mm`].filter(Boolean);
    rationale = `${parts.join(', ')} — placement accepté.`;
  }

  return {
    accepted: rejectCode === null,
    score,
    rationale,
    rejectCode,
    localScore,
    congestion: round(rout.congestion),
    wirelengthMm: round(rout.totalWirelengthMm),
  };
}
