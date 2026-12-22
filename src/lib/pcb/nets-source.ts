import { promises as fs } from 'node:fs';
import { parseKicadPcb } from './kicad-file-reader';
import { normalizeNetPins } from './net-pins-normalize';
import type { RealNet } from './simulation';

// D-NETS-FROM-BOARD (complément) — fallback lecture seule parsed.nets si DB vide.
// Aucune écriture DB.

export interface NetsSourceProject {
  nets: Array<{ name: string; pins: unknown }>;
  kicadFilePath?: string | null;
}

export async function resolveNetsForAnalysis(project: NetsSourceProject): Promise<RealNet[]> {
  if (project.nets.length > 0) {
    return project.nets.map((n) => ({ name: n.name, pins: normalizeNetPins(n.pins), vias: [] }));
  }
  const kicadPath = project.kicadFilePath?.trim();
  if (!kicadPath) return [];
  try {
    const raw = await fs.readFile(kicadPath, 'utf8');
    const parsed = parseKicadPcb(raw);
    return (parsed.nets ?? []).map((n) => ({ name: n.name, pins: normalizeNetPins(n.pins), vias: [] }));
  } catch {
    return [];
  }
}
