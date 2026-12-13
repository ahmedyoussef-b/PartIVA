// A.5 - Verification d'une proposition de placement (mesure -> place -> verify).
import type { AdoptedFlux } from './adopted-flux';

export interface PlacementCandidate {
  ref: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
}

export interface VerificationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
}

export const ANCHOR_TOLERANCE_MM = 0.01;

export interface LocalScore {
  ref: string;
  score: number; // 0-100
  reasons: string[];
}

export interface NetPinMapEntry {
  ref: string;
  connections: Array<{ component: string; pin: string }>;
}

const DEFAULT_SIZE = { widthMm: 2, heightMm: 2 };

/** Estime la taille (largeur x hauteur) d'un composant a partir de son footprint. */
export function estimateFootprintSize(footprint?: string): { widthMm: number; heightMm: number } {
  const fp = (footprint ?? '').trim().toLowerCase();
  if (!fp) return DEFAULT_SIZE;
  if (fp.includes('package_dip:dip-') || /\bdip-\d/.test(fp)) return { widthMm: 10, heightMm: 5 };
  if (fp.includes('package_so:soic-') || fp.includes('soic-')) return { widthMm: 6, heightMm: 4 };
  if (fp.includes('resistor_smd:r_0603') || fp.includes('r_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  if (fp.includes('capacitor_smd:c_0603') || fp.includes('c_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  if (fp.startsWith('connector')) return { widthMm: 10, heightMm: 5 };
  return DEFAULT_SIZE;
}

/**
 * Verifie qu'un placement propose respecte les contraintes du flux adopte :
 * 1. memes composants (refs, nombre) ; 2. pas de doublon ; 3. dans Edge.Cuts ;
 * 4. pas de chevauchement ; 5. anchors inchanges (tolerance 0.01 mm).
 */
export function verifyPlacement(
  proposed: PlacementCandidate[],
  adopted: AdoptedFlux,
): VerificationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const adoptedByRef = new Map(adopted.components.map((c) => [c.ref.toUpperCase(), c]));
  const proposedRefs = new Set(proposed.map((p) => p.ref.toUpperCase()));

  // 1. Memes composants.
  if (proposedRefs.size !== adoptedByRef.size) {
    errors.push(
      `Nombre de composants différent : attendu ${adoptedByRef.size}, reçu ${proposedRefs.size}`,
    );
  }
  for (const ref of adoptedByRef.keys()) {
    if (!proposedRefs.has(ref)) errors.push(`Composant manquant : ${ref}`);
  }
  for (const ref of proposedRefs) {
    if (!adoptedByRef.has(ref)) errors.push(`Composant inconnu : ${ref}`);
  }

  // 2. Doublons.
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const p of proposed) {
    const key = p.ref.toUpperCase();
    if (seen.has(key)) dupes.add(key);
    seen.add(key);
  }
  for (const ref of dupes) errors.push(`Composant en double : ${ref}`);

  // 3. Dans le cadre Edge.Cuts.
  const { originX, originY, widthMm, heightMm } = adopted.board;
  for (const p of proposed) {
    if (
      p.xMm < originX ||
      p.xMm > originX + widthMm ||
      p.yMm < originY ||
      p.yMm > originY + heightMm
    ) {
      errors.push(`Hors-cadre : ${p.ref} (x=${p.xMm}, y=${p.yMm})`);
    }
  }

  // 4. Chevauchement (boites englobantes estimees).
  for (let i = 0; i < proposed.length; i++) {
    for (let j = i + 1; j < proposed.length; j++) {
      const a = proposed[i];
      const b = proposed[j];
      if (!a || !b) continue;
      const sa = estimateFootprintSize(adoptedByRef.get(a.ref.toUpperCase())?.footprint);
      const sb = estimateFootprintSize(adoptedByRef.get(b.ref.toUpperCase())?.footprint);
      const overlapX = Math.abs(a.xMm - b.xMm) < (sa.widthMm + sb.widthMm) / 2;
      const overlapY = Math.abs(a.yMm - b.yMm) < (sa.heightMm + sb.heightMm) / 2;
      if (overlapX && overlapY) errors.push(`Chevauchement : ${a.ref} et ${b.ref}`);
    }
  }

  // 5. Anchors inchanges.
  for (const anchor of adopted.anchors) {
    const base = adoptedByRef.get(anchor.toUpperCase());
    const prop = proposed.find((p) => p.ref.toUpperCase() === anchor.toUpperCase());
    if (!base || !prop) continue; // absence deja signalee
    if (
      Math.abs(prop.xMm - base.xMm) > ANCHOR_TOLERANCE_MM ||
      Math.abs(prop.yMm - base.yMm) > ANCHOR_TOLERANCE_MM
    ) {
      errors.push(`Anchor déplacé : ${anchor}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * Score local (0-100) d'un composant :
 * base 100, -50 si chevauchement, -1/mm au-dela de 5mm du net le plus proche
 * (max -30), +10 si condensateur a <= 3mm d'un IC, 0 si hors-cadre.
 */
export function computeLocalScore(
  component: PlacementCandidate,
  placedSoFar: PlacementCandidate[],
  adopted: AdoptedFlux,
  nets: NetPinMapEntry[] = [],
): LocalScore {
  const reasons: string[] = [];
  const base = adopted.components.find((c) => c.ref.toUpperCase() === component.ref.toUpperCase());
  const { originX, originY, widthMm, heightMm } = adopted.board;
  const inBoard =
    component.xMm >= originX &&
    component.xMm <= originX + widthMm &&
    component.yMm >= originY &&
    component.yMm <= originY + heightMm;
  if (!inBoard) return { ref: component.ref, score: 0, reasons: ['hors-cadre'] };

  let score = 100;

  // Chevauchement.
  for (const other of placedSoFar) {
    if (other.ref.toUpperCase() === component.ref.toUpperCase()) continue;
    const ob = adopted.components.find((c) => c.ref.toUpperCase() === other.ref.toUpperCase());
    const sa = estimateFootprintSize(base?.footprint);
    const sb = estimateFootprintSize(ob?.footprint);
    const overlapX = Math.abs(component.xMm - other.xMm) < (sa.widthMm + sb.widthMm) / 2;
    const overlapY = Math.abs(component.yMm - other.yMm) < (sa.heightMm + sb.heightMm) / 2;
    if (overlapX && overlapY) {
      score -= 50;
      reasons.push(`chevauchement avec ${other.ref}`);
    }
  }

  // Proximite au net le plus proche.
  const positions = new Map(placedSoFar.map((p) => [p.ref.toUpperCase(), p]));
  let nearest: { ref: string; distance: number } | null = null;
  for (const net of nets) {
    const touches = net.connections.some(
      (c) => c.component.toUpperCase() === component.ref.toUpperCase(),
    );
    if (!touches) continue;
    for (const conn of net.connections) {
      if (conn.component.toUpperCase() === component.ref.toUpperCase()) continue;
      const pos = positions.get(conn.component.toUpperCase());
      if (!pos) continue;
      const distance = Math.hypot(pos.xMm - component.xMm, pos.yMm - component.yMm);
      if (!nearest || distance < nearest.distance) nearest = { ref: conn.component, distance };
    }
  }
  if (nearest) {
    if (nearest.distance <= 5) {
      reasons.push(`proche de ${nearest.ref} (${nearest.distance.toFixed(1)}mm)`);
    } else {
      const penalty = Math.min(30, nearest.distance - 5);
      score -= penalty;
      reasons.push(`eloigne de ${nearest.ref} (${nearest.distance.toFixed(1)}mm, -${Math.round(penalty)})`);
    }
  }

  // Bonus decouplage : condensateur a <= 3mm d'un IC.
  if (/^C/i.test(component.ref)) {
    const ic = placedSoFar.find(
      (p) =>
        /^U/i.test(p.ref) &&
        Math.hypot(p.xMm - component.xMm, p.yMm - component.yMm) <= 3,
    );
    if (ic) {
      score += 10;
      reasons.push(`decouplage de ${ic.ref} (<=3mm)`);
    }
  }

  if (reasons.length === 0) reasons.push('aucune contrainte locale');
  return { ref: component.ref, score: Math.max(0, Math.min(100, Math.round(score))), reasons };
}

/** Scores locaux de tous les composants d'une proposition. */
export function computeAllLocalScores(
  proposed: PlacementCandidate[],
  adopted: AdoptedFlux,
  nets: NetPinMapEntry[] = [],
): LocalScore[] {
  return proposed.map((c) => computeLocalScore(c, proposed, adopted, nets));
}
