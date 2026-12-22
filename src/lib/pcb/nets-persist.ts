/**
 * Merge conservateur des nets board (DESIGN1) vers la DB (PcbNet).
 * Fonction pure — aucune écriture DB.
 *
 * Décision (du) ACTÉE :
 * - Q1 Option B : board seed les nets absents, nets manuels préservés.
 * - Q2 Option C + fallback B : conflit signalé, net manuel gagne.
 */

export interface PcbNetInput {
  name: string;
  pins: string[];
  source?: string;
}

export interface PcbNetConflict {
  pin: string;
  boardNet: string;
  manualNet: string;
}

export interface MergeNetsResult {
  /** Nets board à créer (absents en DB). */
  toPersist: PcbNetInput[];
  /** Conflits signalés (net manuel gagnant). */
  conflicts: PcbNetConflict[];
  /** Nombre de nets manuels conservés. */
  manualPreserved: number;
  /** Nombre de nets board seedés (ajoutés à toPersist). */
  boardSeeded: number;
}

function normName(name: string): string {
  return name.trim().toLowerCase();
}

function normPin(pin: string): string {
  return pin.trim();
}

/**
 * Fusionne les nets board avec les nets manuels existants.
 * - net board absent du manuel (par nom) => ajouté à toPersist
 * - net board de même nom qu'un manuel => manuel conservé, pas de doublon
 * - même pin dans un net board et un net manuel de noms différents => conflit signalé,
 *   net manuel gagne, net board non persisté
 */
export function mergeNetsConservative(
  boardNets: PcbNetInput[],
  manualNets: PcbNetInput[],
): MergeNetsResult {
  const manualNames = new Set(manualNets.map((n) => normName(n.name)));

  // pin normalisé -> nom du net manuel propriétaire
  const pinToManualNet = new Map<string, string>();
  for (const net of manualNets) {
    for (const pin of net.pins ?? []) {
      const p = normPin(pin);
      if (!p) continue;
      if (!pinToManualNet.has(p)) pinToManualNet.set(p, net.name);
    }
  }

  const toPersist: PcbNetInput[] = [];
  const conflicts: PcbNetConflict[] = [];
  const seenBoardNames = new Set<string>();

  for (const boardNet of boardNets) {
    const boardNameNorm = normName(boardNet.name);
    if (!boardNameNorm) continue;

    // Même nom qu'un net manuel => manuel conservé, pas de doublon.
    if (manualNames.has(boardNameNorm)) continue;

    // Déduplique les nets board par nom (garde le premier).
    if (seenBoardNames.has(boardNameNorm)) continue;
    seenBoardNames.add(boardNameNorm);

    // Détecte les conflits pin (même pin, noms différents).
    const netConflicts: PcbNetConflict[] = [];
    for (const pin of boardNet.pins ?? []) {
      const p = normPin(pin);
      if (!p) continue;
      const manualOwner = pinToManualNet.get(p);
      if (manualOwner && normName(manualOwner) !== boardNameNorm) {
        netConflicts.push({ pin: p, boardNet: boardNet.name, manualNet: manualOwner });
      }
    }

    if (netConflicts.length > 0) {
      conflicts.push(...netConflicts);
      // Conflit : net manuel gagne, net board non persisté.
      continue;
    }

    toPersist.push({
      name: boardNet.name,
      pins: (boardNet.pins ?? []).map(normPin).filter((p) => p.length > 0),
      ...(boardNet.source ? { source: boardNet.source } : {}),
    });
  }

  return {
    toPersist,
    conflicts,
    manualPreserved: manualNets.length,
    boardSeeded: toPersist.length,
  };
}
