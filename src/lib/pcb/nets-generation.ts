// P2.3 - Generation de netlist factorisee depuis requirements/nets-only.
// Pur par defaut : aucune ecriture PcbNet, aucune assignation board.
import { existsSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { callGroq } from '@/lib/ai/groq-client';
import { prisma } from '@/lib/prisma';
import { acquireLlmGuard, hashKey } from '@/lib/utils/llm-guard';
import { getLlmCacheAsync, setLlmCacheAsync } from '@/lib/utils/llm-cache';
import { getFootprintPadNumbers } from '@/lib/pcb/kicad-footprints';
import { mergeNetsConservative, type PcbNetInput } from './nets-persist';
import { assignBoardNets } from '@/lib/pcb/kicad-bridge';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import { inferPlacementRole } from '@/lib/pcb/placement';
import { ensurePowerNets } from '@/lib/pcb/netlist-guidance';
// LOT 1 / D-NET-DECOMPOSITION-DUP : graph.ts est la source unique du graphe.
import { buildElectricalGraph, type ElectricalGraph } from '@/lib/net/graph';
import {
  validateNetsAgainstFootprints,
  type NetlistComponent,
  type NetlistReport,
} from '@/lib/pcb/netlist-validation';

export type NetSource = 'llm' | 'heuristic';

export interface ScoredNet {
  name: string;
  pins: string[];
  source: NetSource | string;
  status?: string;
}

interface NetsOnlyResult {
  nets: ScoredNet[];
}

export interface NetsGenerationOptions {
  source: 'pcb-component' | 'adopted-flux';
  persistPcbNet: boolean;
  projectId?: string;
  assignBoard: boolean;
  ragContext?: string;
  projectDescription?: string;
  /** Fournis par l'appelant pour eviter une seconde requete projet. */
  sourcingCache?: unknown;
  kicadFilePath?: string | null;
}

export interface NetsGenerationResult {
  nets: ScoredNet[];
  netlistReport: NetlistReport;
  cached: boolean;
  boardAssigned: boolean;
  boardPads?: number;
  boardError?: string;
  heuristicCount: number;
  powerFixCount: number;
  warnings: string[];
  droppedPins: number;
  /** Graphe pin-level (LOT 1) — optionnel pour les appels sans projectId. */
  graph?: ElectricalGraph;
}

/** Erreur portant le statut HTTP attendu par la route appelante. */
export class NetsGenerationError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function assignNetsOnBoard(kicadFilePath: string | null | undefined, nets: ScoredNet[]) {
  const boardPath = process.env.PARTIVA_KICAD_BOARD?.trim() || kicadFilePath?.trim();
  if (!boardPath) return { assigned: false, reason: 'no-board' };
  const normalized = normalizeBoardPath(boardPath);
  const abs = path.isAbsolute(normalized) ? normalized : path.join(process.cwd(), normalized);
  if (!existsSync(abs)) return { assigned: false, reason: 'missing-board' };

  const netsPath = path.join(
    tmpdir(),
    `partiva-nets-only-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`,
  );
  try {
    writeFileSync(netsPath, JSON.stringify(nets.map((n) => ({ name: n.name, pins: n.pins }))), 'utf8');
    const result = await assignBoardNets(abs, netsPath);
    if (!result.ok) return { assigned: false, error: result.error ?? 'assignation impossible' };
    return { assigned: true, pads: result.assignedPads ?? 0, missing: result.missingPins ?? 0 };
  } catch (e) {
    return { assigned: false, error: e instanceof Error ? e.message : String(e) };
  } finally {
    try {
      unlinkSync(netsPath);
    } catch {
      // fichier deja supprime
    }
  }
}

function normalizePins(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((p) => {
      if (typeof p === 'string') return p.trim();
      if (p && typeof p === 'object') {
        const o = p as Record<string, unknown>;
        const ref = String(o.ref ?? o.reference ?? o.component ?? '').trim();
        const pin = String(o.pin ?? o.number ?? o.name ?? '').trim();
        return ref && pin ? `${ref}.${pin}` : '';
      }
      return '';
    })
    .filter((p) => /^[A-Za-z0-9_]+\.[^\s]+$/.test(p));
}

function parseNets(raw: string): { name: string; pins: string[] }[] {
  const match = raw.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(match ? match[0] : raw) as Record<string, unknown>;
  const candidates = Array.isArray(parsed.nets)
    ? parsed.nets
    : Array.isArray(parsed.netlist)
      ? parsed.netlist
      : [];
  const nets: { name: string; pins: string[] }[] = [];
  for (const item of candidates) {
    if (!item || typeof item !== 'object') continue;
    const net = item as Record<string, unknown>;
    const name = typeof net.name === 'string' ? net.name.trim() : '';
    const pins = normalizePins(net.pins);
    if (name && pins.length >= 2) nets.push({ name, pins });
  }
  return nets;
}

function buildHeuristicNets(
  components: NetlistComponent[],
  padsByRef: Map<string, string[]>,
  coveredRefs: Set<string>,
  usedNames: Set<string>,
): ScoredNet[] {
  const result: ScoredNet[] = [];
  const roleOf = (c: NetlistComponent) =>
    inferPlacementRole({ reference: c.reference, value: c.name, footprint: c.footprint });

  const connectors = components.filter((c) => roleOf(c) === 'connector');
  const findConnector = (pattern: RegExp) =>
    connectors.find((c) => pattern.test(`${c.name ?? ''} ${c.footprint ?? ''}`)) ?? connectors[0];

  const pushNet = (name: string, a: string, b: string) => {
    if (!a || !b || usedNames.has(name)) return;
    usedNames.add(name);
    result.push({ name, pins: [a, b], source: 'heuristic' });
  };

  for (const comp of components) {
    if (coveredRefs.has(comp.reference)) continue;
    const role = roleOf(comp);
    const ownPads = padsByRef.get(comp.reference) ?? [];
    if (!role || role === 'connector' || ownPads.length === 0) continue;

    if (role === 'serial') {
      const conn = findConnector(/rs.?485|modbus|db9|uart/i);
      const connPads = conn ? (padsByRef.get(conn.reference) ?? []) : [];
      if (conn && connPads.length > 0) {
        pushNet('RS485_AUTO_A', `${comp.reference}.${ownPads[0]}`, `${conn.reference}.${connPads[0]}`);
        if (ownPads[1] && connPads[1]) {
          pushNet('RS485_AUTO_B', `${comp.reference}.${ownPads[1]}`, `${conn.reference}.${connPads[1]}`);
        }
      }
    } else if (role === 'clock') {
      const mcu = components.find((c) => roleOf(c) === 'mcu');
      const mcuPads = mcu ? (padsByRef.get(mcu.reference) ?? []) : [];
      if (mcu && mcuPads.length > 0) {
        pushNet('CLK_AUTO', `${comp.reference}.${ownPads[0]}`, `${mcu.reference}.${mcuPads[0]}`);
      }
    } else if (role === 'regulator') {
      const conn = findConnector(/alim|power|24\s*v|vin|entr[eé]e/i);
      const connPads = conn ? (padsByRef.get(conn.reference) ?? []) : [];
      if (conn && connPads.length > 0) {
        pushNet('PWR_AUTO', `${comp.reference}.${ownPads[0]}`, `${conn.reference}.${connPads[0]}`);
      }
    }
  }
  return result;
}

function padsForComponents(components: NetlistComponent[]): Map<string, string[]> {
  const pads = new Map<string, string[]>();
  for (const comp of components) {
    const fp = String(comp.footprint ?? '');
    const [lib, name] = fp.includes(':') ? fp.split(':', 2) : ['', fp];
    pads.set(comp.reference, getFootprintPadNumbers(lib ?? '', name ?? ''));
  }
  return pads;
}

function footprintsForComponents(components: NetlistComponent[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const comp of components) map.set(comp.reference, String(comp.footprint ?? ''));
  return map;
}

/** Description d'un composant pour le prompt : ref (nom, empreinte) - role deduit. */
export function describeComponent(c: NetlistComponent): string {
  const role = inferPlacementRole({
    reference: c.reference,
    value: c.name,
    footprint: c.footprint,
  });
  const detail = [c.name, c.footprint].filter(Boolean).join(', ');
  return `- ${c.reference}${detail ? ` (${detail})` : ''}${role ? ` — ${role}` : ''}`;
}

/** P2.4-bis - prompt nets exhaustif : chaque composant doit etre connecte. */
export function buildNetsPrompt(components: NetlistComponent[], ragContext?: string): string {
  const refsList = components.map((c) => c.reference).join(', ');
  return `Tu es un ingénieur en électronique. Voici les composants d'une carte PCB.

RÈGLE ABSOLUE : chaque composant doit apparaître dans au moins un net.
Un composant orphelin (non connecté) invalide la proposition.
Vérifie explicitement que ${refsList} sont tous connectés avant de répondre.

Composants à connecter (${components.length}) :
${components.map(describeComponent).join('\n')}

Génère UNIQUEMENT un objet JSON avec la clé "nets". Organise ta réflexion par blocs fonctionnels :
1. ALIMENTATION : relie le régulateur à ses condensateurs et au connecteur d'entrée. Inclus le net GND.
2. MICROCONTRÔLEUR / MINUTERIE : relie le CI à son cristal, ses condensateurs et ses résistances. Inclus le net GND.
3. COMMUNICATION : relie le transceiver à son connecteur. Inclus le net GND.
4. SIGNAL / SORTIE : relie chaque résistance, LED, bouton ou sortie à ses broches réelles.

Exemple de net de signal :
{ "name": "RESET", "pins": ["U1.4", "R1.1"] }
- R1 est une résistance de tirage sur la broche reset de U1 (pin 4).
${ragContext ? `\nCONTEXTE RAG (règles de routage) :\n${ragContext}\n` : ''}
RÈGLES STRICTES :
- Tu DOIS inclure un net nommé "GND" qui relie TOUS les composants ayant une broche de masse.
- Tu DOIS inclure au moins un net d'alimentation (ex. "VCC_5V").
- Chaque référence de la liste doit être utilisée dans au moins un net.
- Utilise EXACTEMENT le format "REF.PIN" (ex. "U1.1", "C1.2").
- Ne génère AUCUN texte, commentaire ou explication en dehors du JSON.

Format attendu :
{"nets":[{"name":"GND","pins":["U1.2","C1.2","U2.16"]},{"name":"VCC_5V","pins":["U1.1","C1.1","U2.4"]}]}`;
}

/** Attache le graphe pin-level au résultat, sans dupliquer le module graph.ts. */
function withGraph(
  result: NetsGenerationResult,
  components: NetlistComponent[],
  options: NetsGenerationOptions,
): NetsGenerationResult {
  if (!options.projectId) return result;
  return {
    ...result,
    graph: buildElectricalGraph({
      projectId: options.projectId,
      components: components.map((c) => ({
        ref: c.reference,
        name: c.name,
        footprint: c.footprint,
      })),
      nets: result.nets.map((n) => ({ name: n.name, pins: n.pins, type: n.source })),
      ragContext: options.ragContext,
      source: 'nets-generation',
    }),
  };
}

export async function generateNetsForComponents(
  components: NetlistComponent[],
  options: NetsGenerationOptions,
): Promise<NetsGenerationResult> {
  const projectId = options.projectId;
  const projectDescription = options.projectDescription ?? '';
  const componentList = components
    .map((c) => `${c.reference} (${String(c.name || '').slice(0, 40)})`)
    .join(', ')
    .slice(0, 2500);
  // v3 : prompt exhaustif (P2.4-bis) - invalide les nets en cache generes par l'ancien prompt.
  const cacheKey = `pcb:nets-only:v3:${hashKey(`${projectId ?? options.source}|${componentList}|${projectDescription}`)}`;

  const cached = await getLlmCacheAsync<NetsOnlyResult>(cacheKey);
  if (cached) {
    const padsByRef = padsForComponents(components);
    const footprintsByRef = footprintsForComponents(components);
    const validated = validateNetsAgainstFootprints(
      cached.nets as Array<{ name: string; pins: string[] }>,
      padsByRef,
      { footprintsByRef },
    );
    const fix = ensurePowerNets(components, validated.nets, padsByRef);
    const nets = fix.nets as ScoredNet[];
    const toVerify = new Set(validated.report.toVerify);
    for (const net of nets) {
      if (net.status !== 'to_verify') continue;
      for (const pin of net.pins) toVerify.add(pin.split('.')[0]!);
    }
    const netlistReport: NetlistReport = { ...validated.report, toVerify: [...toVerify] };
    const needsRepair = fix.fixedRefs.length > 0 || netlistReport.repaired;

    let mergedNets: ScoredNet[] = nets;
    if (options.persistPcbNet && projectId && needsRepair) {
      const existingNets = await prisma.pcbNet.findMany({ where: { projectId } });
      const manualNets: PcbNetInput[] = existingNets
        .filter((n) => n.source === 'manual')
        .map((n) => ({ name: n.name, pins: Array.isArray(n.pins) ? (n.pins as string[]) : [], source: n.source }));
      const incomingNets: PcbNetInput[] = nets.map((n) => ({
        name: n.name,
        pins: n.pins,
        source: n.source,
      }));
      const merge = mergeNetsConservative(incomingNets, manualNets);
      if (merge.conflicts.length > 0) {
        console.warn('[NETS-MERGE] Conflits detectes (net manuel gagne, board non persiste)', {
          projectId,
          conflicts: merge.conflicts,
        });
      }
      // Supprime uniquement les nets non-manuels (pas de deleteMany global).
      await prisma.pcbNet.deleteMany({ where: { projectId, source: { not: 'manual' } } });
      if (merge.toPersist.length > 0) {
        await prisma.pcbNet.createMany({
          data: merge.toPersist.map((n) => ({
            projectId,
            name: n.name,
            pins: n.pins as object,
            source: n.source ?? 'llm',
            status: 'proposed',
          })),
        });
      }
      mergedNets = [
        ...manualNets.map((n) => ({ name: n.name, pins: n.pins, source: n.source ?? 'manual' as const })),
        ...merge.toPersist.map((n) => ({ name: n.name, pins: n.pins, source: n.source ?? 'llm' })),
      ] as ScoredNet[];
      await setLlmCacheAsync(cacheKey, { nets: mergedNets });
    }
    if (options.persistPcbNet && projectId) {
      try {
        await prisma.pcbProject.update({
          where: { id: projectId },
          data: {
            sourcingCache: {
              ...((options.sourcingCache ?? {}) as Record<string, unknown>),
              nets: mergedNets,
              cacheVersion: 3,
              netlistReport,
            } as object,
          },
        });
      } catch (e) {
        console.warn('[NETS-GEN] Cache report save failed', e);
      }
    }
    const board = options.assignBoard
      ? await assignNetsOnBoard(options.kicadFilePath, nets)
      : { assigned: false };
    return withGraph(
      {
        nets: mergedNets,
        netlistReport,
        cached: true,
        boardAssigned: board.assigned,
        boardPads: 'pads' in board ? board.pads : undefined,
        boardError: 'error' in board ? board.error : undefined,
        heuristicCount: 0,
        powerFixCount: fix.fixedRefs.length,
        warnings: fix.warnings,
        droppedPins: 0,
      },
      components,
      options,
    );
  }

  const guard = acquireLlmGuard(cacheKey);
  if (!guard.ok) {
    throw new NetsGenerationError('Génération des nets déjà en cours', 429);
  }

  try {
    const prompt = buildNetsPrompt(components, options.ragContext);

    const response = await callGroq([{ role: 'user', content: prompt }], undefined, {
      temperature: 0,
      maxTokens: 3072,
      timeout: 30000,
      responseFormat: 'json_object',
    });

    let rawNets: { name: string; pins: string[] }[];
    try {
      rawNets = parseNets(response.content);
    } catch {
      console.warn('[NETS-GEN] JSON invalide renvoye par le LLM');
      throw new NetsGenerationError('JSON invalide du LLM', 502);
    }

    const padsByRef = padsForComponents(components);
    const footprintsByRef = footprintsForComponents(components);
    const validation = validateNetsAgainstFootprints(rawNets, padsByRef, { footprintsByRef });
    const llmNets: ScoredNet[] = validation.nets.map((n) => ({ ...n, source: 'llm' as const }));
    const droppedPins = validation.report.droppedPins.length;

    const coveredRefs = new Set(llmNets.flatMap((n) => n.pins.map((p) => p.split('.')[0]!)));
    const usedNames = new Set(llmNets.map((n) => n.name));
    const heuristicNets = buildHeuristicNets(components, padsByRef, coveredRefs, usedNames);
    const powerFix = ensurePowerNets(components, [...llmNets, ...heuristicNets], padsByRef);
    const nets = powerFix.nets as ScoredNet[];
    if (nets.length === 0) {
      console.warn('[NETS-GEN] Aucun net exploitable apres validation');
      throw new NetsGenerationError('Aucun net exploitable généré', 502);
    }

    const toVerify = new Set(validation.report.toVerify);
    for (const net of nets) {
      if (net.status !== 'to_verify') continue;
      for (const pin of net.pins) toVerify.add(pin.split('.')[0]!);
    }
    const netlistReport: NetlistReport = { ...validation.report, toVerify: [...toVerify] };

    let mergedNets: ScoredNet[] = nets;
    if (options.persistPcbNet && projectId) {
      const existingNets = await prisma.pcbNet.findMany({ where: { projectId } });
      const manualNets: PcbNetInput[] = existingNets
        .filter((n) => n.source === 'manual')
        .map((n) => ({ name: n.name, pins: Array.isArray(n.pins) ? (n.pins as string[]) : [], source: n.source }));
      const incomingNets: PcbNetInput[] = nets.map((n) => ({
        name: n.name,
        pins: n.pins,
        source: n.source,
      }));
      const merge = mergeNetsConservative(incomingNets, manualNets);
      if (merge.conflicts.length > 0) {
        console.warn('[NETS-MERGE] Conflits detectes (net manuel gagne, board non persiste)', {
          projectId,
          conflicts: merge.conflicts,
        });
      }
      // Supprime uniquement les nets non-manuels (pas de deleteMany global).
      await prisma.pcbNet.deleteMany({ where: { projectId, source: { not: 'manual' } } });
      if (merge.toPersist.length > 0) {
        await prisma.pcbNet.createMany({
          data: merge.toPersist.map((n) => ({
            projectId,
            name: n.name,
            pins: n.pins as object,
            source: n.source ?? 'llm',
            status: 'proposed',
          })),
        });
      }
      mergedNets = [
        ...manualNets.map((n) => ({ name: n.name, pins: n.pins, source: n.source ?? 'manual' as const })),
        ...merge.toPersist.map((n) => ({ name: n.name, pins: n.pins, source: n.source ?? 'llm' })),
      ] as ScoredNet[];
      const previousCache = options.sourcingCache as Record<string, unknown> | null;
      await prisma.pcbProject.update({
        where: { id: projectId },
        data: {
          sourcingCache: {
            ...(previousCache ?? {}),
            nets: mergedNets,
            cacheVersion: 3,
            netlistReport,
          } as object,
        },
      });
    }

    const board = options.assignBoard
      ? await assignNetsOnBoard(options.kicadFilePath, nets)
      : { assigned: false };
    await setLlmCacheAsync(cacheKey, { nets: mergedNets });
    console.info('[NETS-GEN] Nets generes', {
      projectId,
      source: options.source,
      count: mergedNets.length,
      droppedPins,
      heuristic: heuristicNets.length,
      boardAssigned: board.assigned,
      persisted: options.persistPcbNet,
    });
    return withGraph(
      {
        nets: mergedNets,
        netlistReport,
        cached: false,
        boardAssigned: board.assigned,
        boardPads: 'pads' in board ? board.pads : undefined,
        boardError: 'error' in board ? board.error : undefined,
        heuristicCount: heuristicNets.length,
        powerFixCount: powerFix.fixedRefs.length,
        warnings: powerFix.warnings,
        droppedPins,
      },
      components,
      options,
    );
  } finally {
    guard.release();
  }
}
