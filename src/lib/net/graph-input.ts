// LOT 1 — chargement des sources réelles du graphe (DESIGN1, placement-state,
// nets-*.json, ProjectContext). Aucune valeur inventée.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { prisma } from '@/lib/prisma';
import type { Design1 } from '@/lib/pcb/design/types';
import type { PlacementState } from '@/lib/pcb/placement-state';
import type { GraphInput, GraphNetInput } from './graph';

function fluxDir(projectId: string): string {
  return path.join(process.cwd(), 'data', 'pcb-flux', projectId);
}

async function latestNets(projectId: string): Promise<{ nets: GraphNetInput[]; file: string | null }> {
  try {
    const files = (await fs.readdir(fluxDir(projectId)))
      .filter((f) => f.startsWith('nets-') && f.endsWith('.json') && !f.includes('.tmp'))
      .sort();
    const last = files[files.length - 1];
    if (!last) return { nets: [], file: null };
    const raw = JSON.parse(await fs.readFile(path.join(fluxDir(projectId), last), 'utf8')) as {
      nets?: Array<{ name?: string; pins?: string[]; type?: string }>;
    };
    return {
      nets: (raw.nets ?? [])
        .filter((n) => !!n?.name && Array.isArray(n.pins))
        .map((n) => ({ name: n.name!, pins: n.pins!.map(String), type: n.type ?? null })),
      file: last,
    };
  } catch {
    return { nets: [], file: null };
  }
}

/** Charge les sources disponibles ; les sources absentes sont signalées, pas simulées. */
export async function loadGraphInput(projectId: string): Promise<GraphInput> {
  const design = JSON.parse(
    await fs.readFile(
      path.join(process.cwd(), 'data', 'pcb-designs', `${projectId}.json`),
      'utf8',
    ),
  ) as Design1;
  const state = JSON.parse(
    await fs.readFile(path.join(fluxDir(projectId), 'placement-state.json'), 'utf8'),
  ) as PlacementState;

  const initialByRef = new Map(
    design.netlist.components.map((c) => [c.ref.toUpperCase(), c]),
  );
  const components = state.components.map((c) => {
    const initial = initialByRef.get(c.ref.toUpperCase());
    return {
      ref: c.ref,
      name: initial?.name ?? null,
      value: initial?.value ?? null,
      footprint: initial?.footprint ?? null,
      x: c.x,
      y: c.y,
      rotation: c.rotation,
    };
  });

  const netsFile = await latestNets(projectId);
  const nets: GraphNetInput[] = netsFile.nets.length
    ? netsFile.nets
    : design.netlist.nets.map((n) => ({ name: n.name, pins: n.pins ?? [], type: n.type ?? null }));

  let projectContext: unknown = null;
  try {
    const cdc = await prisma.cDCDocument.findUnique({ where: { projectId } });
    projectContext = cdc?.projectContextJson ?? null;
  } catch {
    projectContext = null;
  }

  return {
    projectId,
    components,
    nets,
    rules: design.placement?.rules ?? [],
    projectContext,
    source: netsFile.file
      ? `placement-state+DESIGN1+${netsFile.file}`
      : 'placement-state+DESIGN1 (nets-*.json absent)',
  };
}
