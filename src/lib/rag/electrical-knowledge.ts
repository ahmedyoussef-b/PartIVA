import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';

export type DatasheetManifestEntry = {
  ref: string;
  component?: string;
  source: string; // relative path from workspace root
  sourceType: 'local-rag' | 'fixture';
  hash: string; // sha256 of content file
  path: string; // absolute/normalized path used
  contentPath?: string;
  metaPath?: string;
  collectedAt: string;
  matchedBy: string;
};

export type DatasheetManifestUnknown = {
  ref: string;
  reason: string;
  searchedPaths: string[];
};

export type DatasheetManifest = {
  projectId?: string;
  generatedAt: string;
  refs: string[];
  entries: DatasheetManifestEntry[];
  unknowns: DatasheetManifestUnknown[];
};

export type CollectDatasheetsOptions = {
  ragRoot?: string;
  fixturesRoot?: string; // optional extra root for local fixtures (tracked)
  projectId?: string;
  now?: () => Date;
};

type MetaLike = {
  id?: string;
  title?: string;
  component?: string;
  function?: string;
  source?: string;
  source_url?: string;
  normalized_path?: string;
  document_type?: string;
  collection?: string;
  tags?: string[];
};

const REF_KEYWORDS: Record<string, string[]> = {
  U1: ['ne555', '555 timer', 'lm555', 'u1'],
  C1: ['capacitor', 'condensateur', 'c1'],
  C2: ['capacitor', 'condensateur', 'c2'],
  D1: ['led', 'diode', '1n4148', 'd1'],
  LDO: ['ldo', 'regulator', 'ams1117', 'lm7805', 'linear regulator'],
};

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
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

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

async function sha256File(file: string): Promise<string> {
  const buf = await fs.readFile(file);
  return createHash('sha256').update(buf).digest('hex');
}

function hasToken(hay: string, needle: string): boolean {
  // word-boundary match on normalized text (space-delimited tokens)
  const h = ` ${hay} `;
  const n = ` ${needle} `;
  return h.includes(n);
}

function scoreMetaForRef(ref: string, meta: MetaLike, filePath: string): { score: number; matchedBy: string } | null {
  const refUp = ref.toUpperCase();
  const keywords = REF_KEYWORDS[refUp] ?? [ref.toLowerCase()];
  const hay = normalize([meta.title, meta.component, meta.function, meta.source, meta.normalized_path, filePath, ...(meta.tags ?? [])].filter(Boolean).join(' '));
  let score = 0;
  let matchedBy = '';
  for (const kw of keywords) {
    const nkw = normalize(kw);
    if (!nkw) continue;
    if (hasToken(hay, nkw)) {
      // Prefer specific part-number matches over generic category matches.
      const specific = /[0-9]/.test(nkw) || ['ne555', 'lm555', 'ams1117', 'lm7805', '1n4148'].includes(nkw);
      const generic = ['capacitor', 'condensateur', 'led', 'diode', 'ldo', 'regulator', 'linear regulator'].includes(nkw);
      // Generic category matches are only trusted when the source is a datasheet document.
      if (generic && meta.document_type !== 'datasheet') continue;
      const points = specific ? 10 : generic ? 3 : 5;
      if (points > score) { score = points; matchedBy = kw; }
    }
  }
  // Datasheet document_type boost for U1/LDO-like component refs.
  if (score > 0 && meta.document_type === 'datasheet') score += 2;
  if (score <= 0) return null;
  return { score, matchedBy };
}

export async function collectDatasheetsLocal(
  refs: string[],
  options: CollectDatasheetsOptions = {},
): Promise<DatasheetManifest> {
  const ragRoot = options.ragRoot ?? path.join(process.cwd(), 'rag_data');
  const now = (options.now ?? (() => new Date()))();
  const generatedAt = now.toISOString();
  const uniqRefs = [...new Set(refs.map((r) => r.trim().toUpperCase()).filter(Boolean))];

  const fixturesRoot = options.fixturesRoot ?? path.join(process.cwd(), 'src', 'lib', 'rag', 'fixtures', 'electrical');
  const files = await walk(ragRoot);
  const fixtureFiles = (await walk(fixturesRoot)).filter((f) => !files.includes(f));
  const metaFiles = [...files, ...fixtureFiles].filter((f) => f.endsWith('.meta.json'));
  const metas: Array<{ meta: MetaLike; metaPath: string }> = [];
  for (const mf of metaFiles) {
    const meta = await readJson<MetaLike>(mf);
    if (meta) metas.push({ meta, metaPath: mf });
  }

  const entries: DatasheetManifestEntry[] = [];
  const unknowns: DatasheetManifestUnknown[] = [];

  for (const ref of uniqRefs) {
    let best: { score: number; matchedBy: string; meta: MetaLike; metaPath: string } | null = null;
    for (const m of metas) {
      const s = scoreMetaForRef(ref, m.meta, m.metaPath);
      if (!s) continue;
      if (!best || s.score > best.score) best = { ...s, meta: m.meta, metaPath: m.metaPath };
    }

    if (!best) {
      unknowns.push({
        ref,
        reason: `Aucune datasheet locale trouvée dans ${path.relative(process.cwd(), ragRoot) || ragRoot} pour ${ref} (collecte locale uniquement).`,
        searchedPaths: [path.relative(process.cwd(), ragRoot) || ragRoot],
      });
      continue;
    }

    const meta = best.meta;
    const normalizedPath = typeof meta.normalized_path === 'string' && meta.normalized_path
      ? (path.isAbsolute(meta.normalized_path) ? meta.normalized_path : path.join(process.cwd(), meta.normalized_path))
      : '';
    const mdPath = normalizedPath && normalizedPath.endsWith('.md') && await exists(normalizedPath)
      ? normalizedPath
      : normalizedPath
        ? normalizedPath.replace(/\.meta\.json$/i, '.md')
        : best.metaPath.replace(/\.meta\.json$/i, '.md');
    const contentPath = await exists(mdPath) ? mdPath : (await exists(normalizedPath) ? normalizedPath : best.metaPath);
    const hash = await sha256File(contentPath);
    const rel = (p: string) => {
      const r = path.relative(process.cwd(), p);
      return r && !r.startsWith('..') ? r.replace(/\\/g, '/') : p.replace(/\\/g, '/');
    };

    const isFixture = meta.source === 'fixture' || String(meta.source_url || '').startsWith('fixture://') || (meta as Record<string, unknown>).quality_level === 'fixture' || String(meta.normalized_path || '').includes('fixture_');
    entries.push({
      ref,
      component: meta.component || meta.title || undefined,
      source: isFixture ? 'fixture' : (meta.source || meta.source_url || rel(contentPath)),
      sourceType: isFixture ? 'fixture' : 'local-rag',
      hash,
      path: rel(contentPath),
      contentPath: rel(contentPath),
      metaPath: rel(best.metaPath),
      collectedAt: generatedAt,
      matchedBy: best.matchedBy,
    });
  }

  return { projectId: options.projectId, generatedAt, refs: uniqRefs, entries, unknowns };
}

async function exists(p: string): Promise<boolean> {
  try { await fs.access(p); return true; } catch { return false; }
}

export function manifestToJson(manifest: DatasheetManifest): string {
  return JSON.stringify(manifest, null, 2);
}
