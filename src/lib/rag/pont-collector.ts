import { promises as fs } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import type { CollectedSource, PontSourceType } from './pont-types';

const ROOT = process.cwd();

function sha256(buf: Buffer | string): string {
  return createHash('sha256').update(buf).digest('hex');
}

function toPosix(p: string): string {
  return p.replace(/\\/g, '/');
}

function detectSourceType(file: string): PontSourceType {
  const lower = file.toLowerCase();
  if (lower.endsWith('.meta.json')) return 'meta';
  if (lower.endsWith('.json')) return 'json';
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'markdown';
  if (lower.endsWith('.txt')) return 'text';
  return 'unknown';
}

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  let entries: Array<import('node:fs').Dirent> = [];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

export interface CollectOptions {
  /** Workspace-relative or absolute roots. */
  roots?: string[];
  /** Include *.meta.json files. Default false (they are metadata, not primary sources). */
  includeMeta?: boolean;
}

export async function collectSources(options: CollectOptions = {}): Promise<CollectedSource[]> {
  const roots = (options.roots && options.roots.length > 0)
    ? options.roots
    : ['rag_data', 'src/lib/rag/fixtures/electrical'];
  const collectedAt = new Date().toISOString();
  const out: CollectedSource[] = [];

  for (const root of roots) {
    const absRoot = path.isAbsolute(root) ? root : path.join(ROOT, root);
    const files = await walk(absRoot);
    for (const file of files) {
      const sourceType = detectSourceType(file);
      if (sourceType === 'meta' && !options.includeMeta) continue;
      if (sourceType === 'unknown') continue;
      // skip vector indexes / chunks as "primary" collection; they are derived artifacts
      const base = path.basename(file).toLowerCase();
      if (base.endsWith('.chunks.json') || base.endsWith('.index.json')) continue;
      let buf: Buffer;
      try {
        buf = await fs.readFile(file);
      } catch {
        continue;
      }
      const rel = toPosix(path.relative(ROOT, file));
      const isFixture = rel.includes('src/lib/rag/fixtures/electrical/');
      out.push({
        id: sha256(rel).slice(0, 16),
        path: file,
        relativePath: rel,
        sourceType: isFixture ? 'datasheet_fixture' : sourceType,
        contentHash: sha256(buf),
        sizeBytes: buf.length,
        collectedAt,
        provenance: {
          kind: 'local_file',
          locator: rel,
          note: isFixture ? 'fixture locale (non datasheet réelle)' : undefined,
        },
      });
    }
  }

  // deterministic order
  out.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return out;
}
