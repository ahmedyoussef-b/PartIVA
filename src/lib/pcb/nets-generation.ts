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
import { assignBoardNets } from '@/lib/pcb/kicad-bridge';
import { normalizeBoardPath } from '@/lib/pcb/kicad-path';
import { inferPlacementRole } from '@/lib/pcb/placement';
import { ensurePowerNets } from '@/lib/pcb/netlist-guidance';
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
  const cacheKey = `pcb:nets-only:v2:${hashKey(`${projectId ?? options.source}|${componentList}|${projectDescription}`)}`;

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

    if (options.persistPcbNet && projectId && needsRepair) {
      await prisma.pcbNet.deleteMany({ where: { projectId } });
      await prisma.pcbNet.createMany({
        data: nets.map((n) => ({
          projectId,
          name: n.name,
          pins: n.pins as object,
          source: n.source,
          status: n.status ?? 'proposed',
        })),
      });
      await setLlmCacheAsync(cacheKey, { nets });
    }
    if (options.persistPcbNet && projectId) {
      try {
        await prisma.pcbProject.update({
          where: { id: projectId },
          data: {
            sourcingCache: {
              ...((options.sourcingCache ?? {}) as Record<string, unknown>),
              nets,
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
    return {
      nets,
      netlistReport,
      cached: true,
      boardAssigned: board.assigned,
      boardPads: 'pads' in board ? board.pads : undefined,
      boardError: 'error' in board ? board.error : undefined,
      heuristicCount: 0,
      powerFixCount: fix.fixedRefs.length,
      warnings: fix.warnings,
      droppedPins: 0,
    };
  }

  const guard = acquireLlmGuard(cacheKey);
  if (!guard.ok) {
    throw new NetsGenerationError('Génération des nets déjà en cours', 429);
  }

  try {
    const prompt = `Tu es un ingénieur en électronique. Voici la liste des composants d'une carte PCB :
[${componentList}]

Génère UNIQUEMENT un objet JSON avec la clé "nets". Organise ta réflexion par blocs fonctionnels :
1. ALIMENTATION : relie le régulateur à ses condensateurs et au connecteur d'entrée (ex. U1, C1, C2, J1). Inclus le net GND.
2. MICROCONTRÔLEUR : relie le MCU à son cristal et à ses condensateurs de découplage (ex. U2, Y1, C3). Inclus le net GND.
3. COMMUNICATION : relie le transceiver RS-485 à son connecteur (ex. U3, J4). Inclus le net GND.
4. ANALOGIQUE : si une sortie analogique existe, relie-la au MCU et à son connecteur.

Adapte ces exemples de références à la liste réelle fournie ci-dessus.
${options.ragContext ? `\nCONTEXTE RAG (règles de routage) :\n${options.ragContext}\n` : ''}
RÈGLES STRICTES :
- Tu DOIS inclure un net nommé "GND" qui relie TOUS les composants ayant une broche de masse.
- Tu DOIS inclure au moins un net d'alimentation (ex. "VCC_5V").
- Utilise EXACTEMENT le format "REF.PIN" (ex. "U1.1", "C1.2").
- Ne génère AUCUN texte, commentaire ou explication en dehors du JSON.

Format attendu :
{"nets":[{"name":"GND","pins":["U1.2","C1.2","U2.16"]},{"name":"VCC_5V","pins":["U1.1","C1.1","U2.4"]}]}`;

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

    if (options.persistPcbNet && projectId) {
      await prisma.pcbNet.deleteMany({ where: { projectId } });
      await prisma.pcbNet.createMany({
        data: nets.map((n) => ({
          projectId,
          name: n.name,
          pins: n.pins as object,
          source: n.source,
          status: n.status ?? 'proposed',
        })),
      });
      const previousCache = options.sourcingCache as Record<string, unknown> | null;
      await prisma.pcbProject.update({
        where: { id: projectId },
        data: {
          sourcingCache: {
            ...(previousCache ?? {}),
            nets,
            cacheVersion: 3,
            netlistReport,
          } as object,
        },
      });
    }

    const board = options.assignBoard
      ? await assignNetsOnBoard(options.kicadFilePath, nets)
      : { assigned: false };
    await setLlmCacheAsync(cacheKey, { nets });
    console.info('[NETS-GEN] Nets generes', {
      projectId,
      source: options.source,
      count: nets.length,
      droppedPins,
      heuristic: heuristicNets.length,
      boardAssigned: board.assigned,
      persisted: options.persistPcbNet,
    });
    return {
      nets,
      netlistReport,
      cached: false,
      boardAssigned: board.assigned,
      boardPads: 'pads' in board ? board.pads : undefined,
      boardError: 'error' in board ? board.error : undefined,
      heuristicCount: heuristicNets.length,
      powerFixCount: powerFix.fixedRefs.length,
      warnings: powerFix.warnings,
      droppedPins,
    };
  } finally {
    guard.release();
  }
}
