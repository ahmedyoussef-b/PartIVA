// Phase C - evaluation d'un deplacement de composant (score multi-criteres explicable).
// Pur : aucun import Node, testable isolement.
import type { AdoptedFlux } from './adopted-flux';
import { estimateRoutability } from './placement-verify';
import { resolveFootprintSize } from './footprint-size-resolver';

export interface MoveCriterion {
  id: 'clearance' | 'overlap' | 'routability' | 'anchors' | 'criticalNets';
  label: string;
  score: number; // 0-100
  explanation: string;
}

export interface MoveEvaluation {
  score: number;
  criteria: MoveCriterion[];
  decision: 'validated' | 'rejected';
  suggestion?: { x: number; y: number; score: number };
}

export const MOVE_WEIGHTS = {
  clearance: 0.25,
  overlap: 0.3,
  routability: 0.2,
  anchors: 0.15,
  criticalNets: 0.1,
} as const;

export const MANUAL_THRESHOLD = 70;
export const AUTO_ADJUST_THRESHOLD = 80;
export const AUTO_ADJUST_MAX_MM = 3;

/**
 * Feature flag C-bis : l'application automatique n'est autorisee qu'apres un
 * test reel (desactive par defaut). Le serveur juge, le canvas applique.
 */
export function isAutoAdjustEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.PARTIVA_MGF_AUTO_ADJUST === 'true';
}

/** Entree d'audit d'un jugement de deplacement (C-bis : mgf-auto / user-reject). */
export interface MoveAuditEntry {
  ts: string;
  actor: string;
  componentRef: string;
  from: { x: number; y: number };
  to: { x: number; y: number };
  mode: 'manual' | 'auto-adjust';
  score: number;
  decision: 'validated' | 'rejected';
  /** Qui a applique : utilisateur, MGF automatiquement, ou rejet utilisateur (C-bis). */
  appliedBy?: 'user' | 'mgf-auto' | 'user-reject';
}

const CRITICAL_NET_RE = /(^|[_+\s-])(vcc|vdd|vbat|3v3|5v|gnd|vss|ground|clk|clock|osc|xtal|reset)(?:$|[_+\s-])/i;

/** Distingue un blocage spatial (ajustable par micro-deplacement) d'une erreur logique. */
export function isSpatialBlock(errors: string[]): boolean {
  const text = errors.join(' ').toLowerCase();
  if (!text.trim()) return false;
  // Erreurs logiques : jamais d'ajustement automatique.
  if (/parsing|json|inattendue|introuvable|régression|regression|different|différent/.test(text)) {
    return false;
  }
  return /clearance|chevauchement|overlap|routabilit|congestion|anchor|hors.?cadre/.test(text);
}

export const AUTO_ADJUST_GRID_MM = 0.25;
export const AUTO_ADJUST_MAX_CANDIDATES = 200;

/** Positions candidates dans un rayon borne (grille fine, bornees au plateau, plafonnees). */
export function generateCandidates(
  center: { x: number; y: number },
  board: { originX: number; originY: number; widthMm: number; heightMm: number },
  options: { radiusMm?: number; stepMm?: number; maxCandidates?: number } = {},
): Array<{ x: number; y: number }> {
  const radius = options.radiusMm ?? AUTO_ADJUST_MAX_MM;
  const step = options.stepMm ?? AUTO_ADJUST_GRID_MM;
  const max = options.maxCandidates ?? AUTO_ADJUST_MAX_CANDIDATES;
  const steps = Math.floor(radius / step);
  const out: Array<{ x: number; y: number }> = [];
  for (let dx = -steps; dx <= steps && out.length < max; dx++) {
    for (let dy = -steps; dy <= steps && out.length < max; dy++) {
      if (dx === 0 && dy === 0) continue;
      const x = Math.round((center.x + dx * step) * 100) / 100;
      const y = Math.round((center.y + dy * step) * 100) / 100;
      if (Math.hypot(x - center.x, y - center.y) > radius + 1e-9) continue;
      if (
        x < board.originX ||
        x > board.originX + board.widthMm ||
        y < board.originY ||
        y > board.originY + board.heightMm
      ) {
        continue;
      }
      out.push({ x, y });
    }
  }
  return out;
}

