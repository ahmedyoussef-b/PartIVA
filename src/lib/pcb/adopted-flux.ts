// AdoptedFlux - reference explicite du flux adopté (placement initial du MGF).
// Persistance fichier : data/pcb-flux/<projectId>/adopted.json (aucune migration Prisma).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { MfgGenerateResult } from './mgf';
import type { LocalScore } from './placement-verify';

export interface AdoptedFluxComponent {
  ref: string;
  name: string;
  footprint?: string;
  value?: string;
  xMm: number;
  yMm: number;
  rotationDeg: number;
}

export interface AdoptedFlux {
  projectId: string;
  runId: string;
  components: AdoptedFluxComponent[];
  board: { originX: number; originY: number; widthMm: number; heightMm: number };
  anchors: string[];
  adoptedAt: string;
}

/** Racine surchargeable (tests) ; défaut identique à la route flux/generate. */
function fluxRoot(): string {
  const override = process.env.PARTIVA_FLUX_DIR?.trim();
  return override || path.join(process.cwd(), 'data', 'pcb-flux');
}

function fluxDir(projectId: string): string {
  return path.join(fluxRoot(), projectId);
}

function adoptedFile(projectId: string): string {
  return path.join(fluxDir(projectId), 'adopted.json');
}

export async function getAdoptedFlux(projectId: string): Promise<AdoptedFlux | null> {
  try {
    const raw = await fs.readFile(adoptedFile(projectId), 'utf8');
    return JSON.parse(raw) as AdoptedFlux;
  } catch {
    return null;
  }
}

export async function setAdoptedFlux(flux: AdoptedFlux): Promise<void> {
  await fs.mkdir(fluxDir(flux.projectId), { recursive: true });
  await fs.writeFile(adoptedFile(flux.projectId), JSON.stringify(flux, null, 2), 'utf8');
}

/**
 * Anchors : connecteurs (J*), ICs (U*) ou empreintes de connecteur/boitier.
 * Ces composants sont figés lors de l'optimisation.
 */
export function isAnchor(input: { ref: string; footprint?: string }): boolean {
  const ref = input.ref.trim().toUpperCase();
  if (/^[JU]/.test(ref)) return true;
  const fp = (input.footprint ?? '').toLowerCase();
  return fp.startsWith('connector') || fp.includes('package_');
}

/**
 * Adopte un run MGF persiste : extrait le candidat selectionne et son placement
 * calcule, determine les anchors, puis ecrit adopted.json.
 */
export async function adoptFluxFromRun(projectId: string, runId: string): Promise<AdoptedFlux> {
  const runPath = path.join(fluxDir(projectId), `${runId}.json`);
  let run: MfgGenerateResult | null = null;
  try {
    run = JSON.parse(await fs.readFile(runPath, 'utf8')) as MfgGenerateResult;
  } catch {
    run = null;
  }

  if (!run) {
    // Pas un run MGF : peut etre une proposition de placement indexee (B.2).
    const proposals = await getProposals(projectId);
    const proposal = proposals.find((p) => p.runId === runId);
    if (!proposal) throw new Error(`Run MGF introuvable: ${runId}`);
    const current = await getAdoptedFlux(projectId);
    const board = proposal.board ??
      current?.board ?? { originX: 0, originY: 0, widthMm: 70, heightMm: 55 };
    const anchors = proposal.components.filter((c) => isAnchor(c)).map((c) => c.ref);
    const flux: AdoptedFlux = {
      projectId,
      runId,
      components: proposal.components,
      board,
      anchors,
      adoptedAt: new Date().toISOString(),
    };
    await setAdoptedFlux(flux);
    return flux;
  }

  const selected = run.candidates?.find((c) => c.id === run.selectedId);
  if (!selected) throw new Error('Aucun candidat selectionne dans ce run');
  if (!run.placement) throw new Error('Run sans placement calcule');

  const placementByRef = new Map(
    run.placement.components.map((p) => [p.ref.toUpperCase(), p]),
  );
  const components: AdoptedFluxComponent[] = selected.netlist.components.map((c) => {
    const p = placementByRef.get(c.ref.toUpperCase());
    return {
      ref: c.ref,
      name: c.name,
      footprint: c.footprint,
      value: c.value,
      xMm: p?.xMm ?? 0,
      yMm: p?.yMm ?? 0,
      rotationDeg: p?.rotationDeg ?? 0,
    };
  });
  const anchors = components.filter((c) => isAnchor(c)).map((c) => c.ref);

  const flux: AdoptedFlux = {
    projectId,
    runId,
    components,
    board: run.placement.board,
    anchors,
    adoptedAt: new Date().toISOString(),
  };
  await setAdoptedFlux(flux);
  return flux;
}

