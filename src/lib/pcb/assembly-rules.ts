import type { Design1 } from './design/types';
import type { PlacementState } from './placement-state';
import { boxesOverlap, PLACEMENT_CLEARANCE_MM } from './placement-verify';
import { resolveFootprintSize } from './footprint-size-resolver';

export type AssemblySeverity = 'error' | 'warning' | 'info';

export interface AssemblyRuleResult {
  rule: string;
  ok: boolean;
  severity: AssemblySeverity;
  message: string;
  details?: Record<string, unknown>;
  needs_review?: boolean;
}

export interface AssemblyEvaluation {
  results: AssemblyRuleResult[];
  globalOk: boolean;
  unknowns: string[];
}

type Comp = { ref: string; xMm: number; yMm: number; rotationDeg: number; footprint?: string; side?: 'top' | 'bottom' };

const upper = (v: string) => v.trim().toUpperCase();
const MIL_TO_MM = 0.0254;

export const EDGE_CLEARANCE_MIL = { connector: 125, tht: 25, smd: 10 } as const;

function normalizeDeg(v: number): number {
  const n = ((Math.round(v) % 360) + 360) % 360;
  return n;
}

function isConnector(ref: string, footprint = ''): boolean {
  return /^(J|P|CN|CONN)\d*/i.test(ref.trim()) || /pinheader|connector|usb|jack|terminal/i.test(footprint);
}
function isTHT(footprint = ''): boolean {
  return /dip|axial|pinheader|to-220|to-92|through|tht/i.test(footprint);
}
function isSMD(footprint = ''): boolean {
  return /smd|qfp|qfn|sot|soic|bga|0402|0603|0805|1206|lga/i.test(footprint);
}
function isTwoPadPassive(ref: string, footprint = ''): boolean {
  return /^[RC]\d+/i.test(ref.trim()) || /0603|0805|1206|0402|c_disc|led|diode|resistor|capacitor/i.test(footprint);
}

function compsFromState(state: PlacementState, design?: Design1): Comp[] {
  const fpByRef = new Map<string, string>();
  const sideByRef = new Map<string, 'top' | 'bottom'>();
  for (const c of design?.netlist?.components ?? []) fpByRef.set(upper(c.ref), c.footprint ?? '');
  for (const c of design?.placement?.components ?? []) sideByRef.set(upper(c.ref), c.side);
  return (state.components ?? [])
    .filter((c) => c.status === 'fixed' || c.status === 'pending')
    .map((c) => ({
      ref: c.ref,
      xMm: c.x,
      yMm: c.y,
      rotationDeg: c.rotation ?? 0,
      footprint: fpByRef.get(upper(c.ref)) ?? '',
      side: sideByRef.get(upper(c.ref)) ?? 'top',
    }));
}

function boardEdges(board: PlacementState['board']) {
  return {
    minX: board.originX,
    maxX: board.originX + board.widthMm,
    minY: board.originY,
    maxY: board.originY + board.heightMm,
  };
}

export function checkOrientation(comps: Comp[]): AssemblyRuleResult {
  const bad = comps.filter((c) => ![0, 90, 180, 270].includes(normalizeDeg(c.rotationDeg)));
  if (bad.length === 0) {
    return {
      rule: 'orientation_coherente',
      ok: true,
      severity: 'info',
      message: `Orientation cohérente: ${comps.length} composant(s) à 0/90/180/270°.`,
      details: { checked: comps.length },
    };
  }
  return {
    rule: 'orientation_coherente',
    ok: false,
    severity: 'warning',
    message: `Orientation non normalisée pour ${bad.map((c) => c.ref).join(', ')} (attendu 0/90/180/270°).`,
    details: { refs: bad.map((c) => ({ ref: c.ref, rotationDeg: c.rotationDeg })) },
  };
}

export function checkBoardClearance(comps: Comp[], board: PlacementState['board']): AssemblyRuleResult {
  const e = boardEdges(board);
  const violations: Array<Record<string, unknown>> = [];
  const unknowns: string[] = [];
  for (const c of comps) {
    const kind = isConnector(c.ref, c.footprint) ? 'connector' : isTHT(c.footprint) ? 'tht' : isSMD(c.footprint) ? 'smd' : 'unknown';
    const requiredMil = kind === 'connector' ? EDGE_CLEARANCE_MIL.connector : kind === 'tht' ? EDGE_CLEARANCE_MIL.tht : kind === 'smd' ? EDGE_CLEARANCE_MIL.smd : null;
    const distMm = Math.min(c.xMm - e.minX, e.maxX - c.xMm, c.yMm - e.minY, e.maxY - c.yMm);
    if (requiredMil == null) {
      unknowns.push(c.ref);
      continue;
    }
    const requiredMm = requiredMil * MIL_TO_MM;
    // Sans géométrie courtyard/pad, on vérifie la distance centre-bord (conservateur insuffisant => needs_review).
    if (distMm < requiredMm) {
      violations.push({ ref: c.ref, kind, distCenterToEdgeMm: Number(distMm.toFixed(3)), requiredMm: Number(requiredMm.toFixed(3)), requiredMil });
    }
  }
  if (violations.length > 0) {
    return {
      rule: 'clearance_bord',
      ok: false,
      severity: 'error',
      message: `Clearance bord insuffisante (centre-bord) pour ${violations.map((v) => v.ref).join(', ')}.`,
      details: { violations, unknownRefs: unknowns, basis: 'center-to-edge (no courtyard geometry)' },
      needs_review: true,
    };
  }
  return {
    rule: 'clearance_bord',
    ok: unknowns.length === 0,
    severity: unknowns.length === 0 ? 'info' : 'warning',
    message: unknowns.length === 0
      ? `Clearance bord OK (contrôle centre-bord) pour ${comps.length} composant(s).`
      : `Clearance bord partielle: ${unknowns.length} composant(s) de type inconnu (needs_review).`,
    details: { checked: comps.length, unknownRefs: unknowns, basis: 'center-to-edge (no courtyard geometry)' },
    needs_review: unknowns.length > 0,
  };
}

