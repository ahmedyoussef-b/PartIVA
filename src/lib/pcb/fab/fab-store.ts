import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Gerber1 } from './types';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'data', 'pcb-gerbers');

async function ensureDir() { await fs.mkdir(DIR, { recursive: true }); }
function fileFor(projectId: string) {
  const safe = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(DIR, `${safe}.json`);
}
export function gerberDir(projectId: string) {
  const safe = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(DIR, safe);
}

export async function storeGerber(gerber: Gerber1): Promise<Gerber1> {
  await ensureDir();
  const next = { ...gerber, updatedAt: new Date().toISOString() };
  await fs.writeFile(fileFor(gerber.projectId), JSON.stringify(next, null, 2), 'utf8');
  return next;
}

export async function getGerber(projectId: string): Promise<Gerber1 | null> {
  try {
    return JSON.parse(await fs.readFile(fileFor(projectId), 'utf8')) as Gerber1;
  } catch {
    return null;
  }
}

export async function updateGerber(projectId: string, patch: Partial<Gerber1>): Promise<Gerber1 | null> {
  const existing = await getGerber(projectId);
  if (!existing) return null;
  return storeGerber({ ...existing, ...patch, id: existing.id, projectId: existing.projectId, version: 1 });
}