export interface PlacementProposalRecord {
  iteration: number;
  runId: string;
  components: AdoptedFluxComponent[];
  score: number;
  rationale: string;
  ragHits: Array<{ title: string; section: string; score: number }>;
  localScores?: LocalScore[];
  board?: { originX: number; originY: number; widthMm: number; heightMm: number };
  createdAt: string;
}

export interface FeedbackRecord {
  rejectedRunId: string;
  appliedRunId: string;
  rejectedComponents: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  appliedComponents: Array<{ ref: string; xMm: number; yMm: number; rotationDeg: number }>;
  reason?: string;
  createdAt: string;
}

function proposalsFile(projectId: string): string {
  return path.join(fluxDir(projectId), 'placement-proposals.json');
}

/** Lit toutes les propositions d'un projet (ordre croissant d'iteration). */
export async function getProposals(projectId: string): Promise<PlacementProposalRecord[]> {
  try {
    const raw = await fs.readFile(proposalsFile(projectId), 'utf8');
    const parsed = JSON.parse(raw) as { proposals?: PlacementProposalRecord[] };
    return Array.isArray(parsed.proposals) ? parsed.proposals : [];
  } catch {
    return [];
  }
}

/**
 * Ajoute une proposition a l'index du projet (append).
 * Retourne l'enregistrement avec l'iteration attribuee (max existant + 1).
 */
export async function appendProposal(
  projectId: string,
  proposal: Omit<PlacementProposalRecord, 'iteration' | 'createdAt'>,
): Promise<PlacementProposalRecord> {
  if (!proposal.components || proposal.components.length === 0) {
    throw new Error('Proposition sans composant refusee');
  }
  const existing = await getProposals(projectId);
  const iteration = existing.reduce((max, p) => Math.max(max, p.iteration), 0) + 1;
  const record: PlacementProposalRecord = {
    ...proposal,
    iteration,
    createdAt: new Date().toISOString(),
  };
  await fs.mkdir(fluxDir(projectId), { recursive: true });
  await fs.writeFile(
    proposalsFile(projectId),
    JSON.stringify({ projectId, proposals: [...existing, record] }, null, 2),
    'utf8',
  );
  return record;
}

function feedbackFile(projectId: string): string {
  return path.join(fluxDir(projectId), 'feedback.json');
}

/** Lit tous les feedbacks d'un projet ([] si absent). */
export async function getFeedback(projectId: string): Promise<FeedbackRecord[]> {
  try {
    const raw = await fs.readFile(feedbackFile(projectId), 'utf8');
    const parsed = JSON.parse(raw) as { feedbacks?: FeedbackRecord[] };
    return Array.isArray(parsed.feedbacks) ? parsed.feedbacks : [];
  } catch {
    return [];
  }
}

/** Ajoute une paire de feedback (rejetee -> appliquee) a l'historique du projet. */
export async function appendFeedback(
  projectId: string,
  feedback: Omit<FeedbackRecord, 'createdAt'>,
): Promise<FeedbackRecord> {
  if (!feedback.rejectedRunId || !feedback.appliedRunId) {
    throw new Error('rejectedRunId et appliedRunId requis');
  }
  const existing = await getFeedback(projectId);
  const record: FeedbackRecord = { ...feedback, createdAt: new Date().toISOString() };
  await fs.mkdir(fluxDir(projectId), { recursive: true });
  await fs.writeFile(
    feedbackFile(projectId),
    JSON.stringify({ projectId, feedbacks: [...existing, record] }, null, 2),
    'utf8',
  );
  return record;
}

export interface PlacementCacheEntry {
  hash: string;
  proposal: PlacementProposalRecord;
  createdAt: string;
}

/**
 * Hash deterministe de l'entree de placement (sha256 d'une forme canonique :
 * composants tries par ref, regles triees, hits RAG tries).
 */