export function checkCourtyard(comps: Comp[]): AssemblyRuleResult {
  // Verification bbox/clearance basee sur tailles estimees (THT connus + defaut).
  const collisions: Array<Record<string, unknown>> = [];
  for (let i = 0; i < comps.length; i++) {
    for (let j = i + 1; j < comps.length; j++) {
      const a = comps[i]!, b = comps[j]!;
      const sa = resolveFootprintSize(a.footprint);
      const sb = resolveFootprintSize(b.footprint);
      const overlap = boxesOverlap(
        { xMm: a.xMm, yMm: a.yMm, ...sa },
        { xMm: b.xMm, yMm: b.yMm, ...sb },
        PLACEMENT_CLEARANCE_MM,
      );
      if (overlap) {
        collisions.push({
          a: a.ref,
          b: b.ref,
          centerDistanceMm: Number(Math.hypot(a.xMm - b.xMm, a.yMm - b.yMm).toFixed(3)),
          boxA: sa,
          boxB: sb,
        });
      }
    }
  }
  return {
    rule: 'courtyard_ipc7351_level_b',
    ok: collisions.length === 0,
    severity: collisions.length > 0 ? 'error' : 'info',
    message: collisions.length > 0
      ? `Collision bbox/clearance detectee: ${collisions.map((c) => `${c.a}/${c.b}`).join(', ')}.`
      : 'Aucun chevauchement bbox/clearance detecte (verification basee sur tailles estimees).',
    details: { collisions, requiredClearanceMm: PLACEMENT_CLEARANCE_MM, basis: 'bbox-overlap + clearance (estimated sizes)' },
    needs_review: collisions.length > 0,
  };
}

export function checkTHT(comps: Comp[], board: PlacementState['board']): AssemblyRuleResult {
  const e = boardEdges(board);
  const thts = comps.filter((c) => isTHT(c.footprint) || isConnector(c.ref, c.footprint));
  if (thts.length === 0) {
    return { rule: 'tht_perpendiculaire_bord', ok: true, severity: 'info', message: 'Aucun composant THT/connecteur détecté.', details: { checked: 0 } };
  }
  // Heuristique déterministe: connecteurs doivent être proches d'un bord (perpendiculaire/accès bord).
  const issues: Array<Record<string, unknown>> = [];
  for (const c of thts.filter((x) => isConnector(x.ref, x.footprint))) {
    const distMm = Math.min(c.xMm - e.minX, e.maxX - c.xMm, c.yMm - e.minY, e.maxY - c.yMm);
    if (distMm > 10) issues.push({ ref: c.ref, distCenterToEdgeMm: Number(distMm.toFixed(3)), reason: 'connector_not_near_edge' });
  }
  return {
    rule: 'tht_perpendiculaire_bord',
    ok: issues.length === 0,
    severity: issues.length > 0 ? 'warning' : 'warning',
    message: issues.length > 0
      ? `Connecteurs/THT potentiellement mal orientés/positionnés: ${issues.map((i) => i.ref).join(', ')}.`
      : `Vérification THT/connexion bord partielle (pas d'axe 3D/pad). ${thts.length} composant(s) THT/connecteur détecté(s).`,
    details: { checked: thts.length, issues, basis: 'heuristic: connector near edge; no 3D/pad orientation data' },
    needs_review: true,
  };
}

export function checkTombstoning(comps: Comp[]): AssemblyRuleResult {
  const passives = comps.filter((c) => isTwoPadPassive(c.ref, c.footprint));
  if (passives.length === 0) {
    return { rule: 'tombstoning_pads_symetriques', ok: true, severity: 'info', message: 'Aucun passif 2 pads détecté.', details: { checked: 0 } };
  }
  // Sans géométrie pads, on ne peut pas prouver la symétrie des pads. On signale needs_review.
  return {
    rule: 'tombstoning_pads_symetriques',
    ok: false,
    severity: 'warning',
    message: `Tombstoning non vérifiable: géométrie pads absente pour ${passives.length} passif(s) 2 pads.`,
    details: { checked: passives.map((c) => c.ref), basis: 'pad geometry missing' },
    needs_review: true,
  };
}

export function checkViaInPad(_comps: Comp[], design?: Design1): AssemblyRuleResult {
  // Aucune donnée via/pad drill dans PlacementState/Design1.
  const hasBoard = Boolean(design?.placement?.board);
  return {
    rule: 'via_in_pad_interdit',
    ok: false,
    severity: 'warning',
    message: 'Via-in-pad non vérifiable: aucune donnée via/pad dans le modèle courant.',
    details: { hasBoardModel: hasBoard, basis: 'no via/pad drill data in PlacementState/Design1' },
    needs_review: true,
  };
}

export function evaluateAssemblyRules(state: PlacementState, design?: Design1): AssemblyEvaluation {
  const comps = compsFromState(state, design);
  const results = [
    checkCourtyard(comps),
    checkBoardClearance(comps, state.board),
    checkOrientation(comps),
    checkTHT(comps, state.board),
    checkTombstoning(comps),
    checkViaInPad(comps, design),
  ];
  const unknowns = results.filter((r) => r.needs_review).map((r) => r.rule);
  const globalOk = results.every((r) => r.ok);
  return { results, globalOk, unknowns };
}
