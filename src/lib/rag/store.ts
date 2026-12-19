import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { RagChunk, RagCollection, RagDocumentMeta, RagSearchHit } from './types';
import { cosine, embedText, readVectorIndex } from './vector';
import { chunkMarkdownSmart } from './smart-chunk';

const ROOT = process.cwd();
const RAG_ROOT = path.join(ROOT, 'rag_data');

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9_\-\s./]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(s: string): string[] {
  return normalizeText(s)
    .split(' ')
    .filter((t) => t.length >= 2);
}

export function collectionRoot(collection: RagCollection): string {
  return path.join(RAG_ROOT, collection);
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

export async function listRagDocuments(collection?: RagCollection): Promise<RagDocumentMeta[]> {
  const collections: RagCollection[] = collection ? [collection] : ['rag_cdc', 'rag_spec'];
  const docs: RagDocumentMeta[] = [];
  for (const col of collections) {
    const files = await walk(collectionRoot(col));
    for (const f of files) {
      if (!f.endsWith('.meta.json')) continue;
      const meta = await readJson<RagDocumentMeta>(f);
      if (!meta || meta.collection !== col) continue;
      docs.push(meta);
    }
  }
  return docs.sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1));
}

export async function loadChunksForCollection(
  collection: RagCollection,
): Promise<{ chunks: RagChunk[]; docs: Map<string, RagDocumentMeta> }> {
  const docs = await listRagDocuments(collection);
  const activeDocs = docs.filter((d) => d.status === 'active' || d.status === 'reviewed');
  const byId = new Map(activeDocs.map((d) => [d.id, d]));
  const chunks: RagChunk[] = [];
  for (const doc of activeDocs) {
    const abs = path.isAbsolute(doc.normalized_path)
      ? doc.normalized_path
      : path.join(ROOT, doc.normalized_path);
    const chunksPath = abs.endsWith('.chunks.json') ? abs : abs.replace(/\.md$/i, '.chunks.json');
    const fromFile = await readJson<RagChunk[]>(chunksPath);
    if (Array.isArray(fromFile)) {
      for (const c of fromFile) {
        if (!c || typeof c.content !== 'string') continue;
        chunks.push({
          id: String(c.id || `${doc.id}::${chunks.length}`),
          document_id: String(c.document_id || doc.id),
          collection,
          section: String(c.section || 'section'),
          content: String(c.content),
          tags: Array.isArray(c.tags) ? c.tags.map(String) : doc.tags,
          source_path: String(c.source_path || doc.normalized_path),
        });
      }
      continue;
    }
    // fallback: markdown split by headings
    try {
      const md = await fs.readFile(abs, 'utf8');
      chunks.push(...chunkMarkdown(doc, md));
    } catch {
      // ignore missing normalized file
    }
  }
  return { chunks, docs: byId };
}