export function computePlacementInputHash(input: {
  components: Array<{
    ref: string;
    name: string;
    xMm: number;
    yMm: number;
    rotationDeg: number;
    footprint?: string;
  }>;
  board: { originX: number; originY: number; widthMm: number; heightMm: number };
  rules: string[];
  ragHits: Array<{ title: string; section: string; score: number }>;
}): string {
  const canonical = {
    components: [...input.components]
      .map((c) => ({
        ref: c.ref,
        name: c.name,
        xMm: c.xMm,
        yMm: c.yMm,
        rotationDeg: c.rotationDeg,
        footprint: c.footprint ?? '',
      }))
      .sort((a, b) => a.ref.localeCompare(b.ref)),
    board: {
      originX: input.board.originX,
      originY: input.board.originY,
      widthMm: input.board.widthMm,
      heightMm: input.board.heightMm,
    },
    rules: [...input.rules].sort(),
    ragHits: [...input.ragHits]
      .map((h) => ({ title: h.title, section: h.section, score: h.score }))
      .sort((a, b) => `${a.title}|${a.section}|${a.score}`.localeCompare(`${b.title}|${b.section}|${b.score}`)),
  };
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function placementCacheFile(projectId: string): string {
  return path.join(fluxDir(projectId), 'placement-cache.json');
}

/** Lit le cache de placement d'un projet ([] si absent). */
export async function getPlacementCache(projectId: string): Promise<PlacementCacheEntry[]> {
  try {
    const raw = await fs.readFile(placementCacheFile(projectId), 'utf8');
    const parsed = JSON.parse(raw) as { entries?: PlacementCacheEntry[] };
    return Array.isArray(parsed.entries) ? parsed.entries : [];
  } catch {
    return [];
  }
}

/** Ajoute une entree au cache (append). */
export async function appendPlacementCache(
  projectId: string,
  entry: PlacementCacheEntry,
): Promise<void> {
  const entries = await getPlacementCache(projectId);
  if (entries.some((e) => e.hash === entry.hash)) return;
  await fs.mkdir(fluxDir(projectId), { recursive: true });
  await fs.writeFile(
    placementCacheFile(projectId),
    JSON.stringify({ projectId, entries: [...entries, entry] }, null, 2),
    'utf8',
  );
}

/** Cherche une entree par hash (null si absente). */
export async function findPlacementCache(
  projectId: string,
  hash: string,
): Promise<PlacementCacheEntry | null> {
  const entries = await getPlacementCache(projectId);
  return entries.find((e) => e.hash === hash) ?? null;
}

export type NetStatus = 'pending' | 'validated' | 'rejected';

export interface NetsRunNet {
  name: string;
  pins: string[];
  status: NetStatus;
  corrections?: unknown[];
}

export interface NetsRunFile {
  runId: string;
  projectId?: string;
  createdAt?: string;
  nets: NetsRunNet[];
  rationale?: string;
  validation?: { ok: boolean; errors?: unknown[]; warnings?: unknown[] };
}

function netsRunFile(projectId: string, netsRunId: string): string {
  return path.join(fluxDir(projectId), `${netsRunId}.json`);
}

/** Lit une generation de nets ; normalise un statut absent en 'pending' (compatibilite). */
export async function readNetsRun(
  projectId: string,
  netsRunId: string,
): Promise<NetsRunFile | null> {
  try {
    const raw = await fs.readFile(netsRunFile(projectId, netsRunId), 'utf8');
    const parsed = JSON.parse(raw) as NetsRunFile;
    if (!parsed || !Array.isArray(parsed.nets)) return null;
    return {
      ...parsed,
      nets: parsed.nets.map((n) => ({
        ...n,
        pins: Array.isArray(n.pins) ? n.pins : [],
        status:
          n.status === 'validated' || n.status === 'rejected' ? n.status : ('pending' as NetStatus),
      })),
    };
  } catch {
    return null;
  }
}

/** Ecriture atomique du fichier de nets (temp + rename). */
export async function writeNetsRun(projectId: string, data: NetsRunFile): Promise<void> {
  const file = netsRunFile(projectId, data.runId);
  await fs.mkdir(fluxDir(projectId), { recursive: true });
  const tmp = `${file}.tmp-${process.pid}-${Date.now()}`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), 'utf8');
  await fs.rename(tmp, file);
}

/** Met a jour le statut d'un net (null si la generation ou le net est absent). */
export async function updateNetStatus(
  projectId: string,
  netsRunId: string,
  netName: string,
  status: NetStatus,
): Promise<NetsRunNet | null> {
  const data = await readNetsRun(projectId, netsRunId);
  if (!data) return null;
  const index = data.nets.findIndex((n) => n.name.toUpperCase() === netName.toUpperCase());
  if (index < 0) return null;
  const net = { ...data.nets[index]!, status };
  data.nets[index] = net;
  await writeNetsRun(projectId, data);
  return net;
}

/** Journalise un jugement de deplacement dans audit-moves-<runId>.json (append). */
export async function appendMoveAudit(
  projectId: string,
  runId: string,
  entry: Record<string, unknown>,
): Promise<void> {
  const file = path.join(fluxDir(projectId), `audit-moves-${runId}.json`);
  let entries: unknown[] = [];
  try {
    const parsed = JSON.parse(await fs.readFile(file, 'utf8')) as unknown;
    if (Array.isArray(parsed)) entries = parsed;
  } catch {
    entries = [];
  }
  entries.push({ ts: new Date().toISOString(), actor: 'admin', ...entry });
  await fs.mkdir(fluxDir(projectId), { recursive: true });
  await fs.writeFile(file, JSON.stringify(entries, null, 2), 'utf8');
}