/** Meilleur candidat auto-adjust (score maximal valide) dans un rayon borne. */
export function findBestAutoAdjustCandidate(
  input: Omit<EvaluateMoveInput, 'newPosition' | 'mode'>,
): { position: { x: number; y: number }; score: number } | null {
  const current = input.components.find(
    (c) => c.ref.toUpperCase() === input.componentRef.toUpperCase(),
  );
  if (!current) return null;
  const candidates = generateCandidates(
    { x: current.xMm, y: current.yMm },
    input.adopted.board,
  );
  let best: { position: { x: number; y: number }; score: number } | null = null;
  for (const position of candidates) {
    const evaluation = scoreMove({ ...input, newPosition: position, mode: 'auto-adjust' });
    if (evaluation.decision !== 'validated') continue;
    if (!best || evaluation.score > best.score) best = { position, score: evaluation.score };
  }
  return best;
}

function clamp100(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export interface EvaluateMoveInput {
  componentRef: string;
  newPosition: { x: number; y: number };
  /** Placement courant (toutes positions), y compris le composant avant deplacement. */
  components: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  adopted: AdoptedFlux;
  nets?: Array<{ name: string; pins: string[] }>;
  mode: 'manual' | 'auto-adjust';
}

/** Evalue une nouvelle position : estime un score 0-100 et une decision. */
export function scoreMove(input: EvaluateMoveInput): Omit<MoveEvaluation, 'suggestion'> {
  const { componentRef, newPosition, components, adopted, nets = [], mode } = input;
  const key = componentRef.toUpperCase();
  const current = components.find((c) => c.ref.toUpperCase() === key);
  const base = adopted.components.find((c) => c.ref.toUpperCase() === key);
  const size = resolveFootprintSize(base?.footprint);
  const halfW = size.widthMm / 2;
  const halfH = size.heightMm / 2;

  const { originX, originY, widthMm, heightMm } = adopted.board;
  const others = components.filter((c) => c.ref.toUpperCase() !== key);

  // 1. Clearance bord.
  const clearance = Math.min(
    newPosition.x - halfW - originX,
    originX + widthMm - (newPosition.x + halfW),
    newPosition.y - halfH - originY,
    originY + heightMm - (newPosition.y + halfH),
  );
  const clearanceScore = clamp100(clearance >= 1 ? 100 : Math.max(0, clearance) * 100);
  const clearanceReason =
    clearance >= 1
      ? `Clearance bord : ${clearance.toFixed(2)} mm (≥ 1 mm) - OK`
      : `Clearance bord : ${clearance.toFixed(2)} mm (< 1 mm ou hors cadre)`;

  // 2. Chevauchement.
  const overlaps = others.filter((o) => {
    const otherBase = adopted.components.find((c) => c.ref.toUpperCase() === o.ref.toUpperCase());
    const otherSize = resolveFootprintSize(otherBase?.footprint);
    return (
      Math.abs(newPosition.x - o.xMm) < (size.widthMm + otherSize.widthMm) / 2 &&
      Math.abs(newPosition.y - o.yMm) < (size.heightMm + otherSize.heightMm) / 2
    );
  });
  const overlapScore = overlaps.length === 0 ? 100 : 0;
  const overlapReason =
    overlaps.length === 0
      ? 'Chevauchement : aucun - OK'
      : `Chevauchement avec ${overlaps.map((o) => o.ref).join(', ')}`;

  // 3. Routabilite locale (proxy de congestion sur le placement resultant).
  const placed = [...others, { ref: componentRef, xMm: newPosition.x, yMm: newPosition.y, rotationDeg: 0 }];
  const routability = estimateRoutability(
    placed,
    adopted,
    nets.map((n) => ({
      ref: n.name,
      connections: n.pins.map((pin) => {
        const [component, pinNumber] = String(pin).split('.');
        return { component: component ?? '', pin: pinNumber ?? '' };
      }),
    })),
  );
  const routabilityScore = clamp100(100 - routability.congestion * 100);
  const routabilityReason = `Routabilité locale : congestion ${Math.round(routability.congestion * 100)} % - ${
    routability.congestion <= 0.8 ? 'OK' : 'élevée'
  }`;

  // 4. Anchors.
  const isAnchor = adopted.anchors.some((a) => a.toUpperCase() === key);
  const movedAnchor =
    isAnchor && current ? Math.hypot(current.xMm - newPosition.x, current.yMm - newPosition.y) > 0.01 : false;
  const anchorsScore = movedAnchor ? 0 : 100;
  const anchorsReason = movedAnchor
    ? `Anchors : ${componentRef} est un anchor déplacé - REFUSÉ`
    : `Anchors : ${adopted.anchors.length}/${adopted.anchors.length} respectés - OK`;

  // 5. Distance aux nets critiques (raccourcir de preference).
  const criticalPins = new Set(
    nets
      .filter((n) => CRITICAL_NET_RE.test(n.name))
      .flatMap((n) => n.pins.map((p) => String(p).split('.')[0]?.toUpperCase() ?? '')),
  );
  const nearestCritical = (x: number, y: number): number | null => {
    const targets = others.filter((o) => criticalPins.has(o.ref.toUpperCase()));
    if (targets.length === 0) return null;
    return Math.min(...targets.map((o) => Math.hypot(x - o.xMm, y - o.yMm)));
  };
  const beforeCritical = current ? nearestCritical(current.xMm, current.yMm) : null;
  const afterCritical = nearestCritical(newPosition.x, newPosition.y);
  let criticalScore = 100;
  let criticalReason = 'Distance nets critiques : aucun net critique - OK';
  if (beforeCritical !== null && afterCritical !== null) {
    const delta = afterCritical - beforeCritical;
    criticalScore = clamp100(100 - Math.max(0, delta) * 10);
    criticalReason = `Distance nets critiques : ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} mm vs position actuelle - ${
      delta > 0 ? 'Avertissement' : 'OK'
    }`;
  }

  const criteria: MoveCriterion[] = [
    { id: 'clearance', label: 'Clearance bord', score: clearanceScore, explanation: clearanceReason },
    { id: 'overlap', label: 'Chevauchement', score: overlapScore, explanation: overlapReason },
    { id: 'routability', label: 'Routabilité locale', score: routabilityScore, explanation: routabilityReason },
    { id: 'anchors', label: 'Anchors', score: anchorsScore, explanation: anchorsReason },
    { id: 'criticalNets', label: 'Distance nets critiques', score: criticalScore, explanation: criticalReason },
  ];

  const score = Math.round(
    criteria.reduce((sum, c) => sum + c.score * MOVE_WEIGHTS[c.id], 0),
  );
  const threshold = mode === 'manual' ? MANUAL_THRESHOLD : AUTO_ADJUST_THRESHOLD;
  // Un chevauchement ou un anchor deplace est disqualifiant, quel que soit le score.
  const blocking = criteria.some(
    (c) => (c.id === 'overlap' || c.id === 'anchors') && c.score === 0,
  );
  const decision: MoveEvaluation['decision'] =
    !blocking && score >= threshold ? 'validated' : 'rejected';

  return { score, criteria, decision };
}

/**
 * Evalue un deplacement et, en mode manuel rejete, cherche une position
 * alternative valide (grille +/- 10 mm, pas de 2 mm) via `scoreMove`
 * (aucune recursion sur la recherche de suggestion).
 */
export function evaluateMove(input: EvaluateMoveInput): MoveEvaluation {
  const base = scoreMove(input);
  let suggestion: MoveEvaluation['suggestion'];
  if (base.decision === 'rejected' && input.mode === 'manual') {
    let best: { x: number; y: number; score: number } | null = null;
    for (let dx = -10; dx <= 10; dx += 2) {
      for (let dy = -10; dy <= 10; dy += 2) {
        if (dx === 0 && dy === 0) continue;
        const candidate = { x: input.newPosition.x + dx, y: input.newPosition.y + dy };
        const evaluation = scoreMove({ ...input, newPosition: candidate });
        if (evaluation.decision !== 'validated') continue;
        const distance = Math.hypot(dx, dy);
        const bestDistance = best
          ? Math.hypot(best.x - input.newPosition.x, best.y - input.newPosition.y)
          : Infinity;
        if (!best || evaluation.score > best.score || (evaluation.score === best.score && distance < bestDistance)) {
          best = { ...candidate, score: evaluation.score };
        }
      }
    }
    if (best) suggestion = best;
  }
  return { ...base, suggestion };
}
