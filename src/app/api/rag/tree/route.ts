import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Node = { id: string; name: string; type: 'folder' | 'file'; path: string; children?: Node[]; size?: number };

async function walk(dirAbs: string, baseAbs: string): Promise<Node[]> {
  let entries: import('node:fs').Dirent[] = [];
  try {
    entries = await fs.readdir(dirAbs, { withFileTypes: true });
  } catch {
    return [];
  }
  entries.sort((a, b) => {
    if (a.isDirectory() && !b.isDirectory()) return -1;
    if (!a.isDirectory() && b.isDirectory()) return 1;
    return a.name.localeCompare(b.name);
  });
  const out: Node[] = [];
  for (const ent of entries) {
    const abs = path.join(dirAbs, ent.name);
    const rel = path.relative(baseAbs, abs).replace(/\\/g, '/');
    if (ent.isDirectory()) {
      const children = await walk(abs, baseAbs);
      out.push({ id: rel, name: ent.name, type: 'folder', path: rel, children });
    } else {
      let size: number | undefined;
      try { size = (await fs.stat(abs)).size; } catch {}
      out.push({ id: rel, name: ent.name, type: 'file', path: rel, size });
    }
  }
  return out;
}

async function readVectorSummary(baseDir: string) {
  const files = ['rag_cdc.index.json', 'rag_spec.index.json'];
  const indexes: Array<{ name: string; path: string; count?: number; dim?: number; model?: string; updated_at?: string; size?: number }> = [];
  for (const name of files) {
    const abs = path.join(baseDir, 'vector', name);
    try {
      const raw = await fs.readFile(abs, 'utf8');
      const json = JSON.parse(raw);
      indexes.push({
        name,
        path: `vector/${name}`,
        count: typeof json.count === 'number' ? json.count : Array.isArray(json.entries) ? json.entries.length : undefined,
        dim: json.dim,
        model: json.model,
        updated_at: json.updated_at,
        size: Buffer.byteLength(raw, 'utf8'),
      });
    } catch {
      // ignore missing/unreadable
    }
  }
  return indexes;
}

export async function GET() {
  try {
    const baseDir = process.cwd();
    const ragDataDir = path.join(baseDir, 'rag_data');
    const vectorDir = path.join(baseDir, 'vector');

    const [localTree, vectorFilesTree, vectorIndexes] = await Promise.all([
      walk(ragDataDir, ragDataDir),
      walk(vectorDir, vectorDir),
      readVectorSummary(baseDir),
    ]);

    // build vector tree: indexes summary + files
    const vectorTree: Node[] = [];
    if (vectorIndexes.length > 0) {
      vectorTree.push({
        id: 'vector/indexes-summary',
        name: 'Indexes (résumé)',
        type: 'folder',
        path: 'vector',
        children: vectorIndexes.map((ix) => ({
          id: ix.path,
          name: `${ix.name} — ${ix.count ?? '?'} entrées${ix.dim ? ` / dim ${ix.dim}` : ''}${ix.model ? ` / ${ix.model}` : ''}`,
          type: 'file' as const,
          path: ix.path,
          size: ix.size,
        })),
      });
    }
    if (vectorFilesTree.length > 0) {
      vectorTree.push({
        id: 'vector/files',
        name: 'Fichiers vector',
        type: 'folder',
        path: 'vector',
        children: vectorFilesTree,
      });
    }

    const countFiles = (nodes: Node[]): number => nodes.reduce((acc, n) => acc + (n.type === 'file' ? 1 : countFiles(n.children || [])), 0);
    const stats = {
      ragDataFiles: countFiles(localTree),
      vectorFiles: countFiles(vectorFilesTree),
      vectorIndexes: vectorIndexes.map(({ name, count, dim, model, updated_at }) => ({ name, count, dim, model, updated_at })),
    };

    return NextResponse.json({ ok: true, local: localTree, vector: vectorTree, stats });
  } catch (e: unknown) {
    return NextResponse.json({ ok: false, error: String((e as { message?: unknown })?.message || e) }, { status: 500 });
  }
}
