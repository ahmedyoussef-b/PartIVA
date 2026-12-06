import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Design1 } from './types';

const ROOT = process.cwd();
const DIR = path.join(ROOT, 'data', 'pcb-designs');

async function ensureDir() {
  await fs.mkdir(DIR, { recursive: true });
}

function fileFor(projectId: string) {
  const safe = projectId.replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(DIR, `${safe}.json`);
}

export async function storeDesign(design: Design1): Promise<Design1> {
  await ensureDir();
  const next = { ...design, updatedAt: new Date().toISOString() };
  await fs.writeFile(fileFor(design.projectId), JSON.stringify(next, null, 2), 'utf8');
  return next;
}

export async function getDesign(projectId: string): Promise<Design1 | null> {
  try {
    const raw = await fs.readFile(fileFor(projectId), 'utf8');
    return JSON.parse(raw) as Design1;
  } catch {
    return null;
  }
}

export async function updateDesign(projectId: string, patch: Partial<Design1>): Promise<Design1 | null> {
  const existing = await getDesign(projectId);
  if (!existing) return null;
  const next: Design1 = {
    ...existing,
    ...patch,
    id: existing.id,
    projectId: existing.projectId,
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  return storeDesign(next);
}