export function chunkMarkdown(doc: RagDocumentMeta, md: string): RagChunk[] {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: RagChunk[] = [];
  let section = 'intro';
  let buf: string[] = [];
  const flush = () => {
    const content = buf.join('\n').trim();
    if (content.length < 20) {
      buf = [];
      return;
    }
    out.push({
      id: `${doc.id}::${out.length + 1}`,
      document_id: doc.id,
      collection: doc.collection,
      section,
      content: content.slice(0, 1800),
      tags: doc.tags,
      source_path: doc.normalized_path,
    });
    buf = [];
  };
  for (const line of lines) {
    const h = /^(#{1,3})\s+(.*)/.exec(line);
    if (h) {
      flush();
      section = (h[2] || '').trim().slice(0, 80) || section;
      continue;
    }
    buf.push(line);
  }
  flush();
  return out.length > 0
    ? out
    : [
        {
          id: `${doc.id}::1`,
          document_id: doc.id,
          collection: doc.collection,
          section: 'document',
          content: md.slice(0, 1800),
          tags: doc.tags,
          source_path: doc.normalized_path,
        },
      ];
}

function scoreChunk(
  query: string,
  chunk: RagChunk,
  doc?: RagDocumentMeta,
): { score: number; reason: string } {
  const qTokens = tokenize(query);
  if (qTokens.length === 0) return { score: 0, reason: 'empty_query' };
  const hay = normalizeText(
    [
      chunk.section,
      chunk.content,
      ...(chunk.tags || []),
      doc?.title || '',
      doc?.component || '',
      doc?.function || '',
    ].join(' '),
  );
  let hits = 0;
  const matched: string[] = [];
  for (const t of new Set(qTokens)) {
    if (hay.includes(t)) {
      hits += 1;
      matched.push(t);
    }
  }
  // small boost for exact component/function/tag
  let boost = 0;
  const qn = normalizeText(query);
  for (const field of [doc?.component, doc?.function, doc?.title]) {
    const n = normalizeText(field || '');
    if (n && qn.includes(n)) boost += 1.5;
  }
  const score = hits / Math.max(3, Math.min(qTokens.length, 12)) + boost;
  return { score, reason: matched.slice(0, 8).join(',') || 'semantic_fallback' };
}

export async function searchRag(
  collection: RagCollection,
  query: string,
  limit = 5,
): Promise<RagSearchHit[]> {
  const { chunks, docs } = await loadChunksForCollection(collection);
  const vectorIndex = await readVectorIndex(collection);
  const qVec = vectorIndex.size > 0 ? embedText(query) : null;

  const scored = chunks
    .map((chunk) => {
      const doc = docs.get(chunk.document_id);
      if (!doc) return null;
      const lexical = scoreChunk(query, chunk, doc);
      const v = qVec ? vectorIndex.get(chunk.id) : undefined;
      const vectorScore = qVec && v ? cosine(qVec, v) : 0;
      // Hybrid: lexical prioritaire, vectoriel en appoint (local, déterministe)
      const score = lexical.score + vectorScore * 0.8;
      const reason =
        vectorScore > 0 ? `${lexical.reason}|vec:${vectorScore.toFixed(3)}` : lexical.reason;
      return score > 0.15 ? { chunk, score, reason, document: doc } : null;
    })
    .filter((x): x is RagSearchHit => !!x)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return scored;
}

export function buildRagContext(hits: RagSearchHit[], maxChars = 3500): string {
  if (hits.length === 0) return '';
  const parts: string[] = [];
  let used = 0;
  for (const h of hits) {
    const header = `[RAG ${h.document.collection}] ${h.document.title} (${h.chunk.section}) — source: ${h.chunk.source_path}`;
    const body = h.chunk.content.trim().slice(0, 700);
    const block = `${header}\n${body}`;
    if (used + block.length > maxChars) break;
    parts.push(block);
    used += block.length;
  }
  return parts.join('\n\n');
}

export async function findRagDocumentById(
  id: string,
): Promise<{ meta: RagDocumentMeta; metaPath: string } | null> {
  const docs = await listRagDocuments();
  const meta = docs.find((d) => d.id === id);
  if (!meta) return null;
  // locate meta file
  const files = await walk(collectionRoot(meta.collection));
  for (const f of files) {
    if (!f.endsWith('.meta.json')) continue;
    const m = await readJson<RagDocumentMeta>(f);
    if (m?.id === id) return { meta, metaPath: f };
  }
  // fallback guess
  const abs = path.isAbsolute(meta.normalized_path)
    ? meta.normalized_path
    : path.join(ROOT, meta.normalized_path);
  return { meta, metaPath: abs.replace(/\.md$/i, '.meta.json') };
}

export async function deleteRagDocument(
  id: string,
): Promise<{ deleted: boolean; id: string; files: string[] }> {
  const found = await findRagDocumentById(id);
  if (!found) return { deleted: false, id, files: [] };
  const metaAbs = found.metaPath;
  const baseAbs = metaAbs.replace(/\.meta\.json$/i, '');
  const candidates = [metaAbs, baseAbs + '.md', baseAbs + '.chunks.json'];
  const deleted: string[] = [];
  for (const f of candidates) {
    try {
      await fs.unlink(f);
      deleted.push(path.relative(ROOT, f).replace(/\\/g, '/'));
    } catch {
      /* ignore */
    }
  }
  return { deleted: deleted.length > 0, id, files: deleted };
}

export async function findDuplicateRagDocument(input: {
  collection: RagCollection;
  source_url?: string;
  title: string;
  document_type: string;
}): Promise<RagDocumentMeta | null> {
  const docs = await listRagDocuments(input.collection);
  const normTitle = normalizeText(input.title);
  const src = (input.source_url || '').trim();
  return (
    docs.find((d) => {
      if (d.document_type !== input.document_type) return false;
      if (src) {
        const ds = (d.canonical_url || d.source_url || '').trim();
        if (ds && ds === src) return normalizeText(d.title) === normTitle || true;
      }
      if (normalizeText(d.title) !== normTitle) return false;
      if (!src && !(d.canonical_url || d.source_url)) return true;
      return false;
    }) || null
  );
}

export async function findDuplicateByHash(
  collection: RagCollection,
  hash: string,
): Promise<RagDocumentMeta | null> {
  if (!hash) return null;
  const docs = await listRagDocuments(collection);
  return docs.find((d) => d.content_hash === hash) || null;
}

export function contentTokenOverlap(a: string, b: string): number {
  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  if (ta.size === 0 || tb.size === 0) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter += 1;
  const union = ta.size + tb.size - inter;
  return union === 0 ? 0 : inter / union;
}

export async function findDuplicateByNormalizedTitleOverlap(input: {
  collection: RagCollection;
  document_type: string;
  title: string;
  content: string;
  source_url?: string;
  overlapThreshold?: number;
}): Promise<RagDocumentMeta | null> {
  const docs = await listRagDocuments(input.collection);
  const normTitle = normalizeText(input.title);
  const src = (input.source_url || '').trim();
  const threshold = typeof input.overlapThreshold === 'number' ? input.overlapThreshold : 0.8;
  for (const d of docs) {
    if (d.document_type !== input.document_type) continue;
    if (normalizeText(d.title) !== normTitle) continue;
    const ds = (d.canonical_url || d.source_url || '').trim();
    if (src && ds && ds === src) return d;
    // Conservative: only flag as duplicate when normalized titles match AND content overlap is high.
    try {
      const abs = path.isAbsolute(d.normalized_path)
        ? d.normalized_path
        : path.join(ROOT, d.normalized_path);
      const existing = await fs.readFile(abs, 'utf8');
      const overlap = contentTokenOverlap(input.content, existing);
      if (overlap >= threshold) return d;
    } catch {
      // ignore unreadable candidate; do not block ingestion
    }
  }
  return null;
}

export async function rechunkRagDocument(
  id: string,
): Promise<{ ok: boolean; id: string; chunksCount: number }> {
  const found = await findRagDocumentById(id);
  if (!found) return { ok: false, id, chunksCount: 0 };
  const root = process.cwd();
  const absMd = path.isAbsolute(found.meta.normalized_path)
    ? found.meta.normalized_path
    : path.join(root, found.meta.normalized_path);
  const md = await fs.readFile(absMd, 'utf8');
  const chunks = chunkMarkdownSmart(found.meta, md);
  const absChunks = absMd.replace(/\.md$/i, '.chunks.json');
  await fs.writeFile(absChunks, JSON.stringify(chunks, null, 2), 'utf8');
  const metaAbs = found.metaPath;
  const nextMeta = { ...found.meta, updated_at: new Date().toISOString().slice(0, 10) };
  await fs.writeFile(metaAbs, JSON.stringify(nextMeta, null, 2), 'utf8');
  return { ok: true, id, chunksCount: chunks.length };
}
