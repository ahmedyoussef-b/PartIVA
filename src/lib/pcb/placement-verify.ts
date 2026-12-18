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
export const PLACEMENT_CLEARANCE_MM = 0.25;

/** Estime la taille (largeur x hauteur) d'un composant a partir de son footprint. */
export function estimateFootprintSize(footprint?: string): { widthMm: number; heightMm: number } {
  const fp = (footprint ?? '').trim().toLowerCase();
  if (!fp) return DEFAULT_SIZE;
  if (fp.includes('package_dip:dip-') || /\bdip-\d/.test(fp)) return { widthMm: 10, heightMm: 5 };
  if (fp.includes('package_so:soic-') || fp.includes('soic-')) return { widthMm: 6, heightMm: 4 };
  if (fp.includes('resistor_smd:r_0603') || fp.includes('r_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  if (fp.includes('capacitor_smd:c_0603') || fp.includes('c_0603')) return { widthMm: 1.6, heightMm: 0.8 };
  // THT connus (projet) — dimensions derivees des noms KiCad/empreintes.
  if (fp.includes('c_disc') || /disc.*d5\.0.*w2\.5.*p5/.test(fp) || /d5\.0mm_w2\.5mm_p5\.00mm/.test(fp)) {
    return { widthMm: 5.2, heightMm: 5.2 }; // D5.0mm + marge
  }
  if (fp.includes('r_axial') || /din0207/.test(fp)) {
    return { widthMm: 11.8, heightMm: 2.7 }; // L6.3mm body + leads/pads marge
  }
  if (fp.includes('pinheader_1x02') || /pin_header_1x02/.test(fp)) {
    return { widthMm: 2.54, heightMm: 5.08 };
  }
  if (fp.startsWith('connector')) return { widthMm: 10, heightMm: 5 };
  return DEFAULT_SIZE;
}

export function boxesOverlap(
  a: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  b: { xMm: number; yMm: number; widthMm: number; heightMm: number },
  clearanceMm = PLACEMENT_CLEARANCE_MM,
): boolean {
  const overlapX = Math.abs(a.xMm - b.xMm) < (a.widthMm + b.widthMm) / 2 + clearanceMm;
  const overlapY = Math.abs(a.yMm - b.yMm) < (a.heightMm + b.heightMm) / 2 + clearanceMm;
  return overlapX && overlapY;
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

  // 4. Chevauchement (boites englobantes estimees + clearance).
  for (let i = 0; i < proposed.length; i++) {
    for (let j = i + 1; j < proposed.length; j++) {
      const a = proposed[i];
      const b = proposed[j];
      if (!a || !b) continue;
      const sa = estimateFootprintSize(adoptedByRef.get(a.ref.toUpperCase())?.footprint);
      const sb = estimateFootprintSize(adoptedByRef.get(b.ref.toUpperCase())?.footprint);
      if (
        boxesOverlap(
          { xMm: a.xMm, yMm: a.yMm, ...sa },
          { xMm: b.xMm, yMm: b.yMm, ...sb },
          PLACEMENT_CLEARANCE_MM,
        )
      ) {
        errors.push(`Chevauchement : ${a.ref} et ${b.ref}`);
      }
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
    if (
      boxesOverlap(
        { xMm: component.xMm, yMm: component.yMm, ...sa },
        { xMm: other.xMm, yMm: other.yMm, ...sb },
        PLACEMENT_CLEARANCE_MM,
      )
    ) {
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

export interface RoutabilityEstimate {
  congestion: number; // ratio normalise : 1 = seuil de densite atteint
  totalWirelengthMm: number;
  maxDensity: number;
  warnings: string[];
}

export const ROUTABILITY_GRID = 10;
/** Capacite d'une cellule : 10 mm de piste cumulee. */
export const ROUTABILITY_CELL_CAPACITY_MM = 10;
/** Seuil de densite : 70 % de la capacite (retalonnage 2026-12-16, D-MGF-CONGESTION-RETALONNAGE-SANS-CIBLE). */
export const ROUTABILITY_DENSITY_THRESHOLD = 0.7;

/**
 * Proxy de routabilite : longueur Manhattan (HPWL) par net, repartie sur les
 * cellules de la grille 10x10 intersectant sa bounding box.
 * congestion = (max longueur cellule / capacite) / seuil (0.7).
 */
export function estimateRoutability(
  placed: PlacementCandidate[],
  adopted: AdoptedFlux,
  nets: NetPinMapEntry[],
): RoutabilityEstimate {
  const warnings: string[] = [];
  const positions = new Map(placed.map((p) => [p.ref.toUpperCase(), p]));
  const { originX, originY, widthMm, heightMm } = adopted.board;
  const cellW = widthMm / ROUTABILITY_GRID || 1;
  const cellH = heightMm / ROUTABILITY_GRID || 1;
  const density = new Map<string, number>();
  let totalWirelengthMm = 0;

  for (const net of nets) {
    const points: PlacementCandidate[] = [];
    let missing: string | null = null;
    for (const conn of net.connections) {
      const pos = positions.get(conn.component.toUpperCase());
      if (!pos) {
        missing = conn.component;
        continue;
      }
      points.push(pos);
    }
    if (missing) {
      warnings.push(`Net ${net.ref} ignore (composant ${missing} sans position)`);
      continue;
    }
    if (points.length < 2) continue;

    const xs = points.map((p) => p.xMm);
    const ys = points.map((p) => p.yMm);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const length = maxX - minX + (maxY - minY);
    totalWirelengthMm += length;

    const cell = (v: number, origin: number, size: number) =>
      Math.max(0, Math.min(ROUTABILITY_GRID - 1, Math.floor((v - origin) / size)));
    const c0 = cell(minX, originX, cellW);
    const c1 = cell(maxX, originX, cellW);
    const r0 = cell(minY, originY, cellH);
    const r1 = cell(maxY, originY, cellH);
    const cellCount = Math.max(1, (c1 - c0 + 1) * (r1 - r0 + 1));
    const share = length / cellCount;
    for (let cx = c0; cx <= c1; cx++) {
      for (let cy = r0; cy <= r1; cy++) {
        const key = `${cx},${cy}`;
        density.set(key, (density.get(key) ?? 0) + share);
      }
    }
  }

  let maxDensity = 0;
  let maxKey = '';
  for (const [key, value] of density) {
    if (value > maxDensity) {
      maxDensity = value;
      maxKey = key;
    }
  }
  const congestion = maxDensity / ROUTABILITY_CELL_CAPACITY_MM / ROUTABILITY_DENSITY_THRESHOLD;
  if (maxDensity / ROUTABILITY_CELL_CAPACITY_MM > ROUTABILITY_DENSITY_THRESHOLD && maxKey) {
    const [cx, cy] = maxKey.split(',').map(Number);
    warnings.push(
      `Congestion elevee dans la zone (${Math.round(originX + ((cx ?? 0) + 0.5) * cellW)}, ${Math.round(originY + ((cy ?? 0) + 0.5) * cellH)})`,
    );
  }

  return {
    congestion: Math.round(congestion * 1000) / 1000,
    totalWirelengthMm: Math.round(totalWirelengthMm * 100) / 100,
    maxDensity: Math.round(maxDensity * 100) / 100,
    warnings,
  };
}
