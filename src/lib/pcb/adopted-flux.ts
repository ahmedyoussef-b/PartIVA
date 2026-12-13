// AdoptedFlux - reference explicite du flux adopté (placement initial du MGF).
// Persistance fichier : data/pcb-flux/<projectId>/adopted.json (aucune migration Prisma).
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { MfgGenerateResult } from './mgf';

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
  let run: MfgGenerateResult;
  try {
    run = JSON.parse(await fs.readFile(runPath, 'utf8')) as MfgGenerateResult;
  } catch {
    throw new Error(`Run MGF introuvable: ${runId}`);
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
